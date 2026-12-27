import React from 'react';
import { num, hms } from '../lib/format.js';

export function AlertBanner({ alert, onDismiss }) {
  if (!alert) return null;
  return (
    <div className="alert" role="alert">
      <div>
        <b>{alert.zone ? 'Momento oportuno para comprar' : `${alert.test ? 'Teste do aviso: ' : ''}O dólar comercial caiu R$ ${num(alert.drop)} hoje`}</b>
        <span>Agora R$ {num(alert.ask)} na venda{alert.zone ? ', dentro da sua zona de compra' : `; fechamento de ontem ${num(alert.prev)}`}. Leitura das {hms(alert.ts)}.</span>
      </div>
      <button className="btn" onClick={onDismiss}>Entendi</button>
    </div>
  );
}

export function AlarmPanel({ on, threshold, value, onValue, info, onToggle, onTest }) {
  return (
    <section className={'panel alarm' + (on ? ' on' : '')} aria-labelledby="al-h">
      <h2 id="al-h">Alarme de queda</h2>
      <p className="note">
        {on ? 'Ligado. ' : 'Desligado. '}Avisa quando o comercial cair R$ {num(threshold, 2)} em relação ao fechamento de ontem{info ? ` (${num(info.prev)})` : ''}, e de novo a cada R$ {num(threshold, 2)} a mais. Também avisa quando o preço entra na sua zona de compra.
      </p>
      {info && (
        <p className="al-now">
          Hoje {info.drop > 0 ? `caiu R$ ${num(info.drop)}` : info.drop < 0 ? `subiu R$ ${num(-info.drop)}` : 'está estável'}
          {info.drop < threshold ? `; faltam R$ ${num(threshold - Math.max(0, info.drop))} para o aviso.` : `; próximo aviso em −R$ ${num(info.next, 2)}.`}
        </p>
      )}
      <div className="meter" aria-hidden="true"><i style={{ width: Math.max(0, Math.min(1, (info ? info.drop : 0) / threshold)) * 100 + '%' }} /></div>
      <div className="row-ctrl">
        <label className="thr">Queda de R$
          <input className="inp" type="text" inputMode="decimal" value={value} onChange={(e) => onValue(e.target.value)} aria-label="Queda em reais que dispara o alarme" />
        </label>
        <button className={'btn' + (on ? ' on' : '')} aria-pressed={on} onClick={onToggle}>{on ? 'Desligar alarme' : 'Ligar alarme'}</button>
        <button className="btn" onClick={onTest}>Testar aviso</button>
      </div>
      {on && <p className="note">Só toca com o painel aberto na tela. No iPad, use "Manter tela ligada" e deixe o som ligado.</p>}
    </section>
  );
}
