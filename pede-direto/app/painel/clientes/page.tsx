import { exigirDono } from '@/lib/auth';
import { db } from '@/lib/db';
import { brl, dataHora, linkWhats, ORIGEM_NOME, telefoneBonito } from '@/lib/formato';
import { Ic } from '@/lib/icones';
import type { Cliente } from '@/lib/tipos';
import { siteUrl } from '@/lib/site';

export const dynamic = 'force-dynamic';

export default async function Pagina({ searchParams }: { searchParams: Promise<{ q?: string; f?: string }> }) {
  const { loja, lojaId } = await exigirDono();
  const { q = '', f = 'todos' } = await searchParams;
  let qry = db().from('pd_clientes').select('*').eq('loja_id', lojaId);
  const busca = q.replace(/[^\p{L}\p{N} ]/gu, '').trim();
  if (busca) qry = /^\d+$/.test(busca) ? qry.ilike('telefone', `%${busca}%`) : qry.ilike('nome', `%${busca}%`);
  if (f === 'sumindo') qry = qry.gte('pedidos_count', 2).lt('ultimo_pedido_em', new Date(Date.now() - 21 * 864e5).toISOString());
  if (f === 'fieis') qry = qry.gte('pedidos_count', 4);
  if (f === 'promo') qry = qry.eq('opt_in', true);
  const { data } = await qry.order(f === 'recentes' ? 'ultimo_pedido_em' : 'total_gasto', { ascending: false, nullsFirst: false }).limit(300);
  const clientes = (data || []) as Cliente[];
  const filtros = [['todos', 'Todos'], ['fieis', 'Fiéis (4+ pedidos)'], ['sumindo', 'Sumindo (21+ dias)'], ['promo', 'Aceitam promoção'], ['recentes', 'Mais recentes']];
  const url = `${await siteUrl()}/${loja.slug}`;
  return (
    <>
      <div className="pn-topo">
        <h1>Clientes</h1>
        <a className="btn btn-con" href="/api/painel/clientes"><Ic n="seta" />Baixar planilha (CSV)</a>
      </div>
      <p className="peq" style={{ marginTop: -12, marginBottom: 16 }}>Essa lista é sua. O iFood nunca te entrega nome e telefone de quem compra de você.</p>
      <form className="linha" style={{ flexWrap: 'wrap', marginBottom: 14 }}>
        <input className="inp" name="q" defaultValue={q} placeholder="Buscar por nome ou telefone" style={{ flex: 1, minWidth: 200 }} />
        <input type="hidden" name="f" value={f} />
        <button className="btn btn-con"><Ic n="busca" />Buscar</button>
      </form>
      <div className="linha" style={{ flexWrap: 'wrap', gap: 6, marginBottom: 16 }}>
        {filtros.map(([k, n]) => <a key={k} href={`?f=${k}${q ? `&q=${encodeURIComponent(q)}` : ''}`} className={`btn btn-pq ${f === k ? 'btn-pri' : 'btn-con'}`}>{n}</a>)}
      </div>
      <div className="card rolar" style={{ padding: 0 }}>
        <table className="tabela">
          <thead><tr><th>Cliente</th><th>Origem</th><th className="v">Pedidos</th><th className="v">Gastou</th><th>Último pedido</th><th>Fidelidade</th><th></th></tr></thead>
          <tbody>
            {clientes.map((c) => (
              <tr key={c.id}>
                <td><b>{c.nome}</b><div className="peq">{telefoneBonito(c.telefone)}{c.opt_in ? ' · aceita promoção' : ''}</div></td>
                <td><span className="tag t-ne">{ORIGEM_NOME[c.origem || 'direto'] || c.origem}</span></td>
                <td className="v">{c.pedidos_count}</td>
                <td className="v">{brl(Number(c.total_gasto))}</td>
                <td className="peq">{c.ultimo_pedido_em ? dataHora(c.ultimo_pedido_em) : '—'}</td>
                <td className="peq">{loja.fidelidade.tipo === 'selos' ? `${c.selos}/${loja.fidelidade.meta} selos` : loja.fidelidade.tipo === 'cashback' ? brl(Number(c.cashback)) : '—'}</td>
                <td><a className="btn btn-zap btn-pq" target="_blank" rel="noopener" href={linkWhats(c.telefone, f === 'sumindo' ? `Oi, ${c.nome.split(' ')[0]}! Tá sumido(a) da ${loja.nome} 😅 Separamos um mimo pra você voltar: ${loja.cupom_sacola ? `cupom ${loja.cupom_sacola} em ` : ''}${url}` : `Oi, ${c.nome.split(' ')[0]}! Aqui é da ${loja.nome}.`)} aria-label="WhatsApp"><Ic n="zap" /></a></td>
              </tr>
            ))}
          </tbody>
        </table>
        {clientes.length === 0 && <div className="vazio"><b>Nenhum cliente aqui</b>Cada pedido direto cadastra o cliente sozinho.</div>}
      </div>
    </>
  );
}
