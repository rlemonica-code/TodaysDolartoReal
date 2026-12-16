// ADR-005: quando o painel lê. O câmbio (forex) muda quase o dia todo nos dias úteis;
// o pregão da B3 (padrão 09:00–18:30) concentra o movimento. Fora dele, leituras mais espaçadas.
import { spTime, clock, isWeekday, isTradingDay, HOLIDAYS, noonOf } from './time.js';

export const EDGE = 60;        // pré-abertura e pós-fechamento, em minutos
export const EDGE_EVERY = 300; // 5 min
export const NIGHT_EVERY = 1800; // 30 min
const FX_WEEKEND_START = 19 * 60 + 30; // sexta 19:30
const FX_WEEKEND_END = 21 * 60;        // domingo 21:00

function nextOpenText(s, open) {
  if (isTradingDay(s) && s.min < open) return `hoje às ${clock(open)}`;
  for (let k = 1; k <= 7; k++) {
    const d = spTime(noonOf(s.day, k));
    if (isTradingDay(d)) return `${k === 1 ? 'amanhã' : d.wd === 'seg' ? 'segunda' : d.wd + ' ' + d.dm} às ${clock(open)}`;
  }
  return `às ${clock(open)}`;
}

// Fase do momento: session (pregão), pre, after, night, holiday, weekend.
// `every` = intervalo fixo em s (null = segue a cota, ADR-002); `live` = mercado mexendo.
export function phaseAt(now, open, close) {
  const s = spTime(now);
  const nxt = () => nextOpenText(s, open);
  const fxWeekend = s.wd === 'sáb' || (s.wd === 'sex' && s.min >= FX_WEEKEND_START) || (s.wd === 'dom' && s.min < FX_WEEKEND_END);
  if (fxWeekend) return { k: 'weekend', every: null, live: false, text: `Fim de semana: o câmbio está parado. Pregão abre ${nxt()}.` };
  if (s.wd === 'dom') return { k: 'night', every: NIGHT_EVERY, live: true, text: `Câmbio internacional reabrindo. Leitura a cada 30 min. Pregão abre ${nxt()}.` };
  if (HOLIDAYS.has(s.day)) return { k: 'holiday', every: NIGHT_EVERY, live: true, text: `Feriado na B3, sem pregão hoje. Leitura a cada 30 min. Pregão abre ${nxt()}.` };
  if (s.min >= open && s.min <= close) return { k: 'session', every: null, live: true, text: `Pregão aberto até ${clock(close)}` };
  if (s.min >= open - EDGE && s.min < open) return { k: 'pre', every: EDGE_EVERY, live: true, text: `Pré-abertura: leitura a cada 5 min. Pregão abre às ${clock(open)}.` };
  if (s.min > close && s.min <= close + EDGE) return { k: 'after', every: EDGE_EVERY, live: true, text: `Pregão encerrado às ${clock(close)}. Leitura a cada 5 min até ${clock(close + EDGE)}.` };
  return { k: 'night', every: NIGHT_EVERY, live: true, text: `Fora do pregão: leitura a cada 30 min. Pregão abre ${nxt()}.` };
}

// Último pregão já encerrado há pelo menos `grace` min (ADR-004), pulando fins de semana e feriados.
export function lastClosedSession(now, open, close, grace = 2) {
  const s = spTime(now);
  if (isTradingDay(s) && s.min >= close + grace) return s.day;
  for (let k = 1; k <= 10; k++) {
    const d = spTime(noonOf(s.day, -k));
    if (isTradingDay(d)) return d.day;
  }
  return null;
}
