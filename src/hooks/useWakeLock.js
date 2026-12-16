import { useState, useEffect, useRef } from 'react';

// "Manter tela ligada": pede ao iPad para não apagar a tela e repete ao voltar para a aba.
export function useWakeLock() {
  const [on, setOn] = useState(false);
  const lock = useRef(null);
  const toggle = async () => {
    try {
      if (lock.current) { await lock.current.release(); lock.current = null; setOn(false); return; }
      if (!('wakeLock' in navigator)) return;
      lock.current = await navigator.wakeLock.request('screen'); setOn(true);
      lock.current.addEventListener('release', () => { lock.current = null; setOn(false); });
    } catch (e) { setOn(false); }
  };
  useEffect(() => {
    const f = () => { if (!document.hidden && on && !lock.current) toggle(); };
    document.addEventListener('visibilitychange', f);
    return () => document.removeEventListener('visibilitychange', f);
  }, [on]);
  return [on, toggle];
}
