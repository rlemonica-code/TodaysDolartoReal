import { closesFromUol, closeBefore, applyRef } from '../src/lib/reference.js';
let ok = 0, n = 0; const check = (m, c, x = '') => { n++; ok += !!c; console.log(c ? 'OK ' : 'FALHA', m, x); };
const ts = (s) => Date.parse(s + '-03:00');
// Fechamentos oficiais reais (UOL), do mais novo para o mais velho, como a API manda
const raw = [['2026-12-23', 5.6469], ['2026-12-22', 5.6541], ['2026-12-21', 5.6554], ['2026-12-18', 5.6582]].map(([d, bid]) => ({ bid, ask: bid + 0.0006, ts: ts(d + 'T00:00:00') }));
const closes = closesFromUol([...raw, { bid: 0, ask: 5.66, ts: ts('2021-12-23T00:00:00') }]);
check('ordena e descarta linha sem compra', closes.length === 4 && closes[3].v === 5.6469);
const u = applyRef({ bid: 5.6461, ts: ts('2026-12-22T11:49:00'), vari: -0.0088, pct: -0.16 }, closes);
check('22/12 compara com 21/12 (5,6554) e mostra queda', u.ref === 5.6554 && u.pct < 0, u.pct.toFixed(4));
const f = applyRef({ bid: 5.6469, ts: ts('2026-12-23T17:00:00') }, closes);
check('variação de 23/12 igual à oficial da UOL (-0,0072 / -0,13%)', Math.abs(f.vari + 0.0072) < 1e-9 && f.pct.toFixed(2) === '-0.13');
const refs = new Set([5.60, 5.64, 5.70].map((bid) => applyRef({ bid, ts: ts('2026-12-28T10:00:00') }, closes).ref));
check('a referência não se mexe com o preço', refs.size === 1 && refs.has(5.6469));
check('véspera de Natal compara com 23/12', closeBefore(closes, ts('2026-12-24T09:00:00')).day === '2026-12-23');
check('cotação de sexta vista no domingo compara com quinta', closeBefore(closes, ts('2026-12-21T09:00:00')).day === '2026-12-18');
const q = { bid: 5.6, ts: ts('2027-01-20T10:00:00'), pct: 1 };
check('lista velha demais não é usada', applyRef(q, closes) === q);
check('sem fechamentos, fica a variação da fonte', applyRef(q, []) === q && applyRef(null, closes) === null);
console.log(`${ok}/${n}`); if (ok !== n) process.exit(1);
