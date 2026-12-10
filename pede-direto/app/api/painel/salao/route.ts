import { NextResponse } from 'next/server';
import { lerSessao } from '@/lib/auth';
import { salaoAgora, salaoDaLoja } from '@/lib/salao';

export const dynamic = 'force-dynamic';

/** O que está acontecendo no salão agora (mesas, chamados, pedidos das mesas e cozinha). Consultado a cada poucos segundos. */
export async function GET() {
  const s = await lerSessao();
  const lojaId = s ? (s.papel === 'admin' ? s.como : s.loja_id) : null;
  if (!lojaId) return NextResponse.json({ erro: 'login' }, { status: 401 });
  const salao = await salaoDaLoja(lojaId);
  if (!salao) return NextResponse.json({ salao: null }, { headers: { 'Cache-Control': 'no-store' } });
  return NextResponse.json({ salao: { ...salao, ...(await salaoAgora(salao.loja)) }, agora: Date.now() }, { headers: { 'Cache-Control': 'no-store' } });
}
