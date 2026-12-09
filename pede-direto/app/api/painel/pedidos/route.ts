import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { lerSessao } from '@/lib/auth';

export const dynamic = 'force-dynamic';

/** Pedidos ativos + entregues de hoje para o quadro do painel (consultado a cada poucos segundos). */
export async function GET() {
  const s = await lerSessao();
  const lojaId = s ? (s.papel === 'admin' ? s.como : s.loja_id) : null;
  if (!lojaId) return NextResponse.json({ erro: 'login' }, { status: 401 });
  const desde = new Date(Date.now() - 18 * 3600e3).toISOString();
  const { data } = await db().from('pd_pedidos')
    .select('id,numero,token,status,tipo,endereco,bairro,itens,subtotal,taxa_entrega,desconto,cashback_usado,total,pagamento,troco_para,pago,origem,cupom_codigo,observacao,criado_em,atualizado_em,cliente:pd_clientes(nome,telefone,pedidos_count)')
    .eq('loja_id', lojaId).or(`status.in.(novo,preparo,saiu),criado_em.gte.${desde}`).order('criado_em', { ascending: false }).limit(200);
  return NextResponse.json({ pedidos: data || [], agora: new Date().toISOString() }, { headers: { 'Cache-Control': 'no-store' } });
}
