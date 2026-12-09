import { NextResponse } from 'next/server';
import { db } from '@/lib/db';

export const dynamic = 'force-dynamic';

/** Status do pedido para a tela do cliente (só com o token secreto do pedido). */
export async function GET(req: Request) {
  const token = new URL(req.url).searchParams.get('t') || '';
  if (!/^[a-f0-9]{24}$/.test(token)) return NextResponse.json({ erro: 'token' }, { status: 400 });
  const { data } = await db().from('pd_pedidos').select('status,pago,nota,atualizado_em').eq('token', token).maybeSingle();
  if (!data) return NextResponse.json({ erro: 'não encontrado' }, { status: 404 });
  return NextResponse.json(data, { headers: { 'Cache-Control': 'no-store' } });
}
