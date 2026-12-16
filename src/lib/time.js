// Horário de Brasília e calendário de pregões da B3.
import { TZ } from './format.js';

const WD = { Mon: 'seg', Tue: 'ter', Wed: 'qua', Thu: 'qui', Fri: 'sex', Sat: 'sáb', Sun: 'dom' };
const FMT = new Intl.DateTimeFormat('en-US', {
  timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', weekday: 'short', hourCycle: 'h23',
});
const cache = new Map();

// { day: 'AAAA-MM-DD', dm: 'DD/MM', wd: 'seg'…, min: minutos desde 00:00 (com fração) }
export function spTime(t) {
  const k = Math.floor(t / 1000);
  let r = cache.get(k);
  if (r) return r;
  const o = {};
  for (const p of FMT.formatToParts(new Date(t))) o[p.type] = p.value;
  r = { day: `${o.year}-${o.month}-${o.day}`, dm: `${o.day}/${o.month}`, wd: WD[o.weekday] || '', min: +o.hour * 60 + +o.minute + +o.second / 60 };
  if (cache.size > 20000) cache.clear();
  cache.set(k, r);
  return r;
}

export const toMin = (s, d) => { const m = /^(\d{1,2}):(\d{2})$/.exec(String(s || '')); return m ? +m[1] * 60 + +m[2] : d; };
export const clock = (m) => { const h = Math.floor(m / 60), mm = Math.floor(m % 60); return `${String(h).padStart(2, '0')}:${String(mm).padStart(2, '0')}`; };
export const isWeekday = (wd) => wd !== 'sáb' && wd !== 'dom';

// Dias sem pregão na B3 (fonte: calendário B3 / imprensa, dez/2026). Atualizar a cada ano.
export const HOLIDAYS = new Set(['2026-12-24', '2026-12-25', '2026-12-31', '2027-01-01']);
export const isTradingDay = (s) => isWeekday(s.wd) && !HOLIDAYS.has(s.day);

// Meio-dia (Brasília) de um dia 'AAAA-MM-DD' deslocado k dias.
export const noonOf = (day, k = 0) => Date.parse(day + 'T12:00:00-03:00') + k * 864e5;
