import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { createRoot } from 'react-dom/client';
import { SessionChart, marketState, toMin } from './session.jsx';
import { planInterval, monthKey } from './budget.js';

const API = 'https://economia.awesomeapi.com.br/json';
const SIGNUP = 'https://awesomeapi.com.br/auth/signup';
const TZ = 'America/Sao_Paulo';

const num = (v, d = 4) => (v == null || !isFinite(v) ? '—' : v.toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d }));
const int = (v) => Math.round(v).toLocaleString('pt-BR');
const brl = (v) => (v == null || !isFinite(v) ? '—' : v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }));
const hms = (t) => new Date(t).toLocaleTimeString('pt-BR', { timeZone: TZ, hour: '2-digit', minute: '2-digit', second: '2-digit' });
const hm = (t) => new Date(t).toLocaleTimeString('pt-BR', { timeZone: TZ, hour: '2-digit', minute: '2-digit' });
const dm = (t) => new Date(t).toLocaleDateString('pt-BR', { timeZone: TZ, day: '2-digit', month: '2-digit' });
const dmy = (t) => new Date(t).toLocaleDateString('pt-BR', { timeZone: TZ, day: '2-digit', month: '2-digit', year: '2-digit' });
const today = () => new Date().toLocaleDateString('en-CA', { timeZone: TZ });
const load = (k, d) => { try { const v = localStorage.getItem('dolar.' + k); return v == null ? d : { ...d, ...JSON.parse(v) }; } catch (e) { return d; } };
const save = (k, v) => { try { localStorage.setItem('dolar.' + k, JSON.stringify(v)); } catch (e) {} };
const tok = (t) => (t && t.trim() ? '?token=' + encodeURIComponent(t.trim()) : '');
const parse = (o) => ({ bid: +o.bid, ask: +o.ask, high: +o.high, low: +o.low, pct: +o.pctChange, vari: +o.varBid, ts: +o.timestamp * 1000 });
const toNum = (s) => { s = String(s).trim(); if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.'); return +s; };
const ageText = (ms) => (ms < 90e3 ? 'agora' : ms < 3600e3 ? `há ${Math.round(ms / 60e3)} min` : ms < 48 * 3600e3 ? `há ${Math.round(ms / 3600e3)} h` : `há ${Math.round(ms / 864e5)} dias`);

class ApiError extends Error { constructor(msg, status) { super(msg); this.status = status; } }
async function getJSON(url) {
  const c = new AbortController();
  const t = setTimeout(() => c.abort(), 8000);
  try {
    const r = await fetch(url, { signal: c.signal, cache: 'no-store' });
    if (!r.ok) throw new ApiError('A API respondeu ' + r.status, r.status);
    return await r.json();
  } finally { clearTimeout(t); }
}

const addPts = (a, b) => {
  const m = new Map(a.map((p) => [p.t, p]));
  for (const p of b) if (isFinite(p.t) && isFinite(p.v) && p.v > 0) m.set(p.t, p);
  const out = [...m.values()].sort((x, y) => x.t - y.t);
  return out.length > 6000 ? out.slice(-6000) : out;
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
      if (meta) meta.setAttribute('content', dark ? '#0E1E19' : '#E3EAE3');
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

/* Guilloché: rosácea (hipotrocoide) e ondas finas, como nas cédulas. Desenhado uma vez. */
const GUIL = (() => {
  const roset = (cx, cy, R, r, d, turns, steps) => {
    let s = '';
    for (let i = 0; i <= steps; i++) {
      const t = (i / steps) * Math.PI * 2 * turns, k = (R - r) / r;
      const x = cx + (R - r) * Math.cos(t) + d * Math.cos(k * t);
      const y = cy + (R - r) * Math.sin(t) - d * Math.sin(k * t);
      s += (i ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1);
    }
    return s;
  };
  const ros = [60, 52, 44, 36].map((d) => roset(470, 150, 96, 36, d, 3, 900)).join('');
  let waves = '';
  for (let j = 0; j < 9; j++) {
    let s = '';
    for (let x = 0; x <= 600; x += 6) s += (x ? 'L' : 'M') + x + ' ' + (262 + j * 3.2 + 7 * Math.sin(x / 26 + j * 0.55)).toFixed(1);
    waves += s;
  }
  return { ros, waves };
})();
function Guilloche() {
  return (
    <>
      <svg className="guil ros" viewBox="340 20 260 260" aria-hidden="true">
        <path d={GUIL.ros} fill="none" stroke="currentColor" strokeWidth="0.6" vectorEffect="non-scaling-stroke" />
      </svg>
      <svg className="guil wav" viewBox="0 252 600 40" preserveAspectRatio="none" aria-hidden="true">
        <path d={GUIL.waves} fill="none" stroke="currentColor" strokeWidth="0.6" vectorEffect="non-scaling-stroke" />
      </svg>
    </>
  );
}

const serialOf = (ts) => dmy(ts).replace(/\//g, '') + ' ' + hms(ts).replace(/:/g, '');

function Note({ tone, hero, title, lead, value, q, now, stale, children }) {
  // stale: carimbo de atraso; a Nomad não recebe (usa o mesmo dado do comercial)
  const c = q && q.pct > 0 ? 'up' : q && q.pct < 0 ? 'down' : '';
  return (
    <article className={'note ' + tone + (hero ? ' hero' : '')} aria-label={title}>
      <Guilloche />
      <div className="frame">
        <div className="n-top">
          <h3 className="n-title">{title}</h3>
          <span className="denom serif" aria-hidden="true">US$ 1</span>
        </div>
        <p className="n-lead">{lead}</p>
        <div className="n-body">
        <div className={'n-value serif' + (q ? ' print' : '')} key={value ? value.toFixed(4) : 'x'}>
          <span className="cur">R$</span>{num(value)}
        </div>
        {children || (q && (
          <p className={'n-chg ' + c}>
            {q.pct > 0 ? '▲' : q.pct < 0 ? '▼' : '■'} {num(Math.abs(q.pct), 2)}% hoje ({q.vari > 0 ? '+' : q.vari < 0 ? '−' : ''}R$ {num(Math.abs(q.vari), 4)})
          </p>
        ))}
        {!children && q && (
          <dl className="facts">
            <div><dt>Compra</dt><dd>{num(q.bid)}</dd></div>
            <div><dt>Máxima</dt><dd>{num(q.high)}</dd></div>
            <div><dt>Mínima</dt><dd>{num(q.low)}</dd></div>
          </dl>
        )}
        </div>
        <div className="n-foot">
          <span>{q ? `Atualizado às ${hms(q.ts)}, ${ageText(Math.max(0, now - q.ts))}` : 'Aguardando a primeira leitura'}</span>
          {q && <span className="serial" title="Número de série: data e hora do dado">Nº {serialOf(q.ts)}</span>}
        </div>
      </div>
      {stale && q && (
        <div className="stamp" role="status">Atrasado<span>{Math.round((now - q.ts) / 60e3)} min</span></div>
      )}
    </article>
  );
}

/* Gráfico de 30 dias (linhas por data). */
function DailyChart({ series, height }) {
  const box = useRef(null);
  const w = useWidth(box);
  const [hov, setHov] = useState(null);
  const h = height;
  const S = series.map((s) => ({ ...s, pts: s.pts.filter((p) => isFinite(p.t) && isFinite(p.v)) }));
  if (!(w > 0 && S[0] && S[0].pts.length >= 2)) return <div className="fig" style={{ height: h }} ref={box}><div className="empty">Carregando o histórico…</div></div>;
  const narrow = w < 520;
  const L = narrow ? 46 : 58, R = narrow ? 58 : 72, T = 12, B = 28;
  const all = S.flatMap((s) => s.pts);
  const t0 = Math.min(...all.map((p) => p.t)), t1 = Math.max(...all.map((p) => p.t));
  let v0 = Math.min(...all.map((p) => p.v)), v1 = Math.max(...all.map((p) => p.v));
  const pad = Math.max((v1 - v0) * 0.1, 0.003); v0 -= pad; v1 += pad;
  const X = (t) => L + ((t - t0) / Math.max(1, t1 - t0)) * (w - L - R);
  const Y = (v) => T + (1 - (v - v0) / (v1 - v0)) * (h - T - B);
  const yt = [0, 1, 2, 3].map((i) => v0 + ((v1 - v0) * (i + 0.5)) / 4);
  const nx = narrow ? 3 : 5;
  const xt = Array.from({ length: nx }, (_, i) => t0 + ((t1 - t0) * i) / (nx - 1));
  const path = (pts) => pts.map((q, i) => (i ? 'L' : 'M') + X(q.t).toFixed(1) + ' ' + Y(q.v).toFixed(1)).join('');
  const area = (pts) => path(pts) + `L${X(pts[pts.length - 1].t).toFixed(1)} ${h - B}L${X(pts[0].t).toFixed(1)} ${h - B}Z`;
  const ends = S.map((s) => { const p = s.pts[s.pts.length - 1]; return { y: Y(p.v), v: p.v, c: s.color }; }).sort((a, b) => a.y - b.y);
  for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 18) ends[i].y = ends[i - 1].y + 18;
  const move = (e) => {
    const x = e.clientX - box.current.getBoundingClientRect().left;
    let best = S[0].pts[0];
    for (const p of S[0].pts) if (Math.abs(X(p.t) - x) < Math.abs(X(best.t) - x)) best = p;
    const vals = S.map((s) => { let b = s.pts[0]; for (const p of s.pts) if (Math.abs(p.t - best.t) < Math.abs(b.t - best.t)) b = p; return { v: b.v, n: s.name, c: s.color }; });
    setHov({ t: best.t, vals, x: Math.min(Math.max(X(best.t), 110), w - 110) });
  };
  return (
    <div className="fig" style={{ height: h }} ref={box} onPointerMove={move} onPointerDown={move} onPointerLeave={() => setHov(null)}>
      <svg viewBox={`0 0 ${w} ${h}`} role="img" aria-label="Venda no fechamento dos últimos 30 dias">
        <defs>
          <pattern id="hatch2" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <line x1="0" y1="0" x2="0" y2="5" stroke="var(--guil)" strokeWidth="1.2" />
          </pattern>
        </defs>
        {yt.map((v) => (
          <g key={v}>
            <line x1={L} x2={w - R} y1={Y(v)} y2={Y(v)} stroke="var(--fio)" />
            <text x={L - 8} y={Y(v) + 4} textAnchor="end" fontSize={narrow ? 11 : 12} fill="var(--suave)">{num(v, 3)}</text>
          </g>
        ))}
        {xt.map((t, i) => (
          <text key={i} x={X(t)} y={h - 8} fontSize="12" fill="var(--suave)" textAnchor={i === 0 ? 'start' : i === nx - 1 ? 'end' : 'middle'}>{dm(t)}</text>
        ))}
        <path d={area(S[0].pts)} fill="url(#hatch2)" />
        {S.map((s) => <path key={s.name} d={path(s.pts)} fill="none" stroke={s.color} strokeWidth="2.25" strokeLinejoin="round" strokeLinecap="round" />)}
        {ends.map((e, i) => <text key={i} x={w - R + 10} y={e.y + 4} fontSize="13" fontWeight="700" fill={e.c}>{num(e.v, 3)}</text>)}
        {hov && <line x1={X(hov.t)} x2={X(hov.t)} y1={T} y2={h - B} stroke="var(--tinta)" strokeDasharray="3 3" />}
      </svg>
      {hov && <div className="tip" style={{ left: hov.x, top: 0 }}>{dm(hov.t)}: {hov.vals.map((v) => v.n + ' ' + num(v.v, 4)).join(', ')}</div>}
    </div>
  );
}

const RANGES = [{ k: 'm60', l: '1 h' }, { k: 'm180', l: '3 h' }, { k: 'd1', l: 'Dia' }, { k: 'd2', l: '2 dias' }, { k: 'd5', l: '5 dias' }];
const SHOWS = [{ k: 'com', l: 'Comercial' }, { k: 'tur', l: 'Turismo' }, { k: 'both', l: 'Os dois' }];
const THEMES = [{ k: 'auto', l: 'Auto' }, { k: 'light', l: 'Claro' }, { k: 'dark', l: 'Escuro' }];

function App() {
  const [theme, setTheme] = useTheme();
  const [cfg, setCfg] = useState(() => load('cfg2', { spread: 1.7, iof: 3.5, adj: 0, token: '', sec: 3, open: '09:00', close: '18:30', limit: 10000 }));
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
  const [daily, setDaily] = useState(() => { const d = load('daily', { day: '', com: [], tur: [] }); return d.com.length ? d : null; });

  // ADR-002: contador mensal de requisições.
  const [usage, setUsage] = useState(() => { const u = load('usage', { m: '', n: 0 }); const m = monthKey(Date.now()); return u.m === m ? u : { m, n: 0 }; });
  const spend = useCallback((n) => setUsage((u) => {
    const m = monthKey(Date.now());
    const nu = u.m === m ? { m, n: u.n + n } : { m, n };
    save('usage', nu);
    return nu;
  }), []);

  const [st, setSt] = useState({ s: 'load', msg: '', last: 0, n: 0 });
  const [blockedUntil, setBlockedUntil] = useState(0);
  const [paused, setPaused] = useState(false);
  const [left, setLeft] = useState(null);
  const [now, setNow] = useState(Date.now());
  const [wake, setWake] = useState(false);
  const [cal, setCal] = useState('');
  const backoff = useRef(0), lock = useRef(null), tokRef = useRef(cfg.token), lastSeries = useRef(0), cfgRef = useRef(null);
  tokRef.current = cfg.token;

  const call = useCallback((url) => { spend(1); return getJSON(url); }, []);
  const onApiError = useCallback((e) => {
    if (e && (e.status === 429 || e.status === 403)) {
      setBlockedUntil(Date.now() + 60 * 60e3);
      setSt((s) => ({ ...s, s: 'err', msg: `A API recusou as leituras (código ${e.status}). Isso acontece quando a cota acaba ou há pedidos demais. Nova tentativa às ${hm(Date.now() + 60 * 60e3)}.` }));
      return;
    }
    backoff.current = Math.min(300, Math.max(30, backoff.current * 2));
    const m = e && e.name === 'AbortError' ? 'A API não respondeu em 8 s.' : e instanceof TypeError ? 'Sem conexão com a API.' : (e && e.message) + '.';
    setSt((s) => ({ ...s, s: 'err', msg: `${m} Nova tentativa em ${backoff.current} s.` }));
  }, []);

  const ingest = useCallback((key, raw) => {
    const lim = Date.now() + 2 * 60e3;
    const qs = (Array.isArray(raw) ? raw : [raw]).filter(Boolean).map(parse)
      .filter((q) => isFinite(q.ts) && q.ts > 0 && q.ts < lim && isFinite(q.ask) && q.ask > 0);
    if (!qs.length) return;
    const best = qs.reduce((a, b) => (b.ts > a.ts ? b : a));
    setIntra((s) => ({ ...s, [key]: addPts(s[key], qs.map((q) => ({ t: q.ts, v: q.ask }))) }));
    setLatest((l) => (!l[key] || best.ts >= l[key].ts ? { ...l, [key]: best } : l));
  }, []);

  const fetchLive = useCallback(async () => {
    try {
      const j = await call(`${API}/last/USD-BRL,USD-BRLT${tok(tokRef.current)}`);
      if (!j || !j.USDBRL) throw new Error((j && j.message) || 'Resposta inesperada da API');
      backoff.current = 0;
      ingest('com', j.USDBRL);
      if (j.USDBRLT) ingest('tur', j.USDBRLT);
      setSt((s) => ({ s: 'ok', msg: '', last: Date.now(), n: s.n + 1 }));
    } catch (e) { onApiError(e); }
  }, []);

  const fetchIntra = useCallback(async () => {
    lastSeries.current = Date.now();
    const n = tokRef.current ? 1500 : 100;
    const r = await Promise.allSettled(['USD-BRL', 'USD-BRLT'].map((c) => call(`${API}/${c}/${n}${tok(tokRef.current)}`)));
    if (r[0].status === 'fulfilled') ingest('com', r[0].value); else onApiError(r[0].reason);
    if (r[1].status === 'fulfilled') ingest('tur', r[1].value);
  }, []);

  const fetchDaily = useCallback(async () => {
    try {
      const [a, b] = await Promise.all(['USD-BRL', 'USD-BRLT'].map((c) => call(`${API}/daily/${c}/30${tok(tokRef.current)}`)));
      const m = (arr) => {
        const seen = new Set();
        return (Array.isArray(arr) ? arr : []).map((o) => ({ t: +o.timestamp * 1000, v: +(o.ask || o.bid) })).sort((x, y) => x.t - y.t)
          .filter((p) => { const k = dm(p.t); if (seen.has(k)) return false; seen.add(k); return true; });
      };
      const d = { day: today(), com: m(a), tur: m(b) };
      setDaily(d); save('daily', d);
    } catch (e) {}
  }, []);

  const oMin = toMin(cfg.open, 540), cMin = toMin(cfg.close, 1110);
  const mkt = marketState(now, oMin, cMin);
  const limit = Math.max(100, toNum(cfg.limit) || 10000);
  const plan = planInterval({ now, open: oMin, close: cMin, used: usage.n, limit, minSec: Math.max(3, +cfg.sec || 3) });
  const blocked = blockedUntil > now;
  cfgRef.current = { plan, open: mkt.open, blocked };

  useEffect(() => {
    fetchLive();
    const m0 = marketState(Date.now(), oMin, cMin);
    if (m0.open || !intra.com.length) fetchIntra();
    if (!daily || daily.day !== today()) fetchDaily();
  }, []);

  // Leituras automáticas: só com o pregão aberto, a aba visível e cota disponível (ADR-002).
  useEffect(() => {
    if (paused) { setLeft(null); return; }
    let n = null, busy = false;
    const id = setInterval(() => {
      if (document.hidden) return;
      setNow(Date.now());
      if (busy) return;
      const c = cfgRef.current;
      if (!c.open || c.plan.interval == null || c.blocked) { n = null; setLeft(null); return; }
      if (n == null) n = Math.max(c.plan.interval, backoff.current);
      n -= 1;
      if (n <= 0) {
        busy = true;
        const series = Date.now() - lastSeries.current > 15 * 60e3 ? fetchIntra() : null;
        Promise.allSettled([fetchLive(), series]).finally(() => {
          busy = false;
          n = Math.max(cfgRef.current.plan.interval || 60, backoff.current);
          setLeft(n);
        });
      } else setLeft(n);
    }, 1000);
    const vis = () => { if (!document.hidden && cfgRef.current.open) n = 1; };
    document.addEventListener('visibilitychange', vis);
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', vis); };
  }, [paused]);

  const toggleWake = async () => {
    try {
      if (lock.current) { await lock.current.release(); lock.current = null; setWake(false); return; }
      if (!('wakeLock' in navigator)) return;
      lock.current = await navigator.wakeLock.request('screen'); setWake(true);
      lock.current.addEventListener('release', () => { lock.current = null; setWake(false); });
    } catch (e) { setWake(false); }
  };
  useEffect(() => {
    const f = () => { if (!document.hidden && wake && !lock.current) toggleWake(); };
    document.addEventListener('visibilitychange', f);
    return () => document.removeEventListener('visibilitychange', f);
  }, [wake]);

  const openSettings = () => {
    const d = document.getElementById('ajustes');
    if (d) { d.open = true; setTimeout(() => { const i = document.getElementById('tk'); if (i) { i.scrollIntoView({ block: 'center' }); i.focus(); } }, 50); }
  };

  const com = latest.com, tur = latest.tur;
  const sp = +toNum(cfg.spread) || 0, io = +toNum(cfg.iof) || 0, adj = +cfg.adj || 0;
  const base = com ? com.ask * (1 + adj / 100) : null;
  const total = base != null ? base * (1 + io / 100) * (1 + sp / 100) : null;
  const fees = total != null ? total - base : null;
  const calibrate = () => { const v = toNum(cal); if (com && v > 1) { setC('adj', +((v / com.ask - 1) * 100).toFixed(4)); setCal(''); } };
  const staleOf = (q) => !!q && mkt.open && now - q.ts > 5 * 60e3;
  const lineOf = (pts, q) => (q ? addPts(pts.filter((p) => p.t <= q.ts), [{ t: q.ts, v: q.ask }]) : pts);
  const lineCom = useMemo(() => lineOf(intra.com, latest.com), [intra.com, latest.com]);
  const lineTur = useMemo(() => lineOf(intra.tur, latest.tur), [intra.tur, latest.tur]);
  const isLive = !paused && st.s === 'ok' && mkt.open && !blocked && plan.interval != null;

  const opts = [{ n: 'Comercial', k: 'c', v: com && com.ask }, { n: 'Turismo', k: 't', v: tur && tur.ask }, { n: 'Nomad, com taxas', k: 'n', v: total }];
  const maxV = Math.max(...opts.map((o) => (o.v || 0) * usd), 1);

  let status;
  if (paused) status = 'Leituras pausadas.';
  else if (blocked) status = `API bloqueada até ${hm(blockedUntil)}.`;
  else if (st.s === 'err') status = 'A API não respondeu.';
  else if (!mkt.open) status = mkt.text;
  else if (plan.interval == null) status = 'Cota do mês no fim. Leituras automáticas paradas.';
  else status = left != null ? `Ao vivo. Próxima leitura em ${left} s.` : 'Ao vivo.';
  const dotCls = paused ? '' : blocked || st.s === 'err' ? 'err' : isLive ? 'on' : '';

  return (
    <div className="wrap">
      <header className="top">
        <p className="mark serif">Dólar hoje</p>
        <div className="state" aria-live="polite">
          <span><i className={'dot ' + dotCls} /><b>{status}</b></span>
          <span>Cota da API: {int(usage.n)} de {int(limit)} neste mês{plan.interval != null && mkt.open && !paused ? `, uma leitura a cada ${plan.interval} s` : ''}.</span>
        </div>
        <div className="tools">
          <button className={'btn' + (paused ? ' on' : '')} onClick={() => setPaused((p) => !p)}>{paused ? 'Retomar' : 'Pausar'}</button>
          <button className={'btn' + (wake ? ' on' : '')} onClick={toggleWake}>{wake ? 'Tela sempre ligada' : 'Manter tela ligada'}</button>
          <div className="seg" role="group" aria-label="Tema">
            {THEMES.map((t) => <button key={t.k} className={'btn' + (theme === t.k ? ' on' : '')} aria-pressed={theme === t.k} onClick={() => setTheme(t.k)}>{t.l}</button>)}
          </div>
        </div>
      </header>

      <main>
        {st.s === 'err' && <div className="notice err" role="alert"><p>{st.msg}</p></div>}
        {plan.interval == null && plan.reason === 'quota' && (
          <div className="notice err" role="alert">
            <p>A cota de {int(limit)} requisições deste mês está no fim, e as leituras automáticas pararam para a API não bloquear o painel. Elas voltam no dia 1º. Se você assinou um plano maior, aumente o limite em Ajustes.</p>
            <button className="btn" onClick={openSettings}>Abrir ajustes</button>
          </div>
        )}
        {!cfg.token && (
          <div className="notice">
            <p>Sem chave da API, os dados vêm de um cache e podem chegar atrasados. A chave é gratuita: crie uma conta em <a href={SIGNUP} target="_blank" rel="noopener">awesomeapi.com.br</a>, copie a chave em API Keys e cole aqui.</p>
            <button className="btn" onClick={openSettings}>Colar chave</button>
          </div>
        )}

        <section className="bank" aria-label="Cotações">
          <Note tone="com" hero title="Dólar comercial" lead="vale hoje, na venda" value={com && com.ask} q={com} now={now} stale={staleOf(com)} />
          <div className="side">
            <Note tone="tur" title="Dólar turismo" lead="papel-moeda, na venda" value={tur && tur.ask} q={tur} now={now} stale={staleOf(tur)} />
            <Note tone="nom" title="Nomad" lead="estimado, com IOF e taxa" value={total} q={com} now={now} stale={false}>
              <p className="calc">Base <b>{num(base)}</b> + IOF {num(io, 1)}% + conversão {num(sp, 1)}%, taxas de <b>R$ {num(fees)}</b> por dólar.</p>
            </Note>
          </div>
        </section>

        <section className="panel">
          <div className="ph">
            <div>
              <h2>Ao longo do pregão</h2>
              <div className="legend">
                {show !== 'tur' && <span><i style={{ background: 'var(--tinta)' }} />Comercial</span>}
                {show !== 'com' && <span><i style={{ background: 'var(--ocre)' }} />Turismo</span>}
                <span><i className={'dot ' + (mkt.open ? 'on' : '')} style={{ width: 9, height: 9 }} />{mkt.text}</span>
              </div>
            </div>
            <div className="tools">
              <div className="seg small" role="group" aria-label="Cotação no gráfico">
                {SHOWS.map((r) => <button key={r.k} className={'btn' + (show === r.k ? ' on' : '')} aria-pressed={show === r.k} onClick={() => setShow(r.k)}>{r.l}</button>)}
              </div>
              <div className="seg small" role="group" aria-label="Período">
                {RANGES.map((r) => <button key={r.k} className={'btn' + (range === r.k ? ' on' : '')} aria-pressed={range === r.k} onClick={() => setRange(r.k)}>{r.l}</button>)}
              </div>
            </div>
          </div>
          <div className="sheet">
            <SessionChart height={340} live={isLive} now={now} open={oMin} close={cMin} range={range}
              empty={mkt.open ? 'Carregando as leituras do pregão…' : 'Ainda não há leituras de pregão guardadas. O gráfico começa a encher na próxima abertura.'}
              series={[{ k: 'com', name: 'Comercial', color: 'var(--tinta)', pts: lineCom }, { k: 'tur', name: 'Turismo', color: 'var(--ocre)', pts: lineTur }].filter((x) => show === 'both' || x.k === show)} />
          </div>
          <p className="meta">Só o horário de pregão, de {cfg.open} às {cfg.close}, de segunda a sexta (horário de Brasília). Noites e fins de semana ficam fora do eixo. As leituras ficam guardadas neste aparelho por 8 dias.</p>
        </section>

        <div className="two">
          <section className="panel">
            <h2>Últimos 30 dias</h2>
            <p className="sub">Venda no fechamento de cada dia.</p>
            <div className="sheet">
              <DailyChart height={240} series={daily ? [{ name: 'Comercial', color: 'var(--tinta)', pts: daily.com }, { name: 'Turismo', color: 'var(--ocre)', pts: daily.tur }] : [{ name: '', color: '', pts: [] }]} />
            </div>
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
            <p className="hint">Usa o preço de venda. Na Nomad, já inclui IOF e taxa de conversão.</p>
          </section>
        </div>

        <details id="ajustes">
          <summary>Ajustes</summary>
          <div className="cfg">
            <div>
              <label htmlFor="tk">Chave da AwesomeAPI</label>
              <input id="tk" className="inp" type="password" autoComplete="off" value={cfg.token} onChange={(e) => setC('token', e.target.value)} />
              <p className="hint">Tira o cache, e os dados chegam sem atraso. Crie a sua em <a href={SIGNUP} target="_blank" rel="noopener">awesomeapi.com.br</a> (gratuita).</p>
            </div>
            <div>
              <label htmlFor="lim">Limite de requisições por mês</label>
              <input id="lim" className="inp" type="text" inputMode="numeric" value={cfg.limit} onChange={(e) => setC('limit', e.target.value)} />
              <p className="hint">10.000 no plano gratuito. O painel espaça as leituras para a cota durar até o fim do mês. Com plano pago, coloque o limite do plano.</p>
            </div>
            <div>
              <label htmlFor="sec">Intervalo mínimo entre leituras (s)</label>
              <input id="sec" className="inp" type="number" inputMode="numeric" min="3" step="1" defaultValue={cfg.sec}
                onBlur={(e) => { const v = Math.max(3, Math.round(+e.target.value || 3)); e.target.value = v; setC('sec', v); }} />
              <p className="hint">Nunca lê mais rápido que isso, mesmo com cota sobrando.</p>
            </div>
            <div>
              <label htmlFor="sp">Taxa de conversão da Nomad (%)</label>
              <input id="sp" className="inp" type="text" inputMode="decimal" value={cfg.spread} onChange={(e) => setC('spread', e.target.value)} />
              <p className="hint">No seu app aparece 1,7%. Muda conforme o nível no Nomad Pass.</p>
            </div>
            <div>
              <label htmlFor="io">IOF na Nomad (%)</label>
              <input id="io" className="inp" type="text" inputMode="decimal" value={cfg.iof} onChange={(e) => setC('iof', e.target.value)} />
              <p className="hint">No seu app aparece como "Expenses", 3,5%.</p>
            </div>
            <div>
              <label htmlFor="cal">Calibrar o dólar-base da Nomad</label>
              <div className="row">
                <input id="cal" className="inp" type="text" inputMode="decimal" placeholder={base ? num(base) : '5,5918'} value={cal} onChange={(e) => setCal(e.target.value)} />
                <button className="btn" onClick={calibrate} disabled={!com}>Calibrar</button>
              </div>
              <p className="hint">
                Digite o valor "US dollar" que o app mostra agora. Ajuste atual: {adj > 0 ? '+' : ''}{num(adj, 2)}%.{' '}
                {adj ? <a href="#" onClick={(e) => { e.preventDefault(); setC('adj', 0); }}>Zerar</a> : null}
              </p>
            </div>
            <div>
              <label>Horário do pregão de câmbio</label>
              <div className="row">
                <input aria-label="Abertura" className="inp" type="time" value={cfg.open} onChange={(e) => e.target.value && setC('open', e.target.value)} />
                <input aria-label="Fechamento" className="inp" type="time" value={cfg.close} onChange={(e) => e.target.value && setC('close', e.target.value)} />
              </div>
              <p className="hint">Abertura e fechamento, horário de Brasília. Padrão de 09:00 às 18:30 (dólar futuro na B3).</p>
            </div>
          </div>
        </details>
      </main>

      <footer>
        Dados da <a href="https://docs.awesomeapi.com.br/api-de-moedas" target="_blank" rel="noopener">AwesomeAPI</a> (USD-BRL e USD-BRLT). O valor da Nomad é uma estimativa feita aqui com as taxas do seu app, porque a Nomad não publica cotação por API. Não é recomendação financeira.
      </footer>
    </div>
  );
}

createRoot(document.getElementById('root')).render(<App />);
