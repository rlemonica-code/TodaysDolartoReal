// ADR-008: a variação do dia tem uma referência só — o fechamento do pregão anterior, pela UOL.
// A AwesomeAPI compara com a última cotação de forex da noite anterior, que não é o fechamento:
// em 22/12/2026 ela dava +0,34% (contra 5,6419) enquanto o dólar caía 0,16% (contra 5,6554).
import { dayOf } from './format.js';

// Resumo da UOL (já no formato parseUol) -> fechamento anterior válido para `day`.
// Se o resumo é de hoje, o fechamento anterior é bid − variação; se é de um dia antes, o próprio bid.
export function refFromUol(q, day) {
  if (!q || !(q.bid > 0) || !isFinite(q.ts)) return null;
  const qd = dayOf(q.ts);
  const v = qd === day ? q.bid - (q.vari || 0) : qd < day ? q.bid : NaN;
  return v > 0 ? { v, day, src: 'uol' } : null;
}

// Recalcula a variação da cotação contra a referência, se ela vale para o dia da cotação.
export function applyRef(q, ref) {
  if (!q || !ref || !(ref.v > 0) || dayOf(q.ts) !== ref.day) return q;
  const vari = q.bid - ref.v;
  return { ...q, vari, pct: (vari / ref.v) * 100, ref: ref.v };
}
