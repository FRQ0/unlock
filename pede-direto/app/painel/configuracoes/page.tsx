import { exigirDono } from '@/lib/auth';
import { db } from '@/lib/db';
import { adicionarAtendente, removerUsuario, salvarConfig, trocarSenha } from '../acoes';
import { BotaoAcao, FormAcao } from '../ui';
import { Ic } from '@/lib/icones';
import { salaoDaLoja } from '@/lib/salao';

export const dynamic = 'force-dynamic';

export default async function Pagina() {
  const { loja, lojaId, sessao } = await exigirDono();
  const [{ data: usuarios }, salao] = await Promise.all([db().from('pd_usuarios').select('id,nome,email,papel').eq('loja_id', lojaId), salaoDaLoja(lojaId)]);
  const f = loja.fidelidade;
  return (
    <>
      <div className="pn-topo"><h1>Configurações</h1></div>
      <FormAcao acao={salvarConfig} className="pilha">
        <section className="card">
          <h2 className="h3">Sua loja</h2>
          <div className="grade g2" style={{ marginTop: 12 }}>
            <label className="campo">Nome da loja<input name="nome" required defaultValue={loja.nome} /></label>
            <label className="campo">WhatsApp da loja<input name="whatsapp" inputMode="tel" defaultValue={loja.whatsapp || ''} /></label>
            <label className="campo">Instagram<input name="instagram" defaultValue={loja.instagram || ''} placeholder="@sualoja" /></label>
            <label className="campo">Endereço<input name="endereco" defaultValue={loja.endereco || ''} /></label>
            <label className="campo">Cidade<input name="cidade" defaultValue={loja.cidade || ''} /></label>
            <label className="campo">Cor da loja<input type="color" name="cor" defaultValue={loja.cor} style={{ height: 48, padding: 4 }} /><small>Usada nos botões do seu cardápio. A Queiroz confere a leitura do texto sozinha.</small></label>
            <label className="campo">Logo (quadrada)<input type="file" name="logo" accept="image/jpeg,image/png,image/webp" />{loja.logo_url && <img src={loja.logo_url} alt="" style={{ width: 48, height: 48, borderRadius: 12, objectFit: 'cover' }} />}</label>
            <label className="campo">Foto de capa<input type="file" name="capa" accept="image/jpeg,image/png,image/webp" /></label>
          </div>
          <p className="peq" style={{ marginTop: 12 }}>Endereço da sua loja: <b>/{loja.slug}</b></p>
        </section>

        <section className="card">
          <h2 className="h3">Pagamento</h2>
          <div className="linha" style={{ gap: 18, flexWrap: 'wrap', margin: '12px 0' }}>
            <label className="check"><input type="checkbox" name="pg_pix" defaultChecked={loja.pagamentos?.pix} />Pix</label>
            <label className="check"><input type="checkbox" name="pg_dinheiro" defaultChecked={loja.pagamentos?.dinheiro} />Dinheiro</label>
            <label className="check"><input type="checkbox" name="pg_cartao" defaultChecked={loja.pagamentos?.cartao} />Cartão na entrega</label>
          </div>
          <div className="grade g3">
            <label className="campo">Chave Pix<input name="chave_pix" defaultValue={loja.chave_pix || ''} placeholder="CNPJ, e-mail, telefone ou aleatória" /></label>
            <label className="campo">Nome do recebedor<input name="nome_pix" maxLength={25} defaultValue={loja.nome_pix || ''} /></label>
            <label className="campo">Cidade do recebedor<input name="cidade_pix" maxLength={15} defaultValue={loja.cidade_pix || ''} /></label>
          </div>
          <p className="peq" style={{ marginTop: 8 }}>O cliente recebe o Pix copia e cola com o valor certinho. O dinheiro cai direto na sua conta, sem intermediário e sem taxa. Você confirma no pedido quando cair.</p>
        </section>

        <section className="card">
          <h2 className="h3">Cartão fidelidade</h2>
          <p className="peq" style={{ margin: '4px 0 12px' }}>Só vale no pedido direto. É o motivo do cliente largar o aplicativo.</p>
          <div className="grade g4">
            <label className="campo">Modelo<select name="fid_tipo" defaultValue={f?.tipo || 'selos'}><option value="selos">Selos</option><option value="cashback">Cashback (dinheiro de volta)</option><option value="off">Desligado</option></select></label>
            <label className="campo">Selos para ganhar<input name="fid_meta" inputMode="numeric" defaultValue={f?.meta || 10} /></label>
            <label className="campo">Prêmio<input name="fid_premio" defaultValue={f?.premio || ''} placeholder="1 pizza grande" /></label>
            <label className="campo">Prêmio vale (R$)<input name="fid_premio_valor" inputMode="decimal" defaultValue={f?.premio_valor || ''} /><small>Vira um cupom desse valor.</small></label>
            <label className="campo">Pedido mínimo p/ selo (R$)<input name="fid_minimo" inputMode="decimal" defaultValue={f?.minimo || ''} placeholder="0" /><small>Sem a taxa de entrega. No máximo 1 selo a cada 12 horas.</small></label>
            <label className="campo">Cashback (%)<input name="fid_cashback" inputMode="decimal" defaultValue={f?.cashback_pct ?? 5} /></label>
          </div>
        </section>

        <section className="card">
          <h2 className="h3">Avaliação no Google</h2>
          <label className="campo" style={{ marginTop: 12 }}>Link "escrever avaliação" do seu Perfil da Empresa<input name="google_review_url" defaultValue={loja.google_review_url || ''} placeholder="https://g.page/r/.../review" /></label>
          <p className="peq" style={{ marginTop: 8 }}>No Google Perfil da Empresa: <b>Pedir avaliações</b> → copie o link. Depois da entrega, todo cliente vê o botão. Pela regra do Google, não dê brinde em troca de avaliação.</p>
        </section>
        <button className="btn btn-pri" style={{ alignSelf: 'flex-start' }}>Salvar configurações</button>
      </FormAcao>

      {/* loja com salão: equipe e PINs ficam na aba Salão; o dono entra com PIN, sem senha */}
      {!salao && <div className="grade g2" style={{ marginTop: 18, alignItems: 'start' }}>
        <section className="card">
          <h2 className="h3">Equipe</h2>
          <p className="peq" style={{ margin: '4px 0 12px' }}>Atendente vê pedidos e liga/desliga itens. Não vê faturamento.</p>
          {(usuarios || []).map((u) => (
            <div key={u.id} className="entre" style={{ padding: '8px 0', borderBottom: '1px solid var(--g700)' }}>
              <div><b>{u.nome}</b><div className="peq">{u.email} · {u.papel}</div></div>
              {u.papel === 'atendente' && u.id !== sessao.uid && <BotaoAcao acao={removerUsuario.bind(null, u.id)} confirmar={`Remover ${u.nome}?`} className="btn btn-perigo btn-pq" title="Remover"><Ic n="lixo" /></BotaoAcao>}
            </div>
          ))}
          <FormAcao acao={adicionarAtendente} limpar className="pilha" style={{ marginTop: 14 }}>
            <div className="grade g3"><input className="inp" name="nome" placeholder="Nome" /><input className="inp" name="email" type="email" placeholder="E-mail" /><input className="inp" name="senha" type="password" placeholder="Senha (8+)" /></div>
            <button className="btn btn-con" style={{ alignSelf: 'flex-start' }}><Ic n="mais" />Adicionar atendente</button>
          </FormAcao>
        </section>
        <section className="card">
          <h2 className="h3">Trocar senha</h2>
          <FormAcao acao={trocarSenha} limpar className="pilha" style={{ marginTop: 12 }}>
            <label className="campo">Senha atual<input name="atual" type="password" required autoComplete="current-password" /></label>
            <label className="campo">Nova senha<input name="nova" type="password" required minLength={8} autoComplete="new-password" /></label>
            <button className="btn btn-con" style={{ alignSelf: 'flex-start' }}>Trocar senha</button>
          </FormAcao>
        </section>
      </div>}
    </>
  );
}
