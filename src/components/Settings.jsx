import React from 'react';
import { num } from '../lib/format.js';
import { SIGNUP } from '../lib/api.js';

function Field({ id, label, note, children }) {
  return (
    <div>
      <label htmlFor={id}>{label}</label>
      {children}
      {note && <p className="note">{note}</p>}
    </div>
  );
}

// Ajustes agrupados por assunto: dados e cota, Nomad, horários.
export function Settings({ cfg, setC, cal, setCal, calibrate, canCalibrate, base, adj }) {
  return (
    <details id="ajustes">
      <summary>Ajustes</summary>
      <fieldset>
        <legend>Dados e cota</legend>
        <div className="cfg">
          <Field id="tk" label="Chave da AwesomeAPI" note={<>Fica só neste aparelho. Com chave, os dados chegam sem cache. Crie a sua em <a href={SIGNUP} target="_blank" rel="noopener">awesomeapi.com.br</a>.</>}>
            <input id="tk" className="inp" type="password" autoComplete="off" value={cfg.token} onChange={(e) => setC('token', e.target.value)} />
          </Field>
          <Field id="lim" label="Limite de requisições por mês" note="Use o número da sua conta (10.000 no plano gratuito). O painel espaça as leituras do pregão para a cota durar até o fim do mês.">
            <input id="lim" className="inp" type="text" inputMode="numeric" value={cfg.limit} onChange={(e) => setC('limit', e.target.value)} />
          </Field>
          <Field id="sec" label="Intervalo mínimo no pregão (s)" note="Nunca lê mais rápido que isso. Fora do pregão: a cada 5 min na pré-abertura e no pós-fechamento, a cada 30 min à noite.">
            <input id="sec" className="inp" type="number" inputMode="numeric" min="3" step="1" defaultValue={cfg.sec}
              onBlur={(e) => { const v = Math.max(3, Math.round(+e.target.value || 3)); e.target.value = v; setC('sec', v); }} />
          </Field>
        </div>
      </fieldset>
      <fieldset>
        <legend>Nomad</legend>
        <div className="cfg">
          <Field id="sp" label="Taxa de conversão (%)" note="Pelo nível do Nomad Pass: 2,0% (nível 1), 1,9%, 1,7% (nível 3, o seu), 1,4%, 1,0% (nível 5).">
            <input id="sp" className="inp" type="text" inputMode="decimal" value={cfg.spread} onChange={(e) => setC('spread', e.target.value)} />
          </Field>
          <Field id="io" label='IOF, "Expenses" no app (%)' note="3,5% para a Conta Internacional; 1,1% na Conta Investimento.">
            <input id="io" className="inp" type="text" inputMode="decimal" value={cfg.iof} onChange={(e) => setC('iof', e.target.value)} />
          </Field>
          <Field id="cal" label="Calibrar o dólar-base" note={<>Digite o "US dollar" que o app mostra agora. Ajuste atual: {adj > 0 ? '+' : ''}{num(adj, 2)}%. {adj ? <a href="#" onClick={(e) => { e.preventDefault(); setC('adj', 0); }}>Zerar</a> : null}</>}>
            <div className="row">
              <input id="cal" className="inp" type="text" inputMode="decimal" placeholder={base ? num(base) : '5,5918'} value={cal} onChange={(e) => setCal(e.target.value)} />
              <button className="btn" onClick={calibrate} disabled={!canCalibrate}>Calibrar</button>
            </div>
          </Field>
        </div>
      </fieldset>
      <fieldset>
        <legend>Horários</legend>
        <div className="cfg">
          <Field id="op" label="Pregão de dólar na B3" note="Padrão 09:00 às 18:30 (de março a outubro costuma fechar às 18:00). O gráfico mostra também a pré-abertura e o pós-fechamento quando há dados.">
            <div className="row">
              <input id="op" aria-label="Abertura" className="inp" type="time" value={cfg.open} onChange={(e) => e.target.value && setC('open', e.target.value)} />
              <input aria-label="Fechamento" className="inp" type="time" value={cfg.close} onChange={(e) => e.target.value && setC('close', e.target.value)} />
            </div>
          </Field>
        </div>
      </fieldset>
    </details>
  );
}
