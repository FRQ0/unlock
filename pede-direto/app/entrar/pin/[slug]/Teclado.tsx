'use client';
import { useState, useTransition } from 'react';
import { entrarComPin } from './acoes';

const TECLAS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '⌫'];

export function TecladoPin({ slug }: { slug: string }) {
  const [v, setV] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [tela, setTela] = useState<{ nome: string; url: string } | null>(null);
  const [tremer, setTremer] = useState(false);
  const [pend, start] = useTransition();

  function tecla(k: string) {
    if (pend || !k) return;
    navigator.vibrate?.(8);
    const novo = k === '⌫' ? v.slice(0, -1) : (v + k).slice(0, 4);
    setV(novo); setErro(null); setTela(null);
    if (novo.length < 4) return;
    start(async () => {
      const r = await entrarComPin(slug, novo);
      if (r.ok) { location.href = '/painel'; return; }
      setErro(r.erro); setTela(r.tela || null); setV('');
      setTremer(true); setTimeout(() => setTremer(false), 400); navigator.vibrate?.([30, 40, 30]);
    });
  }

  return (
    <div>
      <style>{`.pin-pontos{display:flex;gap:14px;justify-content:center;margin:4px 0 18px}.pin-pontos i{width:16px;height:16px;border-radius:50%;border:2px solid var(--linha);transition:all .15s}.pin-pontos i.f{background:var(--laranja);border-color:var(--laranja)}.pin-pontos.tremer{animation:tremer .35s}@keyframes tremer{25%{transform:translateX(-8px)}75%{transform:translateX(8px)}}.pin-teclas{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}.pin-teclas button{height:62px;border-radius:18px;border:1px solid var(--linha);background:var(--bg3);color:var(--tinta);font-family:var(--fd);font-size:24px;font-weight:700;cursor:pointer;touch-action:manipulation}.pin-teclas button:active{transform:scale(.95);background:var(--laranja-vidro)}`}</style>
      <div className={`pin-pontos ${tremer ? 'tremer' : ''}`} aria-label={`${v.length} de 4 números digitados`}>{[0, 1, 2, 3].map((i) => <i key={i} className={i < v.length || pend ? 'f' : ''} />)}</div>
      <div className="pin-teclas">{TECLAS.map((k, i) => (k ? <button key={i} type="button" onClick={() => tecla(k)} disabled={pend} aria-label={k === '⌫' ? 'Apagar' : k}>{k}</button> : <span key={i} />))}</div>
      <p role="status" className="peq" style={{ minHeight: 22, marginTop: 14, color: erro ? 'var(--erro)' : undefined }}>{pend ? 'Conferindo…' : erro}</p>
      {tela && <a className="btn btn-con btn-bloco" href={tela.url} style={{ marginTop: 6 }}>Abrir a {tela.nome}</a>}
    </div>
  );
}
