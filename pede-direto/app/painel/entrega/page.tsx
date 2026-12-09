import { exigirDono } from '@/lib/auth';
import { db } from '@/lib/db';
import { brl } from '@/lib/formato';
import { NOMES_DIAS } from '@/lib/horario';
import { Ic } from '@/lib/icones';
import type { Bairro } from '@/lib/tipos';
import { alternarBairro, excluirBairro, salvarBairro, salvarEntrega } from '../acoes';
import { BotaoAcao, Chave, FormAcao } from '../ui';

export const dynamic = 'force-dynamic';

export default async function Pagina() {
  const { loja, lojaId } = await exigirDono();
  const { data } = await db().from('pd_bairros').select('*').eq('loja_id', lojaId).order('nome');
  const bairros = (data || []) as Bairro[];
  return (
    <>
      <div className="pn-topo"><h1>Entrega e horário</h1></div>
      <div className="grade g2" style={{ alignItems: 'start' }}>
        <section className="card">
          <h2 className="h3">Bairros e taxa de entrega</h2>
          <FormAcao acao={salvarBairro} limpar className="grade" style={{ gridTemplateColumns: '1fr 110px auto', alignItems: 'end', margin: '12px 0' }}>
            <label className="campo">Bairro<input name="nome" required placeholder="Ex.: Centro" /></label>
            <label className="campo">Taxa (R$)<input name="taxa" inputMode="decimal" placeholder="0 = grátis" /></label>
            <button className="btn btn-pri"><Ic n="mais" />Adicionar</button>
          </FormAcao>
          {bairros.length === 0 && <p className="peq">Sem bairros, o cliente não consegue pedir entrega. Adicione os bairros que você atende.</p>}
          {bairros.map((b) => (
            <div key={b.id} className="entre" style={{ padding: '8px 0', borderBottom: '1px solid var(--g700)', opacity: b.ativo ? 1 : .5 }}>
              <span>{b.nome}</span>
              <div className="linha" style={{ gap: 8 }}>
                <b className="num">{Number(b.taxa) ? brl(Number(b.taxa)) : 'Grátis'}</b>
                <Chave marcado={b.ativo} rotulo="Atende" acao={alternarBairro.bind(null, b.id)} />
                <BotaoAcao acao={excluirBairro.bind(null, b.id)} confirmar={`Excluir ${b.nome}?`} className="btn btn-perigo btn-pq" title="Excluir"><Ic n="lixo" /></BotaoAcao>
              </div>
            </div>
          ))}
        </section>
        <section className="card">
          <h2 className="h3">Horário e regras</h2>
          <FormAcao acao={salvarEntrega} className="pilha" style={{ marginTop: 12 }}>
            {NOMES_DIAS.map((d, i) => {
              const h = loja.horarios?.[String(i)] || { ativo: false, abre: '18:00', fecha: '23:30' };
              return (
                <div key={d} className="grade" style={{ gridTemplateColumns: '110px 1fr 1fr', alignItems: 'center', gap: 8 }}>
                  <label className="check"><input type="checkbox" name={`h${i}_ativo`} defaultChecked={h.ativo} />{d}</label>
                  <input className="inp" type="time" name={`h${i}_abre`} defaultValue={h.abre} aria-label={`${d} abre`} />
                  <input className="inp" type="time" name={`h${i}_fecha`} defaultValue={h.fecha} aria-label={`${d} fecha`} />
                </div>
              );
            })}
            <p className="peq">Fecha depois da meia-noite? Coloque por exemplo 18:00 às 01:00.</p>
            <div className="grade g2">
              <label className="campo">Pedido mínimo (R$)<input name="pedido_minimo" inputMode="decimal" defaultValue={loja.pedido_minimo} /></label>
              <label className="campo">Tempo de entrega<input name="tempo_entrega" defaultValue={loja.tempo_entrega || ''} placeholder="40 a 60 min" /></label>
            </div>
            <label className="check"><input type="checkbox" name="aceita_entrega" defaultChecked={loja.aceita_entrega} />Fazemos entrega</label>
            <label className="check"><input type="checkbox" name="aceita_retirada" defaultChecked={loja.aceita_retirada} />Cliente pode retirar no balcão</label>
            <button className="btn btn-pri">Salvar</button>
          </FormAcao>
        </section>
      </div>
    </>
  );
}
