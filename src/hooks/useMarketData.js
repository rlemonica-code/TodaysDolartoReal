import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { API, getJSON, parse, addPts, withToken } from '../lib/api.js';
import { load, save } from '../lib/storage.js';
import { dm, hm, today } from '../lib/format.js';
import { phaseAt, lastClosedSession, EDGE } from '../lib/schedule.js';
import { planInterval, monthKey } from '../budget.js';
import { fetchUolCommercial, fetchUolTourism, fetchUolCloses } from '../lib/uol.js';
import { closesFromUol, applyRef } from '../lib/reference.js';

const DAY = 864e5;
const keepFrom = () => Date.now() - 8 * DAY;

/* Motor de dados do painel.
   ADR-001: fonte única (toda resposta passa por ingest; a tela lê `latest`).
   ADR-002: cota mensal. ADR-004: sincronização única no fim do dia.
   ADR-005: lê em todas as fases do dia útil, com ritmo por fase (pregão segue a cota). */
export function useMarketData({ token, open, close, limit, minSec, paused }) {
  const tokRef = useRef(token); tokRef.current = token;
  const url = (path) => withToken(`${API}${path}`, tokRef.current);

  const [latest, setLatest] = useState(() => {
    const o = load('latest', { com: null, tur: null });
    const ok = (q) => (q && isFinite(q.ask) && isFinite(q.ts) ? q : null);
    return { com: ok(o.com), tur: ok(o.tur) };
  });
  useEffect(() => save('latest', latest), [latest]);

  // ADR-009: fechamentos oficiais pela UOL (JSONP, não gasta a cota). Relidos a cada hora;
  // se a leitura falhar, tenta de novo em 5 min e vale a lista que já havia.
  const [closes, setCloses] = useState(() => { const c = load('closes', { list: [] }).list; return Array.isArray(c) ? c.filter((x) => x && x.v > 0 && x.day && isFinite(x.ts)) : []; });
  useEffect(() => {
    let next = 0;
    const get = async () => {
      if (document.hidden || Date.now() < next) return;
      next = Date.now() + 5 * 60e3;
      try { const c = closesFromUol(await fetchUolCloses()); if (c.length) { setCloses(c); save('closes', { list: c }); next = Date.now() + 60 * 60e3; } } catch (e) { /* fica a lista anterior */ }
    };
    get();
    const id = setInterval(get, 60e3);
    document.addEventListener('visibilitychange', get);
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', get); };
  }, []);
  const shown = useMemo(() => ({ ...latest, com: applyRef(latest.com, closes) }), [latest, closes]);

  const [intra, setIntra] = useState(() => {
    const o = load('intra', { com: [], tur: [] });
    const ok = (a) => (Array.isArray(a) ? a.filter((p) => p && p.t > keepFrom() && isFinite(p.v)) : []);
    return { com: ok(o.com), tur: ok(o.tur) };
  });
  useEffect(() => {
    const id = setTimeout(() => {
      const f = (a) => a.filter((p) => p.t > keepFrom()).slice(-8000).map((p) => ({ t: p.t, v: +p.v.toFixed(4) }));
      save('intra', { com: f(intra.com), tur: f(intra.tur) });
    }, 2000);
    return () => clearTimeout(id);
  }, [intra]);

  const [daily, setDaily] = useState(() => { const d = load('daily', { day: '', com: [], tur: [] }); return d.com.length ? d : null; });
  const [closeSync, setCloseSync] = useState(() => load('closesync', { day: '', at: 0 }));

  const [usage, setUsage] = useState(() => { const u = load('usage', { m: '', n: 0 }); const m = monthKey(Date.now()); return u.m === m ? u : { m, n: 0 }; });
  const spend = useCallback(() => setUsage((u) => {
    const m = monthKey(Date.now());
    const nu = u.m === m ? { m, n: u.n + 1 } : { m, n: 1 };
    save('usage', nu);
    return nu;
  }), []);

  const [st, setSt] = useState({ s: 'load', msg: '', last: 0 });
  const [blockedUntil, setBlockedUntil] = useState(0);
  const [keyBad, setKeyBad] = useState(false); // 401: a chave guardada não vale mais
  const [left, setLeft] = useState(null);
  const [now, setNow] = useState(Date.now());
  const backoff = useRef(0), lastSeries = useRef(0), syncing = useRef(false), syncRetry = useRef(0), ctx = useRef(null);

  const call = useCallback((u) => { spend(); return getJSON(u); }, []);
  const onApiError = useCallback((e) => {
    if (e && (e.status === 429 || e.status === 403 || e.status === 401)) {
      const until = Date.now() + 60 * 60e3;
      setBlockedUntil(until);
      setKeyBad(e.status === 401);
      const why = e.status === 401 ? 'a chave da API foi recusada' : 'a cota acabou ou houve pedidos demais';
      setSt((s) => ({ ...s, s: 'err', msg: `A API recusou as leituras (código ${e.status}): ${why}. Nova tentativa às ${hm(until)}.` }));
      return;
    }
    backoff.current = Math.min(300, Math.max(30, backoff.current * 2));
    const m = e && e.name === 'AbortError' ? 'A API não respondeu em 8 s.' : e instanceof TypeError ? 'Sem conexão com a API.' : (e && e.message) + '.';
    setSt((s) => ({ ...s, s: 'err', msg: `${m} Nova tentativa em ${backoff.current} s.` }));
  }, []);

  // Ponto único de entrada (ADR-001). Aceita cotações já normalizadas de qualquer fonte.
  const [awesomeTs, setAwesomeTs] = useState(() => load('awts', { t: 0 }).t);
  const ingestQ = useCallback((key, quotes) => {
    const lim = Date.now() + 2 * 60e3;
    const qs = quotes.filter((q) => q && isFinite(q.ts) && q.ts > 0 && q.ts < lim && isFinite(q.ask) && q.ask > 0);
    if (!qs.length) return;
    const best = qs.reduce((a, b) => (b.ts > a.ts ? b : a));
    setIntra((s) => ({ ...s, [key]: addPts(s[key], qs.map((q) => ({ t: q.ts, v: q.ask }))) }));
    setLatest((l) => (!l[key] || best.ts >= l[key].ts ? { ...l, [key]: best } : l));
    if (key === 'com' && best.src === 'awesome') setAwesomeTs((t) => { const n = Math.max(t, best.ts); save('awts', { t: n }); return n; });
  }, []);
  const ingest = useCallback((key, raw) => ingestQ(key, (Array.isArray(raw) ? raw : [raw]).filter(Boolean).map(parse)), []);

  // Comercial e turismo na mesma chamada: mesmo instante, mesmo cache.
  const fetchLive = useCallback(async () => {
    try {
      const j = await call(url('/last/USD-BRL,USD-BRLT'));
      if (!j || !j.USDBRL) throw new Error((j && j.message) || 'Resposta inesperada da API');
      backoff.current = 0;
      ingest('com', j.USDBRL);
      if (j.USDBRLT) ingest('tur', j.USDBRLT);
      setSt({ s: 'ok', msg: '', last: Date.now() });
    } catch (e) { onApiError(e); }
  }, []);

  const fetchSeries = useCallback(async (day) => {
    lastSeries.current = Date.now();
    const n = (tokRef.current || '').trim() ? 1500 : 100;
    const q = day ? `?start_date=${day.replace(/-/g, '')}&end_date=${day.replace(/-/g, '')}` : '';
    const r = await Promise.allSettled(['USD-BRL', 'USD-BRLT'].map((c) => call(url(`/${c}/${n}${q}`))));
    if (r[0].status === 'fulfilled') ingest('com', r[0].value); else onApiError(r[0].reason);
    if (r[1].status === 'fulfilled') ingest('tur', r[1].value);
    return r[0].status === 'fulfilled' && Array.isArray(r[0].value);
  }, []);

  const fetchDaily = useCallback(async () => {
    try {
      const [a, b] = await Promise.all(['USD-BRL', 'USD-BRLT'].map((c) => call(url(`/daily/${c}/30`))));
      const m = (arr) => {
        const seen = new Set();
        return (Array.isArray(arr) ? arr : []).map((o) => ({ t: +o.timestamp * 1000, v: +(o.ask || o.bid) })).sort((x, y) => x.t - y.t)
          .filter((p) => { const k = dm(p.t); if (seen.has(k)) return false; seen.add(k); return true; });
      };
      const d = { day: today(), com: m(a), tur: m(b) };
      setDaily(d); save('daily', d);
    } catch (e) {}
  }, []);

  // ADR-004 (revisto): uma sincronização completa depois do pós-fechamento (19:32 por padrão).
  const doCloseSync = useCallback(async (day) => {
    if (syncing.current || Date.now() < syncRetry.current) return;
    syncing.current = true;
    try {
      const [ok] = await Promise.all([fetchSeries(day), fetchLive(), fetchDaily()]);
      if (ok) { const done = { day, at: Date.now() }; setCloseSync(done); save('closesync', done); }
      else syncRetry.current = Date.now() + 5 * 60e3;
    } finally { syncing.current = false; }
  }, []);

  const phase = phaseAt(now, open, close);
  const plan = planInterval({ now, open, close, used: usage.n, limit, minSec });
  const blocked = blockedUntil > now;
  const quotaOut = plan.reason === 'quota';

  // ADR-006: a AwesomeAPI "travou"? Então a UOL entra como reserva, sem gastar a cota.
  const awAge = awesomeTs ? now - awesomeTs : Infinity;
  const staleLimit = phase.k === 'session' ? 5 * 60e3 : (phase.k === 'pre' || phase.k === 'after') ? 45 * 60e3 : Infinity;
  const fbReason = phase.k === 'weekend' ? null
    : quotaOut ? 'a cota da AwesomeAPI acabou'
    : blocked ? (keyBad ? 'a AwesomeAPI recusou a sua chave' : 'a AwesomeAPI bloqueou as leituras')
    : st.s === 'err' ? 'a AwesomeAPI não respondeu'
    : st.s === 'ok' && awAge > staleLimit ? `o último dado da AwesomeAPI tem ${Math.round(awAge / 60e3)} min`
    : null;
  const fb = !paused && !!fbReason;
  const base = quotaOut ? null : phase.k === 'session' ? plan.interval : phase.every;
  const interval = base == null ? null : fb ? Math.max(base, 600) : base;
  const closeTarget = lastClosedSession(now, open, close, EDGE + 2);
  ctx.current = { interval, blocked, closeTarget, closeDone: closeSync.day, phase: phase.k, fb };

  const [uol, setUol] = useState({ s: 'idle', last: 0, msg: '' });
  useEffect(() => {
    if (!fb) return;
    let busy = false, lastTur = 0;
    const tick = async () => {
      if (busy || document.hidden) return;
      busy = true;
      try {
        const com = await fetchUolCommercial();
        ingestQ('com', com);
        if (Date.now() - lastTur > 5 * 60e3) { lastTur = Date.now(); ingestQ('tur', await fetchUolTourism()); }
        setUol({ s: 'ok', last: Date.now(), msg: '' });
      } catch (e) { setUol((u) => ({ ...u, s: 'err', msg: e.message })); }
      finally { busy = false; }
    };
    tick();
    const id = setInterval(tick, (ctx.current.phase === 'session' ? 30 : 60) * 1000);
    return () => clearInterval(id);
  }, [fb, phase.k === 'session']);

  // Chave trocada: libera as leituras na hora, sem esperar a hora de bloqueio da chave antiga.
  const firstTok = useRef(token);
  useEffect(() => {
    if (firstTok.current === token) return;
    firstTok.current = token;
    setBlockedUntil(0); setKeyBad(false); backoff.current = 0;
    fetchLive();
  }, [token]);

  useEffect(() => {
    const needSync = lastClosedSession(Date.now(), open, close, EDGE + 2) !== closeSync.day;
    fetchLive(); // a leitura ao abrir vale sempre, inclusive fim de semana
    if (!needSync && (phaseAt(Date.now(), open, close).k === 'session' || !intra.com.length)) fetchSeries();
    if (!needSync && (!daily || daily.day !== today())) fetchDaily();
  }, []);

  useEffect(() => {
    if (paused) { setLeft(null); return; }
    let n = null, busy = false;
    const id = setInterval(() => {
      if (document.hidden) return;
      setNow(Date.now());
      if (busy) return;
      const c = ctx.current;
      if (c.closeTarget && c.closeTarget !== c.closeDone && !c.blocked) doCloseSync(c.closeTarget);
      if (c.interval == null || c.blocked) { n = null; setLeft(null); return; }
      if (n == null || n > c.interval) n = Math.max(c.interval, backoff.current);
      n -= 1;
      if (n <= 0) {
        busy = true;
        const series = (c.phase === 'session' || c.phase === 'after') && Date.now() - lastSeries.current > 15 * 60e3 ? fetchSeries() : null;
        Promise.allSettled([fetchLive(), series]).finally(() => {
          busy = false;
          n = Math.max(ctx.current.interval || 60, backoff.current);
          setLeft(n);
        });
      } else setLeft(n);
    }, 1000);
    const vis = () => { if (!document.hidden && ctx.current.interval != null) n = 1; };
    document.addEventListener('visibilitychange', vis);
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', vis); };
  }, [paused]);

  // O gráfico termina exatamente no valor dos cards (ADR-001).
  const lineOf = (pts, q) => (q ? addPts(pts.filter((p) => p.t <= q.ts), [{ t: q.ts, v: q.ask }]) : pts);
  const lines = {
    com: useMemo(() => lineOf(intra.com, latest.com), [intra.com, latest.com]),
    tur: useMemo(() => lineOf(intra.tur, latest.tur), [intra.tur, latest.tur]),
  };

  return { latest: shown, lines, daily, usage, st, blocked, blockedUntil, left, now, phase, plan, interval, quotaOut, closeSync, fb, fbReason, uol, keyBad: blocked && keyBad };
}
