// ADR-006: UOL como fonte reserva. A UOL serve os dados em JSONP (um <script>), que funciona
// de qualquer site sem CORS e não gasta a cota da AwesomeAPI. API não documentada: pode mudar.
export const UOL = 'https://api.cotacoes.uol.com';
const FIELDS = 'bidvalue,askvalue,maxbid,minbid,variationbid,variationpercentbid,date';
let seq = 0;

export function jsonp(url, timeout = 8000) {
  return new Promise((resolve, reject) => {
    const cb = `__uol${Date.now().toString(36)}${seq++}`;
    const s = document.createElement('script');
    const done = (fn, v) => {
      clearTimeout(t);
      try { delete window[cb]; } catch (e) { window[cb] = undefined; }
      s.remove();
      fn(v);
    };
    const t = setTimeout(() => done(reject, new Error('A UOL não respondeu')), timeout);
    window[cb] = (data) => done(resolve, data);
    s.onerror = () => done(reject, new Error('Falha ao carregar a UOL'));
    s.src = url + (url.includes('?') ? '&' : '?') + 'jsonp=' + cb;
    document.head.appendChild(s);
  });
}

// '20261216090100' (horário de Brasília) -> epoch em ms
export function uolTs(d) {
  const m = /^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})$/.exec(String(d || ''));
  return m ? Date.parse(`${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}-03:00`) : NaN;
}

// Documento da UOL no mesmo formato das cotações da AwesomeAPI (ver lib/api.js parse).
export function parseUol(o) {
  const bid = +o.bidvalue, ask = +(o.askvalue || o.bidvalue);
  return { bid, ask, high: +o.maxbid || bid, low: +o.minbid || bid, pct: +o.variationpercentbid || 0, vari: +o.variationbid || 0, ts: uolTs(o.date), src: 'uol' };
}

const docs = (j) => (j && Array.isArray(j.docs) ? j.docs : []);
const valid = (q) => isFinite(q.ts) && isFinite(q.ask) && q.ask > 0;

// Comercial: série do dia, um ponto por minuto.
export async function fetchUolCommercial() {
  return docs(await jsonp(`${UOL}/currency/intraday/list?currency=1&fields=${FIELDS}`)).map(parseUol).filter(valid);
}

// Turismo: só o resumo mais recente (a série intraday do turismo costuma vir vazia).
export async function fetchUolTourism() {
  return docs(await jsonp(`${UOL}/currency/summary?currency=3&fields=${FIELDS}`)).map(parseUol).filter(valid);
}

// Comercial: fechamento oficial de cada pregão (ADR-009). A UOL manda ~5 anos; só os campos usados.
export async function fetchUolCloses() {
  return docs(await jsonp(`${UOL}/currency/interday/list/years/?currency=1&fields=bidvalue,askvalue,date`, 15000)).map(parseUol).filter(valid);
}
