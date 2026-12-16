import React from 'react';
import { int, hms, hm, ageText } from '../lib/format.js';

const THEMES = [{ k: 'auto', l: 'Auto' }, { k: 'light', l: 'Claro' }, { k: 'dark', l: 'Escuro' }];
const wait = (s) => (s == null ? '' : s < 90 ? `${s} s` : `${Math.ceil(s / 60)} min`);

// Estado das leituras num só lugar: fase do dia, idade do dado, próxima leitura e cota.
export function StatusPanel({ data, paused, setPaused, wake, toggleWake, theme, setTheme, limit }) {
  const { phase, st, blocked, blockedUntil, left, now, usage, interval, quotaOut, latest, closeSync, fb, fbReason, uol } = data;
  const com = latest.com;
  let title, dot;
  if (paused) { title = 'Leituras pausadas'; dot = ''; }
  else if (fb && uol.s !== 'err') { title = phase.k === 'session' ? 'Ao vivo pela UOL (reserva)' : 'Usando a UOL (reserva)'; dot = phase.k === 'session' ? 'ok' : 'slow'; }
  else if (blocked) { title = `API bloqueada até ${hm(blockedUntil)}`; dot = 'err'; }
  else if (st.s === 'err') { title = 'A API não respondeu'; dot = 'err'; }
  else if (quotaOut) { title = 'Cota do mês no fim'; dot = 'err'; }
  else if (phase.k === 'session') { title = 'Ao vivo'; dot = 'ok'; }
  else if (phase.k === 'weekend') { title = 'Câmbio parado'; dot = ''; }
  else { title = 'Fora do pregão'; dot = 'slow'; }
  const next = !paused && fb ? '' : !paused && interval != null && left != null ? `próxima leitura em ${wait(left)}` : '';
  return (
    <div className="statusbox" aria-live="polite">
      <p className="st-main"><span className={'dot ' + dot} /><b>{title}</b>{next && <span>, {next}</span>}</p>
      <p className="st-sub">{phase.text}</p>
      {fb && <p className="st-sub st-fb">Reserva ativa: {fbReason}. A UOL é lida a cada {phase.k === 'session' ? '30 s' : '1 min'} sem gastar a cota; a AwesomeAPI é testada de novo a cada 10 min.{uol.s === 'err' ? ` A UOL também falhou (${uol.msg}).` : ''}</p>}
      <p className="st-sub">
        {com ? `Último dado: ${hms(com.ts)} (${ageText(Math.max(0, now - com.ts))}). ` : 'Aguardando o primeiro dado. '}
        Cota: {int(usage.n)} de {int(limit)} neste mês.
        {phase.k !== 'session' && closeSync.day ? ` Dia ${closeSync.day.slice(8, 10)}/${closeSync.day.slice(5, 7)} completo.` : ''}
      </p>
      <div className="toolbar">
        <button className={'btn' + (paused ? ' on' : '')} onClick={() => setPaused((p) => !p)}>{paused ? 'Retomar' : 'Pausar'}</button>
        <button className={'btn' + (wake ? ' on' : '')} onClick={toggleWake}>{wake ? 'Tela sempre ligada' : 'Manter tela ligada'}</button>
        <div className="seg" role="group" aria-label="Tema">
          {THEMES.map((t) => <button key={t.k} className={'btn' + (theme === t.k ? ' on' : '')} aria-pressed={theme === t.k} onClick={() => setTheme(t.k)}>{t.l}</button>)}
        </div>
      </div>
    </div>
  );
}
