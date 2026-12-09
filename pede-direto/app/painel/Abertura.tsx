'use client';
import { useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { mudarAbertura } from './acoes';

export default function Abertura({ modo, aberta }: { modo: 'auto' | 'aberta' | 'fechada'; aberta: boolean }) {
  const [pend, start] = useTransition();
  const router = useRouter();
  return (
    <div className="linha" style={{ gap: 8, flexWrap: 'wrap' }}>
      <span className={`tag ${aberta ? 't-ok' : 't-er'}`}>{aberta ? 'Loja aberta' : 'Loja fechada'}</span>
      <select className="inp" style={{ width: 'auto', minHeight: 38, padding: '6px 10px', fontSize: 14 }} value={modo} disabled={pend}
        onChange={(e) => start(async () => { await mudarAbertura(e.target.value as 'auto'); router.refresh(); })} aria-label="Abertura da loja">
        <option value="auto">Seguir horário</option>
        <option value="aberta">Abrir agora</option>
        <option value="fechada">Fechar agora</option>
      </select>
    </div>
  );
}
