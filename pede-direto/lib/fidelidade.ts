import 'server-only';
import { randomBytes } from 'node:crypto';
import { db } from './db';
import type { Loja, Pedido } from './tipos';

export const INTERVALO_SELO_HORAS = 12;

const r2 = (n: number) => Math.round(n * 100) / 100;

/** Credita selo ou cashback quando o pedido é entregue. Roda uma vez só por pedido. */
export async function creditarFidelidade(loja: Loja, pedido: Pedido) {
  if (!pedido.cliente_id) return;
  const f = loja.fidelidade;
  const { data: marcado } = await db().from('pd_pedidos').update({ fidelidade_creditada: true })
    .eq('id', pedido.id).eq('fidelidade_creditada', false).select('id');
  if (!marcado?.length) return;
  if (!f || f.tipo === 'off') return;
  const { data: cli } = await db().from('pd_clientes').select('id,selos,cashback').eq('id', pedido.cliente_id).single();
  if (!cli) return;

  if (f.tipo === 'selos') {
    // Selo só em pedido a partir do mínimo (sem a taxa de entrega) e no máximo 1 a cada 12 horas,
    // para ninguém fazer vários pedidos pequenos no mesmo dia só para encher o cartão.
    const valorPedido = (Number(pedido.subtotal) || 0) - (Number(pedido.desconto) || 0);
    if (valorPedido < (Number(f.minimo) || 0)) return;
    const desde = new Date(Date.now() - INTERVALO_SELO_HORAS * 3600e3).toISOString();
    const { count } = await db().from('pd_fidelidade_mov').select('id', { count: 'exact', head: true })
      .eq('cliente_id', cli.id).eq('tipo', 'selo').gte('criado_em', desde);
    if (count) return;
    let selos = cli.selos + 1;
    await db().from('pd_fidelidade_mov').insert({ loja_id: loja.id, cliente_id: cli.id, pedido_id: pedido.id, tipo: 'selo', valor: 1, descricao: `Pedido #${pedido.numero}` });
    const meta = Math.max(2, Number(f.meta) || 10);
    if (selos >= meta) {
      selos -= meta;
      const codigo = 'PREMIO-' + randomBytes(3).toString('hex').toUpperCase();
      const valor = Number((f as { premio_valor?: number }).premio_valor) || 0;
      await db().from('pd_cupons').insert({
        loja_id: loja.id, codigo, tipo: 'valor', valor, minimo: 0, uso_unico: true, limite_usos: 1, cliente_id: cli.id,
        validade: new Date(Date.now() + 90 * 864e5).toISOString().slice(0, 10),
      });
      await db().from('pd_fidelidade_mov').insert({ loja_id: loja.id, cliente_id: cli.id, pedido_id: pedido.id, tipo: 'premio', valor, descricao: `${f.premio} · cupom ${codigo}` });
    }
    await db().from('pd_clientes').update({ selos }).eq('id', cli.id);
  } else if (f.tipo === 'cashback') {
    const credito = r2(((Number(pedido.total) || 0) * (Number(f.cashback_pct) || 0)) / 100);
    if (credito > 0) {
      await db().from('pd_clientes').update({ cashback: r2(Number(cli.cashback) + credito) }).eq('id', cli.id);
      await db().from('pd_fidelidade_mov').insert({ loja_id: loja.id, cliente_id: cli.id, pedido_id: pedido.id, tipo: 'cashback_credito', valor: credito, descricao: `${f.cashback_pct}% do pedido #${pedido.numero}` });
    }
  }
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
}
