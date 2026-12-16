// AwesomeAPI: endereços, leitura e normalização (ADR-001).
export const API = 'https://economia.awesomeapi.com.br/json';
export const SIGNUP = 'https://awesomeapi.com.br/auth/signup';

export class ApiError extends Error { constructor(msg, status) { super(msg); this.status = status; } }

export function withToken(url, token) {
  const t = (token || '').trim();
  if (!t) return url;
  return url + (url.includes('?') ? '&' : '?') + 'token=' + encodeURIComponent(t);
}

export async function getJSON(url) {
  const c = new AbortController();
  const t = setTimeout(() => c.abort(), 8000);
  try {
    const r = await fetch(url, { signal: c.signal, cache: 'no-store' });
    if (!r.ok) throw new ApiError('A AwesomeAPI respondeu ' + r.status, r.status);
    return await r.json();
  } finally { clearTimeout(t); }
}

export const parse = (o) => ({ bid: +o.bid, ask: +o.ask, high: +o.high, low: +o.low, pct: +o.pctChange, vari: +o.varBid, ts: +o.timestamp * 1000, src: 'awesome' });

export const addPts = (a, b) => {
  const m = new Map(a.map((p) => [p.t, p]));
  for (const p of b) if (isFinite(p.t) && isFinite(p.v) && p.v > 0) m.set(p.t, p);
  const out = [...m.values()].sort((x, y) => x.t - y.t);
  return out.length > 8000 ? out.slice(-8000) : out;
};
