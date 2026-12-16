import { planInterval, marketSecondsLeft, monthKey } from '/tmp/budget.bundle.mjs';
const T = (iso) => Date.parse(iso);
const open = 540, close = 1110;
let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } else console.log('ok  ', m); };
// seg 07/12/2026 11:30 BRT = 14:30Z
const now = T('2026-12-07T14:30:00Z');
const m = marketSecondsLeft(now, open, close);
// hoje: 11:30->18:30 = 420 min; dias úteis restantes 8..31 de dez: 8,9,10,11,14..18,21..25,28..31 = 4+5+5+4 = 18 dias * 570 min
ok(m.sec === (420 + 18 * 570) * 60, 'segundos de pregão até o fim de dezembro: ' + m.sec);
ok(m.sessions === 19, 'pregões restantes: ' + m.sessions);
const free = planInterval({ now, open, close, used: 0, limit: 10000, minSec: 3 });
ok(free.interval >= 60 && free.interval <= 90, 'cota grátis 10k: ~1 leitura por minuto e pouco: ' + free.interval + ' s');
const paid = planInterval({ now, open, close, used: 0, limit: 1000000, minSec: 3 });
ok(paid.interval === 3, 'plano pago 1M: intervalo mínimo 3 s: ' + paid.interval);
const spent = planInterval({ now, open, close, used: 9600, limit: 10000, minSec: 3 });
ok(spent.interval === null && spent.reason === 'quota', 'cota quase no fim: para de ler');
const sat = planInterval({ now: T('2026-12-12T15:00:00Z'), open, close, used: 0, limit: 10000, minSec: 3 });
ok(sat.interval > 0, 'sábado: ainda calcula para os pregões seguintes (' + sat.interval + ' s)');
const lastday = planInterval({ now: T('2026-12-31T22:00:00Z'), open, close, used: 0, limit: 10000, minSec: 3 });
ok(lastday.interval === null && lastday.reason === 'closed', 'depois do último pregão do mês: nada a ler');
ok(monthKey(T('2026-12-01T02:00:00Z')) === '2026-11', 'virada do mês usa horário de Brasília');
process.exit(fails ? 1 : 0);
