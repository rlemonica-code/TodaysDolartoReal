import { refFromUol, applyRef } from '../src/lib/reference.js';
let ok = 0, n = 0; const check = (m, c, x = '') => { n++; ok += !!c; console.log(c ? 'OK ' : 'FALHA', m, x); };
const ts = (s) => Date.parse(s + '-03:00');
// Dados reais de 22/12/2026 11:49 (UOL resumo) e 10:27 (AwesomeAPI)
const uol = { bid: 5.6461, ask: 5.6472, vari: -0.0088, pct: -0.16, ts: ts('2026-12-22T11:49:00') };
const awe = { bid: 5.6609, ask: 5.6629, vari: 0.019, pct: 0.336765, ts: ts('2026-12-22T10:27:16') };
const ref = refFromUol(uol, '2026-12-22');
check('fechamento anterior = 5,6549', Math.abs(ref.v - 5.6549) < 1e-9, ref.v);
const a = applyRef(awe, ref);
check('AwesomeAPI das 10:27 passa a +0,11% contra o fechamento', Math.abs(a.pct - 0.1061) < 0.001, a.pct.toFixed(4));
const u = applyRef(uol, ref);
check('UOL das 11:49 mostra queda', u.pct < 0 && Math.abs(u.pct + 0.1556) < 0.001, u.pct.toFixed(4));
check('variação em reais da UOL fica igual', Math.abs(u.vari + 0.0088) < 1e-9, u.vari);
// Resumo de ontem (antes do pregão de hoje): o bid de ontem é o fechamento
const ontem = { bid: 5.6554, vari: 0.01, ts: ts('2026-12-21T18:30:00') };
check('resumo de ontem vira referência de hoje', refFromUol(ontem, '2026-12-22').v === 5.6554);
check('referência de outro dia não se aplica', applyRef({ ...awe, ts: ts('2026-12-23T09:10:00') }, ref).pct === awe.pct);
check('sem referência, nada muda', applyRef(awe, null) === awe);
check('resumo do futuro é recusado', refFromUol({ ...uol, ts: ts('2026-12-23T09:00:00') }, '2026-12-22') === null);
console.log(`${ok}/${n}`); if (ok !== n) process.exit(1);
