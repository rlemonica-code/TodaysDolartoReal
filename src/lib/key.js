// Chave da AwesomeAPI: tirar a chave do que foi colado, mascarar e testar.
import { API, withToken } from './api.js';

// Aceita a chave pura, a linha "Chave:sk_..." copiada da página da AwesomeAPI,
// um comando curl ou um endereço com ?token=. Devolve '' quando não acha nada.
export function extractKey(text) {
  const s = String(text || '').trim();
  if (!s) return '';
  const pref = s.match(/\b((?:sk|pk)_[A-Za-z0-9_-]{12,})/);
  if (pref) return pref[1];
  const q = s.match(/[?&]token=([^&\s"'<>]+)/);
  if (q && !/^<.*>$/.test(q[1])) return decodeURIComponent(q[1]);
  const h = s.match(/x-api-key:\s*([A-Za-z0-9_-]{12,})/i);
  if (h) return h[1];
  const bare = s.replace(/^(chave|key|token)\s*[:=]\s*/i, '').trim();
  return /^[A-Za-z0-9_-]{12,}$/.test(bare) ? bare : '';
}

export function maskKey(k) {
  if (!k) return '';
  return k.length <= 12 ? k.slice(0, 3) + '…' : k.slice(0, 7) + '…' + k.slice(-5);
}

// Faz uma leitura de teste (gasta 1 requisição da cota).
// ok: chave aceita · bad: a API recusou · net: não deu para testar agora.
export async function testKey(key, fetchImpl = fetch) {
  const c = new AbortController();
  const t = setTimeout(() => c.abort(), 8000);
  try {
    const r = await fetchImpl(withToken(API + '/last/USD-BRL', key), { signal: c.signal, cache: 'no-store' });
    if (r.status === 401 || r.status === 403) return { k: 'bad', status: r.status };
    if (r.status === 429) return { k: 'quota', status: r.status };
    if (!r.ok) return { k: 'net', status: r.status };
    const j = await r.json();
    return j && j.USDBRL ? { k: 'ok', ask: +j.USDBRL.ask } : { k: 'net' };
  } catch (e) {
    return { k: 'net' };
  } finally { clearTimeout(t); }
}
