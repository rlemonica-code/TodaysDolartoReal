import React, { useState, useRef } from 'react';
import { spTime, clock, isWeekday } from '../lib/time.js';
import { EDGE } from '../lib/schedule.js';
import { num } from '../lib/format.js';
import { useWidth } from '../hooks/useWidth.js';

/* Intraday por dia útil (ADR-005). Cada dia vai da abertura (ou do 1º dado da pré-abertura)
   até o fechamento (ou o último dado do pós-fechamento, até +60 min). A madrugada e os fins de
   semana ficam fora do eixo; os dias ficam encostados, separados por uma divisória com a data. */
export function IntradayChart({ series, open, close, range, live, now, height, empty }) {
  const box = useRef(null);
  const w = useWidth(box);
  const [hov, setHov] = useState(null);
  const h = height;
  const lo0 = open - EDGE, hi0 = close + EDGE;
  const blank = (msg) => <div className="fig" style={{ height: h }} ref={box}><div className="empty">{msg}</div></div>;

  // 1. pontos de dias úteis dentro da janela ampliada
  const inWin = series.map((s) => ({
    ...s,
    pts: s.pts.filter((p) => isFinite(p.v) && isFinite(p.t)).map((p) => ({ ...p, sp: spTime(p.t) }))
      .filter((p) => isWeekday(p.sp.wd) && p.sp.min >= lo0 && p.sp.min <= hi0),
  }));
  const nowSp = spTime(now);
  const nowIn = isWeekday(nowSp.wd) && nowSp.min >= lo0 && nowSp.min <= hi0;

  // 2. dias presentes e limites de cada um
  const span = new Map();
  for (const s of inWin) for (const p of s.pts) {
    const b = span.get(p.sp.day) || { a: Infinity, b: -Infinity };
    b.a = Math.min(b.a, p.sp.min); b.b = Math.max(b.b, p.sp.min);
    span.set(p.sp.day, b);
  }
  if (live && nowIn) { const b = span.get(nowSp.day) || { a: nowSp.min, b: nowSp.min }; b.b = Math.max(b.b, nowSp.min); span.set(nowSp.day, b); }
  let days = [...span.keys()].sort();
  const nDays = range === 'd1' ? 1 : range === 'd2' ? 2 : range === 'd5' ? 5 : 0;
  if (nDays) days = days.slice(-nDays);
  const geo = new Map();
  let acc = 0;
  for (const d of days) {
    const b = span.get(d);
    const a = Math.max(lo0, Math.min(open, b.a)), z = Math.min(hi0, Math.max(close, b.b));
    geo.set(d, { off: acc, a, z }); acc += z - a;
  }
  const X0 = (sp) => { const g = geo.get(sp.day); return g.off + (sp.min - g.a); };

  const S = inWin.map((s) => ({ ...s, pts: s.pts.filter((p) => geo.has(p.sp.day)).map((p) => ({ ...p, x: X0(p.sp) })) }));
  const ext = S.map((s) => {
    const p = s.pts[s.pts.length - 1];
    if (!live || !nowIn || !p || !geo.has(nowSp.day) || p.sp.day !== nowSp.day) return null;
    const x = X0(nowSp);
    return x > p.x ? { x, v: p.v, sp: nowSp } : null;
  });
  if (!(w > 0 && S.some((s) => s.pts.length >= 2))) return blank(empty);

  // 3. domínio do eixo x (minutos de mercado)
  const allX = S.flatMap((s) => s.pts.map((p) => p.x)).concat(ext.filter(Boolean).map((e) => e.x));
  const xMax = Math.max(...allX);
  let x0 = 0, x1 = acc;
  if (range === 'm60' || range === 'm180') { x1 = xMax; x0 = Math.max(0, xMax - (range === 'm60' ? 60 : 180)); }
  const V = S.map((s) => ({ ...s, pts: s.pts.filter((p) => p.x >= x0 - 1e-9 && p.x <= x1 + 1e-9) }));
  const vals = V.flatMap((s) => s.pts.map((p) => p.v)).concat(ext.filter(Boolean).map((e) => e.v));
  if (vals.length < 2) return blank(empty);
  let v0 = Math.min(...vals), v1 = Math.max(...vals);
  const pad = Math.max((v1 - v0) * 0.12, 0.003); v0 -= pad; v1 += pad;

  const narrow = w < 520;
  const PL = narrow ? 46 : 58, PR = narrow ? 58 : 72, PT = 30, PB = 30;
  const X = (x) => PL + (x1 === x0 ? 0 : (x - x0) / (x1 - x0)) * (w - PL - PR);
  const Y = (v) => PT + (1 - (v - v0) / (v1 - v0)) * (h - PT - PB);
  const pxPerMin = (w - PL - PR) / Math.max(1, x1 - x0);

  // 4. marcas de hora (~70 px entre rótulos) e faixa de cada dia
  const step = [5, 10, 15, 30, 60, 120, 180, 240, 360].find((s) => s * pxPerMin >= 70) || 600;
  const ticks = [];
  for (const d of days) {
    const g = geo.get(d);
    for (let m = Math.ceil(g.a / step) * step; m <= g.z; m += step) {
      const x = g.off + (m - g.a);
      if (x >= x0 && x <= x1 && m > g.a + step * 0.4 && m < g.z - step * 0.4) ticks.push({ x, m });
    }
  }
  const yt = [0, 1, 2, 3].map((i) => v0 + ((v1 - v0) * (i + 0.5)) / 4);
  const dayInfo = days.map((d) => {
    const g = geo.get(d);
    const p = V.flatMap((s) => s.pts).find((q) => q.sp.day === d) || (d === nowSp.day ? { sp: nowSp } : null);
    return { d, a: Math.max(x0, g.off), b: Math.min(x1, g.off + g.z - g.a), from: g.a, to: g.z, label: p ? `${p.sp.wd} ${p.sp.dm}` : d.slice(8) + '/' + d.slice(5, 7) };
  }).filter((di) => di.b > di.a);
  const intraday = range !== 'm60' && range !== 'm180';

  const pathFor = (pts) => {
    let d = '', last = null;
    for (const q of pts) { d += (last && last.sp.day === q.sp.day ? 'L' : 'M') + X(q.x).toFixed(1) + ' ' + Y(q.v).toFixed(1); last = q; }
    return d;
  };
  const ends = V.map((s, i) => { const p = ext[i] || s.pts[s.pts.length - 1]; return p ? { y: Y(p.v), yr: Y(p.v), x: X(p.x), v: p.v, c: s.color } : null; })
    .filter(Boolean).sort((a, b) => a.y - b.y);
  for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 18) ends[i].y = ends[i - 1].y + 18;

  const move = (e) => {
    const px = e.clientX - box.current.getBoundingClientRect().left;
    const base = V.find((s) => s.pts.length) || V[0];
    let best = base.pts[0];
    for (const p of base.pts) if (Math.abs(X(p.x) - px) < Math.abs(X(best.x) - px)) best = p;
    const vs = V.map((s) => {
      let b = null;
      for (const p of s.pts) if (!b || Math.abs(p.x - best.x) < Math.abs(b.x - best.x)) b = p;
      return { v: b && Math.abs(b.x - best.x) < 10 ? b.v : NaN, c: s.color, n: s.name };
    });
    setHov({ x: best.x, sp: best.sp, vals: vs, px: Math.min(Math.max(X(best.x), 120), w - 120) });
  };

  return (
    <div className="fig" style={{ height: h }} ref={box} onPointerMove={move} onPointerDown={move} onPointerLeave={() => setHov(null)}>
      <svg viewBox={`0 0 ${w} ${h}`} role="img" aria-label="Gráfico intraday por dia útil">
        {dayInfo.map((di, k) => {
          const wpx = X(di.b) - X(di.a);
          return (
            <g key={di.d}>
              {k % 2 === 1 && <rect x={X(di.a)} y={PT - 22} width={wpx} height={h - PT - PB + 22} fill="var(--soft)" />}
              {k > 0 && <line x1={X(di.a)} x2={X(di.a)} y1={PT - 22} y2={h - PB} stroke="var(--ink)" strokeWidth="1.5" />}
              {wpx > 36 && (
                <text x={X(di.a) + 5} y={PT - 8} fontSize={wpx > 80 ? 12 : 11} fontWeight="700" fill="var(--ink)">
                  {wpx > 80 ? di.label : di.label.split(' ').pop()}
                  {wpx > 190 && intraday ? `, ${clock(di.from)} às ${clock(di.to)}` : ''}
                </text>
              )}
            </g>
          );
        })}
        {yt.map((v) => (
          <g key={v}>
            <line x1={PL} x2={w - PR} y1={Y(v)} y2={Y(v)} stroke="var(--line)" />
            <text x={PL - 8} y={Y(v) + 4} textAnchor="end" fontSize={narrow ? 11 : 12} fill="var(--mute)">{num(v, 3)}</text>
          </g>
        ))}
        {ticks.map((t) => (
          <g key={t.x}>
            <line x1={X(t.x)} x2={X(t.x)} y1={h - PB} y2={h - PB + 5} stroke="var(--mute)" />
            <text x={X(t.x)} y={h - 9} fontSize="12" fill="var(--mute)" textAnchor="middle">{step >= 60 && t.m % 60 === 0 ? `${Math.floor(t.m / 60)}h` : clock(t.m)}</text>
          </g>
        ))}
        {V.map((s) => s.pts.length > 0 && (
          <path key={s.name} d={pathFor(s.pts)} fill="none" stroke={s.color} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
        ))}
        {V.map((s, i) => ext[i] && s.pts.length > 0 && (
          <path key={'e' + s.name} d={`M${X(s.pts[s.pts.length - 1].x)} ${Y(ext[i].v)}L${X(ext[i].x)} ${Y(ext[i].v)}`} fill="none" stroke={s.color} strokeWidth="2" strokeDasharray="3 4" />
        ))}
        {V.map((s, i) => { const p = ext[i] || s.pts[s.pts.length - 1]; return p && (
          <g key={'d' + s.name}>
            {live && nowIn && <circle className="ring" cx={X(p.x)} cy={Y(p.v)} r="5" fill={s.color} />}
            <circle cx={X(p.x)} cy={Y(p.v)} r="4.5" fill={s.color} stroke="var(--bg)" strokeWidth="2" />
          </g>); })}
        {ends.map((e, i) => w - PR - e.x > 24 && (
          <line key={'pl' + i} x1={e.x + 8} x2={w - PR + 4} y1={e.yr} y2={e.y} stroke={e.c} strokeWidth="1" strokeDasharray="1 4" strokeLinecap="round" opacity="0.7" />
        ))}
        {ends.map((e, i) => (
          <text key={i} x={w - PR + 10} y={e.y + 4} fontSize="13" fontWeight="700" fill={e.c}>{num(e.v, 3)}</text>
        ))}
        {hov && <line x1={X(hov.x)} x2={X(hov.x)} y1={PT} y2={h - PB} stroke="var(--ink)" strokeDasharray="3 3" />}
        {hov && hov.vals.map((v, i) => isFinite(v.v) && (
          <circle key={i} cx={X(hov.x)} cy={Y(v.v)} r="4.5" fill={v.c} stroke="var(--bg)" strokeWidth="2" />
        ))}
      </svg>
      {hov && (
        <div className="tip" style={{ left: hov.px, top: 34 }}>
          {hov.sp.wd} {hov.sp.dm}, {clock(hov.sp.min)}: {hov.vals.filter((v) => isFinite(v.v)).map((v) => v.n + ' ' + num(v.v, 4)).join(', ')}
        </div>
      )}
    </div>
  );
}
