import { exigirDono } from '@/lib/auth';
import { db } from '@/lib/db';
import { numerosLoja } from '@/lib/numeros';
import { siteUrl } from '@/lib/site';
import { dataHora, linkWhats, telefoneBonito } from '@/lib/formato';
import { NOMES_DIAS, agoraBR } from '@/lib/horario';
import { Ic } from '@/lib/icones';
import { excluirPromocao } from '../acoes';
import { BotaoAcao, Copiar } from '../ui';
import NovaPromo from './NovaPromo';

export const dynamic = 'force-dynamic';

export default async function Pagina() {
  const { loja } = await exigirDono();
  const [n, { data: promos }] = await Promise.all([numerosLoja(loja), db().from('pd_promocoes').select('*').eq('loja_id', loja.id).order('criado_em', { ascending: false }).limit(30)]);
  const base = `${await siteUrl()}/${loja.slug}`;
  const msg = (p: { titulo: string; texto: string; cupom_codigo: string | null }) =>
    `*${p.titulo}*\n\n${p.texto}${p.cupom_codigo ? `\n\nCupom: *${p.cupom_codigo}*` : ''}\n\nPeça direto aqui 👉 ${base}?origem=promocao${p.cupom_codigo ? `&cupom=${p.cupom_codigo}` : ''}`;
  const hoje = NOMES_DIAS[agoraBR().dia].toLowerCase();

  return (
    <>
      <div className="pn-topo"><h1>Promoções</h1></div>
      <div className="aviso a-ok" style={{ marginBottom: 18 }}><Ic n="zap" /><div><b>Grátis, sem API paga.</b> O sistema monta a mensagem com o link e o cupom. Você toca em "Postar" e escolhe onde mandar: no seu <b>Canal do WhatsApp</b>, no status, num grupo ou para um cliente.</div></div>

      <div className="grade g2" style={{ alignItems: 'start' }}>
        <NovaPromo nomeLoja={loja.nome} />
        <section className="card">
          <h2 className="h3">Lembretes de {hoje}</h2>
          <p className="peq" style={{ margin: '4px 0 12px' }}>Clientes que costumam pedir neste dia da semana e ainda não pediram. É o "calabresa de novo?" do Rafael, com 1 toque seu.</p>
          {n.lembretes.length === 0 && <p className="peq">Ninguém para lembrar hoje.</p>}
          {n.lembretes.filter((c) => c.opt_in).map((c) => (
            <div key={c.id} className="entre" style={{ padding: '10px 0', borderBottom: '1px solid var(--g700)' }}>
              <div style={{ minWidth: 0 }}><b>{c.nome}</b><div className="peq">{c.favorito || telefoneBonito(c.telefone)}</div></div>
              <a className="btn btn-zap btn-pq" target="_blank" rel="noopener" href={linkWhats(c.telefone, `Oi, ${c.nome.split(' ')[0]}! ${c.favorito ? `${c.favorito.split(' (')[0]} de novo hoje? 🍕` : 'Bateu a fome hoje? 🍕'} Seu pedido de sempre está a 1 toque: ${base}`)}><Ic n="zap" />Lembrar</a>
            </div>
          ))}
          {n.lembretes.some((c) => !c.opt_in) && <p className="peq" style={{ marginTop: 8 }}>{n.lembretes.filter((c) => !c.opt_in).length} cliente(s) não aceitaram promoção e ficaram de fora.</p>}

          <h2 className="h3" style={{ marginTop: 24 }}>Clientes sumindo</h2>
          <p className="peq" style={{ margin: '4px 0 12px' }}>Pediam com frequência e pararam há 21+ dias.</p>
          {n.sumindo.length === 0 && <p className="peq">Ninguém sumido. 👏</p>}
          {n.sumindo.filter((c) => c.opt_in).slice(0, 10).map((c) => (
            <div key={c.id} className="entre" style={{ padding: '10px 0', borderBottom: '1px solid var(--g700)' }}>
              <div><b>{c.nome}</b><div className="peq">{c.pedidos_count} pedidos · último {c.ultimo_pedido_em ? dataHora(c.ultimo_pedido_em) : ''}</div></div>
              <a className="btn btn-con btn-pq" target="_blank" rel="noopener" href={linkWhats(c.telefone, `Oi, ${c.nome.split(' ')[0]}! Tá sumido(a) da ${loja.nome} 😅 Volta com a gente: ${loja.cupom_sacola ? `cupom *${loja.cupom_sacola}* em ` : ''}${base}`)}><Ic n="zap" />Chamar</a>
            </div>
          ))}
        </section>
      </div>

      <h2 className="h3" style={{ margin: '28px 0 12px' }}>Promoções criadas</h2>
      {!promos?.length && <div className="card vazio"><b>Nenhuma promoção ainda</b>Use um modelo pronto ao lado para começar.</div>}
      <div className="grade g2">
        {(promos || []).map((p) => (
          <article key={p.id} className="card pilha" style={{ gap: 10 }}>
            <div className="entre"><b>{p.titulo}</b><span className="peq">{dataHora(p.criado_em)}</span></div>
            <pre style={{ whiteSpace: 'pre-wrap', fontFamily: 'inherit', fontSize: 14, background: 'var(--grafite)', padding: 12, borderRadius: 12, color: 'var(--areia)' }}>{msg(p)}</pre>
            <div className="linha" style={{ gap: 6, flexWrap: 'wrap' }}>
              <a className="btn btn-zap btn-pq" target="_blank" rel="noopener" href={linkWhats(null, msg(p))}><Ic n="zap" />Postar no WhatsApp</a>
              <Copiar texto={msg(p)} rotulo="Copiar texto" />
              <BotaoAcao acao={() => excluirPromocao(p.id)} confirmar="Apagar esta promoção?" className="btn btn-perigo btn-pq" title="Apagar"><Ic n="lixo" /></BotaoAcao>
            </div>
          </article>
        ))}
      </div>
    </>
  );
}
