// ADR-002: cota mensal da API e intervalo de leitura adaptativo.
import { spTime } from './session.jsx';

export const monthKey = (t) => spTime(t).day.slice(0, 7);

// Segundos de pregão (seg–sex, abertura–fechamento, horário de Brasília) daqui até o fim do mês.
export function marketSecondsLeft(now, open, close) {
  const s = spTime(now);
  const [Y, M] = s.day.split('-').map(Number);
  const last = new Date(Date.UTC(Y, M, 0)).getUTCDate();
  const d0 = +s.day.slice(8, 10);
  let sec = 0, sessions = 0;
  for (let d = d0; d <= last; d++) {
    const wd = new Date(Date.UTC(Y, M - 1, d, 15)).getUTCDay(); // 15h UTC = meio-dia em Brasília
    if (wd === 0 || wd === 6) continue;
    const mins = d === d0 ? Math.max(0, close - Math.max(s.min, open)) : close - open;
    if (mins > 0) { sec += mins * 60; sessions += 1; }
  }
  return { sec, sessions };
}

// Intervalo (s) entre leituras do `last` para a cota durar até o fim do mês.
// null = cota insuficiente: parar as leituras automáticas.
export function planInterval({ now, open, close, used, limit, minSec, reserve = 0.05 }) {
  const { sec, sessions } = marketSecondsLeft(now, open, close);
  const planned = Math.ceil(sec / 900) * 2 + sessions * 2; // série a cada 15 min + histórico diário
  const budget = Math.floor(limit * (1 - reserve)) - used - planned;
  if (sec <= 0) return { interval: null, budget, sec, planned, reason: 'closed' };
  if (budget <= 0) return { interval: null, budget, sec, planned, reason: 'quota' };
  const iv = Math.min(600, Math.max(minSec, sec / budget));
  return { interval: Math.round(iv), budget, sec, planned, reason: 'ok' };
}
