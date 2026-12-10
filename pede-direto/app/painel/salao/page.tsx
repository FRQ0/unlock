import QRCode from 'qrcode';
import { redirect } from 'next/navigation';
import { exigirDono } from '@/lib/auth';
import { brl } from '@/lib/formato';
import { Ic } from '@/lib/icones';
import { equipeSalao, salaoDaLoja, salaoVendas } from '@/lib/salao';
import { removerPessoaSalao, salvarPessoaSalao } from '../acoes-salao';
import { BotaoAcao, Copiar, FormAcao, Imprimir } from '../ui';

export const dynamic = 'force-dynamic';

const CARGO = { dono: 'Dono', garcom: 'Garçom', cozinha: 'Cozinha' } as const;
const horaMs = (ms: number) => new Date(ms).toLocaleTimeString('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit' });

export default async function Pagina() {
  const { lojaId } = await exigirDono();
  const salao = await salaoDaLoja(lojaId);
  if (!salao) redirect('/painel');
  const site = salao.site || '';
  const [v, equipe] = await Promise.all([salaoVendas(salao.loja), equipeSalao(salao.loja)]);
  const mesas = Array.from({ length: salao.mesas }, (_, i) => `${site}/mesa/?mesa=${i + 1}`);
  const qrs = await Promise.all(mesas.map((u) => QRCode.toDataURL(u, { margin: 1, width: 240, color: { dark: '#0E1116', light: '#FFFFFF' } })));
  const formas = Object.entries(v.formas).sort((a, b) => b[1] - a[1]);
  const totFormas = formas.reduce((s, [, x]) => s + x, 0);
  const varMes = v.mesAnterior ? Math.round(((v.mes.total - v.mesAnterior) / v.mesAnterior) * 100) : null;

  return (
    <>
      <div className="pn-topo nao-imprime">
        <h1>Salão</h1>
        <a className="btn btn-con btn-pq" href={`${site}/mesa/garcom.html`} target="_blank" rel="noopener"><Ic n="pessoa" />Tela do garçom</a>
        <a className="btn btn-con btn-pq" href={`${site}/mesa/cozinha.html`} target="_blank" rel="noopener"><Ic n="pedido" />Tela da cozinha</a>
      </div>

      <div className="grade g4 nao-imprime" style={{ marginBottom: 18 }}>
        <div className="kpi forte"><span className="rot">Salão hoje</span><strong>{brl(v.hoje.total)}</strong><span className="peq">{v.hoje.contas} contas fechadas</span></div>
        <div className="kpi"><span className="rot">Salão no mês</span><strong>{brl(v.mes.total)}</strong><span className="peq">{varMes === null ? `${v.mes.contas} contas` : `${varMes >= 0 ? '+' : ''}${varMes}% vs mês passado`}</span></div>
        <div className="kpi"><span className="rot">Ticket médio da mesa</span><strong>{brl(v.mes.ticket)}</strong><span className="peq">no mês</span></div>
        <div className="kpi"><span className="rot">Como pagaram</span>
          <div className="pilha" style={{ gap: 4, marginTop: 8 }}>
            {formas.length ? formas.slice(0, 4).map(([f, x]) => <div key={f} className="entre" style={{ fontSize: 13 }}><span>{f}</span><b className="num">{Math.round((x / totFormas) * 100)}%</b></div>) : <span className="peq">Sem contas no mês</span>}
          </div>
        </div>
      </div>

      <section className="card nao-imprime" style={{ marginBottom: 18 }}>
        <h2 className="h3">Contas fechadas hoje</h2>
        {!v.hoje.lista.length ? <p className="peq" style={{ marginTop: 8 }}>Nenhuma conta fechada hoje ainda.</p> : (
          <div className="rolar" style={{ marginTop: 10 }}>
            <table className="tabela">
              <thead><tr><th>Hora</th><th>Mesa</th><th>Pagamento</th><th className="v">Total</th></tr></thead>
              <tbody>{v.hoje.lista.map((c) => (
                <tr key={c.id}><td className="num">{horaMs(c.pagoEm)}</td><td><b>Mesa {c.mesa}</b></td>
                  <td className="peq">{(c.partes || []).map((p) => `${p.forma} ${brl(Number(p.valor))}`).join(' · ') || '—'}</td>
                  <td className="v num">{brl(Number(c.total))}</td></tr>
              ))}</tbody>
            </table>
          </div>
        )}
      </section>

      <section className="card nao-imprime" style={{ marginBottom: 18 }}>
        <h2 className="h3">Equipe do salão</h2>
        <p className="peq" style={{ marginTop: 4 }}>Cada pessoa entra nas telas do garçom e da cozinha com o próprio PIN de 4 números. Trocou o PIN, quem estava logado com o antigo sai na hora.</p>
        <div className="pilha" style={{ marginTop: 12 }}>
          {equipe.map((p) => (
            <FormAcao key={p.uid} acao={salvarPessoaSalao} limpar className="grade g4" style={{ alignItems: 'end', paddingBottom: 12, borderBottom: '1px solid var(--linha)' }}>
              <input type="hidden" name="uid" value={p.uid} />
              <label className="campo">Nome<input name="nome" defaultValue={p.nome} required /></label>
              <label className="campo">Cargo
                <select name="papel" defaultValue={p.papel} disabled={p.uid === 'dono'}>{Object.entries(CARGO).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select>
                {p.uid === 'dono' && <input type="hidden" name="papel" value="dono" />}
              </label>
              <label className="campo">PIN novo<input name="pin" inputMode="numeric" maxLength={4} pattern="\d{4}" placeholder="manter o atual" autoComplete="off" /></label>
              <div className="linha" style={{ gap: 6 }}>
                <button className="btn btn-pri btn-pq">Salvar</button>
                {p.uid !== 'dono' && <BotaoAcao acao={removerPessoaSalao.bind(null, p.uid)} confirmar={`Tirar ${p.nome} da equipe? O PIN dele para de funcionar.`} className="btn btn-perigo btn-pq" title="Tirar da equipe"><Ic n="lixo" /></BotaoAcao>}
              </div>
            </FormAcao>
          ))}
          <FormAcao acao={salvarPessoaSalao} limpar className="grade g4" style={{ alignItems: 'end' }}>
            <label className="campo">Pessoa nova<input name="nome" placeholder="Nome" required /></label>
            <label className="campo">Cargo<select name="papel" defaultValue="garcom"><option value="garcom">Garçom</option><option value="cozinha">Cozinha</option></select></label>
            <label className="campo">PIN<input name="pin" inputMode="numeric" maxLength={4} pattern="\d{4}" placeholder="4 números" required autoComplete="off" /></label>
            <button className="btn btn-con btn-pq" style={{ justifySelf: 'start' }}><Ic n="mais" />Adicionar</button>
          </FormAcao>
        </div>
      </section>

      <section className="card">
        <div className="entre nao-imprime" style={{ flexWrap: 'wrap' }}>
          <div><h2 className="h3">QR Code das mesas</h2><p className="peq" style={{ marginTop: 4 }}>Imprima e cole em cada mesa. O mesmo link pode ir numa etiqueta NFC (app gratuito NFC Tools).</p></div>
          <Imprimir><Ic n="imprimir" />Imprimir todos</Imprimir>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(150px,1fr))', gap: 12, marginTop: 14 }}>
          {mesas.map((u, i) => (
            <div key={u} style={{ textAlign: 'center', background: '#fff', color: '#0E1116', borderRadius: 16, padding: 12, breakInside: 'avoid' }}>
              <img src={qrs[i]} alt={`QR Code da mesa ${i + 1}`} style={{ width: '100%', maxWidth: 150 }} />
              <b style={{ display: 'block', fontFamily: 'var(--fd)', fontSize: 18 }}>Mesa {i + 1}</b>
              <div className="nao-imprime" style={{ marginTop: 6 }}><Copiar texto={u} rotulo="Copiar link" className="btn btn-txt btn-pq" /></div>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
