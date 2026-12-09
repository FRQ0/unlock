'use server';
import bcrypt from 'bcryptjs';
import { redirect } from 'next/navigation';
import { db } from '@/lib/db';
import { criarSessao, encerrarSessao } from '@/lib/auth';

const FALSO = bcrypt.hashSync('senha-falsa-para-tempo-igual', 10);

export async function entrar(_: unknown, fd: FormData) {
  const email = String(fd.get('email') || '').trim().toLowerCase();
  const senha = String(fd.get('senha') || '');
  const { data: u } = await db().from('pd_usuarios').select('*').eq('email', email).maybeSingle();
  const ok = u ? await bcrypt.compare(senha, u.senha_hash) : (await bcrypt.compare(senha, FALSO), false);
  if (!u || !ok) return { erro: 'E-mail ou senha não conferem.' };
  await criarSessao({ uid: u.id, papel: u.papel, loja_id: u.loja_id, como: null });
  redirect(u.papel === 'admin' ? '/admin' : '/painel');
}

export async function sair() {
  await encerrarSessao();
  redirect('/entrar');
}
