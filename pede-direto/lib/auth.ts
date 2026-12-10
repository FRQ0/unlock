import 'server-only';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { SignJWT, jwtVerify } from 'jose';
import { cache } from 'react';
import { db } from './db';
import type { Loja } from './tipos';

const COOKIE = 'pd_sessao';
export type Sessao = { uid: string; papel: 'dono' | 'atendente' | 'admin'; loja_id: string | null; como?: string | null };

const chave = () => {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 32) throw new Error('Defina SESSION_SECRET (32+ caracteres).');
  return new TextEncoder().encode(s);
};

/** horas: quanto tempo o login vale (padrão 30 dias; entrada por PIN vale 12 h). */
export async function criarSessao(s: Sessao, horas = 24 * 30) {
  const jwt = await new SignJWT({ ...s }).setProtectedHeader({ alg: 'HS256' }).setIssuedAt().setExpirationTime(`${horas}h`).sign(chave());
  (await cookies()).set(COOKIE, jwt, { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/', maxAge: 60 * 60 * horas });
}

export async function encerrarSessao() {
  (await cookies()).delete(COOKIE);
}

export const lerSessao = cache(async (): Promise<Sessao | null> => {
  const c = (await cookies()).get(COOKIE)?.value;
  if (!c) return null;
  try {
    const { payload } = await jwtVerify(c, chave());
    return payload as unknown as Sessao;
  } catch {
    return null;
  }
});

/** Painel: exige login e devolve a loja do usuário (ou a loja que o admin está acessando). */
export const exigirLoja = cache(async (): Promise<{ sessao: Sessao; loja: Loja; lojaId: string }> => {
  const s = await lerSessao();
  if (!s) redirect('/entrar');
  const lojaId = s.papel === 'admin' ? s.como : s.loja_id;
  if (!lojaId) redirect(s.papel === 'admin' ? '/admin' : '/entrar');
  const { data: loja } = await db().from('pd_lojas').select('*').eq('id', lojaId).single();
  if (!loja) redirect('/entrar');
  return { sessao: s, loja: loja as Loja, lojaId };
});

export async function exigirDono() {
  const r = await exigirLoja();
  if (r.sessao.papel === 'atendente') redirect('/painel');
  return r;
}

export async function exigirAdmin(): Promise<Sessao> {
  const s = await lerSessao();
  if (!s || s.papel !== 'admin') redirect('/entrar');
  return s;
}
