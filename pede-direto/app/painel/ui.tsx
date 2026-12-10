'use client';
import { useEffect, useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Ic } from '@/lib/icones';

type R = { ok: boolean; erro?: string; msg?: string };

export function Toast({ msg, onFim }: { msg: string | null; onFim: () => void }) {
  useEffect(() => { if (!msg) return; const t = setTimeout(onFim, 2400); return () => clearTimeout(t); }, [msg, onFim]);
  return msg ? <div className="toast-p" role="status"><Ic n="ok" style={{ color: 'var(--ok)', verticalAlign: '-4px', marginRight: 6 }} />{msg}</div> : null;
}

/** Formulário que chama uma server action, mostra erro/sucesso e atualiza a tela. */
export function FormAcao({ acao, children, limpar, className, style, onOk }: { acao: (fd: FormData) => Promise<R>; children: React.ReactNode; limpar?: boolean; className?: string; style?: React.CSSProperties; onOk?: () => void }) {
  const [erro, setErro] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [pend, start] = useTransition();
  const ref = useRef<HTMLFormElement>(null);
  const router = useRouter();
  return (
    <form ref={ref} className={className} style={style} onSubmit={(e) => {
      e.preventDefault();
      const fd = new FormData(e.currentTarget);
      start(async () => {
        const r = await acao(fd);
        if (r.ok) { setErro(null); setMsg(r.msg || 'Salvo'); if (limpar) ref.current?.reset(); router.refresh(); onOk?.(); } else setErro(r.erro || 'Algo deu errado.');
      });
    }}>
      <fieldset disabled={pend} style={{ border: 0, display: 'contents' }}>{children}</fieldset>
      {erro && <div className="aviso a-er" role="alert" style={{ marginTop: 10 }}><Ic n="x" /><div>{erro}</div></div>}
      <Toast msg={msg} onFim={() => setMsg(null)} />
    </form>
  );
}

/** Botão que chama uma ação com argumentos já prontos. */
export function BotaoAcao({ acao, children, className = 'btn btn-con btn-pq', confirmar, title }: { acao: () => Promise<R>; children: React.ReactNode; className?: string; confirmar?: string; title?: string }) {
  const [pend, start] = useTransition();
  const router = useRouter();
  return (
    <button type="button" className={className} disabled={pend} title={title} aria-label={title} onClick={() => {
      if (confirmar && !confirm(confirmar)) return;
      start(async () => { const r = await acao(); if (!r.ok && r.erro) alert(r.erro); router.refresh(); });
    }}>{children}</button>
  );
}

export function Chave({ marcado, acao, rotulo }: { marcado: boolean; acao: (v: boolean) => Promise<R>; rotulo: string }) {
  const [v, setV] = useState(marcado);
  const [pend, start] = useTransition();
  const router = useRouter();
  useEffect(() => setV(marcado), [marcado]);
  return (
    <input type="checkbox" role="switch" className="chave" aria-label={rotulo} title={rotulo} checked={v} disabled={pend}
      onChange={(e) => { const n = e.target.checked; setV(n); start(async () => { const r = await acao(n); if (!r.ok) { setV(!n); if (r.erro) alert(r.erro); } router.refresh(); }); }} />
  );
}

export function Copiar({ texto, rotulo = 'Copiar', className = 'btn btn-con btn-pq' }: { texto: string; rotulo?: string; className?: string }) {
  const [ok, setOk] = useState(false);
  return <button type="button" className={className} onClick={() => { navigator.clipboard?.writeText(texto); setOk(true); setTimeout(() => setOk(false), 1600); }}><Ic n={ok ? 'ok' : 'copiar'} />{ok ? 'Copiado' : rotulo}</button>;
}

export function Imprimir({ children, className = 'btn btn-pri btn-pq' }: { children: React.ReactNode; className?: string }) {
  return <button type="button" className={className} onClick={() => window.print()}>{children}</button>;
}
