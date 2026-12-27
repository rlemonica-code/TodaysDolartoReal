import React from 'react';
import { num, dm, dayOf } from '../lib/format.js';
import { bands, zoneOf, VERDICT, suggestion, nextFed } from '../lib/plan.js';

const usd = (v) => 'US$ ' + Math.round(v).toLocaleString('pt-BR');
const reais = (v) => 'R$ ' + Math.round(v).toLocaleString('pt-BR');

// Régua de preço: as três faixas do usuário e onde o dólar está.
function Ruler({ price, b }) {
  const pad = Math.max(0.1, (b.high - b.low) * 0.4), lo = Math.min(b.low - pad, price - 0.03), hi = Math.max(b.high + pad, price + 0.03);
  const x = (v) => ((v - lo) / (hi - lo)) * 100;
  return (
    <div className="ruler" role="img" aria-label={`Dólar a ${num(price)}. Compra abaixo de ${num(b.low, 2)}; na média até ${num(b.mid, 2)}; não comprar acima de ${num(b.high, 2)}.`}>
      <div className="rl-bar">
        <i className="z-ok" style={{ width: x(b.low) + '%' }} />
        <i className="z-mid" style={{ width: x(b.mid) - x(b.low) + '%' }} />
        <i className="z-hi" style={{ width: x(b.high) - x(b.mid) + '%' }} />
        <i className="z-no" style={{ width: 100 - x(b.high) + '%' }} />
        <b className="rl-pin" style={{ left: x(price) + '%' }} />
      </div>
      <div className="rl-ticks">{[b.low, b.mid, b.high].map((v, i) => <span key={i} style={{ left: x(v) + '%' }}>{num(v, 2)}</span>)}</div>
    </div>
  );
}

function Suggest({ s, nomad, zone, early }) {
  if (!s) return <p className="note">Preencha seu plano abaixo para ver quanto comprar.</p>;
  if (s.done) return <p className="bp-do">Você já comprou tudo o que planejou.</p>;
  if (s.wait) return <p className="bp-do">Faltam {usd(s.left)}. Compre só se precisar do dinheiro já.</p>;
  if (s.needMonth) return <p className="note">Informe o mês em que precisa do dinheiro para dividir as compras.</p>;
  const range = Math.round(s.from) === Math.round(s.to);
  return (
    <p className="bp-do">
      {zone === 'oportuna' ? 'Comprar agora: ' : early ? 'Por mês, a partir de janeiro: ' : 'Compra do mês: '}<b>{range ? usd(s.from) : `${usd(s.from)} a ${usd(s.to)}`}</b>
      {nomad ? <span> ≈ {range ? reais(s.from * nomad) : `${reais(s.from * nomad)} a ${reais(s.to * nomad)}`} na Nomad, com taxas</span> : null}
      <small>Faltam {usd(s.left)} de {usd(s.total)}{zone !== 'oportuna' && s.n ? `, em ${s.n} ${s.n === 1 ? 'compra' : 'compras mensais'}` : ''}.</small>
    </p>
  );
}

export function BuyPlan({ q, nomad, cfg, setC, now, avg }) {
  const b = bands(cfg), price = q && q.ask, zone = zoneOf(price, b), v = zone && VERDICT[zone];
  const s = suggestion(zone, cfg, now), day = dayOf(now), fed = nextFed(day), month = +day.slice(5, 7);
  const F = (k, label, props) => (
    <div><label htmlFor={'bp-' + k}>{label}</label><input id={'bp-' + k} className="inp" type="text" inputMode="decimal" value={cfg[k]} onChange={(e) => setC(k, e.target.value)} {...props} /></div>
  );
  return (
    <section className={'bplan ' + (zone || '')} aria-labelledby="bp-h">
      <h2 id="bp-h">Hora de comprar?</h2>
      {!b ? <p className="err">As faixas precisam estar em ordem crescente. Corrija abaixo.</p> : !v ? <p className="note">Esperando a cotação.</p> : (
        <div className="bp-main">
          <div role="status">
            <p className="bp-verdict">{v.title}</p>
            <p className="bp-why">Dólar a R$ {num(price)}{dayOf(q.ts) !== day ? ` (última cotação, ${dm(q.ts)})` : ''}. {v.text}</p>
            <Suggest s={s} nomad={nomad} zone={zone} early={day < '2027-01-01'} />
          </div>
          <div>
            <Ruler price={price} b={b} />
            <ul className="bp-notes">
              {avg ? <li>Média dos últimos 30 dias: {num(avg)}. Hoje está {num(Math.abs(price / avg - 1) * 100, 1)}% {price < avg ? 'abaixo' : 'acima'}.</li> : null}
              {fed ? <li>{fed.days <= 2 ? <b>Decisão do Fed {fed.days === 0 ? 'hoje' : fed.days === 1 ? 'amanhã' : 'em 2 dias'}: o dólar pode oscilar. Evite comprar no impulso.</b> : `Próxima decisão do Fed: ${dm(Date.parse(fed.day + 'T12:00:00Z'))}. Costuma mexer com o dólar.`}</li> : null}
              {month <= 2 || month === 12 ? <li>Janeiro e fevereiro costumam ter mais entrada de dólares no país. Não é garantia de queda.</li> : null}
            </ul>
          </div>
        </div>
      )}
      <details className="bp-cfg" open={!b || undefined}>
        <summary>Editar meu plano e as faixas</summary>
        <div className="cfg">
          {F('total', 'Quanto quero comprar (US$)', { placeholder: '3.000' })}
          {F('bought', 'Já comprei (US$)', { placeholder: '0' })}
          {F('need', 'Mês em que preciso', { type: 'month', inputMode: undefined, min: '2027-01' })}
          {F('low', 'Oportuno abaixo de (R$)')}
          {F('mid', 'Na média até (R$)')}
          {F('high', 'Não comprar acima de (R$)')}
        </div>
        <p className="note">As compras são mensais, de janeiro ao mês em que você precisa, no máximo 8. Depois de comprar, atualize "Já comprei". Para viagem, conta global tem o mesmo IOF da espécie e do cartão (3,5%); a diferença está no spread. Para guardar patrimônio, a remessa de investimento paga 1,1% de IOF, e títulos curtos do Tesouro dos EUA rendiam entre 4,2% e 4,8% ao ano em 24/12/2026.</p>
        <p className="note">O veredito aplica as faixas acima ao dólar comercial. Não é previsão nem recomendação financeira.</p>
      </details>
    </section>
  );
}
