import { exigirDono } from '@/lib/auth';
import { numerosLoja } from '@/lib/numeros';
import { brl, dataHora } from '@/lib/formato';
import { Ic } from '@/lib/icones';

export const dynamic = 'force-dynamic';

export default async function Pagina() {
  const { loja } = await exigirDono();
  const n = await numerosLoja(loja);
  const max = Math.max(1, ...n.porDia.map((d) => d.valor));
  const varMes = n.fatMesAnt ? Math.round(((n.fatMes - n.fatMesAnt) / n.fatMesAnt) * 100) : null;
  const plano = { essencial: 197, pro: 347, rede: 597 }[loja.plano as 'pro'] || 197;
  return (
    <>
      <div className="pn-topo"><h1>Resultados</h1></div>
      <section className="economia" style={{ marginBottom: 14 }}>
        <div style={{ position: 'relative', zIndex: 1 }}>
          <span className="rot">O sistema se pagou?</span>
          <strong className="num">{n.economiaMes >= plano ? `Sim, ${(n.economiaMes / plano).toFixed(1).replace('.', ',')}x` : `${Math.round((n.economiaMes / plano) * 100)}% pago`}</strong>
          <span style={{ fontSize: 14, fontWeight: 600 }}>Economia de {brl(n.economiaMes)} contra mensalidade de {brl(plano)} · sobra {brl(Math.max(0, n.economiaMes - plano))}</span>
        </div>
      </section>
      <div className="grade g4" style={{ marginBottom: 18 }}>
        <div className="kpi"><span className="rot">Vendas no mês</span><strong>{brl(n.fatMes)}</strong>{varMes != null && <span className={`tag ${varMes >= 0 ? 't-ok' : 't-er'}`}>{varMes >= 0 ? '▲' : '▼'} {Math.abs(varMes)}% vs mês passado</span>}</div>
        <div className="kpi"><span className="rot">Pedidos no mês</span><strong>{n.pedidosMes}</strong><span className="peq">{n.recompras} recompras</span></div>
        <div className="kpi"><span className="rot">Clientes</span><strong>{n.totalClientes}</strong><span className="peq">{n.optIn} aceitam promoção</span></div>
        <div className="kpi"><span className="rot">Avaliação</span><strong>{n.notaMedia ?? '—'} <Ic n="estrela" style={{ width: 20, height: 20, fill: 'var(--aviso)', stroke: 'none', verticalAlign: '-2px' }} /></strong><span className="peq">{n.cliquesGoogle} foram ao Google</span></div>
      </div>
      <div className="grade g2" style={{ alignItems: 'start' }}>
        <section className="card">
          <h2 className="h3" style={{ marginBottom: 16 }}>Vendas dos últimos 14 dias</h2>
          <div className="grafico">{n.porDia.map((d) => <div key={d.dia} style={{ height: `${(d.valor / max) * 100}%` }}><span>{brl(d.valor)} · {d.pedidos}</span></div>)}</div>
          <div className="dias">{n.porDia.map((d) => <span key={d.dia}>{d.dia.slice(8)}</span>)}</div>
        </section>
        <section className="card">
          <h2 className="h3" style={{ marginBottom: 12 }}>Mais vendidos no mês</h2>
          {n.top.length === 0 && <p className="peq">Sem vendas ainda.</p>}
          {n.top.map((t, i) => (
            <div key={t.nome} className="entre" style={{ padding: '9px 0', borderBottom: '1px solid var(--g700)' }}>
              <span><b className="laranja">{i + 1}.</b> {t.nome}</span><span className="peq num">{t.qtd} · {brl(t.valor)}</span>
            </div>
          ))}
        </section>
      </div>
      <section className="card" style={{ marginTop: 18 }}>
        <h2 className="h3">Reclamações para resolver</h2>
        <p className="peq" style={{ margin: '4px 0 12px' }}>Notas de 1 a 3. Responder rápido faz o cliente voltar.</p>
        {n.reclamacoes.length === 0 && <p className="peq">Nenhuma reclamação. 👏</p>}
        {n.reclamacoes.map((r) => (
          <div key={r.id} className="aviso a-av" style={{ marginBottom: 8 }}><Ic n="estrela" /><div><b>Pedido #{r.numero} · nota {r.nota}</b> · {r.avaliado_em ? dataHora(r.avaliado_em) : ''}<br />{r.comentario || 'Sem comentário.'}</div></div>
        ))}
      </section>
    </>
  );
}
