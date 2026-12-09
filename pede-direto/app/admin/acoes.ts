'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { db } from '@/lib/db';
import { criarSessao, exigirAdmin } from '@/lib/auth';
import { PLANOS } from '@/lib/planos';

export async function atualizarLoja(fd: FormData) {
  await exigirAdmin();
  const id = String(fd.get('id'));
  const plano = String(fd.get('plano'));
  const status = String(fd.get('status'));
  const vence = String(fd.get('vence') || '');
  if (!(plano in PLANOS) || !['teste', 'ativa', 'atrasada', 'cancelada'].includes(status)) return { ok: false, erro: 'Dados inválidos.' };
  await db().from('pd_lojas').update({ plano, assinatura_status: status, assinatura_vence: /^\d{4}-\d{2}-\d{2}$/.test(vence) ? vence : null }).eq('id', id);
  revalidatePath('/admin');
  return { ok: true, msg: 'Loja atualizada' };
}

export async function entrarComo(id: string) {
  const s = await exigirAdmin();
  await criarSessao({ ...s, como: id });
  redirect('/painel');
}
