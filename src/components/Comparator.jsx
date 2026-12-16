import React, { useState } from 'react';
import { num, brl } from '../lib/format.js';
import { PURPOSES, rank } from '../lib/channels.js';

const pct = (v) => num(v, v % 1 ? 2 : 1).replace(/,?0+$/, '').replace(/,$/, '') + '%';

function formula(c, cost) {
  const parts = [c.base === 'tur' ? `turismo ${num(cost.base)}` : `comercial ${num(cost.base)}`];
  if (cost.spread) parts.push(`+ ${pct(cost.spread)} ${c.spreadLabel || 'de spread'}`);
  if (cost.iof) parts.push(`+ IOF ${pct(cost.iof)}`);
  if (+c.fixedBrl) parts.push(`+ ${brl(+c.fixedBrl)} fixos`);
  if (+c.fixedUsd) parts.push(`+ US$ ${num(+c.fixedUsd, 2)} fixos`);
  return parts.join(' ');
}

// Ranking dos canais para comprar dólar, do mais barato ao mais caro (ADR-007).
export function Comparator({ channels, rates, usdText, onUsd, usd, purpose, onPurpose, onEdit, onReset, verified }) {
  const [open, setOpen] = useState(null);
  const rows = rank(channels, rates, usd, purpose);
  const max = rows.length ? rows[rows.length - 1].cost.total : 1;
  const min = rows.length ? rows[0].cost.total : 0;
  return (
    <section className="panel cmpx" aria-labelledby="cx-h">
      <div className="ph">
        <div>
          <h2 id="cx-h">Onde o dólar sai mais barato</h2>
          <p className="note">Custo total em reais, já com spread, IOF e tarifas, calculado com a cotação ao vivo. Toque num canal para ver a conta ou ajustar a taxa.</p>
        </div>
        <div className="ctrl">
          <div className="seg small" role="group" aria-label="Finalidade">
            {PURPOSES.map((p) => <button key={p.k} className={'btn' + (purpose === p.k ? ' on' : '')} aria-pressed={purpose === p.k} onClick={() => onPurpose(p.k)}>{p.l}</button>)}
          </div>
          <label className="thr">US$
            <input className="inp" type="text" inputMode="decimal" value={usdText} onChange={(e) => onUsd(e.target.value)} aria-label="Valor em dólares" style={{ width: 110 }} />
          </label>
        </div>
      </div>
      {!rows.length ? (
        <p className="empty-row">Aguardando a cotação para calcular.</p>
      ) : (
        <ol className="rank">
          {rows.map((r) => {
            const isOpen = open === r.id;
            const w = max > min ? 18 + ((r.cost.total - min) / (max - min)) * 82 : 100;
            return (
              <li key={r.id} className={(r.pos === 1 ? 'best ' : '') + (isOpen ? 'open' : '')}>
                <button className="rk-row" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : r.id)}>
                  <span className="rk-pos">{r.pos}</span>
                  <span className="rk-name">
                    <b>{r.name}</b>{r.pos === 1 && <em>Mais barato</em>}
                    <small>{r.kind}</small>
                    <i className="rk-bar" style={{ width: w + '%' }} />
                  </span>
                  <span className="rk-val">
                    <b>{brl(r.cost.total)}</b>
                    <small>R$ {num(r.cost.unit)} por US${r.pos > 1 ? ` · +${brl(r.diff)} (+${num(r.diffPct, 1)}%)` : ''}</small>
                  </span>
                </button>
                {isOpen && (
                  <div className="rk-more">
                    <p><b>Conta:</b> {formula(r, r.cost)} = R$ {num(r.cost.unit)} por US$.</p>
                    {r.note && <p>{r.note}</p>}
                    <div className="row-ctrl">
                      <label className="thr">{r.spreadLabel ? r.spreadLabel[0].toUpperCase() + r.spreadLabel.slice(1) : 'Spread'} (%)
                        <input className="inp" type="text" inputMode="decimal" value={r.spread} onChange={(e) => onEdit(r.id, 'spread', e.target.value)} />
                      </label>
                      <label className="thr">IOF (%)
                        <input className="inp" type="text" inputMode="decimal" value={r.iof} onChange={(e) => onEdit(r.id, 'iof', e.target.value)} />
                      </label>
                      {r.custom && <button className="btn" onClick={() => onReset(r.id)}>Voltar ao padrão</button>}
                    </div>
                    {r.source && <p className="note">Fonte: <a href={r.source} target="_blank" rel="noopener">{r.sourceName || 'site oficial'}</a>{r.checked ? `, conferida em ${r.checked}` : ''}.{r.uncertain ? ' Valor aproximado: confirme no app antes de converter.' : ''}</p>}
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      )}
      <p className="note">Tarifas pesquisadas em {verified}. Elas mudam: confira no app antes de converter. Não é recomendação financeira.</p>
    </section>
  );
}
