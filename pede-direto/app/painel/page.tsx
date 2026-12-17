import { exigirLoja } from '@/lib/auth';
import { numerosLoja } from '@/lib/numeros';
import { estaAberta } from '@/lib/horario';
import { brl } from '@/lib/formato';
import { Suspense } from 'react';
import Quadro from './Quadro';
import Resultados from './Resultados';
import Abertura from './Abertura';
import SalaoAgora from './SalaoAgora';
import { salaoDaLoja } from '@/lib/salao';

export const dynamic = 'force-dynamic';

export default async function Inicio() {
  const { loja, sessao } = await exigirLoja();
  const [n, salao] = await Promise.all([sessao.papel === 'atendente' ? null : numerosLoja(loja, { leve: true }), salaoDaLoja(loja.id)]);
  const meta = loja.meta_direto || 50;
  return (
    <>
      <div className="pn-topo">
        <h1>{salao ? 'Agora no restaurante' : 'Pedidos'}</h1>
        <Abertura modo={loja.modo_abertura} aberta={estaAberta(loja)} />
      </div>
      {salao && <SalaoAgora deliveryHoje={n?.fatHoje ?? 0} />}
      {salao && <h2 style={{ fontFamily: 'var(--fd)', fontSize: 22, letterSpacing: '-.03em', margin: '0 0 12px' }}>Delivery</h2>}
      {n && (
        <>
          <section className="economia entra">
            <div style={{ position: 'relative', zIndex: 1 }}>
              <span className="rot">Você deixou de pagar ao iFood este mês</span>
              <strong className="num">{brl(n.economiaMes)}</strong>
              <span style={{ fontSize: 14, fontWeight: 600 }}>{n.pedidosMes} pedidos diretos · {brl(n.fatMes)} sem taxa de {n.taxa}%</span>
            </div>
            <div style={{ position: 'relative', zIndex: 1, minWidth: 220 }}>
              <div className="entre" style={{ fontSize: 13, fontWeight: 700, marginBottom: 6 }}><span>{n.pctDireto}% dos pedidos já vêm direto</span><span>Meta {meta}%</span></div>
              <div className="barra"><i style={{ width: `${Math.min(100, (n.pctDireto / meta) * 100)}%` }} /></div>
              {!n.ifood && <span style={{ fontSize: 12, fontWeight: 600, opacity: .75 }}>Lance os pedidos do iFood em Sair do iFood para a % ficar exata.</span>}
            </div>
          </section>
          <div className="grade g4" style={{ margin: '14px 0 26px' }}>
            <div className="kpi"><span className="rot">Vendas hoje</span><strong>{brl(n.fatHoje)}</strong><span className="peq">{n.pedidosHoje} pedidos</span></div>
            <div className="kpi"><span className="rot">Ticket médio</span><strong>{brl(n.ticket)}</strong><span className="peq">no mês</span></div>
            <div className="kpi"><span className="rot">Voltaram este mês</span><strong>{n.voltaram}</strong><span className="peq">{n.novos} clientes novos</span></div>
            <div className="kpi"><span className="rot">Nota média</span><strong>{n.notaMedia ?? '—'}</strong><span className="peq">{n.avaliacoes} avaliações · {n.cliquesGoogle} no Google</span></div>
          </div>
        </>
      )}
      <Quadro slug={loja.slug} />
      {sessao.papel !== 'atendente' && (
        <Suspense fallback={<p className="peq" style={{ marginTop: 30 }}>Carregando resultados do mês…</p>}>
          <Resultados loja={loja} />
        </Suspense>
      )}
    </>
  );
}
