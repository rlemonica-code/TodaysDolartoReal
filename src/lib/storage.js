// localStorage com prefixo e tolerante a falhas (modo privado, cota cheia).
export const load = (k, d) => { try { const v = localStorage.getItem('dolar.' + k); return v == null ? d : { ...d, ...JSON.parse(v) }; } catch (e) { return d; } };
export const save = (k, v) => { try { localStorage.setItem('dolar.' + k, JSON.stringify(v)); } catch (e) {} };
