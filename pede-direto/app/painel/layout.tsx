import Link from 'next/link';
import { exigirLoja } from '@/lib/auth';
import { Ic } from '@/lib/icones';
import { sair } from '../entrar/acoes';
import Nav from './Nav';
import { salaoDaLoja } from '@/lib/salao';
import './painel.css';

export const metadata = { title: 'Painel', robots: { index: false } };

export default async function Layout({ children }: { children: React.ReactNode }) {
  const { loja, sessao } = await exigirLoja();
  const atendente = sessao.papel === 'atendente';
  const salao = !!(await salaoDaLoja(loja.id));
  return (
    <div className="pn">
      <aside className="pn-lado">
        <img className="pn-logo" src="/marca/logo-fundo-escuro.svg" alt="Queiroz Gestão" />
        <Nav atendente={atendente} salao={salao} />
        <div className="pn-rodape">
          <b style={{ fontSize: 14 }}>{loja.nome}</b>
          <a href={`/${loja.slug}`} target="_blank" className="btn btn-con btn-pq">Ver minha loja <Ic n="seta" /></a>
          {sessao.papel === 'admin' && <Link href="/admin" className="btn btn-txt btn-pq">← Voltar ao admin</Link>}
          <form action={sair}><button className="btn btn-txt btn-pq" style={{ color: 'var(--g400)' }}><Ic n="sair" />Sair</button></form>
        </div>
      </aside>
      <div style={{ minWidth: 0 }}>
        <div className="pn-cel">
          <div className="pn-cel-topo">
            <img src="/marca/logo-fundo-escuro.svg" alt="Queiroz Gestão" style={{ height: 24 }} />
            <div className="linha" style={{ gap: 6 }}>
              <a href={`/${loja.slug}`} target="_blank" className="btn btn-con btn-pq">Minha loja</a>
              <form action={sair}><button className="btn btn-con btn-pq" aria-label="Sair"><Ic n="sair" /></button></form>
            </div>
          </div>
          <nav><Nav atendente={atendente} salao={salao} /></nav>
        </div>
        <main className="pn-corpo">
          {children}
        </main>
      </div>
    </div>
  );
}
