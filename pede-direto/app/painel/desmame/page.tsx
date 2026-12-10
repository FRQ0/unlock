import QRCode from 'qrcode';
import { exigirDono } from '@/lib/auth';
import { db } from '@/lib/db';
import { numerosLoja } from '@/lib/numeros';
import { siteUrl } from '@/lib/site';
import { brl, ORIGEM_NOME } from '@/lib/formato';
import { Ic } from '@/lib/icones';
import { salvarDesmame, salvarIfood } from '../acoes';
import { Copiar, FormAcao } from '../ui';

export const dynamic = 'force-dynamic';

export default async function Pagina() {
  const { loja } = await exigirDono();
  const n = await numerosLoja(loja);
  const base = `${await siteUrl()}/${loja.slug}`;
  const links = [
    ['sacola-ifood', 'Panfleto da sacola do iFood', 'O mais importante. Vai em toda sacola.'],
    ['instagram', 'bio do Instagram', 'Link na bio e nos stories.'],
    ['google', 'perfil no Google', 'Campo "site" ou "pedidos" do Google.'],
  ].map(([o, nome, d]) => ({ o, nome, d, url: `${base}?origem=${o}${o === 'sacola-ifood' && loja.cupom_sacola ? `&cupom=${loja.cupom_sacola}` : ''}` }));
  const qrs = [await QRCode.toDataURL(links[0].url, { margin: 1, width: 480, color: { dark: '#0E1116', light: '#FFFFFF' } })];
  const mesAtual = new Date().toISOString().slice(0, 7);
  const { data: hist } = await db().from('pd_ifood_manuais').select('*').eq('loja_id', loja.id).order('mes', { ascending: false }).limit(6);
  const totalOrigem = Object.values(n.origens).reduce((s, v) => s + v, 0) || 1;

  return (
    <>
      <div className="pn-topo"><h1>Desmame do iFood</h1><a className="btn btn-pri" href="/painel/desmame/panfleto" target="_blank"><Ic n="imprimir" />Imprimir panfletos da sacola</a></div>
      <p className="lead" style={{ marginTop: -10, marginBottom: 20 }}>O iFood te apresenta o cliente. Aqui você faz ele pedir direto na próxima vez. Sem sair do iFood: ele continua como vitrine para cliente novo.</p>

      <div className="grade g3" style={{ marginBottom: 18 }}>
        <div className="kpi forte"><span className="rot">Economia este mês</span><strong>{brl(n.economiaMes)}</strong><span className="peq">taxa de {n.taxa}% que ficou com você</span></div>
        <div className="kpi"><span className="rot">Economia nos últimos 90 dias</span><strong>{brl(n.economiaTotal)}</strong><span className="peq">desde que começou a medir</span></div>
        <div className="kpi"><span className="rot">Pedidos diretos</span><strong>{n.pctDireto}%</strong><div className="barra" style={{ marginTop: 6 }}><i style={{ width: `${Math.min(100, (n.pctDireto / loja.meta_direto) * 100)}%` }} /></div><span className="peq">meta {loja.meta_direto}%</span></div>
      </div>

      <section className="card" style={{ marginBottom: 18 }}>
        <h2 className="h3">Como funciona em 4 passos</h2>
        <div className="grade g4" style={{ marginTop: 14 }}>
          {[['imprimir', 'Imprima o panfleto', 'QR + cupom. Vai dentro de toda sacola do iFood.'], ['qr', 'Cliente escaneia', 'Cai no seu cardápio com o cupom já aplicado.'], ['pedido', 'Pede direto', 'Sem taxa pra você. Nome e telefone ficam com você.'], ['presente', 'Volta sempre', 'Fidelidade e promoções fazem ele voltar.']].map(([ic, t, d], i) => (
            <div key={t} className="pilha" style={{ gap: 6 }}><span className="tag t-la" style={{ alignSelf: 'flex-start' }}>Passo {i + 1}</span><Ic n={ic} style={{ width: 26, height: 26, color: 'var(--laranja)' }} /><b>{t}</b><span className="peq">{d}</span></div>
          ))}
        </div>
      </section>

      <h2 className="h3" style={{ margin: '24px 0 12px' }}>Seu QR Code</h2>
      <section className="card" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(200px,1fr))', gap: 22, alignItems: 'center' }}>
        <img src={qrs[0]} alt="QR Code do delivery" style={{ width: '100%', borderRadius: 14, background: '#fff', padding: 8 }} />
        <div className="pilha" style={{ gap: 10 }}>
          <b style={{ fontSize: 18 }}>Um QR só, para tudo que for impresso</b>
          <span className="peq">Panfleto da sacola do iFood, adesivo, cartão, balcão. Abre o seu cardápio de delivery{loja.cupom_sacola ? <> com o cupom <b>{loja.cupom_sacola}</b> já aplicado</> : null}.</span>
          <div className="linha" style={{ gap: 6, flexWrap: 'wrap' }}><a className="btn btn-pri btn-pq" href={qrs[0]} download="qr-delivery.png">Baixar QR</a><Copiar texto={links[0].url} rotulo="Copiar link" /></div>
          <div style={{ borderTop: '1px solid var(--linha)', paddingTop: 10, marginTop: 4 }}>
            <span className="peq">Para colar (sem QR), assim você sabe de onde veio cada cliente:</span>
            <div className="linha" style={{ gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
              {links.slice(1).map((l) => <Copiar key={l.o} texto={l.url} rotulo={`Link da ${l.nome}`} />)}
            </div>
          </div>
        </div>
      </section>

      <div className="grade g2" style={{ marginTop: 18 }}>
        <section className="card">
          <h2 className="h3">De onde vêm seus clientes</h2>
          <p className="peq" style={{ marginBottom: 12 }}>Clientes novos dos últimos 2 meses · {n.recompras} recompras este mês</p>
          {Object.keys(n.origens).length === 0 && <p className="peq">Ainda sem dados.</p>}
          {Object.entries(n.origens).sort((a, b) => b[1] - a[1]).map(([o, q]) => (
            <div key={o} style={{ marginBottom: 10 }}>
              <div className="entre" style={{ fontSize: 14 }}><span>{ORIGEM_NOME[o] || o}</span><b className="num">{q}</b></div>
              <div className="barra"><i style={{ width: `${(q / totalOrigem) * 100}%` }} /></div>
            </div>
          ))}
        </section>
        <section className="card">
          <h2 className="h3">Pedidos do iFood no mês</h2>
          <p className="peq" style={{ marginBottom: 12 }}>Opcional. Lance o total do iFood (está no portal do parceiro) para a % de pedidos diretos ficar exata.</p>
          <FormAcao acao={salvarIfood} className="grade" style={{ gridTemplateColumns: '1fr 1fr 1fr auto', alignItems: 'end' }}>
            <label className="campo">Mês<input type="month" name="mes" defaultValue={mesAtual} /></label>
            <label className="campo">Pedidos<input name="pedidos" inputMode="numeric" defaultValue={n.ifood?.pedidos ?? ''} /></label>
            <label className="campo">Valor (R$)<input name="valor" inputMode="decimal" defaultValue={n.ifood?.valor ?? ''} /></label>
            <button className="btn btn-pri">Salvar</button>
          </FormAcao>
          {!!hist?.length && <table className="tabela" style={{ marginTop: 12 }}><tbody>{hist.map((h) => <tr key={h.id}><td>{h.mes.slice(0, 7)}</td><td className="v">{h.pedidos} pedidos</td><td className="v">{brl(Number(h.valor))}</td><td className="v peq">taxa ≈ {brl((Number(h.valor) * n.taxa) / 100)}</td></tr>)}</tbody></table>}
        </section>
      </div>

      <section className="card" style={{ marginTop: 18 }}>
        <h2 className="h3">Ajustes do desmame</h2>
        <FormAcao acao={salvarDesmame} className="grade g4" style={{ marginTop: 14, alignItems: 'end' }}>
          <label className="campo">Sua taxa no iFood (%)<input name="taxa_ifood" inputMode="decimal" defaultValue={loja.taxa_ifood} /><small>Plano básico 12%, entrega iFood 23%+, com pagamento online ~27%.</small></label>
          <label className="campo">Meta de pedidos diretos (%)<input name="meta_direto" inputMode="numeric" defaultValue={loja.meta_direto} /></label>
          <label className="campo">Cupom do panfleto<input name="cupom_sacola" defaultValue={loja.cupom_sacola || ''} placeholder="DIRETO10" /><small>Precisa existir em Cupons.</small></label>
          <label className="campo">Frase do panfleto<input name="oferta_sacola" maxLength={90} defaultValue={loja.oferta_sacola || ''} /></label>
          <button className="btn btn-pri" style={{ gridColumn: '1/-1', justifySelf: 'start' }}>Salvar</button>
        </FormAcao>
      </section>
    </>
  );
}
