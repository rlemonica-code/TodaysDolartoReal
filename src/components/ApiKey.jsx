import React, { useEffect, useRef, useState } from 'react';
import { extractKey, maskKey, testKey } from '../lib/key.js';
import { SIGNUP } from '../lib/api.js';
import { load, save } from '../lib/storage.js';
import { hm } from '../lib/format.js';

const DASH = 'https://awesomeapi.com.br/';

const MSG = {
  ok: 'Chave conectada. Os dados chegam sem cache.',
  bad: 'A AwesomeAPI recusou esta chave. Confira se copiou a chave inteira ou gere outra na sua conta.',
  quota: 'A chave funciona, mas a cota deste mês acabou.',
  net: 'Chave salva. Não deu para testar agora (sem internet ou API fora do ar); o painel tenta de novo sozinho.',
  empty: 'Não achei uma chave no que foi colado. Ela começa com sk_ ou pk_.',
  clip: 'O iPad não liberou a área de transferência. Toque no campo, segure e escolha Colar.',
};

// Painel da chave: colar com um toque, testar na hora e mostrar se está valendo.
export function ApiKey({ token, setToken }) {
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [st, setSt] = useState(() => { const v = load('keyst', null); return v && v.k ? v : null; });
  const [edit, setEdit] = useState(!token);
  const inp = useRef(null);

  useEffect(() => { save('keyst', st); }, [st]);
  useEffect(() => { if (!token) setEdit(true); }, [token]);

  const apply = async (raw) => {
    const k = extractKey(raw);
    if (!k) { setSt({ k: 'empty', at: Date.now() }); return; }
    setBusy(true); setSt({ k: 'testing', at: Date.now() });
    const r = await testKey(k);
    setBusy(false); setSt({ k: r.k, at: Date.now() });
    // Chave recusada não substitui a que já estava valendo.
    if (r.k !== 'bad') { setToken(k); setDraft(''); setEdit(false); }
  };

  const paste = async () => {
    try {
      const t = await navigator.clipboard.readText();
      if (t) { apply(t); return; }
    } catch (e) { /* cai no aviso abaixo */ }
    setSt({ k: 'clip', at: Date.now() });
    inp.current && inp.current.focus();
  };

  const retest = async () => {
    setBusy(true); setSt({ k: 'testing', at: Date.now() });
    const r = await testKey(token);
    setBusy(false); setSt({ k: r.k, at: Date.now() });
  };

  const remove = () => { setToken(''); setSt(null); setEdit(true); };

  const tone = !st ? '' : st.k === 'ok' ? 'good' : st.k === 'testing' ? '' : st.k === 'net' || st.k === 'quota' ? 'warn' : 'bad';
  const text = st && (st.k === 'testing' ? 'Testando a chave…' : MSG[st.k]);

  return (
    <section className="key" aria-labelledby="key-h">
      <h3 id="key-h">Chave da AwesomeAPI</h3>

      {token && !edit ? (
        <div className="key-on">
          <div className="key-chip">
            <span className={'key-dot ' + (st && st.k === 'ok' ? 'good' : st && st.k === 'bad' ? 'bad' : '')} aria-hidden="true" />
            <code>{maskKey(token)}</code>
          </div>
          <div className="row-ctrl">
            <button className="btn" onClick={retest} disabled={busy}>Testar</button>
            <button className="btn" onClick={() => { setEdit(true); setTimeout(() => inp.current && inp.current.focus(), 30); }}>Trocar</button>
            <button className="btn" onClick={remove}>Remover</button>
          </div>
        </div>
      ) : (
        <>
          <ol className="key-steps">
            <li>Entre na sua conta da <a href={DASH} target="_blank" rel="noopener">AwesomeAPI</a> (ou <a href={SIGNUP} target="_blank" rel="noopener">crie uma grátis</a>) e copie a chave.</li>
            <li>Volte aqui e toque em <b>Colar chave</b>. Pode copiar a linha inteira, até com "Chave:" na frente.</li>
          </ol>
          <button className="btn on key-paste" onClick={paste} disabled={busy}>Colar chave</button>
          <form className="row key-form" onSubmit={(e) => { e.preventDefault(); apply(draft); }}>
            <input ref={inp} id="tk" className="inp" type="text" placeholder="ou cole aqui: sk_…" aria-label="Chave da API"
              autoComplete="off" autoCapitalize="off" autoCorrect="off" spellCheck={false}
              value={draft} onChange={(e) => setDraft(e.target.value)}
              onPaste={(e) => { const t = e.clipboardData && e.clipboardData.getData('text'); if (t) { e.preventDefault(); apply(t); } }} />
            <button className="btn" type="submit" disabled={!draft.trim() || busy}>Salvar</button>
          </form>
          {token && <button className="linkbtn" onClick={() => setEdit(false)}>Cancelar e manter a chave atual</button>}
        </>
      )}

      {text && <p className={'key-msg ' + tone} role="status">{text}{st.k === 'ok' ? ` Testada às ${hm(st.at)}.` : ''}</p>}
      <p className="note">A chave fica guardada só neste aparelho e vai junto nas leituras da cotação. Cada teste gasta 1 requisição da cota.</p>
    </section>
  );
}
