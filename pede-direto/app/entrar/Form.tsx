'use client';
import { useActionState } from 'react';
import { entrar, cadastrar } from './acoes';

export function FormEntrar() {
  const [st, acao, pend] = useActionState(entrar, null);
  return (
    <form action={acao} className="pilha" style={{ gap: 14 }}>
      <label className="campo">E-mail<input name="email" type="email" required autoComplete="email" /></label>
      <label className="campo">Senha<input name="senha" type="password" required autoComplete="current-password" /></label>
      {st?.erro && <div className="aviso a-er" role="alert">{st.erro}</div>}
      <button className="btn btn-pri btn-bloco" disabled={pend}>{pend ? 'Entrando…' : 'Entrar'}</button>
    </form>
  );
}

export function FormCadastro() {
  const [st, acao, pend] = useActionState(cadastrar, null);
  return (
    <form action={acao} className="pilha" style={{ gap: 14 }}>
      <label className="campo">Nome da loja<input name="loja" required placeholder="Ex.: Pizzaria do Beto" /></label>
      <div className="grade g2">
        <label className="campo">Seu nome<input name="nome" required autoComplete="name" /></label>
        <label className="campo">WhatsApp da loja<input name="whatsapp" required inputMode="tel" placeholder="(34) 99999-9999" /></label>
      </div>
      <label className="campo">E-mail<input name="email" type="email" required autoComplete="email" /></label>
      <label className="campo">Crie uma senha<input name="senha" type="password" required minLength={8} autoComplete="new-password" /><small>Mínimo 8 caracteres.</small></label>
      {st?.erro && <div className="aviso a-er" role="alert">{st.erro}</div>}
      <button className="btn btn-pri btn-bloco" disabled={pend}>{pend ? 'Criando sua loja…' : 'Criar minha loja grátis'}</button>
      <p className="peq" style={{ textAlign: 'center' }}>14 dias grátis. Sem cartão. Sem taxa por pedido.</p>
    </form>
  );
}
