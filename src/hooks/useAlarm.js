import { useState, useEffect, useRef } from 'react';
import { dropInfo, levelToFire, makeBeeper } from '../alarm.js';
import { load, save } from '../lib/storage.js';
import { num, dayOf, today } from '../lib/format.js';

// ADR-003: alarme de queda do comercial em relação ao fechamento de ontem.
export function useAlarm({ com, zone, on, threshold, setOn }) {
  const [fired, setFired] = useState(() => load('alarm', { day: '', level: 0 }));
  const [alert, setAlert] = useState(null);
  const beeper = useRef(null);
  if (!beeper.current) beeper.current = makeBeeper();
  const baseTitle = useRef(document.title);
  const info = dropInfo(com, threshold);

  const notify = (title, body) => {
    try { if ('Notification' in window && Notification.permission === 'granted') new Notification(title, { body }); } catch (e) {}
  };
  const trigger = (a) => {
    setAlert(a);
    beeper.current.beep();
    notify(`${a.test ? 'Teste: ' : ''}dólar caiu R$ ${num(a.drop, 2)} hoje`, `Comercial agora R$ ${num(a.ask)}; fechamento de ontem ${num(a.prev)}.`);
  };

  useEffect(() => {
    if (!on || !com) return;
    const lv = levelToFire({ info, qDay: dayOf(com.ts), today: today(), fired });
    if (!lv) return;
    const f = { day: today(), level: lv };
    setFired(f); save('alarm', f);
    trigger({ level: lv, drop: info.drop, prev: info.prev, ask: com.ask, ts: com.ts, test: false });
  }, [com && com.ts, on, threshold]);

  // ADR-010: com o alarme ligado, avisa uma vez por dia quando o preço entra na zona de compra.
  useEffect(() => {
    if (!on || !com || zone !== 'oportuna' || dayOf(com.ts) !== today()) return;
    if (load('zonealert', { day: '' }).day === today()) return;
    save('zonealert', { day: today() });
    setAlert({ zone: true, ask: com.ask, ts: com.ts });
    beeper.current.beep();
    notify('Momento oportuno para comprar dólar', `Comercial a R$ ${num(com.ask)}, abaixo da sua faixa de compra.`);
  }, [com && com.ts, on, zone]);

  useEffect(() => {
    if (!alert) { document.title = baseTitle.current; return; }
    document.title = alert.zone ? 'Momento oportuno: dólar a R$ ' + num(alert.ask) : `▼ Dólar caiu R$ ${num(alert.drop, 2)}`;
    let n = 0;
    const id = setInterval(() => { n += 1; if (n > 5) return clearInterval(id); beeper.current.beep(); }, 10000);
    return () => clearInterval(id);
  }, [alert]);

  const toggle = () => {
    beeper.current.unlock();
    if (!on && 'Notification' in window && Notification.permission === 'default') {
      try { const p = Notification.requestPermission(); if (p && p.catch) p.catch(() => {}); } catch (e) {}
    }
    setOn(!on);
  };
  const test = () => {
    beeper.current.unlock();
    const d = info ? info.drop : 0;
    setTimeout(() => trigger({ level: 0, drop: Math.max(d, threshold), prev: info ? info.prev : NaN, ask: com ? com.ask : NaN, ts: com ? com.ts : Date.now(), test: true }), 150);
  };

  return { info, alert, dismiss: () => setAlert(null), toggle, test };
}
