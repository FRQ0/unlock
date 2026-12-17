import { db } from '@/lib/db';
import { lerSessao } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET() {
  const s = await lerSessao();
  const lojaId = s && s.papel !== 'atendente' ? (s.papel === 'admin' ? s.como : s.loja_id) : null;
  if (!lojaId) return new Response('login', { status: 401 });
  const { data } = await db().from('pd_clientes').select('nome,telefone,origem,pedidos_count,total_gasto,ultimo_pedido_em,opt_in,selos,cashback,criado_em').eq('loja_id', lojaId).order('total_gasto', { ascending: false }).limit(20000);
  const esc = (v: unknown) => { const t = String(v ?? ''); return /[";\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; };
  const linhas = [['Nome', 'Telefone', 'Origem', 'Pedidos', 'Total gasto', 'Último pedido', 'Aceita promoção', 'Pontos', 'Crédito', 'Cliente desde'].join(';')];
  for (const c of data || []) linhas.push([c.nome, c.telefone, c.origem, c.pedidos_count, String(c.total_gasto).replace('.', ','), c.ultimo_pedido_em?.slice(0, 10), c.opt_in ? 'sim' : 'não', c.selos, String(c.cashback).replace('.', ','), c.criado_em.slice(0, 10)].map(esc).join(';'));
  return new Response('﻿' + linhas.join('\n'), { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="clientes.csv"', 'Cache-Control': 'no-store' } });
}
