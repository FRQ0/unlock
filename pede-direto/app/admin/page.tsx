import { exigirAdmin } from '@/lib/auth';
import { db } from '@/lib/db';
import { brl } from '@/lib/formato';
import { inicioMes } from '@/lib/numeros';
import { Ic } from '@/lib/icones';
import { sair } from '../entrar/acoes';
import { atualizarLoja, criarCliente, entrarComo } from './acoes';
import { FormAcao } from '../painel/ui';
import '../painel/painel.css';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Queiroz Gestão · Clientes', robots: { index: false } };

const pq = { width: 'auto', height: 38, padding: '0 12px', fontSize: 14 } as const;

export default async function Admin() {
  await exigirAdmin();
  const mes = inicioMes().toISOString();
  const [{ data: lojas }, { data: peds }] = await Promise.all([
    db().from('pd_lojas').select('id,slug,nome,assinatura_status,taxa_ifood,criado_em,whatsapp').order('criado_em', { ascending: false }),
    db().from('pd_pedidos').select('loja_id,total').gte('criado_em', mes).neq('status', 'cancelado').limit(50000),
  ]);
  const porLoja = new Map<string, { n: number; v: number }>();
  for (const p of peds || []) { const r = porLoja.get(p.loja_id) || { n: 0, v: 0 }; r.n++; r.v += Number(p.total); porLoja.set(p.loja_id, r); }
  const ls = lojas || [];
  return (
    <main className="pn-corpo" style={{ maxWidth: 1200, margin: '0 auto' }}>
      <div className="pn-topo">
        <img src="/marca/logo-fundo-escuro.svg" alt="Queiroz Gestão" style={{ height: 30 }} />
        <h1 style={{ marginLeft: 12 }}>Clientes</h1>
        <form action={sair}><button className="btn btn-con btn-pq"><Ic n="sair" />Sair</button></form>
      </div>
      <p className="peq" style={{ margin: '-10px 0 20px' }}>Cada loja aqui é um sistema feito sob medida pela Queiroz Gestão. Use “Abrir painel” para ajustar tudo do jeito do cliente.</p>

      <div className="card rolar" style={{ padding: 0, marginBottom: 20 }}>
        <table className="tabela">
          <thead><tr><th>Loja</th><th className="v">Pedidos no mês</th><th className="v">Vendas no mês</th><th className="v">Ficou no caixa</th><th>Pedidos pelo site</th><th></th></tr></thead>
          <tbody>{ls.map((l) => {
            const r = porLoja.get(l.id) || { n: 0, v: 0 };
            return (
              <tr key={l.id}>
                <td><b>{l.nome}</b><div className="peq"><a href={`/${l.slug}`} target="_blank">/{l.slug}</a>{l.whatsapp ? ` · ${l.whatsapp}` : ''}</div></td>
                <td className="v">{r.n}</td>
                <td className="v">{brl(r.v)}</td>
                <td className="v">{brl((r.v * Number(l.taxa_ifood)) / 100)}</td>
                <td>
                  <FormAcao acao={atualizarLoja} className="linha" style={{ gap: 6 }}>
                    <input type="hidden" name="id" value={l.id} />
                    <select name="status" className="inp" defaultValue={l.assinatura_status === 'cancelada' ? 'cancelada' : 'ativa'} style={pq}>
                      <option value="ativa">No ar</option><option value="cancelada">Pausado</option>
                    </select>
                    <button className="btn btn-con btn-pq">Salvar</button>
                  </FormAcao>
                </td>
                <td><form action={entrarComo.bind(null, l.id)}><button className="btn btn-pri btn-pq">Abrir painel</button></form></td>
              </tr>
            );
          })}</tbody>
        </table>
        {ls.length === 0 && <div className="vazio"><b>Nenhum cliente ainda</b>Cadastre o primeiro logo abaixo.</div>}
      </div>

      <section className="card">
        <h2 className="h3">Implantar cliente novo</h2>
        <p className="peq" style={{ margin: '4px 0 16px' }}>Cria a loja e o acesso do dono. Depois é só abrir o painel e montar cardápio, cores e entrega com ele.</p>
        <FormAcao acao={criarCliente} limpar className="pilha" style={{ gap: 12 }}>
          <div className="grade g2">
            <label className="campo">Nome da loja<input name="loja" required placeholder="Ex.: Pizzaria do Beto" /></label>
            <label className="campo">WhatsApp da loja<input name="whatsapp" required inputMode="tel" placeholder="(34) 99999-9999" /></label>
            <label className="campo">Nome do dono<input name="nome" required /></label>
            <label className="campo">E-mail de acesso<input name="email" type="email" required /></label>
            <label className="campo">Senha inicial<input name="senha" type="text" required minLength={8} /><small>Mínimo 8 caracteres. Passe para o dono trocar depois.</small></label>
          </div>
          <button className="btn btn-pri" style={{ alignSelf: 'flex-start' }}><Ic n="mais" />Criar loja</button>
        </FormAcao>
      </section>
    </main>
  );
}
