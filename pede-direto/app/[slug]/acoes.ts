'use server';
import { db } from '@/lib/db';
import { ErroPedido, montarItens, descontoCupom, totais } from '@/lib/preco';
import { estaAberta } from '@/lib/horario';
import { normalizarTelefone } from '@/lib/formato';
import { premiosParaLoja, trocarPontos } from '@/lib/fidelidade';
import { pontosLigado } from '@/lib/pontos';
import type { Cliente, Cupom, Endereco, ItemCarrinho, Loja, Produto } from '@/lib/tipos';

type Resp<T> = { ok: true; dados: T } | { ok: false; erro: string };
const r2 = (n: number) => Math.round(n * 100) / 100;

async function lojaPorSlug(slug: string): Promise<Loja> {
  const { data } = await db().from('pd_lojas').select('*').eq('slug', slug).single();
  if (!data) throw new ErroPedido('Loja não encontrada.');
  return data as Loja;
}

/** Dados do cliente reconhecido pelo token salvo no celular dele. */
export async function meuPerfil(slug: string, token: string) {
  if (!token || token.length < 20) return null;
  const loja = await lojaPorSlug(slug);
  const { data: c } = await db().from('pd_clientes').select('*').eq('loja_id', loja.id).eq('token', token).maybeSingle();
  if (!c) return null;
  const cli = c as Cliente;
  const { data: ult } = await db().from('pd_pedidos').select('itens,criado_em,token,status,numero').eq('cliente_id', cli.id).neq('status', 'cancelado').order('criado_em', { ascending: false }).limit(1).maybeSingle();
  const [{ data: premios }, { data: trocas }] = await Promise.all([
    db().from('pd_cupons').select('codigo,valor,validade').eq('cliente_id', cli.id).eq('ativo', true).lt('usos', 1),
    db().from('pd_fidelidade_mov').select('descricao').eq('cliente_id', cli.id).eq('tipo', 'premio').order('criado_em', { ascending: false }).limit(50),
  ]);
  // nome do prêmio de cada cupom vem do registro da troca ("Coca lata · 80 pontos · cupom PREMIO-ABC123")
  const nomeDoCupom = (codigo: string) => (trocas || []).map((t) => String(t.descricao || '')).find((d) => d.endsWith(`cupom ${codigo}`))?.split(' · ')[0] || 'Prêmio';
  return {
    nome: cli.nome, telefone: cli.telefone, endereco: cli.endereco, selos: cli.selos, cashback: Number(cli.cashback),
    pedidos: cli.pedidos_count, opt_in: cli.opt_in,
    ultimo: ult ? { itens: ult.itens as { produto_id: string; qtd: number; escolhas: ItemCarrinho['escolhas']; obs?: string; nome: string }[], quando: ult.criado_em, token: ult.token, status: ult.status, numero: ult.numero } : null,
    premios: ((premios || []) as { codigo: string; valor: number; validade: string | null }[]).map((p) => ({ ...p, nome: nomeDoCupom(p.codigo) })),
  };
}

/** Cliente troca pontos por um prêmio do catálogo. O prêmio vira um cupom só dele, com o valor do item. */
export async function trocarPremio(slug: string, token: string, premio: { nome: string; pontos: number }): Promise<Resp<{ codigo: string; nome: string; valor: number; validade: string; saldo: number }>> {
  try {
    if (!token || token.length < 20) return { ok: false, erro: 'Faça um pedido direto primeiro para juntar pontos.' };
    const loja = await lojaPorSlug(slug);
    if (!pontosLigado(loja.fidelidade)) return { ok: false, erro: 'O clube de pontos está desligado nesta loja.' };
    const { data: c } = await db().from('pd_clientes').select('id,selos').eq('loja_id', loja.id).eq('token', token).maybeSingle();
    if (!c) return { ok: false, erro: 'Não achamos seu cadastro. Faça um pedido direto para juntar pontos.' };
    const p = (await premiosParaLoja(loja)).find((x) => x.nome === premio.nome && x.pontos === Number(premio.pontos));
    if (!p) return { ok: false, erro: 'Esse prêmio mudou. Atualize a página e escolha de novo.' };
    if (Number(c.selos) < p.pontos) return { ok: false, erro: `Faltam ${p.pontos - Number(c.selos)} pontos para esse prêmio.` };
    const r = await trocarPontos(loja, c.id, p);
    if (!r) return { ok: false, erro: 'Não deu para trocar agora. Tente de novo.' };
    return { ok: true, dados: { codigo: r.codigo, nome: p.nome, valor: p.valor, validade: r.validade, saldo: r.saldo } };
  } catch (e) {
    return { ok: false, erro: e instanceof ErroPedido ? e.message : 'Não deu para trocar agora. Tente de novo.' };
  }
}

async function validarCupom(loja: Loja, codigo: string, cliente: Cliente | null, tokenOk: boolean): Promise<Cupom> {
  const { data } = await db().from('pd_cupons').select('*').eq('loja_id', loja.id).eq('codigo', codigo.trim().toUpperCase()).maybeSingle();
  const c = data as Cupom | null;
  if (!c || !c.ativo) throw new ErroPedido('Cupom não encontrado.');
  if (c.validade && c.validade < new Date().toISOString().slice(0, 10)) throw new ErroPedido('Esse cupom venceu.');
  if (c.limite_usos != null && c.usos >= c.limite_usos) throw new ErroPedido('Esse cupom já foi todo usado.');
  if (c.cliente_id && (!cliente || cliente.id !== c.cliente_id || !tokenOk)) throw new ErroPedido('Esse cupom é de outro cliente.');
  if (c.primeiro_pedido && cliente && cliente.pedidos_count > 0) throw new ErroPedido('Esse cupom é só para o primeiro pedido direto.');
  if (c.uso_unico && cliente) {
    const { count } = await db().from('pd_uso_cupons').select('id', { count: 'exact', head: true }).eq('cupom_id', c.id).eq('cliente_id', cliente.id);
    if ((count || 0) > 0) throw new ErroPedido('Você já usou esse cupom.');
  }
  return c;
}

export type DadosPedido = {
  carrinho: ItemCarrinho[];
  nome: string; telefone: string; tokenCliente?: string | null;
  tipo: 'entrega' | 'retirada'; bairroId?: string | null; endereco?: Endereco | null;
  pagamento: 'pix' | 'dinheiro' | 'cartao'; trocoPara?: number | null;
  cupom?: string | null; usarCashback?: boolean; observacao?: string; origem?: string | null; optIn?: boolean;
};

/** Prévia do total (mesma conta do servidor) para mostrar no checkout. */
export async function previa(slug: string, d: Pick<DadosPedido, 'carrinho' | 'tipo' | 'bairroId' | 'cupom' | 'telefone' | 'tokenCliente' | 'usarCashback'>): Promise<Resp<{ subtotal: number; taxa: number; desconto: number; cashback: number; total: number; cupomMsg?: string }>> {
  try {
    const loja = await lojaPorSlug(slug);
    // consultas independentes vão juntas (uma ida ao banco em vez de três)
    const [{ data: prods }, bairro, { cliente, tokenOk }] = await Promise.all([
      db().from('pd_produtos').select('*').eq('loja_id', loja.id),
      d.tipo === 'entrega' && d.bairroId ? db().from('pd_bairros').select('taxa').eq('loja_id', loja.id).eq('id', d.bairroId).eq('ativo', true).maybeSingle() : Promise.resolve({ data: null }),
      acharCliente(loja.id, d.telefone, d.tokenCliente),
    ]);
    const { subtotal } = montarItens(d.carrinho, (prods || []) as Produto[]);
    const taxa = Number((bairro.data as { taxa?: number } | null)?.taxa || 0);
    let desconto = 0, cupomMsg: string | undefined;
    if (d.cupom?.trim()) {
      try { desconto = descontoCupom(await validarCupom(loja, d.cupom, cliente, tokenOk), subtotal, taxa); }
      catch (e) { cupomMsg = (e as Error).message; }
    }
    const t = totais({ subtotal, taxa, desconto, cashbackDisponivel: tokenOk && cliente ? Number(cliente.cashback) : 0, usarCashback: !!d.usarCashback });
    return { ok: true, dados: { subtotal, taxa, desconto, cashback: t.cashback, total: t.total, cupomMsg } };
  } catch (e) {
    return { ok: false, erro: e instanceof ErroPedido ? e.message : 'Não foi possível calcular agora.' };
  }
}

async function acharCliente(lojaId: string, telefone: string, token?: string | null) {
  const tel = normalizarTelefone(telefone || '');
  if (!tel) return { cliente: null as Cliente | null, tokenOk: false, tel: null as string | null };
  const { data } = await db().from('pd_clientes').select('*').eq('loja_id', lojaId).eq('telefone', tel).maybeSingle();
  const cliente = (data as Cliente) || null;
  return { cliente, tokenOk: !!(cliente && token && cliente.token === token), tel };
}

export async function criarPedido(slug: string, d: DadosPedido): Promise<Resp<{ pedido: string; cliente: string }>> {
  try {
    const loja = await lojaPorSlug(slug);
    if (loja.assinatura_status === 'cancelada') throw new ErroPedido('Esta loja não está recebendo pedidos pelo site agora.');
    if (!estaAberta(loja)) throw new ErroPedido('A loja está fechada agora.');

    const nome = (d.nome || '').trim().slice(0, 80);
    if (nome.length < 2) throw new ErroPedido('Digite seu nome.');
    const { cliente: existente, tokenOk, tel } = await acharCliente(loja.id, d.telefone, d.tokenCliente);
    if (!tel) throw new ErroPedido('Confira seu WhatsApp com DDD.');

    const { data: prods } = await db().from('pd_produtos').select('*').eq('loja_id', loja.id);
    const { itens, subtotal } = montarItens(d.carrinho, (prods || []) as Produto[]);
    if (subtotal < Number(loja.pedido_minimo || 0)) throw new ErroPedido(`Pedido mínimo de R$ ${Number(loja.pedido_minimo).toFixed(2).replace('.', ',')}.`);

    let taxa = 0, bairroNome: string | null = null, endereco: Endereco | null = null;
    if (d.tipo === 'entrega') {
      if (!loja.aceita_entrega) throw new ErroPedido('Esta loja não está fazendo entregas agora.');
      const { data: b } = await db().from('pd_bairros').select('*').eq('loja_id', loja.id).eq('id', d.bairroId || '').eq('ativo', true).maybeSingle();
      if (!b) throw new ErroPedido('Escolha o seu bairro.');
      const e = d.endereco;
      if (!e?.rua?.trim() || !e?.numero?.trim()) throw new ErroPedido('Preencha rua e número.');
      taxa = Number(b.taxa); bairroNome = b.nome;
      endereco = { rua: e.rua.trim().slice(0, 120), numero: e.numero.trim().slice(0, 20), complemento: e.complemento?.trim().slice(0, 80), referencia: e.referencia?.trim().slice(0, 120), bairro: b.nome };
    } else {
      if (!loja.aceita_retirada) throw new ErroPedido('Esta loja não está com retirada no balcão.');
      d.tipo = 'retirada';
    }
    if (!['pix', 'dinheiro', 'cartao'].includes(d.pagamento) || !loja.pagamentos?.[d.pagamento]) throw new ErroPedido('Escolha uma forma de pagamento.');

    let cupom: Cupom | null = null, desconto = 0;
    if (d.cupom?.trim()) { cupom = await validarCupom(loja, d.cupom, existente, tokenOk); desconto = descontoCupom(cupom, subtotal, taxa); }
    const t = totais({ subtotal, taxa, desconto, cashbackDisponivel: tokenOk && existente ? Number(existente.cashback) : 0, usarCashback: !!d.usarCashback });

    // cliente: cria ou atualiza
    let cliente = existente;
    const origem = (d.origem || '').replace(/[^a-z0-9-]/gi, '').slice(0, 30) || 'direto';
    if (!cliente) {
      const { data, error } = await db().from('pd_clientes').insert({
        loja_id: loja.id, telefone: tel, nome, endereco, origem, opt_in: !!d.optIn, opt_in_em: d.optIn ? new Date().toISOString() : null,
      }).select('*').single();
      if (error) throw new Error(error.message);
      cliente = data as Cliente;
    } else if (tokenOk) {
      await db().from('pd_clientes').update({ nome, ...(endereco ? { endereco } : {}), ...(d.optIn && !cliente.opt_in ? { opt_in: true, opt_in_em: new Date().toISOString() } : {}) }).eq('id', cliente.id);
    }

    const { data: numero, error: eNum } = await db().rpc('pd_proximo_numero', { p_loja: loja.id });
    if (eNum) throw new Error(eNum.message);

    const { data: ped, error } = await db().from('pd_pedidos').insert({
      loja_id: loja.id, numero, cliente_id: cliente.id, tipo: d.tipo, endereco, bairro: bairroNome, itens,
      subtotal, taxa_entrega: taxa, desconto, cashback_usado: t.cashback, total: t.total,
      pagamento: d.pagamento, troco_para: d.pagamento === 'dinheiro' && d.trocoPara ? r2(Number(d.trocoPara)) : null,
      pago: t.total === 0, origem: d.origem ? origem : existente?.pedidos_count ? 'recompra' : 'direto', cupom_codigo: cupom?.codigo || null,
      observacao: (d.observacao || '').trim().slice(0, 300) || null,
    }).select('id,token').single();
    if (error) throw new Error(error.message);

    if (cupom) {
      await db().from('pd_uso_cupons').insert({ cupom_id: cupom.id, cliente_id: cliente.id, pedido_id: ped.id });
      await db().from('pd_cupons').update({ usos: cupom.usos + 1 }).eq('id', cupom.id);
    }
    if (t.cashback > 0) {
      await db().from('pd_fidelidade_mov').insert({ loja_id: loja.id, cliente_id: cliente.id, pedido_id: ped.id, tipo: 'cashback_uso', valor: t.cashback, descricao: `Usado no pedido #${numero}` });
    }
    const { data: atual } = await db().from('pd_clientes').select('cashback,total_gasto,pedidos_count').eq('id', cliente.id).single();
    await db().from('pd_clientes').update({
      cashback: r2(Math.max(0, Number(atual!.cashback) - t.cashback)),
      total_gasto: r2(Number(atual!.total_gasto) + t.total),
      pedidos_count: atual!.pedidos_count + 1,
      ultimo_pedido_em: new Date().toISOString(),
    }).eq('id', cliente.id);

    return { ok: true, dados: { pedido: ped.token, cliente: cliente.token } };
  } catch (e) {
    if (e instanceof ErroPedido) return { ok: false, erro: e.message };
    console.error('criarPedido', e);
    return { ok: false, erro: 'Não conseguimos enviar seu pedido. Tente de novo em instantes.' };
  }
}

/** Avaliação depois da entrega. Todo mundo vê o link do Google (regra do Google: sem filtro, sem brinde). */
export async function avaliar(tokenPedido: string, nota: number, comentario: string): Promise<Resp<null>> {
  const n = Math.round(Number(nota));
  if (!(n >= 1 && n <= 5)) return { ok: false, erro: 'Escolha de 1 a 5 estrelas.' };
  const { data, error } = await db().from('pd_pedidos').update({ nota: n, comentario: (comentario || '').trim().slice(0, 500) || null, avaliado_em: new Date().toISOString() })
    .eq('token', tokenPedido).eq('status', 'entregue').is('nota', null).select('id');
  if (error || !data?.length) return { ok: false, erro: 'Esse pedido já foi avaliado.' };
  return { ok: true, dados: null };
}

export async function marcarCliqueGoogle(tokenPedido: string) {
  await db().from('pd_pedidos').update({ clicou_google: true }).eq('token', tokenPedido);
}
