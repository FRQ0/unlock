import { exigirDono } from '@/lib/auth';
import { db } from '@/lib/db';
import { brl } from '@/lib/formato';
import type { Cupom } from '@/lib/tipos';
import { alternarCupom, salvarCupom } from '../acoes';
import { Chave, FormAcao } from '../ui';

export const dynamic = 'force-dynamic';

export default async function Pagina() {
  const { lojaId } = await exigirDono();
  const { data } = await db().from('pd_cupons').select('*').eq('loja_id', lojaId).is('cliente_id', null).order('criado_em', { ascending: false });
  const { count: premios } = await db().from('pd_cupons').select('id', { count: 'exact', head: true }).eq('loja_id', lojaId).not('cliente_id', 'is', null);
  const cupons = (data || []) as Cupom[];
  const desc = (c: Cupom) => (c.tipo === 'frete' ? 'Frete grátis' : c.tipo === 'pct' ? `${c.valor}% off` : `${brl(Number(c.valor))} off`);
  return (
    <>
      <div className="pn-topo"><h1>Cupons</h1></div>
      <section className="card" style={{ marginBottom: 18 }}>
        <h2 className="h3">Novo cupom</h2>
        <FormAcao acao={salvarCupom} limpar className="grade g4" style={{ marginTop: 12, alignItems: 'end' }}>
          <label className="campo">Código<input name="codigo" required placeholder="VOLTEI10" style={{ textTransform: 'uppercase' }} /></label>
          <label className="campo">Tipo<select name="tipo"><option value="valor">R$ de desconto</option><option value="pct">% de desconto</option><option value="frete">Frete grátis</option></select></label>
          <label className="campo">Valor<input name="valor" inputMode="decimal" placeholder="10" /></label>
          <label className="campo">Pedido mínimo (R$)<input name="minimo" inputMode="decimal" placeholder="0" /></label>
          <label className="campo">Limite total de usos<input name="limite_usos" inputMode="numeric" placeholder="Sem limite" /></label>
          <label className="campo">Válido até<input type="date" name="validade" /></label>
          <label className="check"><input type="checkbox" name="uso_unico" defaultChecked />1 uso por cliente</label>
          <label className="check"><input type="checkbox" name="primeiro_pedido" />Só no primeiro pedido direto</label>
          <button className="btn btn-pri" style={{ gridColumn: '1/-1', justifySelf: 'start' }}>Criar cupom</button>
        </FormAcao>
      </section>
      <div className="card rolar" style={{ padding: 0 }}>
        <table className="tabela">
          <thead><tr><th>Código</th><th>Desconto</th><th>Regras</th><th className="v">Usos</th><th>Ativo</th></tr></thead>
          <tbody>{cupons.map((c) => (
            <tr key={c.id}>
              <td><b>{c.codigo}</b></td><td>{desc(c)}</td>
              <td className="peq">{[c.minimo > 0 && `mín. ${brl(Number(c.minimo))}`, c.primeiro_pedido && '1º pedido', c.uso_unico && '1 por cliente', c.validade && `até ${c.validade.split('-').reverse().join('/')}`].filter(Boolean).join(' · ') || '—'}</td>
              <td className="v">{c.usos}{c.limite_usos ? `/${c.limite_usos}` : ''}</td>
              <td><Chave marcado={c.ativo} rotulo="Ativo" acao={alternarCupom.bind(null, c.id)} /></td>
            </tr>
          ))}</tbody>
        </table>
        {cupons.length === 0 && <div className="vazio"><b>Nenhum cupom</b>Crie o cupom do panfleto da sacola (ex.: DIRETO10).</div>}
      </div>
      {!!premios && <p className="peq" style={{ marginTop: 10 }}>{premios} cupom(ns) de prêmio da fidelidade gerados automaticamente para clientes.</p>}
    </>
  );
}
