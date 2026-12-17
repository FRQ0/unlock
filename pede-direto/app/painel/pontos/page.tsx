import { exigirDono } from '@/lib/auth';
import { db } from '@/lib/db';
import { telefoneBonito } from '@/lib/formato';
import { Ic } from '@/lib/icones';
import { MAX_PREMIOS, limparPremios, pontosLigado, premiosPadrao, pts } from '@/lib/pontos';
import { salvarPontos } from '../acoes';
import { FormAcao } from '../ui';

export const dynamic = 'force-dynamic';

export default async function Pagina() {
  const { loja, lojaId } = await exigirDono();
  const [{ data: produtos }, { data: top }, { count: trocas }] = await Promise.all([
    db().from('pd_produtos').select('nome,preco,ativo,esgotado').eq('loja_id', lojaId).eq('ativo', true).limit(500),
    db().from('pd_clientes').select('id,nome,telefone,selos').eq('loja_id', lojaId).gt('selos', 0).order('selos', { ascending: false }).limit(10),
    db().from('pd_fidelidade_mov').select('id', { count: 'exact', head: true }).eq('loja_id', lojaId).eq('tipo', 'premio'),
  ]);
  const salvos = limparPremios(loja.fidelidade?.premios || []);
  const sugeridos = !salvos.length;
  const premios = sugeridos ? premiosPadrao((produtos || []) as { nome: string; preco: number }[]) : salvos;
  const linhas = Array.from({ length: MAX_PREMIOS }, (_, i) => premios[i] || null);
  const ligado = pontosLigado(loja.fidelidade);
  return (
    <>
      <div className="pn-topo"><h1>Pontos</h1></div>
      <div className="aviso a-ok" style={{ marginBottom: 18 }}><Ic n="presente" /><div><b>Cada R$ 1 em pedido direto vale 1 ponto.</b> Os pontos entram quando o pedido é entregue (sem contar a taxa de entrega). Com pontos suficientes, o cliente escolhe um prêmio e recebe um cupom para usar no próximo pedido.</div></div>

      <FormAcao acao={salvarPontos} className="pilha">
        <section className="card">
          <div className="linha" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
            <h2 className="h3">Prêmios ({MAX_PREMIOS} no máximo)</h2>
            <label className="check"><input type="checkbox" name="ligado" defaultChecked={ligado} />Pontos ligados</label>
          </div>
          {sugeridos && <p className="peq" style={{ margin: '6px 0 0' }}>Estes são sugestões tiradas do seu cardápio. Troque o que quiser e salve.</p>}
          <div className="pilha" style={{ marginTop: 12, gap: 10 }}>
            {linhas.map((p, i) => (
              <div key={i} className="grade g3" style={{ alignItems: 'end' }}>
                <label className="campo">Prêmio {i + 1}<input name={`nome_${i}`} defaultValue={p?.nome || ''} placeholder="Ex.: 1 temaki" maxLength={60} /></label>
                <label className="campo">Custa (pontos)<input name={`pontos_${i}`} inputMode="numeric" defaultValue={p?.pontos || ''} placeholder="300" /></label>
                <label className="campo">Vale (R$)<input name={`valor_${i}`} inputMode="decimal" defaultValue={p ? String(p.valor).replace('.', ',') : ''} placeholder="30" /><small>Vira um cupom desse valor.</small></label>
              </div>
            ))}
          </div>
          <p className="peq" style={{ marginTop: 10 }}>Dica: 10 pontos para cada R$ 1 do prêmio. Assim, quem gasta R$ 300 ganha um prêmio de R$ 30. Deixe o nome em branco para tirar um prêmio.</p>
          <button className="btn btn-pri" style={{ marginTop: 12 }}>Salvar prêmios</button>
        </section>
      </FormAcao>

      <section className="card" style={{ marginTop: 18 }}>
        <h2 className="h3">Quem tem mais pontos</h2>
        <p className="peq" style={{ margin: '4px 0 10px' }}>{trocas ? `${trocas} prêmio(s) já trocados.` : 'Nenhum prêmio trocado ainda.'}</p>
        {(top || []).length ? (
          <table className="tabela">
            <tbody>
              {(top || []).map((c) => <tr key={c.id}><td><b>{c.nome}</b><div className="peq">{telefoneBonito(c.telefone)}</div></td><td className="v">{pts(c.selos)}</td></tr>)}
            </tbody>
          </table>
        ) : <div className="vazio"><b>Ninguém com pontos ainda</b>Os pontos aparecem aqui depois das primeiras entregas.</div>}
      </section>
    </>
  );
}
