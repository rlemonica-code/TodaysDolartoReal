import { useState, useEffect } from 'react';
import { load, save } from '../lib/storage.js';

// Tema Auto/Claro/Escuro, salvo no aparelho. O CSS lê o atributo data-theme.
export function useTheme() {
  const [mode, setMode] = useState(() => load('theme', { m: 'auto' }).m);
  useEffect(() => {
    save('theme', { m: mode });
    const el = document.documentElement;
    if (mode === 'auto') el.removeAttribute('data-theme'); else el.setAttribute('data-theme', mode);
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const paint = () => {
      const dark = mode === 'dark' || (mode === 'auto' && mq.matches);
      const meta = document.querySelector('meta[name=theme-color]');
      if (meta) meta.setAttribute('content', dark ? '#0e0e0e' : '#ffffff');
    };
    paint();
    mq.addEventListener && mq.addEventListener('change', paint);
    return () => { mq.removeEventListener && mq.removeEventListener('change', paint); };
  }, [mode]);
  return [mode, setMode];
}
