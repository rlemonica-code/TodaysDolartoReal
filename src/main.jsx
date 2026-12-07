import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { createRoot } from 'react-dom/client';
import { SessionChart, marketState, toMin } from './session.jsx';

const API = 'https://economia.awesomeapi.com.br/json';
const TZ = 'America/Sao_Paulo';

const num = (v, d = 4) => (v == null || !isFinite(v) ? '—' : v.toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d }));
const brl = (v) => (v == null || !isFinite(v) ? '—' : v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }));
const hms = (t) => new Date(t).toLocaleTimeString('pt-BR', { timeZone: TZ, hour: '2-digit', minute: '2-digit', second: '2-digit' });
const hm = (t) => new Date(t).toLocaleTimeString('pt-BR', { timeZone: TZ, hour: '2-digit', minute: '2-digit' });
const dm = (t) => new Date(t).toLocaleDateString('pt-BR', { timeZone: TZ, day: '2-digit', month: '2-digit' });
const load = (k, d) => { try { const v = localStorage.getItem('dolar.' + k); return v == null ? d : { ...d, ...JSON.parse(v) }; } catch (e) { return d; } };
const save = (k, v) => { try { localStorage.setItem('dolar.' + k, JSON.stringify(v)); } catch (e) {} };
const tok = (t) => (t && t.trim() ? '?token=' + encodeURIComponent(t.trim()) : '');
const parse = (o) => ({ bid: +o.bid, ask: +o.ask, high: +o.high, low: +o.low, pct: +o.pctChange, vari: +o.varBid, ts: +o.timestamp * 1000 });
const toNum = (s) => { s = String(s).trim(); if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.'); return +s; };

async function getJSON(url) {
  const c = new AbortController();
  const t = setTimeout(() => c.abort(), 6000);
  try {
    const r = await fetch(url, { signal: c.signal, cache: 'no-store' });
    if (!r.ok) throw new Error(r.status === 429 ? 'Limite de requisições da API atingido' : 'A API respondeu ' + r.status);
    return await r.json();
  } finally { clearTimeout(t); }
}

const addPts = (a, b) => {
  const m = new Map(a.map((p) => [p.t, p]));
  for (const p of b) if (isFinite(p.t) && isFinite(p.v) && p.v > 0) m.set(p.t, p);
  const out = [...m.values()].sort((x, y) => x.t - y.t);
  return out.length > 2000 ? out.slice(-2000) : out;
};

function useTheme() {
  const [mode, setMode] = useState(() => load('theme', { m: 'auto' }).m);
  useEffect(() => {
    save('theme', { m: mode });
    const el = document.documentElement;
    if (mode === 'auto') el.removeAttribute('data-theme'); else el.setAttribute('data-theme', mode);
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const paint = () => {
      const dark = mode === 'dark' || (mode === 'auto' && mq.matches);
      const meta = document.querySelector('meta[name=theme-color]');
      if (meta) meta.setAttribute('content', dark ? '#0e0e0e' : '#ffffff');
    };
    paint();
    mq.addEventListener && mq.addEventListener('change', paint);
    return () => { mq.removeEventListener && mq.removeEventListener('change', paint); };
  }, [mode]);
  return [mode, setMode];
}

function useWidth(ref) {
  const [w, setW] = useState(0);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    const ro = new ResizeObserver(() => setW(el.clientWidth));
    ro.observe(el); setW(el.clientWidth);
    return () => ro.disconnect();
  }, []);
  return w;
}

/* Gráfico de linhas em SVG, desenhado na largura real do contêiner. */
function Chart({ series, fmtX, fmtTip, empty, height, live, now }) {
  const box = useRef(null);
  const w = useWidth(box);
  const [hov, setHov] = useState(null);
  const h = height;
  const S = series.map((s) => ({ ...s, pts: s.pts.filter((p) => isFinite(p.t) && isFinite(p.v)) }));
  const ok = w > 0 && S[0] && S[0].pts.length >= 2;
  if (!ok) {
    return <div className="fig" style={{ height: h }} ref={box}><div className="empty">{empty}</div></div>;
  }
  const narrow = w < 520;
  const L = narrow ? 46 : 58, R = narrow ? 58 : 72, T = 16, B = 30;
  const ext = live ? S.map((s) => { const p = s.pts[s.pts.length - 1]; return p && now > p.t ? { t: now, v: p.v } : null; }) : S.map(() => null);
  const all = S.flatMap((s) => s.pts).concat(ext.filter(Boolean));
  const t0 = Math.min(...all.map((p) => p.t)), t1 = Math.max(...all.map((p) => p.t));
  let v0 = Math.min(...all.map((p) => p.v)), v1 = Math.max(...all.map((p) => p.v));
  const pad = Math.max((v1 - v0) * 0.12, 0.003); v0 -= pad; v1 += pad;
  const X = (t) => L + (t1 === t0 ? 0 : (t - t0) / (t1 - t0)) * (w - L - R);
  const Y = (v) => T + (1 - (v - v0) / (v1 - v0)) * (h - T - B);
  const yt = [0, 1, 2, 3].map((i) => v0 + ((v1 - v0) * (i + 0.5)) / 4);
  const nx = narrow ? 3 : 5;
  const xt = Array.from({ length: nx }, (_, i) => t0 + ((t1 - t0) * i) / (nx - 1));
  const ends = S.map((s, i) => { const p = ext[i] || s.pts[s.pts.length - 1]; return p ? { y: Y(p.v), v: p.v, c: s.color } : null; })
    .filter(Boolean).sort((a, b) => a.y - b.y);
  for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 18) ends[i].y = ends[i - 1].y + 18;
  const path = (pts) => pts.map((q, i) => (i ? 'L' : 'M') + X(q.t).toFixed(1) + ' ' + Y(q.v).toFixed(1)).join('');

  const move = (e) => {
    const r = box.current.getBoundingClientRect();
    const x = e.clientX - r.left;
    let best = S[0].pts[0];
    for (const p of S[0].pts) if (Math.abs(X(p.t) - x) < Math.abs(X(best.t) - x)) best = p;
    const vals = S.map((s) => {
      let b = s.pts[0];
      for (const p of s.pts) if (Math.abs(p.t - best.t) < Math.abs(b.t - best.t)) b = p;
      return { v: b ? b.v : NaN, c: s.color, n: s.name };
    });
    setHov({ t: best.t, vals, x: Math.min(Math.max(X(best.t), 110), w - 110) });
  };

  return (
    <div className="fig" style={{ height: h }} ref={box} onPointerMove={move} onPointerDown={move} onPointerLeave={() => setHov(null)}>
      <svg viewBox={`0 0 ${w} ${h}`} role="img" aria-label="Gráfico de cotação">
        {yt.map((v) => (
          <g key={v}>
            <line x1={L} x2={w - R} y1={Y(v)} y2={Y(v)} stroke="var(--line)" />
            <text x={L - 8} y={Y(v) + 4} textAnchor="end" fontSize={narrow ? 11 : 12} fill="var(--mute)">{num(v, 3)}</text>
          </g>
        ))}
        {xt.map((t, i) => (
          <text key={i} x={X(t)} y={h - 9} fontSize="12" fill="var(--mute)" textAnchor={i === 0 ? 'start' : i === nx - 1 ? 'end' : 'middle'}>{fmtX(t)}</text>
        ))}
        {S.map((s, i) => s.pts.length > 1 && (
          <path key={s.name} d={path(s.pts)} fill="none" stroke={s.color} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
        ))}
        {S.map((s, i) => ext[i] && s.pts.length > 0 && (
          <path key={'e' + s.name} d={path([s.pts[s.pts.length - 1], ext[i]])} fill="none" stroke={s.color} strokeWidth="2" strokeDasharray="3 4" />
        ))}
        {live && S.map((s, i) => { const p = ext[i] || s.pts[s.pts.length - 1]; return p && (
          <g key={'d' + s.name}>
            <circle className="ring" cx={X(p.t)} cy={Y(p.v)} r="5" fill={s.color} />
            <circle cx={X(p.t)} cy={Y(p.v)} r="4.5" fill={s.color} stroke="var(--bg)" strokeWidth="2" />
          </g>); })}
        {ends.map((e, i) => (
          <text key={i} x={w - R + 10} y={e.y + 4} fontSize="13" fontWeight="700" fill={e.c}>{num(e.v, 3)}</text>
        ))}
        {hov && <line x1={X(hov.t)} x2={X(hov.t)} y1={T} y2={h - B} stroke="var(--ink)" strokeDasharray="3 3" />}
        {hov && hov.vals.map((v, i) => isFinite(v.v) && (
          <circle key={i} cx={X(hov.t)} cy={Y(v.v)} r="4.5" fill={v.c} stroke="var(--bg)" strokeWidth="2" />
        ))}
      </svg>
      {hov && (
        <div className="tip" style={{ left: hov.x }}>
          {fmtTip(hov.t)} · {hov.vals.filter((v) => isFinite(v.v)).map((v) => v.n + ' ' + num(v.v, 4)).join(' · ')}
        </div>
      )}
    </div>
  );
}

const ageText = (ms) => (ms < 90e3 ? 'agora' : ms < 3600e3 ? `há ${Math.round(ms / 60e3)} min` : ms < 48 * 3600e3 ? `há ${Math.round(ms / 3600e3)} h` : `há ${Math.round(ms / 864e5)} dias`);
function Age({ q, now, stale }) {
  if (!q) return null;
  return <span className={'age' + (stale ? ' stale' : '')}>{stale ? 'Fonte atrasada · ' : ''}dado das {hms(q.ts)} · {ageText(Math.max(0, now - q.ts))}</span>;
}

function Quote({ cls, title, q, note, now, stale }) {
  const c = q && q.pct > 0 ? 'up' : q && q.pct < 0 ? 'down' : '';
  return (
    <section className={'card ' + cls}>
      <div className="lab"><span>{title}</span></div>
      <div className="kind">Venda · <Age q={q} now={now} stale={stale} /></div>
      <div className={'big' + (q ? ' flash' : '')} key={q ? q.ts : 0}><span className="cur">R$</span>{num(q && q.ask)}</div>
      <div className={'chg ' + c}>
        {q ? `${q.pct > 0 ? '▲' : q.pct < 0 ? '▼' : '■'} ${num(Math.abs(q.pct), 2)}% · ${q.vari > 0 ? '+' : ''}${num(q.vari, 4)} no dia` : '—'}
      </div>
      <dl className="rows">
        <dt>Compra</dt><dd>{num(q && q.bid)}</dd>
        <dt>Máxima do dia</dt><dd>{num(q && q.high)}</dd>
        <dt>Mínima do dia</dt><dd>{num(q && q.low)}</dd>
      </dl>
      <p className="note">{note}</p>
    </section>
  );
}

function Nomad({ com, base, fees, total, io, sp, adj, now, stale }) {
  return (
    <section className="card nom">
      <div className="lab"><span>Nomad</span></div>
      <div className="kind">Total estimado com taxas · <Age q={com} now={now} stale={stale} /></div>
      <div className={'big' + (com ? ' flash' : '')} key={com ? com.ts : 0}><span className="cur">R$</span>{num(total)}</div>
      <div className="chg">{num(sp + io + (sp * io) / 100, 2)}% acima do dólar-base</div>
      <dl className="rows">
        <dt>Dólar (base)</dt><dd>{num(base)}</dd>
        <dt>Taxas: IOF {num(io, 1)}% + conversão {num(sp, 1)}%</dt><dd>{num(fees)}</dd>
        <dt className="tot">Total</dt><dd className="tot">{num(total)}</dd>
      </dl>
      <p className="note">
        {adj ? `Base = venda comercial ${adj > 0 ? '+' : ''}${num(adj, 2)}% (calibrado com o app).` : 'Base = venda comercial. Calibre em Ajustes com o valor do app.'} Confirme no app antes de converter.
      </p>
    </section>
  );
}

const RANGES = [{ k: 'm60', l: '1 h' }, { k: 'm180', l: '3 h' }, { k: 'd1', l: 'Dia' }, { k: 'd2', l: '2 dias' }, { k: 'd5', l: '5 dias' }];
const SHOWS = [{ k: 'com', l: 'Comercial' }, { k: 'tur', l: 'Turismo' }, { k: 'both', l: 'Ambos' }];
const THEMES = [{ k: 'auto', l: 'Auto' }, { k: 'light', l: 'Claro' }, { k: 'dark', l: 'Escuro' }];

function App() {
  const [theme, setTheme] = useTheme();
  const [cfg, setCfg] = useState(() => load('cfg2', { spread: 1.7, iof: 3.5, adj: 0, token: '', sec: 3, open: '09:00', close: '18:30' }));
  useEffect(() => save('cfg2', cfg), [cfg]);
  const setC = (k, v) => setCfg((c) => ({ ...c, [k]: v }));
  const [usdS, setUsd] = useState(() => String(load('conv', { usd: 1000 }).usd));
  useEffect(() => save('conv', { usd: usdS }), [usdS]);
  const usd = Math.max(0, toNum(usdS) || 0);
  const [range, setRange] = useState(() => load('range2', { r: 'd1' }).r);
  useEffect(() => save('range2', { r: range }), [range]);
  const [show, setShow] = useState(() => load('show', { s: 'com' }).s);
  useEffect(() => save('show', { s: show }), [show]);

  // ADR-001: fonte única. Toda resposta da API passa por ingest(); a UI lê `latest`.
  const [latest, setLatest] = useState(() => {
    const o = load('latest', { com: null, tur: null });
    const ok = (q) => (q && isFinite(q.ask) && isFinite(q.ts) ? q : null);
    return { com: ok(o.com), tur: ok(o.tur) };
  });
  useEffect(() => save('latest', latest), [latest]);
  const [intra, setIntra] = useState(() => {
    const keep = Date.now() - 8 * 864e5;
    const o = load('intra', { com: [], tur: [] });
    const ok = (a) => (Array.isArray(a) ? a.filter((p) => p && p.t > keep && isFinite(p.v)) : []);
    return { com: ok(o.com), tur: ok(o.tur) };
  });
  useEffect(() => {
    const id = setTimeout(() => {
      const keep = Date.now() - 8 * 864e5;
      const f = (a) => a.filter((p) => p.t > keep).slice(-6000).map((p) => ({ t: p.t, v: +p.v.toFixed(4) }));
      save('intra', { com: f(intra.com), tur: f(intra.tur) });
    }, 4000);
    return () => clearTimeout(id);
  }, [intra]);
  const [daily, setDaily] = useState(null);
  const [st, setSt] = useState({ s: 'load', msg: '', last: 0, n: 0 });
  const [paused, setPaused] = useState(false);
  const [left, setLeft] = useState(cfg.sec);
  const [now, setNow] = useState(Date.now());
  const [wake, setWake] = useState(false);
  const [cal, setCal] = useState('');
  const backoff = useRef(0), lock = useRef(null), tokRef = useRef(cfg.token);
  tokRef.current = cfg.token;

  const ingest = useCallback((key, raw) => {
    const lim = Date.now() + 2 * 60e3;
    const qs = (Array.isArray(raw) ? raw : [raw]).filter(Boolean).map(parse)
      .filter((q) => isFinite(q.ts) && q.ts > 0 && q.ts < lim && isFinite(q.ask) && q.ask > 0);
    if (!qs.length) return;
    const best = qs.reduce((a, b) => (b.ts > a.ts ? b : a));
    setIntra((s) => ({ ...s, [key]: addPts(s[key], qs.map((q) => ({ t: q.ts, v: q.ask }))) }));
    setLatest((l) => (!l[key] || best.ts >= l[key].ts ? { ...l, [key]: best } : l));
  }, []);

  const fetchShort = useCallback(async () => {
    const r = await Promise.allSettled(['USD-BRL', 'USD-BRLT'].map((c) => getJSON(`${API}/${c}/2${tok(tokRef.current)}`)));
    if (r[0].status === 'fulfilled') ingest('com', r[0].value);
    if (r[1].status === 'fulfilled') ingest('tur', r[1].value);
  }, []);

  const fetchLive = useCallback(async () => {
    try {
      const j = await getJSON(`${API}/last/USD-BRL,USD-BRLT${tok(tokRef.current)}`);
      if (!j || !j.USDBRL) throw new Error((j && j.message) || 'Resposta inesperada da API');
      backoff.current = 0;
      ingest('com', j.USDBRL);
      if (j.USDBRLT) ingest('tur', j.USDBRLT);
      setSt((s) => ({ s: 'ok', msg: '', last: Date.now(), n: s.n + 1 }));
    } catch (e) {
      backoff.current = Math.min(60, Math.max(6, backoff.current * 2));
      const m = e && e.name === 'AbortError' ? 'A API não respondeu em 6 s' : e instanceof TypeError ? 'Sem resposta da API (rede ou limite de requisições)' : e.message;
      setSt((s) => ({ ...s, s: 'err', msg: m + ' — nova tentativa em ' + backoff.current + ' s' }));
    }
  }, []);

  const fetchIntra = useCallback(async () => {
    try {
      const n = tokRef.current ? 1500 : 100;
      const [a, b] = await Promise.all(['USD-BRL', 'USD-BRLT'].map((c) => getJSON(`${API}/${c}/${n}${tok(tokRef.current)}`)));
      ingest('com', a);
      ingest('tur', b);
    } catch (e) {}
  }, []);

  const fetchDaily = useCallback(async () => {
    try {
      const [a, b] = await Promise.all(['USD-BRL', 'USD-BRLT'].map((c) => getJSON(`${API}/daily/${c}/30${tok(tokRef.current)}`)));
      const m = (arr) => {
        const seen = new Set();
        return (Array.isArray(arr) ? arr : []).map((o) => ({ t: +o.timestamp * 1000, v: +(o.ask || o.bid) })).sort((x, y) => x.t - y.t)
          .filter((p) => { const k = dm(p.t); if (seen.has(k)) return false; seen.add(k); return true; });
      };
      setDaily({ com: m(a), tur: m(b) });
    } catch (e) {}
  }, []);

  useEffect(() => {
    fetchLive(); fetchShort(); fetchIntra(); fetchDaily();
    const a = setInterval(() => { if (!document.hidden) fetchIntra(); }, 60 * 1000);
    const b = setInterval(() => { if (!document.hidden) fetchDaily(); }, 10 * 60 * 1000);
    return () => { clearInterval(a); clearInterval(b); };
  }, []);

  useEffect(() => {
    if (paused) return;
    let n = cfg.sec, busy = false, cyc = 0;
    setLeft(n);
    const id = setInterval(() => {
      if (document.hidden) return;
      setNow(Date.now());
      if (busy) return;
      n -= 1;
      if (n <= 0) {
        busy = true;
        cyc += 1;
        const extra = cyc % Math.max(1, Math.round(12 / cfg.sec)) === 0 ? fetchShort() : null;
        Promise.allSettled([fetchLive(), extra]).finally(() => { busy = false; n = Math.max(cfg.sec, backoff.current); setLeft(n); });
      } else setLeft(n);
    }, 1000);
    const vis = () => { if (!document.hidden) { n = 1; fetchIntra(); } };
    document.addEventListener('visibilitychange', vis);
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', vis); };
  }, [paused, cfg.sec]);

  const toggleWake = async () => {
    try {
      if (lock.current) { await lock.current.release(); lock.current = null; setWake(false); return; }
      if (!('wakeLock' in navigator)) return;
      lock.current = await navigator.wakeLock.request('screen'); setWake(true);
      lock.current.addEventListener('release', () => { lock.current = null; setWake(false); });
    } catch (e) { setWake(false); }
  };

  const com = latest.com, tur = latest.tur;
  const sp = +toNum(cfg.spread) || 0, io = +toNum(cfg.iof) || 0, adj = +cfg.adj || 0;
  const base = com ? com.ask * (1 + adj / 100) : null;
  const total = base != null ? base * (1 + io / 100) * (1 + sp / 100) : null;
  const fees = total != null ? total - base : null;
  const gap = com && tur ? (tur.ask / com.ask - 1) * 100 : null;
  const calibrate = () => { const v = toNum(cal); if (com && v > 1) { setC('adj', +((v / com.ask - 1) * 100).toFixed(4)); setCal(''); } };

  const oMin = toMin(cfg.open, 540), cMin = toMin(cfg.close, 1110);
  const mkt = marketState(now, oMin, cMin);
  const staleOf = (q) => !!q && mkt.open && now - q.ts > 5 * 60e3;
  // O gráfico termina exatamente na leitura dos cards (ADR-001).
  const lineOf = (pts, q) => (q ? addPts(pts.filter((p) => p.t <= q.ts), [{ t: q.ts, v: q.ask }]) : pts);
  const lineCom = useMemo(() => lineOf(intra.com, latest.com), [intra.com, latest.com]);
  const lineTur = useMemo(() => lineOf(intra.tur, latest.tur), [intra.tur, latest.tur]);
  const isLive = !paused && st.s === 'ok';

  const opts = [{ n: 'Comercial', k: 'c', v: com && com.ask }, { n: 'Turismo', k: 't', v: tur && tur.ask }, { n: 'Nomad (com taxas)', k: 'n', v: total }];
  const maxV = Math.max(...opts.map((o) => (o.v || 0) * usd), 1);

  return (
    <div className="wrap">
      <header>
        <div className="head">
          <div>
            <h1>Dólar agora{com ? `: R$ ${num(com.ask)}` : ''}</h1>
            <p className="sub">{gap != null ? `Venda comercial · turismo ${num(gap, 2)}% acima · Nomad ${brl(total)} com taxas` : 'Comercial, turismo e Nomad, atualizando sozinho'}</p>
          </div>
          <div className="ctrl">
            <div className="status" aria-live="polite">
              <span className={'dot ' + (paused ? '' : st.s)} />
              <span>{paused ? 'Pausado' : st.s === 'ok' ? `Ao vivo · próxima em ${left} s` : st.s === 'err' ? 'Com problema na API' : 'Conectando…'}</span>
            </div>
            <button className={'btn' + (paused ? ' on' : '')} onClick={() => setPaused((p) => !p)}>{paused ? 'Retomar' : 'Pausar'}</button>
            <button className={'btn' + (wake ? ' on' : '')} onClick={toggleWake}>{wake ? 'Tela sempre ligada' : 'Manter tela ligada'}</button>
            <div className="seg" role="group" aria-label="Tema">
              {THEMES.map((t) => (
                <button key={t.k} className={'btn' + (theme === t.k ? ' on' : '')} aria-pressed={theme === t.k} onClick={() => setTheme(t.k)}>{t.l}</button>
              ))}
            </div>
          </div>
        </div>
      </header>

      <main>
        {st.s === 'err' && <div className="err">{st.msg}</div>}
        <div className="kpis">
          <Quote cls="com" title="Dólar comercial" q={com} now={now} stale={staleOf(com)} note="Mercado interbancário. Base das contas globais como a Nomad." />
          <Quote cls="tur" title="Dólar turismo" q={tur} now={now} stale={staleOf(tur)} note="Referência para papel-moeda. Casas de câmbio cobram IOF e margem por cima." />
          <Nomad com={com} base={base} fees={fees} total={total} io={io} sp={sp} adj={adj} now={now} stale={staleOf(com)} />
        </div>
        <p className="meta">Leituras nesta sessão: {st.n}{st.last ? ' · última às ' + hms(st.last) : ''} · fonte: AwesomeAPI</p>

        <section className="panel">
          <div className="ph">
            <div>
              <h2>Intraday ao vivo (venda)</h2>
              <div className="legend">
                {show !== 'tur' && <span><i style={{ background: 'var(--ink)' }} />Comercial</span>}
                {show !== 'com' && <span><i style={{ background: 'var(--red)' }} />Turismo</span>}
                <span><span className={'dot ' + (mkt.open ? 'ok' : '')} style={{ display: 'inline-block', width: 9, height: 9, marginRight: 6, verticalAlign: 'middle' }} />{mkt.text}</span>
              </div>
            </div>
            <div className="ctrl">
              <div className="seg small" role="group" aria-label="Série">
                {SHOWS.map((r) => (
                  <button key={r.k} className={'btn' + (show === r.k ? ' on' : '')} aria-pressed={show === r.k} onClick={() => setShow(r.k)}>{r.l}</button>
                ))}
              </div>
              <div className="seg small" role="group" aria-label="Período">
                {RANGES.map((r) => (
                  <button key={r.k} className={'btn' + (range === r.k ? ' on' : '')} aria-pressed={range === r.k} onClick={() => setRange(r.k)}>{r.l}</button>
                ))}
              </div>
            </div>
          </div>
          <SessionChart height={360} live={isLive} now={now} open={oMin} close={cMin} range={range}
            empty={mkt.open ? 'Carregando o intraday…' : 'Sem leituras de pregão guardadas ainda. O gráfico enche a partir da próxima abertura.'}
            series={[{ k: 'com', name: 'Com.', color: 'var(--ink)', pts: lineCom }, { k: 'tur', name: 'Tur.', color: 'var(--red)', pts: lineTur }].filter((x) => show === 'both' || x.k === show)} />
          <p className="meta">Só horário de pregão ({cfg.open}–{cfg.close}, seg a sex, horário de Brasília): noites e fins de semana ficam fora do eixo. {cfg.token ? 'Atualiza a cada leitura.' : 'Sem chave, a API muda o valor 1 vez por minuto.'} As leituras ficam guardadas neste aparelho por 8 dias.</p>
        </section>

        <div className="two">
          <section className="panel">
            <h2>Últimos 30 dias (venda no fechamento)</h2>
            <div className="legend">
              <span><i style={{ background: 'var(--ink)' }} />Comercial</span>
              <span><i style={{ background: 'var(--red)' }} />Turismo</span>
            </div>
            <Chart height={260} fmtX={dm} fmtTip={dm} empty="Carregando histórico…"
              series={daily ? [{ name: 'Com.', color: 'var(--ink)', pts: daily.com }, { name: 'Tur.', color: 'var(--red)', pts: daily.tur }] : [{ name: '', color: '', pts: [] }]} />
          </section>
          <section className="panel">
            <h2>Quanto custa em reais</h2>
            <label htmlFor="usd" style={{ marginTop: 14 }}>Valor em dólares (US$)</label>
            <input id="usd" className="inp" type="text" inputMode="decimal" value={usdS} onChange={(e) => setUsd(e.target.value)} />
            <table className="cmp"><tbody>
              {opts.map((o) => (
                <tr key={o.k} className={o.k}>
                  <td>{o.n}<div className="bar" style={{ width: (((o.v || 0) * usd) / maxV) * 100 + '%' }} /></td>
                  <td>{o.v ? brl(o.v * usd) : '—'}</td>
                </tr>
              ))}
            </tbody></table>
            <p className="note">Usa o preço de venda. Na Nomad, já inclui IOF e taxa de conversão.</p>
          </section>
        </div>

        <details>
          <summary>Ajustes</summary>
          <div className="cfg">
            <div>
              <label htmlFor="sp">Taxa de conversão Nomad (%)</label>
              <input id="sp" className="inp" type="text" inputMode="decimal" value={cfg.spread} onChange={(e) => setC('spread', e.target.value)} />
              <p className="note">No seu app: 1,7%. Muda conforme o nível no Nomad Pass.</p>
            </div>
            <div>
              <label htmlFor="io">IOF / "Expenses" (%)</label>
              <input id="io" className="inp" type="text" inputMode="decimal" value={cfg.iof} onChange={(e) => setC('iof', e.target.value)} />
              <p className="note">No seu app: 3,5%.</p>
            </div>
            <div>
              <label htmlFor="cal">Calibrar dólar-base da Nomad</label>
              <div className="row">
                <input id="cal" className="inp" type="text" inputMode="decimal" placeholder={base ? num(base) : '5,5918'} value={cal} onChange={(e) => setCal(e.target.value)} />
                <button className="btn" onClick={calibrate} disabled={!com}>Calibrar</button>
              </div>
              <p className="note">
                Digite o "US dollar" que o app mostra agora. Ajuste atual: {adj > 0 ? '+' : ''}{num(adj, 2)}%.{' '}
                {adj ? <a href="#" onClick={(e) => { e.preventDefault(); setC('adj', 0); }}>Zerar</a> : null}
              </p>
            </div>
            <div>
              <label>Horário do pregão de câmbio</label>
              <div className="row">
                <input aria-label="Abertura" className="inp" type="time" value={cfg.open} onChange={(e) => e.target.value && setC('open', e.target.value)} />
                <input aria-label="Fechamento" className="inp" type="time" value={cfg.close} onChange={(e) => e.target.value && setC('close', e.target.value)} />
              </div>
              <p className="note">Abertura e fechamento, horário de Brasília. Padrão 09:00–18:30 (dólar futuro na B3).</p>
            </div>
            <div>
              <label htmlFor="sec">Atualizar a cada (s)</label>
              <input id="sec" className="inp" type="number" inputMode="numeric" min="3" step="1" defaultValue={cfg.sec}
                onBlur={(e) => { const v = Math.max(3, Math.round(+e.target.value || 3)); e.target.value = v; setC('sec', v); }} />
              <p className="note">Mínimo de 3 s. Pausa sozinho com a aba em segundo plano.</p>
            </div>
            <div>
              <label htmlFor="tk">Chave da AwesomeAPI (opcional)</label>
              <input id="tk" className="inp" type="password" autoComplete="off" value={cfg.token} onChange={(e) => setC('token', e.target.value)} />
              <p className="note">Com chave, os valores chegam sem o cache de 1 minuto.</p>
            </div>
          </div>
        </details>
      </main>

      <footer>
        Dados: <a href="https://docs.awesomeapi.com.br/api-de-moedas" target="_blank" rel="noopener">AwesomeAPI</a> (USD-BRL e USD-BRLT).
        O valor Nomad é uma estimativa calculada aqui com as taxas do app; a Nomad não publica cotação por API. Não é recomendação financeira.
      </footer>
    </div>
  );
}

createRoot(document.getElementById('root')).render(<App />);
