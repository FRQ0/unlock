import { exigirAdmin } from '@/lib/auth';
import { db } from '@/lib/db';
import { brl } from '@/lib/formato';
import { PLANOS, type PlanoId } from '@/lib/planos';
import { inicioMes } from '@/lib/numeros';
import { Ic } from '@/lib/icones';
import { sair } from '../entrar/acoes';
import { atualizarLoja, entrarComo } from './acoes';
import { FormAcao } from '../painel/ui';
import '../painel/painel.css';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Admin Queiroz', robots: { index: false } };

export default async function Admin() {
  await exigirAdmin();
  const mes = inicioMes().toISOString();
  const [{ data: lojas }, { data: peds }] = await Promise.all([
    db().from('pd_lojas').select('id,slug,nome,plano,assinatura_status,assinatura_vence,taxa_ifood,criado_em,whatsapp').order('criado_em', { ascending: false }),
    db().from('pd_pedidos').select('loja_id,total').gte('criado_em', mes).neq('status', 'cancelado').limit(50000),
  ]);
  const porLoja = new Map<string, { n: number; v: number }>();
  for (const p of peds || []) { const r = porLoja.get(p.loja_id) || { n: 0, v: 0 }; r.n++; r.v += Number(p.total); porLoja.set(p.loja_id, r); }
  const ls = lojas || [];
  const ativas = ls.filter((l) => l.assinatura_status === 'ativa');
  const mrr = ativas.reduce((s, l) => s + (PLANOS[l.plano as PlanoId]?.preco || 0), 0);
  const economia = ls.reduce((s, l) => s + ((porLoja.get(l.id)?.v || 0) * Number(l.taxa_ifood)) / 100, 0);
  const tag = { teste: 't-av', ativa: 't-ok', atrasada: 't-er', cancelada: 't-ne' } as Record<string, string>;
  return (
    <main className="pn-corpo" style={{ maxWidth: 1200, margin: '0 auto' }}>
      <div className="pn-topo">
        <img src="/marca/logo-fundo-escuro.svg" alt="Queiroz Gestão" style={{ height: 30 }} />
        <h1 style={{ marginLeft: 12 }}>Admin · Pede Direto</h1>
        <a href="/cadastro" className="btn btn-pri btn-pq" target="_blank"><Ic n="mais" />Nova loja</a>
        <form action={sair}><button className="btn btn-con btn-pq"><Ic n="sair" />Sair</button></form>
      </div>
      <div className="grade g4" style={{ marginBottom: 20 }}>
        <div className="kpi forte"><span className="rot">Receita mensal (MRR)</span><strong>{brl(mrr)}</strong><span className="peq">{ativas.length} lojas pagantes</span></div>
        <div className="kpi"><span className="rot">Lojas</span><strong>{ls.length}</strong><span className="peq">{ls.filter((l) => l.assinatura_status === 'teste').length} em teste · {ls.filter((l) => l.assinatura_status === 'atrasada').length} atrasadas</span></div>
        <div className="kpi"><span className="rot">Pedidos no mês</span><strong>{(peds || []).length}</strong><span className="peq">todas as lojas</span></div>
        <div className="kpi"><span className="rot">Economia gerada no mês</span><strong>{brl(economia)}</strong><span className="peq">argumento de venda</span></div>
      </div>
      <div className="card rolar" style={{ padding: 0 }}>
        <table className="tabela">
          <thead><tr><th>Loja</th><th className="v">Pedidos/mês</th><th className="v">Economia</th><th>Plano · situação · vence</th><th></th></tr></thead>
          <tbody>{ls.map((l) => {
            const r = porLoja.get(l.id) || { n: 0, v: 0 };
            return (
              <tr key={l.id}>
                <td><b>{l.nome}</b><div className="peq"><a href={`/${l.slug}`} target="_blank">/{l.slug}</a>{l.whatsapp ? ` · ${l.whatsapp}` : ''}</div></td>
                <td className="v">{r.n}</td>
                <td className="v">{brl((r.v * Number(l.taxa_ifood)) / 100)}</td>
                <td>
                  <FormAcao acao={atualizarLoja} className="linha" style={{ gap: 6, flexWrap: 'wrap' }}>
                    <input type="hidden" name="id" value={l.id} />
                    <select name="plano" className="inp" defaultValue={l.plano} style={{ width: 'auto', minHeight: 36, padding: '4px 8px', fontSize: 13 }}>{Object.entries(PLANOS).map(([k, p]) => <option key={k} value={k}>{p.nome} {brl(p.preco)}</option>)}</select>
                    <select name="status" className="inp" defaultValue={l.assinatura_status} style={{ width: 'auto', minHeight: 36, padding: '4px 8px', fontSize: 13 }}>{['teste', 'ativa', 'atrasada', 'cancelada'].map((s) => <option key={s}>{s}</option>)}</select>
                    <input type="date" name="vence" className="inp" defaultValue={l.assinatura_vence || ''} style={{ width: 'auto', minHeight: 36, padding: '4px 8px', fontSize: 13 }} />
                    <button className="btn btn-con btn-pq">Salvar</button>
                    <span className={`tag ${tag[l.assinatura_status]}`}>{l.assinatura_status}</span>
                  </FormAcao>
                </td>
                <td><form action={entrarComo.bind(null, l.id)}><button className="btn btn-pri btn-pq">Entrar como</button></form></td>
              </tr>
            );
          })}</tbody>
        </table>
      </div>
    </main>
  );
}
