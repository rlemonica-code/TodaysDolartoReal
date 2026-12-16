import React from 'react';
import { num, hms, ageText } from '../lib/format.js';

export function Age({ q, now, stale }) {
  if (!q) return null;
  return <span className={'age' + (stale ? ' stale' : '')}>{stale ? 'Fonte atrasada · ' : ''}dado das {hms(q.ts)} · {ageText(Math.max(0, now - q.ts))}{q.src === 'uol' ? ' · fonte: UOL' : ''}</span>;
}

export function Quote({ cls, title, q, note, now, stale, extra }) {
  const c = q && q.pct > 0 ? 'up' : q && q.pct < 0 ? 'down' : '';
  return (
    <section className={'card ' + cls}>
      <div className="lab"><span>{title}</span></div>
      <div className="kind">Venda · <Age q={q} now={now} stale={stale} /></div>
      <div className={'big' + (q ? ' flash' : '')} key={q ? q.ts : 0}><span className="cur">R$</span>{num(q && q.ask)}</div>
      <div className={'chg ' + c}>
        {q ? `${q.pct > 0 ? '▲' : q.pct < 0 ? '▼' : '■'} ${num(Math.abs(q.pct), 2)}% · ${q.vari > 0 ? '+' : ''}${num(q.vari, 4)} no dia` : '—'}
      </div>
      <dl className="rows">
        <dt>Compra</dt><dd>{num(q && q.bid)}</dd>
        <dt>Máxima do dia</dt><dd>{num(q && q.high)}</dd>
        <dt>Mínima do dia</dt><dd>{num(q && q.low)}</dd>
        {extra && <><dt className="tot">{extra.l}</dt><dd className="tot">{num(extra.v)}</dd></>}
      </dl>
      <p className="note">{note}</p>
    </section>
  );
}

export function NomadCard({ com, base, fees, total, io, sp, adj, now, stale }) {
  return (
    <section className="card nom">
      <div className="lab"><span>Nomad</span></div>
      <div className="kind">Total estimado com taxas · <Age q={com} now={now} stale={stale} /></div>
      <div className={'big' + (com ? ' flash' : '')} key={com ? com.ts : 0}><span className="cur">R$</span>{num(total)}</div>
      <div className="chg">{num(sp + io + (sp * io) / 100, 2)}% acima do dólar-base</div>
      <dl className="rows">
        <dt>Dólar (base)</dt><dd>{num(base)}</dd>
        <dt>Taxas: IOF {num(io, 1)}% + conversão {num(sp, 1)}%</dt><dd>{num(fees)}</dd>
        <dt className="tot">Total</dt><dd className="tot">{num(total)}</dd>
      </dl>
      <p className="note">
        {adj ? `Base = venda comercial ${adj > 0 ? '+' : ''}${num(adj, 2)}% (calibrado com o app).` : 'Base = venda comercial. Calibre em Ajustes com o valor do app.'} Confirme no app antes de converter.
      </p>
    </section>
  );
}

