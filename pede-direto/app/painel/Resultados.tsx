import { numerosLoja } from '@/lib/numeros';
import { brl, dataHora } from '@/lib/formato';
import { Ic } from '@/lib/icones';
import type { Loja } from '@/lib/tipos';

/** Resultados do mês (antes era uma aba separada; agora fica no Início, embaixo dos pedidos). Carrega depois, para o Início abrir rápido. */
export default async function Resultados({ loja }: { loja: Loja }) {
  const n = await numerosLoja(loja);
  const max = Math.max(1, ...n.porDia.map((d) => d.valor));
  const varMes = n.fatMesAnt ? Math.round(((n.fatMes - n.fatMesAnt) / n.fatMesAnt) * 100) : null;
  return (
    <section id="resultados" style={{ marginTop: 30 }}>
      <h2 style={{ fontFamily: 'var(--fd)', fontSize: 22, letterSpacing: '-.03em', margin: '0 0 12px' }}>Resultados do mês</h2>
      <div className="grade g3" style={{ marginBottom: 18 }}>
        <div className="kpi"><span className="rot">Vendas no mês</span><strong>{brl(n.fatMes)}</strong>{varMes != null && <span className={`tag ${varMes >= 0 ? 't-ok' : 't-er'}`}>{varMes >= 0 ? '▲' : '▼'} {Math.abs(varMes)}% vs mês passado</span>}</div>
        <div className="kpi"><span className="rot">Pedidos no mês</span><strong>{n.pedidosMes}</strong><span className="peq">{n.recompras} recompras</span></div>
        <div className="kpi"><span className="rot">Clientes</span><strong>{n.totalClientes}</strong><span className="peq">{n.optIn} aceitam promoção</span></div>
      </div>
      <section className="card" style={{ marginBottom: 18, display: 'flex', gap: 18, alignItems: 'center', flexWrap: 'wrap' }}>
        <div style={{ flex: 1, minWidth: 220 }}>
          <span className="rot">Sugestão de acompanhamento</span>
          <strong style={{ display: 'block', fontFamily: 'var(--fd)', fontSize: 34, fontWeight: 800, letterSpacing: '-.04em', margin: '6px 0 2px' }} className="num">+ {brl(n.sugestoes.valor)}</strong>
          <span className="peq">vendidos a mais este mês com o “Combina com” · {n.sugestoes.qtd} {n.sugestoes.qtd === 1 ? 'item' : 'itens'}</span>
        </div>
        <a href="/painel/cardapio" className="btn btn-con btn-pq">Escolher sugestões no cardápio <Ic n="seta" /></a>
      </section>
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
    </section>
  );
}
