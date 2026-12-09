'use client';
import { useActionState } from 'react';
import { entrar } from './acoes';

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
