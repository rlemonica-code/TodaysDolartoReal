// ADR-007: comparador de canais para comprar dólar.
// Custo por US$ 1 = base × (1 + spread) × (1 + IOF) + tarifa fixa ÷ valor.
// base: 'com' = dólar comercial (venda) ao vivo; 'tur' = dólar turismo (venda) ao vivo.
// Parâmetros pesquisados em dez/2026 (fontes em .10x/research e no relatório); o usuário pode editar.

export const PURPOSES = [
  { k: 'viagem', l: 'Gastar na viagem' },
  { k: 'investir', l: 'Investir nos EUA' },
];

// Aceita "1,7" ou "1.7" (campos editados pelo usuário vêm como texto com vírgula).
const n = (v) => { if (typeof v === 'number') return v; let t = String(v ?? '').trim(); if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.'); const x = +t; return isFinite(x) ? x : 0; };

// Spread pela faixa de valor (ex.: C6 cobra menos acima de US$ 1.000), salvo se o usuário editou.
export function spreadFor(ch, usd) {
  if (ch.custom || !ch.tiers) return n(ch.spread);
  let s = ch.tiers[0][1];
  for (const [min, v] of ch.tiers) if (usd >= min) s = v;
  return s;
}

export function costPerUsd(ch, rates, usd) {
  const base0 = ch.base === 'tur' ? rates.tur : rates.com;
  if (!(base0 > 0) || !(usd > 0)) return null;
  const base = base0 * (1 + n(ch.baseAdj) / 100);
  const spread = spreadFor(ch, usd) / 100, iof = n(ch.iof) / 100;
  const fixedBrl = n(ch.fixedBrl) + n(ch.fixedUsd) * base * (1 + spread);
  const unit = base * (1 + spread) * (1 + iof) + fixedBrl / usd;
  return { unit, total: unit * usd, base, spread: spread * 100, iof: iof * 100, fixedBrl };
}

// Ranking do mais barato ao mais caro para uma finalidade.
export function rank(channels, rates, usd, purpose) {
  const rows = channels
    .filter((c) => c.purposes.includes(purpose) && c.enabled !== false)
    .map((c) => ({ ...c, cost: costPerUsd(c, rates, usd) }))
    .filter((r) => r.cost);
  rows.sort((a, b) => a.cost.unit - b.cost.unit);
  const best = rows[0] ? rows[0].cost.total : null;
  return rows.map((r, i) => ({ ...r, pos: i + 1, diff: best != null ? r.cost.total - best : 0, diffPct: best ? (r.cost.total / best - 1) * 100 : 0 }));
}

const V = 'Valor Investe, ranking de contas globais, 25/09/2026';
const VURL = 'https://valorinveste.globo.com/objetivo/gastar-bem/noticia/2026/09/25/vai-viajar-ranking-revela-as-20-melhores-contas-globais-para-usar-no-exterior.ghtml';
const CARD = 'Passageiro de Primeira, spread dos cartões, 26/05/2026';
const CURL = 'https://passageirodeprimeira.com/compras-internacionais-confira-o-spread-cobrado-pelos-bancos-no-cartao-de-credito/';
const MD = 'Melhores Destinos, comparativo, 05/2026';
const MDURL = 'https://www.melhoresdestinos.com.br/comprar-dolar-barato-comparativo-contas-globais.html';
const T = ['viagem'];
const I = ['investir'];

// Catálogo pesquisado em 16/12/2026. IOF: 3,5% para gastar (Decreto 12.499/2025, art. 15-B);
// 1,1% para remessa de investimento (inciso XXI-A). Base = dólar comercial (venda) ao vivo.
export const CATALOG = [
  { id: 'nomad', name: 'Nomad', kind: 'Conta global (o seu nível do Nomad Pass)', purposes: T, spread: 1.7, iof: 3.5, spreadLabel: 'taxa de conversão', linkCfg: true,
    source: 'https://www.nomadglobal.com/tarifas-nomad', sourceName: 'tabela de tarifas da Nomad', checked: '16/12/2026', note: 'Taxa pelo nível do Nomad Pass: 2,0% (nível 1) até 1,0% (nível 5). Usa a taxa e o IOF dos Ajustes e a calibração do dólar-base.' },
  { id: 'wise', name: 'Wise', kind: 'Conta global, saldo comum', purposes: T, spread: 0.6, iof: 3.5, uncertain: true,
    source: VURL, sourceName: V, note: 'Usa a cotação de mercado; a tarifa percentual não pôde ser conferida no site da Wise.' },
  { id: 'c6', name: 'C6 Conta Global', kind: 'Conta global; taxa cai com o valor', purposes: T, spread: 0.9, tiers: [[0, 0.9], [1000, 0.85], [5000, 0.75]], iof: 3.5,
    source: 'https://www.c6bank.com.br/conta-internacional-c6-conta-global/', sourceName: 'página do C6', checked: '16/12/2026', note: '0,90% até US$ 999,99; 0,85% até US$ 4.999,99; 0,75% acima. Pode haver tarifa de abertura de US$ 10.' },
  { id: 'santander', name: 'Santander Select Global', kind: 'Conta global', purposes: T, spread: 0.8, iof: 3.5, uncertain: true, source: VURL, sourceName: V },
  { id: 'inter', name: 'Inter Global Account', kind: 'Conta global', purposes: T, spread: 0.99, iof: 3.5, uncertain: true, source: VURL, sourceName: V },
  { id: 'picpay', name: 'PicPay Conta Global', kind: 'Conta global', purposes: T, spread: 1.0, iof: 3.5, uncertain: true, source: VURL, sourceName: V },
  { id: 'xp', name: 'XP Conta Global', kind: 'Conta global', purposes: T, spread: 2.25, iof: 3.5, uncertain: true, source: VURL, sourceName: V },
  { id: 'avenue-cc', name: 'Avenue (conta para gastar)', kind: 'Conta corrente em dólar com cartão', purposes: T, spread: 1.95, iof: 3.5,
    source: 'https://avenue.us/cambio/', sourceName: 'tabela de câmbio da Avenue', checked: '16/12/2026', note: 'Spread D+1 de 1,95% no começo, caindo até 0,50% com mais dinheiro investido e mais volume convertido. Ajuste para a sua faixa.' },
  { id: 'cash', name: 'Dólar em espécie', kind: 'Casa de câmbio, melhor preço pesquisado', purposes: T, spread: 2.7, iof: 3.5, spreadLabel: 'margem da casa', uncertain: true,
    source: MDURL, sourceName: MD, note: 'O "dólar turismo" divulgado não inclui o IOF; aqui ele entra. Margem estimada a partir do melhor preço de São Paulo (o card de turismo usa a média divulgada, que costuma ser mais alta). Taxa de entrega não incluída.' },
  { id: 'card-mp', name: 'Cartão de crédito Mercado Pago', kind: 'Cartão de crédito no exterior, spread zero', purposes: T, spread: 0, iof: 3.5, uncertain: true, source: CURL, sourceName: CARD,
    note: 'Cartões usam a cotação do emissor no dia da compra (Circular BCB 3.918).' },
  { id: 'card-nu', name: 'Cartão de crédito Nubank', kind: 'Cartão de crédito no exterior', purposes: T, spread: 4, iof: 3.5, uncertain: true, source: CURL, sourceName: CARD, note: 'Ultravioleta: 3,5% de spread.' },
  { id: 'card-itau', name: 'Cartão de crédito Itaú', kind: 'Cartão de crédito no exterior', purposes: T, spread: 5.5, iof: 3.5, uncertain: true, source: CURL, sourceName: CARD },
  { id: 'card-santander', name: 'Cartão de crédito Santander', kind: 'Cartão de crédito no exterior', purposes: T, spread: 6, iof: 3.5, uncertain: true, source: CURL, sourceName: CARD },
  { id: 'prepaid', name: 'Cartão pré-pago de casa de câmbio', kind: 'Pré-pago de viagem', purposes: T, spread: 4.5, iof: 3.5, uncertain: true, source: MDURL, sourceName: MD, note: 'IOF cobrado uma vez, na recarga.' },

  { id: 'nomad-inv', name: 'Nomad Conta Investimento', kind: 'Remessa para investir', purposes: I, spread: 1.7, iof: 1.1, spreadLabel: 'taxa de conversão', linkCfg: true,
    source: 'https://www.nomadglobal.com/tarifas-nomad', sourceName: 'tabela de tarifas da Nomad', checked: '16/12/2026', note: 'Mesma taxa do seu nível; IOF de 1,1% porque é investimento. O saldo não tem cartão.' },
  { id: 'avenue-inv', name: 'Avenue (investimento)', kind: 'Corretora nos EUA', purposes: I, spread: 1.95, iof: 1.1,
    source: 'https://avenue.us/cambio/', sourceName: 'tabela de câmbio da Avenue', checked: '16/12/2026', note: 'Spread D+1 de 1,95% a 0,50% conforme custódia e volume. Mínimo de R$ 200.' },
  { id: 'remessa', name: 'Remessa Online → sua corretora', kind: 'Remessa para conta própria de investimento', purposes: I, spread: 1.4, tiers: [[0, 1.4]], iof: 1.1, fixedBrl: 5.9,
    source: 'https://www.remessaonline.com.br/corretoras-investimentos-internacionais', sourceName: 'Remessa Online', checked: '16/12/2026', note: '1,4% até R$ 10 mil (1% acima de R$ 70 mil) e tarifa SWIFT de R$ 5,90.' },
  { id: 'wise-inv', name: 'Wise com Rende+', kind: 'Saldo que rende juros (IOF de investimento)', purposes: I, spread: 0.6, iof: 1.1, uncertain: true,
    source: 'https://wise.com/br/interest/', sourceName: 'Wise Rende+', note: 'Cobra 1,1% de IOF por ser aplicação; usar esse saldo para gastar é zona cinzenta e a Receita pode mudar a regra.' },
];
