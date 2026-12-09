'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, type ReactNode } from 'react';
import { useApp } from '@/lib/store';

const base = process.env.NEXT_PUBLIC_BASE_PATH || '';

const ABAS = [
  { href: '/', label: 'Escala da semana' },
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
