'use server';
import bcrypt from 'bcryptjs';
import { revalidatePath } from 'next/cache';

/** Atualiza a tela do painel e a vitrine pública (que fica em cache). */
function rv(caminho: string, tipo?: 'layout' | 'page') {
  revalidatePath(caminho, tipo);
  revalidatePath('/[slug]', 'page');
}
import { db } from '@/lib/db';
import { exigirDono, exigirLoja } from '@/lib/auth';
import { subirArquivo } from '@/lib/upload';
import { creditarFidelidade, estornarCancelamento } from '@/lib/fidelidade';
import { corValida } from '@/lib/cor';
import { normalizarTelefone } from '@/lib/formato';
import type { Grupo, Pedido, Premio, StatusPedido } from '@/lib/tipos';
import { MAX_PREMIOS, limparPremios } from '@/lib/pontos';

type R = { ok: boolean; erro?: string; msg?: string };
const num = (v: FormDataEntryValue | null, pad = 0) => { const n = Number(String(v ?? '').replace(',', '.')); return Number.isFinite(n) ? n : pad; };
const txt = (v: FormDataEntryValue | null, max = 200) => String(v ?? '').trim().slice(0, max);
const falha = (e: unknown): R => ({ ok: false, erro: e instanceof Error ? e.message : 'Algo deu errado.' });

/* ---------- pedidos ---------- */
export async function mudarStatus(id: string, status: StatusPedido): Promise<R> {
  const { loja, lojaId } = await exigirLoja();
  if (!['novo', 'preparo', 'saiu', 'entregue', 'cancelado'].includes(status)) return { ok: false, erro: 'Status inválido.' };
  const { data: atual } = await db().from('pd_pedidos').select('*').eq('id', id).eq('loja_id', lojaId).single();
  if (!atual) return { ok: false, erro: 'Pedido não encontrado.' };
  if (atual.status === 'cancelado') return { ok: false, erro: 'Pedido já cancelado.' };
  const { data: p, error } = await db().from('pd_pedidos').update({ status, atualizado_em: new Date().toISOString() }).eq('id', id).eq('loja_id', lojaId).select('*').single();
  if (error) return falha(error);
  if (status === 'entregue') await creditarFidelidade(loja, p as Pedido);
  if (status === 'cancelado') await estornarCancelamento(atual as Pedido);
  return { ok: true };
}

export async function marcarPago(id: string, pago: boolean): Promise<R> {
  const { lojaId } = await exigirLoja();
  await db().from('pd_pedidos').update({ pago, atualizado_em: new Date().toISOString() }).eq('id', id).eq('loja_id', lojaId);
  return { ok: true };
}

/* ---------- cardápio ---------- */
export async function salvarCategoria(fd: FormData): Promise<R> {
  const { lojaId } = await exigirDono();
  const nome = txt(fd.get('nome'), 60);
  if (!nome) return { ok: false, erro: 'Dê um nome à categoria.' };
  const id = txt(fd.get('id'));
  if (id) await db().from('pd_categorias').update({ nome }).eq('id', id).eq('loja_id', lojaId);
  else {
    const { count } = await db().from('pd_categorias').select('id', { count: 'exact', head: true }).eq('loja_id', lojaId);
    await db().from('pd_categorias').insert({ loja_id: lojaId, nome, ordem: (count || 0) + 1 });
  }
  rv('/painel/cardapio');
  return { ok: true };
}

export async function excluirCategoria(id: string): Promise<R> {
  const { lojaId } = await exigirDono();
  await db().from('pd_categorias').delete().eq('id', id).eq('loja_id', lojaId);
  rv('/painel/cardapio');
  return { ok: true };
}

export async function moverCategoria(id: string, dir: -1 | 1): Promise<R> {
  const { lojaId } = await exigirDono();
  const { data } = await db().from('pd_categorias').select('id,ordem').eq('loja_id', lojaId).order('ordem');
  const lista = data || [];
  const i = lista.findIndex((c) => c.id === id), j = i + dir;
  if (i < 0 || j < 0 || j >= lista.length) return { ok: true };
  [lista[i], lista[j]] = [lista[j], lista[i]];
  await Promise.all(lista.map((c, k) => db().from('pd_categorias').update({ ordem: k + 1 }).eq('id', c.id).eq('loja_id', lojaId)));
  rv('/painel/cardapio');
  return { ok: true };
}

function lerGrupos(raw: string): Grupo[] {
  let g: unknown;
  try { g = JSON.parse(raw || '[]'); } catch { throw new Error('Opções do produto inválidas.'); }
  if (!Array.isArray(g)) return [];
  return g.slice(0, 10).map((x) => {
    const nome = String(x?.nome || '').trim().slice(0, 50);
    const opcoes = (Array.isArray(x?.opcoes) ? x.opcoes : []).map((o: { nome?: string; preco?: number }) => ({ nome: String(o?.nome || '').trim().slice(0, 60), preco: Math.max(0, Number(o?.preco) || 0) })).filter((o: { nome: string }) => o.nome).slice(0, 40);
    const min = Math.max(0, Math.min(Number(x?.min) || 0, opcoes.length));
    const max = Math.max(min || 1, Math.min(Number(x?.max) || 1, opcoes.length || 1));
    return { nome, min, max, opcoes };
  }).filter((x) => x.nome && x.opcoes.length);
}

export async function salvarProduto(fd: FormData): Promise<R> {
  try {
    const { lojaId } = await exigirDono();
    const nome = txt(fd.get('nome'), 80);
    if (!nome) return { ok: false, erro: 'Dê um nome ao produto.' };
    const dados: Record<string, unknown> = {
      nome, descricao: txt(fd.get('descricao'), 300) || null, preco: Math.max(0, num(fd.get('preco'))),
      categoria_id: txt(fd.get('categoria_id')) || null, destaque: fd.get('destaque') === 'on', grupos: lerGrupos(String(fd.get('grupos') || '[]')),
    };
    if (dados.destaque) {
      const { count } = await db().from('pd_produtos').select('id', { count: 'exact', head: true }).eq('loja_id', lojaId).eq('destaque', true).neq('id', txt(fd.get('id')) || '00000000-0000-0000-0000-000000000000');
      if ((count || 0) >= 5) return { ok: false, erro: 'Máximo de 5 destaques. Tire o destaque de outro produto antes.' };
    }
    // sugestões: até 3 itens da própria loja, nunca o próprio produto
    let sugs: string[] = [];
    try { const v = JSON.parse(String(fd.get('sugestoes') || '[]')); if (Array.isArray(v)) sugs = v.filter((x) => typeof x === 'string' && /^[0-9a-f-]{36}$/.test(x) && x !== txt(fd.get('id'))).slice(0, 3); } catch {}
    if (sugs.length) {
      const { data: daLoja } = await db().from('pd_produtos').select('id').eq('loja_id', lojaId).in('id', sugs);
      const ok = new Set((daLoja || []).map((x) => x.id));
      sugs = sugs.filter((x) => ok.has(x));
    }
    dados.sugestoes = sugs;
    const cm = num(fd.get('tamanho_cm'));
    dados.tamanho_cm = cm >= 3 && cm <= 200 ? cm : null;
    const foto = await subirArquivo(lojaId, fd.get('foto'), ['imagem']);
    const video = await subirArquivo(lojaId, fd.get('video'), ['video']);
    const modelo = await subirArquivo(lojaId, fd.get('modelo'), ['3d']);
    if (foto) dados.foto_url = foto;
    if (video) dados.video_url = video;
    if (modelo) dados.modelo_url = modelo;
    if (fd.get('tirar_foto') === 'on') dados.foto_url = null;
    if (fd.get('tirar_video') === 'on') dados.video_url = null;
    if (fd.get('tirar_modelo') === 'on') dados.modelo_url = null;
    const id = txt(fd.get('id'));
    if (id) {
      const { error } = await db().from('pd_produtos').update(dados).eq('id', id).eq('loja_id', lojaId);
      if (error) throw error;
    } else {
      const { count } = await db().from('pd_produtos').select('id', { count: 'exact', head: true }).eq('loja_id', lojaId);
      const { error } = await db().from('pd_produtos').insert({ ...dados, loja_id: lojaId, ordem: (count || 0) + 1 });
      if (error) throw error;
    }
    rv('/painel/cardapio');
    return { ok: true, msg: 'Produto salvo' };
  } catch (e) { return falha(e); }
}

export async function alternarProduto(id: string, campo: 'ativo' | 'esgotado' | 'destaque', valor: boolean): Promise<R> {
  const { lojaId } = await exigirLoja();
  if (campo === 'destaque' && valor) {
    const { count } = await db().from('pd_produtos').select('id', { count: 'exact', head: true }).eq('loja_id', lojaId).eq('destaque', true);
    if ((count || 0) >= 5) return { ok: false, erro: 'Máximo de 5 destaques.' };
  }
  await db().from('pd_produtos').update({ [campo]: valor }).eq('id', id).eq('loja_id', lojaId);
  rv('/painel/cardapio');
  return { ok: true };
}

export async function excluirProduto(id: string): Promise<R> {
  const { lojaId } = await exigirDono();
  await db().from('pd_produtos').delete().eq('id', id).eq('loja_id', lojaId);
  rv('/painel/cardapio');
  return { ok: true };
}

/* ---------- entrega e horário ---------- */
export async function salvarBairro(fd: FormData): Promise<R> {
  const { lojaId } = await exigirDono();
  const nome = txt(fd.get('nome'), 60);
  if (!nome) return { ok: false, erro: 'Digite o bairro.' };
  const taxa = Math.max(0, num(fd.get('taxa')));
  const id = txt(fd.get('id'));
  if (id) await db().from('pd_bairros').update({ nome, taxa }).eq('id', id).eq('loja_id', lojaId);
  else await db().from('pd_bairros').insert({ loja_id: lojaId, nome, taxa });
  rv('/painel/entrega');
  return { ok: true };
}

export async function alternarBairro(id: string, ativo: boolean): Promise<R> {
  const { lojaId } = await exigirDono();
  await db().from('pd_bairros').update({ ativo }).eq('id', id).eq('loja_id', lojaId);
  rv('/painel/entrega');
  return { ok: true };
}

export async function excluirBairro(id: string): Promise<R> {
  const { lojaId } = await exigirDono();
  await db().from('pd_bairros').delete().eq('id', id).eq('loja_id', lojaId);
  rv('/painel/entrega');
  return { ok: true };
}

export async function salvarEntrega(fd: FormData): Promise<R> {
  const { lojaId } = await exigirDono();
  const horarios: Record<string, { ativo: boolean; abre: string; fecha: string }> = {};
  const hhmm = (s: string) => (/^\d{2}:\d{2}$/.test(s) ? s : '18:00');
  for (let d = 0; d < 7; d++) horarios[String(d)] = { ativo: fd.get(`h${d}_ativo`) === 'on', abre: hhmm(txt(fd.get(`h${d}_abre`))), fecha: hhmm(txt(fd.get(`h${d}_fecha`))) };
  const aceita_entrega = fd.get('aceita_entrega') === 'on', aceita_retirada = fd.get('aceita_retirada') === 'on';
  if (!aceita_entrega && !aceita_retirada) return { ok: false, erro: 'Deixe pelo menos entrega ou retirada ligada.' };
  await db().from('pd_lojas').update({
    horarios, aceita_entrega, aceita_retirada, pedido_minimo: Math.max(0, num(fd.get('pedido_minimo'))), tempo_entrega: txt(fd.get('tempo_entrega'), 40) || null,
  }).eq('id', lojaId);
  rv('/painel/entrega');
  return { ok: true, msg: 'Horários salvos' };
}

export async function mudarAbertura(modo: 'auto' | 'aberta' | 'fechada'): Promise<R> {
  const { lojaId } = await exigirLoja();
  if (!['auto', 'aberta', 'fechada'].includes(modo)) return { ok: false };
  await db().from('pd_lojas').update({ modo_abertura: modo }).eq('id', lojaId);
  rv('/painel');
  return { ok: true };
}

/* ---------- cupons ---------- */
export async function salvarCupom(fd: FormData): Promise<R> {
  const { lojaId } = await exigirDono();
  const codigo = txt(fd.get('codigo'), 30).toUpperCase().replace(/[^A-Z0-9-]/g, '');
  if (codigo.length < 3) return { ok: false, erro: 'Código com pelo menos 3 letras ou números.' };
  const tipo = String(fd.get('tipo'));
  if (!['valor', 'pct', 'frete'].includes(tipo)) return { ok: false, erro: 'Tipo inválido.' };
  const valor = Math.max(0, num(fd.get('valor')));
  if (tipo === 'pct' && (valor <= 0 || valor > 100)) return { ok: false, erro: 'Porcentagem entre 1 e 100.' };
  if (tipo === 'valor' && valor <= 0) return { ok: false, erro: 'Digite o valor do desconto.' };
  const { error } = await db().from('pd_cupons').insert({
    loja_id: lojaId, codigo, tipo, valor, minimo: Math.max(0, num(fd.get('minimo'))), primeiro_pedido: fd.get('primeiro_pedido') === 'on',
    uso_unico: fd.get('uso_unico') === 'on', limite_usos: num(fd.get('limite_usos')) > 0 ? Math.floor(num(fd.get('limite_usos'))) : null,
    validade: txt(fd.get('validade')) || null,
  });
  if (error) return { ok: false, erro: error.message.includes('duplicate') ? 'Já existe um cupom com esse código.' : 'Não foi possível salvar.' };
  rv('/painel/cupons');
  return { ok: true, msg: 'Cupom criado' };
}

export async function alternarCupom(id: string, ativo: boolean): Promise<R> {
  const { lojaId } = await exigirDono();
  await db().from('pd_cupons').update({ ativo }).eq('id', id).eq('loja_id', lojaId);
  rv('/painel/cupons');
  return { ok: true };
}

/* ---------- desmame ---------- */
export async function salvarIfood(fd: FormData): Promise<R> {
  const { lojaId } = await exigirDono();
  const mes = txt(fd.get('mes'));
  if (!/^\d{4}-\d{2}$/.test(mes)) return { ok: false, erro: 'Mês inválido.' };
  await db().from('pd_ifood_manuais').upsert({ loja_id: lojaId, mes: `${mes}-01`, pedidos: Math.max(0, Math.floor(num(fd.get('pedidos')))), valor: Math.max(0, num(fd.get('valor'))) }, { onConflict: 'loja_id,mes' });
  rv('/painel/desmame');
  return { ok: true, msg: 'iFood do mês salvo' };
}

export async function salvarDesmame(fd: FormData): Promise<R> {
  const { lojaId } = await exigirDono();
  const cupom = txt(fd.get('cupom_sacola'), 30).toUpperCase();
  if (cupom) {
    const { data } = await db().from('pd_cupons').select('id').eq('loja_id', lojaId).eq('codigo', cupom).maybeSingle();
    if (!data) return { ok: false, erro: `Crie o cupom ${cupom} na tela de Cupons primeiro.` };
  }
  await db().from('pd_lojas').update({
    taxa_ifood: Math.min(50, Math.max(0, num(fd.get('taxa_ifood'), 27))), meta_direto: Math.min(100, Math.max(1, Math.floor(num(fd.get('meta_direto'), 50)))),
    cupom_sacola: cupom || null, oferta_sacola: txt(fd.get('oferta_sacola'), 90) || null,
  }).eq('id', lojaId);
  rv('/painel/desmame');
  return { ok: true, msg: 'Salvo' };
}

/* ---------- promoções ---------- */
export async function criarPromocao(fd: FormData): Promise<R> {
  const { lojaId } = await exigirDono();
  const titulo = txt(fd.get('titulo'), 80), texto = txt(fd.get('texto'), 900);
  if (!titulo || !texto) return { ok: false, erro: 'Preencha título e texto.' };
  let cupom = txt(fd.get('cupom_codigo'), 30).toUpperCase().replace(/[^A-Z0-9-]/g, '') || null;
  const valor = num(fd.get('cupom_valor'));
  if (cupom && valor > 0) {
    const tipo = String(fd.get('cupom_tipo')) === 'pct' ? 'pct' : String(fd.get('cupom_tipo')) === 'frete' ? 'frete' : 'valor';
    const { error } = await db().from('pd_cupons').insert({ loja_id: lojaId, codigo: cupom, tipo, valor, minimo: Math.max(0, num(fd.get('cupom_minimo'))), uso_unico: true, validade: txt(fd.get('validade')) || null, primeiro_pedido: false });
    if (error && !error.message.includes('duplicate')) return { ok: false, erro: 'Não foi possível criar o cupom.' };
  } else if (cupom) {
    const { data } = await db().from('pd_cupons').select('id').eq('loja_id', lojaId).eq('codigo', cupom).maybeSingle();
    if (!data) cupom = null;
  }
  await db().from('pd_promocoes').insert({ loja_id: lojaId, titulo, texto, cupom_codigo: cupom });
  rv('/painel/promocoes');
  return { ok: true, msg: 'Promoção criada' };
}

export async function excluirPromocao(id: string): Promise<R> {
  const { lojaId } = await exigirDono();
  await db().from('pd_promocoes').delete().eq('id', id).eq('loja_id', lojaId);
  rv('/painel/promocoes');
  return { ok: true };
}

/* ---------- configurações ---------- */
export async function salvarConfig(fd: FormData): Promise<R> {
  try {
    const { lojaId } = await exigirDono();
    const nome = txt(fd.get('nome'), 60);
    if (nome.length < 2) return { ok: false, erro: 'Digite o nome da loja.' };
    const whats = txt(fd.get('whatsapp'));
    const tel = whats ? normalizarTelefone(whats) : null;
    if (whats && !tel) return { ok: false, erro: 'Confira o WhatsApp com DDD.' };
    const google = txt(fd.get('google_review_url'), 400);
    if (google && !/^https:\/\//.test(google)) return { ok: false, erro: 'O link do Google precisa começar com https://' };
    const pagamentos = { pix: fd.get('pg_pix') === 'on', dinheiro: fd.get('pg_dinheiro') === 'on', cartao: fd.get('pg_cartao') === 'on' };
    if (!pagamentos.pix && !pagamentos.dinheiro && !pagamentos.cartao) return { ok: false, erro: 'Deixe pelo menos uma forma de pagamento.' };
    if (pagamentos.pix && !txt(fd.get('chave_pix'))) return { ok: false, erro: 'Para aceitar Pix, preencha a chave Pix.' };
    const dados: Record<string, unknown> = {
      nome, whatsapp: tel, instagram: txt(fd.get('instagram'), 40) || null, endereco: txt(fd.get('endereco'), 140) || null, cidade: txt(fd.get('cidade'), 60) || null,
      cor: corValida(txt(fd.get('cor'))), chave_pix: txt(fd.get('chave_pix'), 80) || null, nome_pix: txt(fd.get('nome_pix'), 25) || null, cidade_pix: txt(fd.get('cidade_pix'), 15) || null,
      google_review_url: google || null, pagamentos,
    };
    const logo = await subirArquivo(lojaId, fd.get('logo'), ['imagem']);
    const capa = await subirArquivo(lojaId, fd.get('capa'), ['imagem']);
    if (logo) dados.logo_url = logo;
    if (capa) dados.capa_url = capa;
    await db().from('pd_lojas').update(dados).eq('id', lojaId);
    rv('/painel', 'layout');
    return { ok: true, msg: 'Configurações salvas' };
  } catch (e) { return falha(e); }
}

/* ---------- pontos ---------- */
export async function salvarPontos(fd: FormData): Promise<R> {
  try {
    const { loja, lojaId } = await exigirDono();
    const lista: Partial<Premio>[] = [];
    for (let i = 0; i < MAX_PREMIOS; i++) lista.push({ nome: txt(fd.get(`nome_${i}`), 60), pontos: num(fd.get(`pontos_${i}`)), valor: num(fd.get(`valor_${i}`)) });
    const preenchidos = lista.filter((p) => String(p.nome || '').length > 0);
    const premios = limparPremios(preenchidos);
    if (premios.length < preenchidos.length) return { ok: false, erro: 'Confira os prêmios: cada um precisa de nome e de 10 pontos ou mais.' };
    const ligado = fd.get('ligado') === 'on';
    if (ligado && !premios.length) return { ok: false, erro: 'Cadastre pelo menos um prêmio.' };
    const antigo = (loja.fidelidade || {}) as Record<string, unknown>;
    await db().from('pd_lojas').update({ fidelidade: { ...antigo, tipo: ligado ? 'pontos' : 'off', premios } }).eq('id', lojaId);
    rv('/painel', 'layout');
    return { ok: true, msg: ligado ? 'Prêmios salvos' : 'Pontos desligados' };
  } catch (e) { return falha(e); }
}

export async function trocarSenha(fd: FormData): Promise<R> {
  const { sessao } = await exigirLoja();
  const atual = String(fd.get('atual') || ''), nova = String(fd.get('nova') || '');
  if (nova.length < 8) return { ok: false, erro: 'A nova senha precisa ter 8+ caracteres.' };
  const { data: u } = await db().from('pd_usuarios').select('senha_hash').eq('id', sessao.uid).single();
  if (!u || !(await bcrypt.compare(atual, u.senha_hash))) return { ok: false, erro: 'Senha atual não confere.' };
  await db().from('pd_usuarios').update({ senha_hash: await bcrypt.hash(nova, 10) }).eq('id', sessao.uid);
  return { ok: true, msg: 'Senha trocada' };
}

export async function adicionarAtendente(fd: FormData): Promise<R> {
  const { lojaId } = await exigirDono();
  const nome = txt(fd.get('nome'), 60), email = txt(fd.get('email'), 120).toLowerCase(), senha = String(fd.get('senha') || '');
  if (!nome || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || senha.length < 8) return { ok: false, erro: 'Nome, e-mail válido e senha de 8+ caracteres.' };
  const { error } = await db().from('pd_usuarios').insert({ loja_id: lojaId, nome, email, senha_hash: await bcrypt.hash(senha, 10), papel: 'atendente' });
  if (error) return { ok: false, erro: error.message.includes('duplicate') ? 'Esse e-mail já tem conta.' : 'Não foi possível criar.' };
  rv('/painel/configuracoes');
  return { ok: true, msg: 'Atendente criado' };
}

export async function removerUsuario(id: string): Promise<R> {
  const { lojaId, sessao } = await exigirDono();
  if (id === sessao.uid) return { ok: false, erro: 'Você não pode remover a si mesmo.' };
  await db().from('pd_usuarios').delete().eq('id', id).eq('loja_id', lojaId).eq('papel', 'atendente');
  rv('/painel/configuracoes');
  return { ok: true };
}
