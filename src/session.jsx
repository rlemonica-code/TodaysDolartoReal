import React, { useState, useEffect, useRef } from 'react';

/* Gráfico intraday por pregão: só desenha o horário de mercado (seg–sex, abertura–fechamento,
   horário de Brasília). Noites e fins de semana saem do eixo; cada pregão fica encostado no
   anterior, separado por uma divisória com a data. */

const TZ = 'America/Sao_Paulo';
const WD = { Mon: 'seg', Tue: 'ter', Wed: 'qua', Thu: 'qui', Fri: 'sex', Sat: 'sáb', Sun: 'dom' };
const FMT = new Intl.DateTimeFormat('en-US', {
  timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', weekday: 'short', hourCycle: 'h23',
});
const cache = new Map();
export function spTime(t) {
  const k = Math.floor(t / 1000);
  let r = cache.get(k);
  if (r) return r;
  const o = {};
  for (const p of FMT.formatToParts(new Date(t))) o[p.type] = p.value;
  r = { day: `${o.year}-${o.month}-${o.day}`, dm: `${o.day}/${o.month}`, wd: WD[o.weekday] || '', min: +o.hour * 60 + +o.minute + +o.second / 60 };
  if (cache.size > 20000) cache.clear();
  cache.set(k, r);
  return r;
}
export const toMin = (s, d) => { const m = /^(\d{1,2}):(\d{2})$/.exec(String(s || '')); return m ? +m[1] * 60 + +m[2] : d; };
const isWeekday = (wd) => wd !== 'sáb' && wd !== 'dom';
const clock = (m) => { const h = Math.floor(m / 60), mm = Math.floor(m % 60); return `${String(h).padStart(2, '0')}:${String(mm).padStart(2, '0')}`; };

export function marketState(now, open, close) {
  const s = spTime(now);
  if (isWeekday(s.wd) && s.min >= open && s.min <= close) return { open: true, text: `Pregão aberto até ${clock(close)}` };
  let next = 'amanhã';
  if (isWeekday(s.wd) && s.min < open) next = 'hoje';
  else if (s.wd === 'sex' || s.wd === 'sáb') next = 'segunda';
  return { open: false, text: `Pregão fechado. Abre ${next} às ${clock(open)}.` };
}

function useWidth(ref) {
  const [w, setW] = useState(0);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    const ro = new ResizeObserver(() => setW(el.clientWidth));
    ro.observe(el); setW(el.clientWidth);
    return () => ro.disconnect();
  }, []);
  return w;
}

const num = (v, d) => (v == null || !isFinite(v) ? '—' : v.toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d }));

export function SessionChart({ series, open, close, range, live, now, height, empty }) {
  const box = useRef(null);
  const w = useWidth(box);
  const [hov, setHov] = useState(null);
  const h = height;
  const L = Math.max(1, close - open);

  // 1. pontos dentro do horário de pregão
  const inSess = series.map((s) => ({
    ...s,
    pts: s.pts.filter((p) => isFinite(p.v) && isFinite(p.t)).map((p) => ({ ...p, sp: spTime(p.t) }))
      .filter((p) => isWeekday(p.sp.wd) && p.sp.min >= open && p.sp.min <= close),
  }));
  const nowSp = spTime(now);
  const nowOpen = isWeekday(nowSp.wd) && nowSp.min >= open && nowSp.min <= close;

  // 2. dias de pregão presentes, em ordem
  const daySet = new Set(inSess.flatMap((s) => s.pts.map((p) => p.sp.day)));
  if (live && nowOpen) daySet.add(nowSp.day);
  let days = [...daySet].sort();
  const nDays = range === 'd1' ? 1 : range === 'd2' ? 2 : range === 'd5' ? 5 : 0;
  if (nDays) days = days.slice(-nDays);
  const idx = new Map(days.map((d, i) => [d, i]));
  const X0 = (p) => idx.get(p.sp.day) * L + (p.sp.min - open);

  const S = inSess.map((s) => ({ ...s, pts: s.pts.filter((p) => idx.has(p.sp.day)).map((p) => ({ ...p, x: X0(p) })) }));
  const ext = S.map((s) => {
    const p = s.pts[s.pts.length - 1];
    if (!live || !nowOpen || !p || !idx.has(nowSp.day)) return null;
    const x = idx.get(nowSp.day) * L + (nowSp.min - open);
    return x > p.x ? { x, v: p.v, t: now, sp: nowSp } : null;
  });

  // 3. domínio do eixo x (minutos de pregão)
  const allX = S.flatMap((s) => s.pts.map((p) => p.x)).concat(ext.filter(Boolean).map((e) => e.x));
  const ok = w > 0 && S.some((s) => s.pts.length >= 2);
  if (!ok) return <div className="fig" style={{ height: h }} ref={box}><div className="empty">{empty}</div></div>;
  const xMaxData = Math.max(...allX);
  let x0, x1;
  if (range === 'm60' || range === 'm180') { const r = range === 'm60' ? 60 : 180; x1 = xMaxData; x0 = Math.max(0, x1 - r); }
  else { x0 = 0; x1 = days.length * L; }
  const vis = (p) => p.x >= x0 - 1e-9 && p.x <= x1 + 1e-9;
  const V = S.map((s) => ({ ...s, pts: s.pts.filter(vis) }));
  const vals = V.flatMap((s) => s.pts.map((p) => p.v)).concat(ext.filter(Boolean).map((e) => e.v));
  if (vals.length < 2) return <div className="fig" style={{ height: h }} ref={box}><div className="empty">{empty}</div></div>;
  let v0 = Math.min(...vals), v1 = Math.max(...vals);
  const pad = Math.max((v1 - v0) * 0.12, 0.003); v0 -= pad; v1 += pad;

  const narrow = w < 520;
  const PL = narrow ? 46 : 58, PR = narrow ? 58 : 72, PT = 30, PB = 30;
  const X = (x) => PL + (x1 === x0 ? 0 : (x - x0) / (x1 - x0)) * (w - PL - PR);
  const Y = (v) => PT + (1 - (v - v0) / (v1 - v0)) * (h - PT - PB);
  const pxPerMin = (w - PL - PR) / Math.max(1, x1 - x0);

  // 4. marcas de hora: passo que deixa ~70px entre rótulos
  const step = [5, 10, 15, 30, 60, 120, 180, 240, 360].find((s) => s * pxPerMin >= 70) || 600;
  const ticks = [];
  days.forEach((d, i) => {
    for (let m = Math.ceil(open / step) * step; m <= close; m += step) {
      const x = i * L + (m - open);
      if (x >= x0 && x <= x1 && m > open + step * 0.4 && m < close - step * 0.4) ticks.push({ x, m });
    }
  });
  const yt = [0, 1, 2, 3].map((i) => v0 + ((v1 - v0) * (i + 0.5)) / 4);
  const dayInfo = days.map((d, i) => {
    const p = V.flatMap((s) => s.pts).find((q) => q.sp.day === d) || (d === nowSp.day ? { sp: nowSp } : null);
    const a = Math.max(x0, i * L), b = Math.min(x1, (i + 1) * L);
    return { d, i, a, b, label: p ? `${p.sp.wd} ${p.sp.dm}` : d.slice(8) + '/' + d.slice(5, 7) };
  }).filter((di) => di.b > di.a);

  const pathFor = (pts) => {
    let d = '', last = null;
    for (const q of pts) { d += (last && last.sp.day === q.sp.day ? 'L' : 'M') + X(q.x).toFixed(1) + ' ' + Y(q.v).toFixed(1); last = q; }
    return d;
  };
  const areaFor = (pts) => {
    const base = (h - PB).toFixed(1);
    let d = '', seg = [];
    const flush = () => { if (seg.length > 1) d += 'M' + X(seg[0].x).toFixed(1) + ' ' + base + seg.map((q) => 'L' + X(q.x).toFixed(1) + ' ' + Y(q.v).toFixed(1)).join('') + 'L' + X(seg[seg.length - 1].x).toFixed(1) + ' ' + base + 'Z'; seg = []; };
    for (const q of pts) { if (seg.length && seg[seg.length - 1].sp.day !== q.sp.day) flush(); seg.push(q); }
    flush();
    return d;
  };
  const ends = V.map((s, i) => { const p = ext[i] || s.pts[s.pts.length - 1]; return p ? { y: Y(p.v), yr: Y(p.v), x: X(p.x), v: p.v, c: s.color } : null; })
    .filter(Boolean).sort((a, b) => a.y - b.y);
  for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 18) ends[i].y = ends[i - 1].y + 18;

  const move = (e) => {
    const r = box.current.getBoundingClientRect();
    const px = e.clientX - r.left;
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
      <svg viewBox={`0 0 ${w} ${h}`} role="img" aria-label="Gráfico intraday por pregão">
        {dayInfo.map((di, k) => (
          <g key={di.d}>
            {k % 2 === 1 && <rect x={X(di.a)} y={PT - 22} width={X(di.b) - X(di.a)} height={h - PT - PB + 22} fill="var(--soft)" />}
            {k > 0 && <line x1={X(di.a)} x2={X(di.a)} y1={PT - 22} y2={h - PB} stroke="var(--ink)" strokeWidth="1.5" />}
            {X(di.b) - X(di.a) > 36 && (
              <text x={X(di.a) + 5} y={PT - 8} fontSize={X(di.b) - X(di.a) > 80 ? 12 : 11} fontWeight="700" fill="var(--ink)">
                {X(di.b) - X(di.a) > 80 ? di.label : di.label.split(' ').pop()}
                {X(di.b) - X(di.a) > 190 && range !== 'm60' && range !== 'm180' ? `, ${clock(open)} às ${clock(close)}` : ''}
              </text>
            )}
          </g>
        ))}
        {yt.map((v) => (
          <g key={v}>
            <line x1={PL} x2={w - PR} y1={Y(v)} y2={Y(v)} stroke="var(--line)" />
            <text x={PL - 8} y={Y(v) + 4} textAnchor="end" fontSize={narrow ? 11 : 12} fill="var(--mute)">{num(v, 3)}</text>
          </g>
        ))}
        {ticks.map((t) => (
          <g key={t.x}>
            <line x1={X(t.x)} x2={X(t.x)} y1={h - PB} y2={h - PB + 5} stroke="var(--mute)" />
            <text x={X(t.x)} y={h - 9} fontSize="12" fill="var(--mute)" textAnchor="middle">{step >= 60 ? `${Math.floor(t.m / 60)}h` : clock(t.m)}</text>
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
            {live && nowOpen && <circle className="ring" cx={X(p.x)} cy={Y(p.v)} r="5" fill={s.color} />}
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

// ADR-004: último pregão (seg–sex) já encerrado há pelo menos `grace` minutos. Devolve 'AAAA-MM-DD'.
export function lastClosedSession(now, open, close, grace = 2) {
  const s = spTime(now);
  if (isWeekday(s.wd) && s.min >= close + grace) return s.day;
  const noon = Date.parse(s.day + 'T12:00:00-03:00');
  for (let k = 1; k <= 7; k++) {
    const d = spTime(noon - k * 864e5);
    if (isWeekday(d.wd)) return d.day;
  }
  return null;
}
