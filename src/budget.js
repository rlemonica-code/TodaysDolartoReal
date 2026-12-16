// ADR-002 (revisto pelo ADR-005): cota mensal e intervalo de leitura no pregão.
import { spTime, isTradingDay, noonOf } from './lib/time.js';
import { EDGE, EDGE_EVERY, NIGHT_EVERY } from './lib/schedule.js';

export const monthKey = (t) => spTime(t).day.slice(0, 7);

// Segundos de pregão (dias úteis sem feriado da B3) daqui até o fim do mês.
export function marketSecondsLeft(now, open, close) {
  const s = spTime(now);
  const [Y, M] = s.day.split('-').map(Number);
  const last = new Date(Date.UTC(Y, M, 0)).getUTCDate();
  const d0 = +s.day.slice(8, 10);
  let sec = 0, sessions = 0, days = 0;
  for (let d = d0; d <= last; d++) {
    const sp = spTime(noonOf(s.day, d - d0));
    if (!isTradingDay(sp)) continue;
    days += 1;
    const mins = d === d0 ? Math.max(0, close - Math.max(s.min, open)) : close - open;
    if (mins > 0) { sec += mins * 60; sessions += 1; }
  }
  return { sec, sessions, days };
}

// Intervalo (s) do pregão para a cota durar até o fim do mês, já reservando as leituras
// fora do pregão (pré/pós a cada 5 min, noite a cada 30 min), a série e o histórico.
export function planInterval({ now, open, close, used, limit, minSec, reserve = 0.05 }) {
  const { sec, sessions, days } = marketSecondsLeft(now, open, close);
  const edgePerDay = Math.ceil((2 * EDGE * 60) / EDGE_EVERY);
  const nightPerDay = Math.ceil(((1440 - (close - open) - 2 * EDGE) * 60) / NIGHT_EVERY);
  const planned = Math.ceil(sec / 900) * 2 + sessions * 2 + days * (edgePerDay + nightPerDay + 5);
  const budget = Math.floor(limit * (1 - reserve)) - used - planned;
  if (sec <= 0) return { interval: null, budget, sec, planned, reason: 'closed' };
  if (budget <= 0) return { interval: null, budget, sec, planned, reason: 'quota' };
  const iv = Math.min(600, Math.max(minSec, sec / budget));
  return { interval: Math.round(iv), budget, sec, planned, reason: 'ok' };
}
