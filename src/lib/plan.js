// ADR-010: quadro "Hora de comprar?". Traduz as faixas de preço do usuário num veredito e num valor sugerido.
// As faixas são regras dele (editáveis), não previsão. A cotação usada é a venda do comercial.
import { toNum } from './format.js';

export const PLAN_DEFAULTS = { low: '5,55', mid: '5,75', high: '5,90', total: '', bought: '', need: '' };

// Valor em dólares: "3.000" é três mil (o ponto separa milhar), não 3,000 como numa cotação.
export const amount = (v) => { const t = String(v ?? '').trim(); return Math.max(0, (/^\d{1,3}(\.\d{3})+$/.test(t) ? +t.replace(/\./g, '') : toNum(t)) || 0); };

export function bands(cfg) {
  const low = toNum(cfg.low), mid = toNum(cfg.mid), high = toNum(cfg.high);
  return low > 0 && low < mid && mid <= high ? { low, mid, high } : null;
}

// oportuna: abaixo de low · media: de low a mid · alta: entre mid e high · estresse: acima de high
export function zoneOf(price, b) {
  if (!b || !(price > 0)) return null;
  return price < b.low ? 'oportuna' : price <= b.mid ? 'media' : price <= b.high ? 'alta' : 'estresse';
}

export const VERDICT = {
  oportuna: { title: 'Momento oportuno', text: 'Zona de compra. Dá para antecipar uma fatia maior: 40% a 50% do planejado.' },
  media: { title: 'Na média', text: 'Zona neutra. Faça a compra do mês, sem pressa, e não fique 100% descoberto.' },
  alta: { title: 'Na média, mais para caro', text: 'Acima da zona neutra. Só a compra do mês, sem adiantar nada.' },
  estresse: { title: 'Não comprar agora', text: 'Zona de estresse. Só o estritamente necessário; espere o preço corrigir.' },
};

// Compras mensais que ainda faltam: do mês atual (nunca antes de jan/2027) ao mês em que precisa, no máximo 8.
export function installments(need, now) {
  const m = /^(\d{4})-(\d{2})$/.exec(need || '');
  if (!m) return null;
  const [y, mo] = new Date(now).toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' }).split('-').map(Number);
  const start = Math.max(y * 12 + mo, 2027 * 12 + 1), left = +m[1] * 12 + +m[2] - start + 1;
  return left < 1 ? 0 : Math.min(8, left);
}

// Quanto comprar, em US$. Nunca passa do que falta.
export function suggestion(zone, cfg, now) {
  const total = amount(cfg.total), bought = amount(cfg.bought);
  if (!total || !zone) return null;
  const left = Math.max(0, total - bought), n = installments(cfg.need, now);
  const base = { total, bought, left, n };
  if (!left) return { ...base, done: true };
  if (zone === 'estresse') return { ...base, wait: true };
  if (zone === 'oportuna') return { ...base, from: Math.min(left, total * 0.4), to: Math.min(left, total * 0.5) };
  if (n == null) return { ...base, needMonth: true };
  const v = left / Math.max(1, n);
  return { ...base, from: v, to: v };
}

// Decisões do Fed em 2027 (segundo dia da reunião; federalreserve.gov, lido em 26/12/2026).
export const FED = ['2027-01-27', '2027-03-17', '2027-04-28', '2027-06-09', '2027-07-28', '2027-09-15', '2027-10-27', '2027-11-17'];
export function nextFed(day) {
  const d = FED.find((x) => x >= day);
  return d ? { day: d, days: Math.round((Date.parse(d) - Date.parse(day)) / 864e5) } : null;
}
