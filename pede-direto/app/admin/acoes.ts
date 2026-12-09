'use server';
import bcrypt from 'bcryptjs';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { db } from '@/lib/db';
import { criarSessao, exigirAdmin } from '@/lib/auth';
import { slugify, normalizarTelefone, RESERVADOS } from '@/lib/formato';

/** Coloca a loja do cliente no ar ou pausa os pedidos pelo site. */
export async function atualizarLoja(fd: FormData) {
  await exigirAdmin();
  const id = String(fd.get('id'));
  const noAr = String(fd.get('status')) === 'ativa';
  await db().from('pd_lojas').update({ assinatura_status: noAr ? 'ativa' : 'cancelada' }).eq('id', id);
  revalidatePath('/admin');
  revalidatePath('/[slug]', 'page');
  return { ok: true, msg: noAr ? 'Loja no ar' : 'Pedidos pausados' };
}

/** Implantação de um cliente novo: cria a loja e o acesso do dono. Só a Queiroz faz isso. */
export async function criarCliente(fd: FormData) {
  await exigirAdmin();
  const nomeLoja = String(fd.get('loja') || '').trim().slice(0, 60);
  const nome = String(fd.get('nome') || '').trim().slice(0, 60);
  const email = String(fd.get('email') || '').trim().toLowerCase();
  const senha = String(fd.get('senha') || '');
  const whatsapp = normalizarTelefone(String(fd.get('whatsapp') || ''));
  if (nomeLoja.length < 3) return { ok: false, erro: 'Digite o nome da loja.' };
  if (nome.length < 2) return { ok: false, erro: 'Digite o nome do dono.' };
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { ok: false, erro: 'E-mail inválido.' };
  if (senha.length < 8) return { ok: false, erro: 'A senha precisa ter pelo menos 8 caracteres.' };
  if (!whatsapp) return { ok: false, erro: 'Confira o WhatsApp com DDD.' };
  const { data: existe } = await db().from('pd_usuarios').select('id').eq('email', email).maybeSingle();
  if (existe) return { ok: false, erro: 'Já existe um acesso com esse e-mail.' };

  let base = slugify(nomeLoja) || 'loja';
  if (RESERVADOS.has(base)) base += '-delivery';
  let slug = base;
  for (let i = 2; i < 50; i++) {
    const { data } = await db().from('pd_lojas').select('id').eq('slug', slug).maybeSingle();
    if (!data) break;
    slug = `${base}-${i}`;
  }
  const horarios = Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map((d) => [String(d), { ativo: true, abre: '18:00', fecha: '23:30' }]));
  const { data: loja, error } = await db().from('pd_lojas').insert({ slug, nome: nomeLoja, whatsapp, horarios, cupom_sacola: 'DIRETO10', assinatura_status: 'ativa', assinatura_vence: null }).select('id').single();
  if (error || !loja) return { ok: false, erro: 'Não foi possível criar a loja agora.' };
  await db().from('pd_cupons').insert({ loja_id: loja.id, codigo: 'DIRETO10', tipo: 'valor', valor: 10, minimo: 40, primeiro_pedido: true, uso_unico: true });
  await db().from('pd_usuarios').insert({ loja_id: loja.id, nome, email, senha_hash: await bcrypt.hash(senha, 10), papel: 'dono' });
  revalidatePath('/admin');
  return { ok: true, msg: `Loja criada: /${slug}` };
}

export async function entrarComo(id: string) {
  const s = await exigirAdmin();
  await criarSessao({ ...s, como: id });
  redirect('/painel');
}
