// Formatação em pt-BR, sempre no horário de Brasília.
export const TZ = 'America/Sao_Paulo';
export const num = (v, d = 4) => (v == null || !isFinite(v) ? '—' : v.toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d }));
export const int = (v) => Math.round(v).toLocaleString('pt-BR');
export const brl = (v) => (v == null || !isFinite(v) ? '—' : v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }));
export const hms = (t) => new Date(t).toLocaleTimeString('pt-BR', { timeZone: TZ, hour: '2-digit', minute: '2-digit', second: '2-digit' });
export const hm = (t) => new Date(t).toLocaleTimeString('pt-BR', { timeZone: TZ, hour: '2-digit', minute: '2-digit' });
export const dm = (t) => new Date(t).toLocaleDateString('pt-BR', { timeZone: TZ, day: '2-digit', month: '2-digit' });
export const dayOf = (t) => new Date(t).toLocaleDateString('en-CA', { timeZone: TZ });
export const today = () => dayOf(Date.now());
export const toNum = (s) => { s = String(s).trim(); if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.'); return +s; };
export const ageText = (ms) => (ms < 90e3 ? 'agora' : ms < 3600e3 ? `há ${Math.round(ms / 60e3)} min` : ms < 48 * 3600e3 ? `há ${Math.round(ms / 3600e3)} h` : `há ${Math.round(ms / 864e5)} dias`);
