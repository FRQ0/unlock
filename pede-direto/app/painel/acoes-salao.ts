'use server';
import { revalidatePath } from 'next/cache';
import { db } from '@/lib/db';
import { exigirDono, exigirLoja } from '@/lib/auth';
import { gravarSalao, lerNo, salaoDaLoja, type Solicitacao } from '@/lib/salao';

/* Ações do dono sobre o salão, feitas de dentro do painel. Fazem o mesmo que os botões
   das telas do garçom e da cozinha (mesmos campos, mesma função no banco). */

type R = { ok: boolean; erro?: string; msg?: string };
const falha = (e: unknown): R => ({ ok: false, erro: e instanceof Error ? e.message : 'Algo deu errado.' });
const ID = /^[A-Za-z0-9_-]{2,40}$/;

async function meuSalao() {
  const { lojaId } = await exigirLoja();
  const s = await salaoDaLoja(lojaId);
  if (!s) throw new Error('Esta loja não tem salão ligado.');
  return s;
}

/** Avisa os celulares da equipe (push), como as telas do salão fazem. Se falhar, segue sem aviso. */
async function avisar(site: string | null, loja: string, tipo: string, id: string) {
  if (!site) return;
  try { await fetch(`${site}/api/avisar`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ loja, tipo, id }), signal: AbortSignal.timeout(4000) }); } catch {}
}

export async function chamadoSalao(id: string, acao: 'indo' | 'ok'): Promise<R> {
  try {
    const s = await meuSalao(); if (!ID.test(id)) return { ok: false, erro: 'Chamado inválido.' };
    const agora = Date.now();
    await gravarSalao(s.loja, [{ c: `chamados/${id}/status`, v: acao }, { c: `chamados/${id}/${acao === 'indo' ? 'tIndo' : 'tOk'}`, v: agora }]);
    return { ok: true };
  } catch (e) { return falha(e); }
}

/** Aprovar o pedido que a mesa mandou: vai para a cozinha com o preço do cardápio (nunca o que veio do celular). */
export async function aprovarSolicitacao(id: string): Promise<R> {
  try {
    const s = await meuSalao(); if (!ID.test(id)) return { ok: false, erro: 'Pedido inválido.' };
    const sol = await lerNo<Solicitacao>(s.loja, `solicitacoes/${id}`);
    if (!sol || sol.status !== 'aberto') return { ok: false, erro: 'Esse pedido já foi resolvido.' };
    const ids = sol.itens.map((i) => i.id);
    const [{ data: vinc }, { data: esg }] = await Promise.all([
      db().from('hz_vinculo').select('item,produto:pd_produtos(nome,preco)').in('item', ids),
      db().from('hz_no').select('caminho').eq('loja', s.loja).eq('colecao', 'esgotados'),
    ]);
    const cardapio = new Map((vinc || []).map((v) => [v.item as string, v.produto as unknown as { nome: string; preco: number }]));
    const esgotados = new Set((esg || []).map((e) => (e.caminho as string).split('/')[1]));
    const itens = sol.itens.filter((i) => cardapio.has(i.id) && !esgotados.has(i.id)).map((i, n) => ({
      id: i.id, nome: cardapio.get(i.id)!.nome, preco: Number(cardapio.get(i.id)!.preco), qtd: Math.max(1, Math.min(50, i.qtd | 0)),
      ...(sol.obs && n === 0 ? { obs: String(sol.obs).slice(0, 140) } : {}), ...(i.sug ? { sug: true } : {}),
    }));
    if (!itens.length) return { ok: false, erro: 'Tudo desse pedido está esgotado. Fale com a mesa.' };
    const agora = Date.now(), chave = agora.toString(36) + Math.random().toString(36).slice(2, 7);
    await gravarSalao(s.loja, [
      { c: `pedidos/${chave}`, v: { mesa: String(sol.mesa), itens, status: 'novo', criado: agora, pago: false } },
      { c: `solicitacoes/${id}/status`, v: 'ok' }, { c: `solicitacoes/${id}/tOk`, v: agora },
    ]);
    await avisar(s.site, s.loja, 'pedidos', chave);
    return { ok: true, msg: `Mesa ${sol.mesa}: pedido enviado para a cozinha.` };
  } catch (e) { return falha(e); }
}

export async function recusarSolicitacao(id: string): Promise<R> {
  try {
    const s = await meuSalao(); if (!ID.test(id)) return { ok: false, erro: 'Pedido inválido.' };
    await gravarSalao(s.loja, [{ c: `solicitacoes/${id}/status`, v: 'recusado' }, { c: `solicitacoes/${id}/tOk`, v: Date.now() }]);
    return { ok: true };
  } catch (e) { return falha(e); }
}

/** Pedido da cozinha: preparando → pronto → entregue na mesa. */
export async function statusCozinha(id: string, status: 'preparando' | 'pronto' | 'entregue'): Promise<R> {
  try {
    const s = await meuSalao(); if (!ID.test(id)) return { ok: false, erro: 'Pedido inválido.' };
    const campo = status === 'preparando' ? 'tPreparo' : status === 'pronto' ? 'tPronto' : 'tEntregue';
    await gravarSalao(s.loja, [{ c: `pedidos/${id}/status`, v: status }, { c: `pedidos/${id}/${campo}`, v: Date.now() }]);
    if (status === 'pronto') await avisar(s.site, s.loja, 'pronto', id);
    return { ok: true };
  } catch (e) { return falha(e); }
}

/* ---------- equipe do salão (PIN de cada pessoa) ---------- */
const PAPEIS = ['garcom', 'cozinha', 'dono'] as const;

export async function salvarPessoaSalao(fd: FormData): Promise<R> {
  try {
    await exigirDono(); const s = await meuSalao();
    const uid = String(fd.get('uid') || '') || `p${Date.now().toString(36)}`;
    const nome = String(fd.get('nome') || '').trim().slice(0, 40);
    const papel = String(fd.get('papel') || '') as (typeof PAPEIS)[number];
    const pin = String(fd.get('pin') || '').trim();
    if (!ID.test(uid)) return { ok: false, erro: 'Pessoa inválida.' };
    if (!nome) return { ok: false, erro: 'Escreva o nome.' };
    if (!PAPEIS.includes(papel)) return { ok: false, erro: 'Escolha o cargo.' };
    if (uid === 'dono' && papel !== 'dono') return { ok: false, erro: 'O dono continua dono.' };
    if (pin && !/^\d{4}$/.test(pin)) return { ok: false, erro: 'O PIN precisa ter 4 números.' };
    const { data: novo } = await db().from('hz_segredo').select('uid').eq('loja', s.loja).eq('uid', uid).maybeSingle();
    if (!novo && !pin) return { ok: false, erro: 'Pessoa nova precisa de um PIN.' };
    const { data: dono } = await db().from('hz_segredo').select('pin').eq('loja', s.loja).eq('uid', 'dono').maybeSingle();
    const t = Date.now();
    const { error } = await db().rpc('hz_salvar_pessoa', {
      p_loja: s.loja, p_uid: uid,
      p_seg: { papel, t, prova: dono?.pin, ...(pin ? { pin } : {}) },
      p_pub: { nome, papel, t },
    });
    if (error) throw new Error(error.message);
    revalidatePath('/painel/salao');
    return { ok: true, msg: pin ? `${nome} salvo. O PIN novo já vale; quem estava logado com o antigo sai.` : `${nome} salvo.` };
  } catch (e) { return falha(e); }
}

export async function removerPessoaSalao(uid: string): Promise<R> {
  try {
    await exigirDono(); const s = await meuSalao();
    if (!ID.test(uid) || uid === 'dono') return { ok: false, erro: 'Não dá para tirar o dono.' };
    const { data: dono } = await db().from('hz_segredo').select('pin').eq('loja', s.loja).eq('uid', 'dono').maybeSingle();
    const { error } = await db().rpc('hz_salvar_pessoa', { p_loja: s.loja, p_uid: uid, p_seg: { papel: 'fora', t: Date.now(), prova: dono?.pin }, p_pub: null });
    if (error) throw new Error(error.message);
    revalidatePath('/painel/salao');
    return { ok: true };
  } catch (e) { return falha(e); }
}
