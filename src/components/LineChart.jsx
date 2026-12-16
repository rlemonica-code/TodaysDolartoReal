import React, { useState, useRef } from 'react';
import { num } from '../lib/format.js';
import { useWidth } from '../hooks/useWidth.js';

/* Gráfico de linhas em SVG, desenhado na largura real do contêiner. */
export function LineChart({ series, fmtX, fmtTip, empty, height, live, now }) {
  const box = useRef(null);
  const w = useWidth(box);
  const [hov, setHov] = useState(null);
  const h = height;
  const S = series.map((s) => ({ ...s, pts: s.pts.filter((p) => isFinite(p.t) && isFinite(p.v)) }));
  const ok = w > 0 && S[0] && S[0].pts.length >= 2;
  if (!ok) {
    return <div className="fig" style={{ height: h }} ref={box}><div className="empty">{empty}</div></div>;
  }
  const narrow = w < 520;
  const L = narrow ? 46 : 58, R = narrow ? 58 : 72, T = 16, B = 30;
  const ext = live ? S.map((s) => { const p = s.pts[s.pts.length - 1]; return p && now > p.t ? { t: now, v: p.v } : null; }) : S.map(() => null);
  const all = S.flatMap((s) => s.pts).concat(ext.filter(Boolean));
  const t0 = Math.min(...all.map((p) => p.t)), t1 = Math.max(...all.map((p) => p.t));
  let v0 = Math.min(...all.map((p) => p.v)), v1 = Math.max(...all.map((p) => p.v));
  const pad = Math.max((v1 - v0) * 0.12, 0.003); v0 -= pad; v1 += pad;
  const X = (t) => L + (t1 === t0 ? 0 : (t - t0) / (t1 - t0)) * (w - L - R);
  const Y = (v) => T + (1 - (v - v0) / (v1 - v0)) * (h - T - B);
  const yt = [0, 1, 2, 3].map((i) => v0 + ((v1 - v0) * (i + 0.5)) / 4);
  const nx = narrow ? 3 : 5;
  const xt = Array.from({ length: nx }, (_, i) => t0 + ((t1 - t0) * i) / (nx - 1));
  const ends = S.map((s, i) => { const p = ext[i] || s.pts[s.pts.length - 1]; return p ? { y: Y(p.v), v: p.v, c: s.color } : null; })
    .filter(Boolean).sort((a, b) => a.y - b.y);
  for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 18) ends[i].y = ends[i - 1].y + 18;
  const path = (pts) => pts.map((q, i) => (i ? 'L' : 'M') + X(q.t).toFixed(1) + ' ' + Y(q.v).toFixed(1)).join('');

  const move = (e) => {
    const r = box.current.getBoundingClientRect();
    const x = e.clientX - r.left;
    let best = S[0].pts[0];
    for (const p of S[0].pts) if (Math.abs(X(p.t) - x) < Math.abs(X(best.t) - x)) best = p;
    const vals = S.map((s) => {
      let b = s.pts[0];
      for (const p of s.pts) if (Math.abs(p.t - best.t) < Math.abs(b.t - best.t)) b = p;
      return { v: b ? b.v : NaN, c: s.color, n: s.name };
    });
    setHov({ t: best.t, vals, x: Math.min(Math.max(X(best.t), 110), w - 110) });
  };

  return (
    <div className="fig" style={{ height: h }} ref={box} onPointerMove={move} onPointerDown={move} onPointerLeave={() => setHov(null)}>
      <svg viewBox={`0 0 ${w} ${h}`} role="img" aria-label="Gráfico de cotação">
        {yt.map((v) => (
          <g key={v}>
            <line x1={L} x2={w - R} y1={Y(v)} y2={Y(v)} stroke="var(--line)" />
            <text x={L - 8} y={Y(v) + 4} textAnchor="end" fontSize={narrow ? 11 : 12} fill="var(--mute)">{num(v, 3)}</text>
          </g>
        ))}
        {xt.map((t, i) => (
          <text key={i} x={X(t)} y={h - 9} fontSize="12" fill="var(--mute)" textAnchor={i === 0 ? 'start' : i === nx - 1 ? 'end' : 'middle'}>{fmtX(t)}</text>
        ))}
        {S.map((s, i) => s.pts.length > 1 && (
          <path key={s.name} d={path(s.pts)} fill="none" stroke={s.color} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
        ))}
        {S.map((s, i) => ext[i] && s.pts.length > 0 && (
          <path key={'e' + s.name} d={path([s.pts[s.pts.length - 1], ext[i]])} fill="none" stroke={s.color} strokeWidth="2" strokeDasharray="3 4" />
        ))}
        {live && S.map((s, i) => { const p = ext[i] || s.pts[s.pts.length - 1]; return p && (
          <g key={'d' + s.name}>
            <circle className="ring" cx={X(p.t)} cy={Y(p.v)} r="5" fill={s.color} />
            <circle cx={X(p.t)} cy={Y(p.v)} r="4.5" fill={s.color} stroke="var(--bg)" strokeWidth="2" />
          </g>); })}
        {ends.map((e, i) => (
          <text key={i} x={w - R + 10} y={e.y + 4} fontSize="13" fontWeight="700" fill={e.c}>{num(e.v, 3)}</text>
        ))}
        {hov && <line x1={X(hov.t)} x2={X(hov.t)} y1={T} y2={h - B} stroke="var(--ink)" strokeDasharray="3 3" />}
        {hov && hov.vals.map((v, i) => isFinite(v.v) && (
          <circle key={i} cx={X(hov.t)} cy={Y(v.v)} r="4.5" fill={v.c} stroke="var(--bg)" strokeWidth="2" />
        ))}
      </svg>
      {hov && (
        <div className="tip" style={{ left: hov.x }}>
          {fmtTip(hov.t)}: {hov.vals.filter((v) => isFinite(v.v)).map((v) => v.n + ' ' + num(v.v, 4)).join(', ')}
        </div>
      )}
    </div>
  );
}

