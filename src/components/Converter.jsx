import React from 'react';
import { brl } from '../lib/format.js';

export function Converter({ value, onValue, usd, rows }) {
  const maxV = Math.max(...rows.map((o) => (o.v || 0) * usd), 1);
  return (
    <section className="panel" aria-labelledby="cv-h">
      <h2 id="cv-h">Quanto custa em reais</h2>
      <label htmlFor="usd" style={{ marginTop: 14 }}>Valor em dólares (US$)</label>
      <input id="usd" className="inp" type="text" inputMode="decimal" value={value} onChange={(e) => onValue(e.target.value)} />
      <table className="cmp"><tbody>
        {rows.map((o) => (
          <tr key={o.k} className={o.k}>
            <td>{o.n}<div className="bar" style={{ width: (((o.v || 0) * usd) / maxV) * 100 + '%' }} /></td>
            <td>{o.v ? brl(o.v * usd) : '—'}</td>
          </tr>
        ))}
      </tbody></table>
      <p className="note">Usa o preço de venda. Na Nomad, já inclui IOF e taxa de conversão.</p>
    </section>
  );
}
