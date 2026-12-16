// node tests/uol.test.mjs (depois de gerar /tmp/uol.bundle.mjs com esbuild a partir de src/lib/uol.js)
import { uolTs, parseUol } from '/tmp/uol.bundle.mjs';
let f = 0; const ok = (c, m) => { console.log(c ? 'ok  ' : 'FAIL', m); if (!c) f++; };
ok(uolTs('20261216090100') === Date.parse('2026-12-16T12:01:00Z'), 'data da UOL é horário de Brasília (09:01 BRT = 12:01 UTC)');
ok(isNaN(uolTs('')), 'data vazia vira NaN');
const q = parseUol({ bidvalue: 5.7947, askvalue: 5.7958, maxbid: 5.7953, minbid: 5.7888, variationbid: 0.0224, variationpercentbid: 0.41, date: '20261216090100' });
ok(q.ask === 5.7958 && q.bid === 5.7947 && q.high === 5.7953 && q.low === 5.7888, 'venda, compra, máxima e mínima');
ok(q.vari === 0.0224 && q.pct === 0.41 && q.src === 'uol', 'variação do dia e fonte marcada como UOL');
process.exit(f ? 1 : 0);
