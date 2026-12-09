import Link from 'next/link';
import { exigirLoja } from '@/lib/auth';
import { Ic } from '@/lib/icones';
import { sair } from '../entrar/acoes';
import Nav from './Nav';
import './painel.css';

export const metadata = { title: 'Painel', robots: { index: false } };

export default async function Layout({ children }: { children: React.ReactNode }) {
  const { loja, sessao } = await exigirLoja();
  const atendente = sessao.papel === 'atendente';
  const vence = loja.assinatura_vence ? Math.ceil((new Date(loja.assinatura_vence).getTime() - Date.now()) / 864e5) : null;
  return (
    <div className="pn">
      <aside className="pn-lado">
        <img className="pn-logo" src="/marca/logo-fundo-escuro.svg" alt="Queiroz Gestão" />
        <Nav atendente={atendente} />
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
          <nav><Nav atendente={atendente} /></nav>
        </div>
        <main className="pn-corpo">
          {loja.assinatura_status === 'teste' && vence != null && !atendente && (
            <div className="aviso a-av nao-imprime" style={{ marginBottom: 18 }}><Ic n="relogio" /><div><b>Teste grátis: {vence > 0 ? `faltam ${vence} dias` : 'terminou'}.</b> Para continuar sem taxa por pedido, <a href={`https://wa.me/5534997772264?text=${encodeURIComponent(`Quero assinar o Pede Direto para a ${loja.nome}`)}`} target="_blank" style={{ fontWeight: 700 }}>fale com a Queiroz</a>.</div></div>
          )}
          {loja.assinatura_status === 'atrasada' && !atendente && (
            <div className="aviso a-er nao-imprime" style={{ marginBottom: 18 }}><Ic n="sino" /><div><b>Mensalidade em atraso.</b> Seu cardápio continua no ar. Regularize com a Queiroz pelo WhatsApp (34) 99777-2264.</div></div>
          )}
          {children}
        </main>
      </div>
    </div>
  );
}
