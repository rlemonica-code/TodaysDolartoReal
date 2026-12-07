// ADR-003: alarme de queda do dólar comercial em relação ao fechamento de ontem.

// Queda do dia a partir da leitura (varBid é a variação contra o fechamento anterior).
export function dropInfo(q, threshold) {
  if (!q || !isFinite(q.vari) || !isFinite(q.bid) || !(threshold > 0)) return null;
  const drop = -q.vari; // positivo = caiu
  const level = drop > 0 ? Math.floor(drop / threshold + 1e-9) : 0;
  return { prev: q.bid - q.vari, drop, level, next: threshold * (level + 1) };
}

// Nível a avisar agora (0 = nada). Um aviso por nível por dia; só vale leitura do próprio dia.
export function levelToFire({ info, qDay, today, fired }) {
  if (!info || !qDay || qDay !== today || info.level < 1) return 0;
  const done = fired && fired.day === today ? fired.level : 0;
  return info.level > done ? info.level : 0;
}

// Bipes com Web Audio. No iPad o áudio só toca depois de unlock() num toque do usuário.
export function makeBeeper() {
  let ctx = null;
  return {
    unlock() {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!ctx && AC) ctx = new AC();
        if (ctx && ctx.state === 'suspended') ctx.resume();
      } catch (e) {}
    },
    beep() {
      if (!ctx) return false;
      try {
        const t0 = ctx.currentTime + 0.02;
        [0, 0.28, 0.56].forEach((d, i) => {
          const o = ctx.createOscillator(), g = ctx.createGain();
          o.type = 'sine';
          o.frequency.value = i === 2 ? 1175 : 880;
          g.gain.setValueAtTime(0.0001, t0 + d);
          g.gain.exponentialRampToValueAtTime(0.45, t0 + d + 0.02);
          g.gain.exponentialRampToValueAtTime(0.0001, t0 + d + 0.22);
          o.connect(g); g.connect(ctx.destination);
          o.start(t0 + d); o.stop(t0 + d + 0.25);
        });
        return true;
      } catch (e) { return false; }
    },
  };
}
