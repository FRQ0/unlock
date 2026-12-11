'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, type ReactNode } from 'react';
import { useApp } from '@/lib/store';

const base = process.env.NEXT_PUBLIC_BASE_PATH || '';

const ABAS = [
  { href: '/', label: 'Escala da semana' },
  { href: '/mes/', label: 'Mês' },
  { href: '/equipe/', label: 'Equipe' },
  { href: '/horarios/', label: 'Horários e regras' },
];

/** Barra de cima: logo do estabelecimento, as 3 telas e se está salvo. */
export function Topo() {
  const { data, sync } = useApp();
  const path = usePathname();
  const norm = (p: string) => (p.endsWith('/') ? p : p + '/');
  return (
    <header className="topo noprint">
      <div className="topo-in">
        <Link href="/" aria-label="Início">
          <img className="logo" src={`${base}/marca/logo-fundo-escuro.svg`} alt={data.company.name} width={117} height={34} />
        </Link>
        <span className="sep" />
        <span className="nome">Escala</span>
        <nav className="abas">
          {ABAS.map((a) => (
            <Link key={a.href} href={a.href} className={norm(path) === a.href ? 'on' : ''}>
              {a.label}
            </Link>
          ))}
        </nav>
        <span className={`nuvem ${sync}`} title="Os dados ficam salvos na nuvem e aparecem igual em qualquer computador.">
          <i />
          {sync === 'nuvem' ? 'Salvo' : sync === 'salvando' ? 'Salvando…' : sync === 'offline' ? 'Sem internet' : 'Neste computador'}
        </span>
      </div>
    </header>
  );
}

export function Toasts() {
  const { toasts } = useApp();
  return (
    <div className="toasts" role="status" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`toast ${t.kind}`}>
          {t.text}
        </div>
      ))}
    </div>
  );
}

export function Janela({ onClose, children }: { onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);
  return (
    <div className="fundo" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="janela" role="dialog" aria-modal>
        {children}
      </div>
    </div>
  );
}

type Grupo<R, E> = { r: R; emps: E[] };
/** 'todas' = uma folha com todo mundo · 'cada' = uma folha por função · id da função = só ela */
export function folhasPorFuncao<R extends { id: string }, E>(grupos: Grupo<R, E>[], funcao: string): Grupo<R, E>[][] {
  if (funcao === 'todas') return [grupos];
  if (funcao === 'cada') return grupos.map((g) => [g]);
  const g = grupos.filter((x) => x.r.id === funcao);
  return [g.length ? g : grupos];
}

/** Escolhe o que aparece e o que sai na impressão: todo mundo junto, uma folha por função ou uma função só. */
export function EscolhaFuncao({ roles, value, onChange }: { roles: { id: string; name: string }[]; value: string; onChange: (v: string) => void }) {
  return (
    <label className="escolha-funcao">
      <span>Mostrar</span>
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="todas">Todas as funções juntas</option>
        <option value="cada">Uma folha para cada função</option>
        {roles.map((r) => (
          <option key={r.id} value={r.id}>
            Só {r.name.toLowerCase()}
          </option>
        ))}
      </select>
    </label>
  );
}
