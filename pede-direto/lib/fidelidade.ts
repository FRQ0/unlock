import 'server-only';
import { randomBytes } from 'node:crypto';
import { db } from './db';
import type { Loja, Pedido, Premio } from './tipos';
import { limparPremios, pontosDoPedido, pontosLigado, premiosDaLoja } from './pontos';

const r2 = (n: number) => Math.round(n * 100) / 100;

/** Soma pontos no saldo do cliente sem perder pontos se duas coisas mexerem no saldo ao mesmo tempo. Devolve o saldo novo ou null. */
export async function mexerNoSaldo(clienteId: string, delta: number, exigirSaldo = 0): Promise<number | null> {
  for (let tentativa = 0; tentativa < 4; tentativa++) {
    const { data: cli } = await db().from('pd_clientes').select('selos').eq('id', clienteId).single();
    if (!cli) return null;
    const atual = Number(cli.selos) || 0;
    if (atual < exigirSaldo) return null;
    const novo = Math.max(0, atual + delta);
    const { data: ok } = await db().from('pd_clientes').update({ selos: novo }).eq('id', clienteId).eq('selos', atual).select('id');
    if (ok?.length) return novo;
  }
  return null;
}

/** Prêmios da loja (os cadastrados pelo dono ou, sem cadastro, os sugeridos do cardápio). */
export async function premiosParaLoja(loja: Loja): Promise<Premio[]> {
  if (!pontosLigado(loja.fidelidade)) return [];
  if (limparPremios(loja.fidelidade?.premios || []).length) return premiosDaLoja(loja.fidelidade, []);
  const { data } = await db().from('pd_produtos').select('nome,preco,ativo,esgotado').eq('loja_id', loja.id).eq('ativo', true).limit(500);
  return premiosDaLoja(loja.fidelidade, (data || []) as { nome: string; preco: number }[]);
}

/** Credita os pontos quando o pedido é entregue (R$ 1 = 1 ponto, sem a taxa de entrega). Roda uma vez só por pedido. */
export async function creditarFidelidade(loja: Loja, pedido: Pedido) {
  if (!pedido.cliente_id) return;
  const { data: marcado } = await db().from('pd_pedidos').update({ fidelidade_creditada: true })
    .eq('id', pedido.id).eq('fidelidade_creditada', false).select('id');
  if (!marcado?.length) return;
  if (!pontosLigado(loja.fidelidade)) return;
  const pontos = pontosDoPedido(pedido.subtotal, pedido.desconto);
  if (pontos <= 0) return;
  const saldo = await mexerNoSaldo(pedido.cliente_id, pontos);
  if (saldo == null) return;
  await db().from('pd_fidelidade_mov').insert({ loja_id: loja.id, cliente_id: pedido.cliente_id, pedido_id: pedido.id, tipo: 'selo', valor: pontos, descricao: `+${pontos} pontos · Pedido #${pedido.numero}` });
}

/** Troca pontos por um prêmio: tira os pontos do saldo e cria um cupom só desse cliente, com o valor do prêmio. */
export async function trocarPontos(loja: Loja, clienteId: string, premio: Premio) {
  const saldo = await mexerNoSaldo(clienteId, -premio.pontos, premio.pontos);
  if (saldo == null) return null;
  const codigo = 'PREMIO-' + randomBytes(3).toString('hex').toUpperCase();
  const validade = new Date(Date.now() + 90 * 864e5).toISOString().slice(0, 10);
  const { error } = await db().from('pd_cupons').insert({
    loja_id: loja.id, codigo, tipo: 'valor', valor: premio.valor, minimo: 0, uso_unico: true, limite_usos: 1, cliente_id: clienteId, validade,
  });
  if (error) { await mexerNoSaldo(clienteId, premio.pontos); return null; }
  await db().from('pd_fidelidade_mov').insert({ loja_id: loja.id, cliente_id: clienteId, tipo: 'premio', valor: premio.valor, descricao: `${premio.nome} · ${premio.pontos} pontos · cupom ${codigo}` });
  return { codigo, validade, saldo };
}

/** Desfaz efeitos do pedido cancelado: devolve cashback usado e tira das estatísticas do cliente. */
export async function estornarCancelamento(pedido: Pedido) {
  if (!pedido.cliente_id) return;
  const { data: cli } = await db().from('pd_clientes').select('id,cashback,total_gasto,pedidos_count').eq('id', pedido.cliente_id).single();
  if (!cli) return;
  await db().from('pd_clientes').update({
    cashback: r2(Number(cli.cashback) + Number(pedido.cashback_usado || 0)),
    total_gasto: r2(Math.max(0, Number(cli.total_gasto) - Number(pedido.total))),
    pedidos_count: Math.max(0, cli.pedidos_count - 1),
  }).eq('id', cli.id);
  // pedido que já tinha dado pontos (foi entregue e depois cancelado): tira os pontos de volta
  if (pedido.fidelidade_creditada) {
    const pontos = pontosDoPedido(pedido.subtotal, pedido.desconto);
    if (pontos > 0) await mexerNoSaldo(cli.id, -pontos);
  }
}
