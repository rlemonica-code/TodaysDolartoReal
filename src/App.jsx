import React, { useState, useEffect } from 'react';
import { num, brl, dm, toNum } from './lib/format.js';
import { load, save } from './lib/storage.js';
import { SIGNUP } from './lib/api.js';
import { toMin } from './lib/time.js';
import { useTheme } from './hooks/useTheme.js';
import { useWakeLock } from './hooks/useWakeLock.js';
import { useMarketData } from './hooks/useMarketData.js';
import { useAlarm } from './hooks/useAlarm.js';
import { StatusPanel } from './components/StatusPanel.jsx';
import { Quote, NomadCard } from './components/Cards.jsx';
import { IntradayChart } from './components/IntradayChart.jsx';
import { LineChart } from './components/LineChart.jsx';
import { AlarmPanel, AlertBanner } from './components/AlarmPanel.jsx';
import { Comparator } from './components/Comparator.jsx';
import { CATALOG } from './lib/channels.js';
import { BuyPlan } from './components/BuyPlan.jsx';
import { PLAN_DEFAULTS, bands, zoneOf } from './lib/plan.js';
import { Settings } from './components/Settings.jsx';

const RANGES = [{ k: 'm60', l: '1 h' }, { k: 'm180', l: '3 h' }, { k: 'd1', l: 'Dia' }, { k: 'd2', l: '2 dias' }, { k: 'd5', l: '5 dias' }];
const SHOWS = [{ k: 'com', l: 'Comercial' }, { k: 'tur', l: 'Turismo' }, { k: 'both', l: 'Ambos' }];
const DEFAULTS = { spread: 1.7, iof: 3.5, adj: 0, token: '', sec: 3, open: '09:00', close: '18:30', limit: 10000, alarmOn: false, alarmDrop: '0,10' };

function usePersisted(key, field, initial) {
  const [v, setV] = useState(() => load(key, { [field]: initial })[field]);
  useEffect(() => save(key, { [field]: v }), [v]);
  return [v, setV];
}

function Segmented({ label, items, value, onChange }) {
  return (
    <div className="seg small" role="group" aria-label={label}>
      {items.map((r) => <button key={r.k} className={'btn' + (value === r.k ? ' on' : '')} aria-pressed={value === r.k} onClick={() => onChange(r.k)}>{r.l}</button>)}
    </div>
  );
}

export function App() {
  const [theme, setTheme] = useTheme();
  const [wake, toggleWake] = useWakeLock();
  const [cfg, setCfg] = useState(() => load('cfg2', DEFAULTS));
  useEffect(() => save('cfg2', cfg), [cfg]);
  const setC = (k, v) => setCfg((c) => ({ ...c, [k]: v }));
  const [usdS, setUsd] = usePersisted('conv', 'usd', '1000');
  const [range, setRange] = usePersisted('range2', 'r', 'd1');
  const [show, setShow] = usePersisted('show', 's', 'com');
  const [paused, setPaused] = useState(false);
  const [cal, setCal] = useState('');

  const open = toMin(cfg.open, 540), close = toMin(cfg.close, 1110);
  const limit = Math.max(100, toNum(cfg.limit) || 10000);
  const data = useMarketData({ token: cfg.token, open, close, limit, minSec: Math.max(3, +cfg.sec || 3), paused });
  const { latest, lines, daily, phase, st, quotaOut, now } = data;
  const com = latest.com, tur = latest.tur;

  const sp = +toNum(cfg.spread) || 0, io = +toNum(cfg.iof) || 0, adj = +cfg.adj || 0;
  const base = com ? com.ask * (1 + adj / 100) : null;
  const total = base != null ? base * (1 + io / 100) * (1 + sp / 100) : null;
  const fees = total != null ? total - base : null;
  const calibrate = () => { const v = toNum(cal); if (com && v > 1) { setC('adj', +((v / com.ask - 1) * 100).toFixed(4)); setCal(''); } };

  // ADR-007: comparador. Nomad usa a taxa, o IOF e a calibração dos Ajustes; os outros guardam edições próprias.
  const [purpose, setPurpose] = usePersisted('purpose', 'p', 'viagem');
  const [over, setOver] = useState(() => load('chx', {}));
  useEffect(() => save('chx', over), [over]);
  const channels = CATALOG.map((c) => {
    if (c.id === 'nomad') return { ...c, spread: cfg.spread, iof: cfg.iof, baseAdj: adj, custom: false };
    if (c.id === 'nomad-inv') return { ...c, spread: cfg.spread, baseAdj: adj, ...(over[c.id] || {}), custom: !!over[c.id] };
    return { ...c, ...(over[c.id] || {}), custom: !!over[c.id] };
  });
  const editChannel = (id, field, v) => {
    if (id === 'nomad') return setC(field === 'spread' ? 'spread' : 'iof', v);
    setOver((o) => ({ ...o, [id]: { ...(o[id] || {}), [field]: v } }));
  };
  const resetChannel = (id) => setOver((o) => { const n = { ...o }; delete n[id]; return n; });
  const cashIof = tur ? tur.ask * 1.035 : null;

  const threshold = Math.max(0.001, toNum(cfg.alarmDrop) || 0.1);
  // ADR-010: quadro "Hora de comprar?"
  const [plan, setPlan] = useState(() => load('plan', PLAN_DEFAULTS));
  useEffect(() => save('plan', plan), [plan]);
  const closes30 = daily ? daily.com.map((p) => p.v).filter((v) => v > 0) : [];
  const avg30 = closes30.length >= 15 ? closes30.reduce((a, v) => a + v, 0) / closes30.length : null;
  const zone = zoneOf(com && com.ask, bands(plan));
  const alarm = useAlarm({ com, zone, on: cfg.alarmOn, threshold, setOn: (v) => setC('alarmOn', v) });

  // "Atrasado" só faz sentido com o pregão aberto: fora dele o dado parado é normal.
  const staleOf = (q) => !!q && phase.k === 'session' && now - q.ts > 5 * 60e3;
  const live = !paused && st.s === 'ok' && phase.live && data.interval != null && !data.blocked;
  const usd = Math.max(0, toNum(usdS) || 0);
  const gap = com && tur ? (tur.ask / com.ask - 1) * 100 : null;
  const openSettings = () => {
    const d = document.getElementById('ajustes');
    if (d) { d.open = true; setTimeout(() => { const i = document.getElementById('tk') || document.getElementById('key-h'); if (i) { i.scrollIntoView({ block: 'center' }); if (i.id === 'tk') i.focus(); } }, 50); }
  };

  return (
    <div className="wrap">
      <header className="top">
        <div className="hero">
          <h1>Dólar agora{com ? `: R$ ${num(com.ask)}` : ''}</h1>
          <p className="sub">{gap != null ? `Venda comercial · Nomad ${brl(total)} com taxas · espécie ${brl(cashIof)} com IOF` : 'Comercial, turismo e Nomad, atualizando sozinho'}</p>
        </div>
        <StatusPanel data={data} paused={paused} setPaused={setPaused} wake={wake} toggleWake={toggleWake} theme={theme} setTheme={setTheme} limit={limit} />
      </header>

      <AlertBanner alert={alarm.alert} onDismiss={alarm.dismiss} />

      <main>
        {st.s === 'err' && !data.fb && <div className="err" role="alert">{st.msg}</div>}
        {quotaOut && (
          <div className="err notice" role="alert">
            <span>A cota de {limit.toLocaleString('pt-BR')} requisições deste mês está no fim, e as leituras automáticas pararam para a API não bloquear o painel. Elas voltam no dia 1º. Com um plano maior, aumente o limite em Ajustes.</span>
            <button className="btn" onClick={openSettings}>Abrir ajustes</button>
          </div>
        )}
        {data.keyBad && cfg.token && (
          <div className="err notice" role="alert">
            <span>A AwesomeAPI recusou a chave guardada neste iPad. Se você gerou outra, cole a nova. Até lá, os valores vêm da UOL durante o pregão.</span>
            <button className="btn" onClick={openSettings}>Trocar chave</button>
          </div>
        )}
        {!cfg.token && (
          <div className="err notice">
            <span>Sem chave da API, os dados vêm de um cache e podem atrasar. A chave é gratuita: crie uma conta em <a href={SIGNUP} target="_blank" rel="noopener">awesomeapi.com.br</a> copie a chave e toque em Colar chave.</span>
            <button className="btn" onClick={openSettings}>Colar chave</button>
          </div>
        )}

        <BuyPlan q={com} nomad={total} cfg={plan} setC={(k, v) => setPlan((o) => ({ ...o, [k]: v }))} now={now} avg={avg30} />

        <div className="kpis">
          <Quote cls="com" title="Dólar comercial" q={com} now={now} stale={staleOf(com)} note="Mercado interbancário. Base das contas globais como a Nomad." />
          <Quote cls="tur" title="Dólar turismo" q={tur} now={now} stale={staleOf(tur)} extra={cashIof ? { l: 'Com IOF de 3,5% (o que você paga)', v: cashIof } : null}
            note="O valor divulgado não inclui o IOF de 3,5% da compra em espécie; a linha de baixo já inclui." />
          <NomadCard com={com} base={base} fees={fees} total={total} io={io} sp={sp} adj={adj} now={now} stale={staleOf(com)} />
        </div>

        <section className="panel" aria-labelledby="in-h">
          <div className="ph">
            <div>
              <h2 id="in-h">Ao longo do dia (venda)</h2>
              <div className="legend">
                {show !== 'tur' && <span><i style={{ background: 'var(--ink)' }} />Comercial</span>}
                {show !== 'com' && <span><i style={{ background: 'var(--red)' }} />Turismo</span>}
              </div>
            </div>
            <div className="ctrl">
              <Segmented label="Cotação no gráfico" items={SHOWS} value={show} onChange={setShow} />
              <Segmented label="Período" items={RANGES} value={range} onChange={setRange} />
            </div>
          </div>
          <IntradayChart height={360} live={live} now={now} open={open} close={close} range={range}
            empty={st.s === 'load' ? 'Carregando o dia…' : 'Ainda não há dados de dias úteis guardados. O gráfico enche com as próximas leituras.'}
            series={[{ k: 'com', name: 'Comercial', color: 'var(--ink)', pts: lines.com }, { k: 'tur', name: 'Turismo', color: 'var(--red)', pts: lines.tur }].filter((x) => show === 'both' || x.k === show)} />
          <p className="meta">Cada dia útil vai das {cfg.open} às {cfg.close} (pregão da B3), mais a pré-abertura e o pós-fechamento quando há dados. Madrugada e fins de semana ficam fora do eixo. As leituras ficam guardadas neste aparelho por 8 dias.</p>
        </section>

        <Comparator channels={channels} rates={{ com: com && com.ask, tur: tur && tur.ask }} usdText={usdS} onUsd={setUsd} usd={usd}
          purpose={purpose} onPurpose={setPurpose} onEdit={editChannel} onReset={resetChannel} verified="16/12/2026" />

        <div className="two">
          <AlarmPanel on={cfg.alarmOn} threshold={threshold} value={cfg.alarmDrop} onValue={(v) => setC('alarmDrop', v)} info={alarm.info} onToggle={alarm.toggle} onTest={alarm.test} />
        <section className="panel" aria-labelledby="hd-h">
          <h2 id="hd-h">Últimos 30 dias (venda no fechamento)</h2>
          <div className="legend">
            <span><i style={{ background: 'var(--ink)' }} />Comercial</span>
            <span><i style={{ background: 'var(--red)' }} />Turismo</span>
          </div>
          <LineChart height={240} fmtX={dm} fmtTip={dm} empty={st.s === 'err' && !daily ? 'Não foi possível carregar o histórico.' : 'Carregando histórico…'}
            series={daily ? [{ name: 'Comercial', color: 'var(--ink)', pts: daily.com }, { name: 'Turismo', color: 'var(--red)', pts: daily.tur }] : [{ name: '', color: '', pts: [] }]} />
        </section>
        </div>

        <Settings cfg={cfg} setC={setC} cal={cal} setCal={setCal} calibrate={calibrate} canCalibrate={!!com} base={base} adj={adj} />
      </main>

      <footer>
        Dados: <a href="https://docs.awesomeapi.com.br/api-de-moedas" target="_blank" rel="noopener">AwesomeAPI</a> (USD-BRL e USD-BRLT). O turismo divulgado não inclui IOF.
        O valor Nomad é uma estimativa feita aqui com as taxas do app; a Nomad não publica cotação por API. Não é recomendação financeira.
      </footer>
    </div>
  );
}
