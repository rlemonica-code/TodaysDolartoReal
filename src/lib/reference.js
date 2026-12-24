// ADR-009: a variação do dia tem uma referência só — o fechamento oficial do pregão anterior,
// lido da série diária da UOL. Antes (ADR-008) ele era deduzido de "bid − variação" do resumo,
// que oscila alguns décimos de milésimo durante o dia (22/12/2026: 5,6549 deduzido, 5,6554 oficial).
import { dayOf } from './format.js';

const MAX_AGE = 8 * 864e5; // fechamento mais velho que isso não serve (cobre feriado emendado)

// Série diária (já no formato parseUol) -> [{ day, v }] em ordem, só os últimos `keep` pregões.
export function closesFromUol(list, keep = 15) {
  return (list || []).filter((q) => q && q.bid > 0 && isFinite(q.ts))
    .map((q) => ({ day: dayOf(q.ts), v: q.bid, ts: q.ts }))
    .sort((a, b) => a.ts - b.ts).slice(-keep);
}

// Último fechamento anterior ao dia da cotação.
export function closeBefore(closes, ts) {
  const day = dayOf(ts);
  const c = (closes || []).filter((x) => x.day < day).pop();
  return c && ts - c.ts <= MAX_AGE ? c : null;
}

// Recalcula a variação da cotação contra o fechamento oficial; sem ele, fica a variação da fonte.
export function applyRef(q, closes) {
  if (!q || !(q.bid > 0) || !isFinite(q.ts)) return q;
  const c = closeBefore(closes, q.ts);
  if (!c) return q;
  const vari = q.bid - c.v;
  return { ...q, vari, pct: (vari / c.v) * 100, ref: c.v, refDay: c.day };
}
