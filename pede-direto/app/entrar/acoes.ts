'use server';
import bcrypt from 'bcryptjs';
import { redirect } from 'next/navigation';
import { db } from '@/lib/db';
import { criarSessao, encerrarSessao } from '@/lib/auth';
import { slugify, normalizarTelefone, RESERVADOS } from '@/lib/formato';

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

/** Teste grátis: cria loja + dono em 1 passo. */
export async function cadastrar(_: unknown, fd: FormData) {
  const nomeLoja = String(fd.get('loja') || '').trim().slice(0, 60);
  const nome = String(fd.get('nome') || '').trim().slice(0, 60);
  const email = String(fd.get('email') || '').trim().toLowerCase();
  const senha = String(fd.get('senha') || '');
  const whatsapp = normalizarTelefone(String(fd.get('whatsapp') || ''));
  if (nomeLoja.length < 3) return { erro: 'Digite o nome da loja.' };
  if (nome.length < 2) return { erro: 'Digite seu nome.' };
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { erro: 'E-mail inválido.' };
  if (senha.length < 8) return { erro: 'A senha precisa ter pelo menos 8 caracteres.' };
  if (!whatsapp) return { erro: 'Confira o WhatsApp com DDD.' };
  const { data: existe } = await db().from('pd_usuarios').select('id').eq('email', email).maybeSingle();
  if (existe) return { erro: 'Já existe uma conta com esse e-mail. Entre por aqui.' };

  let base = slugify(nomeLoja) || 'loja';
  if (RESERVADOS.has(base)) base += '-delivery';
  let slug = base;
  for (let i = 2; i < 50; i++) {
    const { data } = await db().from('pd_lojas').select('id').eq('slug', slug).maybeSingle();
    if (!data) break;
    slug = `${base}-${i}`;
  }
  const horarios = Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map((d) => [String(d), { ativo: true, abre: '18:00', fecha: '23:30' }]));
  const { data: loja, error } = await db().from('pd_lojas').insert({ slug, nome: nomeLoja, whatsapp, horarios, cupom_sacola: 'DIRETO10' }).select('id').single();
  if (error) return { erro: 'Não foi possível criar a loja agora.' };
  await db().from('pd_cupons').insert({ loja_id: loja.id, codigo: 'DIRETO10', tipo: 'valor', valor: 10, minimo: 40, primeiro_pedido: true, uso_unico: true });
  const { data: u } = await db().from('pd_usuarios').insert({ loja_id: loja.id, nome, email, senha_hash: await bcrypt.hash(senha, 10), papel: 'dono' }).select('id').single();
  await criarSessao({ uid: u!.id, papel: 'dono', loja_id: loja.id, como: null });
  redirect('/painel/comecar');
}

