'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import { Brand } from '@/components/ui';
import { useApp } from '@/lib/store';

const NAV = [
  { href: '/painel/', label: 'Escala', ic: '▦' },
  { href: '/painel/pedidos/', label: 'Pedidos', ic: '⇄' },
  { href: '/painel/equipe/', label: 'Equipe', ic: '◉' },
  { href: '/painel/regras/', label: 'Regras', ic: '⚙' },
  { href: '/painel/relatorios/', label: 'Relatórios', ic: '▤' },
  { href: '/painel/config/', label: 'Configurações', ic: '☰' },
];

export default function PainelLayout({ children }: { children: ReactNode }) {
  const { state, data, setCompany, sync, espaco, toast } = useApp();
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const pending = data.requests.filter((r) => r.status === 'aguardando').length;
  const norm = (p: string) => (p.endsWith('/') ? p : p + '/');
  return (
    <div className="shell">
      <aside className={`side${open ? ' open' : ''}`}>
        <div className="row between">
          <Link href="/" style={{ textDecoration: 'none' }}>
            <Brand />
          </Link>
          {open && (
            <button className="iconbtn" onClick={() => setOpen(false)} aria-label="Fechar menu">
              ✕
            </button>
          )}
        </div>
        <div className="company">
          <span className="mono muted label">// EMPRESA</span>
          <select className="input" value={state.currentId} onChange={(e) => setCompany(e.target.value)} aria-label="Empresa">
            {state.order.map((id) => (
              <option key={id} value={id}>
                {state.companies[id].company.name}
              </option>
            ))}
          </select>
        </div>
        <nav className="nav" onClick={() => setOpen(false)}>
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} className={norm(path) === n.href ? 'on' : ''}>
              <span className="ic">{n.ic}</span>
              {n.label}
              {n.label === 'Pedidos' && pending > 0 && <span className="count">{pending}</span>}
            </Link>
          ))}
        </nav>
        <div className="bottom">
          <Link href="/m/" className="btn sm" target="_blank">
            📱 App do funcionário
          </Link>
          <Link href="/admin/" className="btn sm ghost">
            Todas as empresas
          </Link>
          {espaco && (
            <button
              className="btn sm"
              onClick={async () => {
                const url = `${location.origin}${process.env.NEXT_PUBLIC_BASE_PATH || ''}/m/?e=${espaco}`;
                try {
                  await navigator.clipboard.writeText(url);
                  toast('Link da equipe copiado. Manda no grupo do WhatsApp.');
                } catch {
                  prompt('Copie o link da equipe:', url);
                }
              }}
            >
              🔗 Copiar link da equipe
            </button>
          )}
          <span className={`syncst ${sync}`}>
            <i />
            {sync === 'nuvem' ? 'Salvo na nuvem' : sync === 'salvando' ? 'Salvando…' : sync === 'offline' ? 'Sem internet · guardado aqui' : 'Dados neste aparelho'}
          </span>
        </div>
      </aside>
      <div style={{ minWidth: 0 }}>
        <div className="topbar-m noprint">
          <Brand />
          <button className="iconbtn" onClick={() => setOpen(true)} aria-label="Abrir menu">
            ☰{pending > 0 && <span className="count" style={{ position: 'absolute', marginLeft: 26, marginTop: -22 }}>{pending}</span>}
          </button>
        </div>
        <main className="main">{children}</main>
      </div>
    </div>
  );
}
