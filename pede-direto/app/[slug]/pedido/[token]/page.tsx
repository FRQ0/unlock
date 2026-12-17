import { notFound } from 'next/navigation';
import QRCode from 'qrcode';
import { db } from '@/lib/db';
import { gerarPix } from '@/lib/pix';
import { corValida, textoSobre } from '@/lib/cor';
import type { Loja, Pedido } from '@/lib/tipos';
import Acompanhar from './Acompanhar';
import { premiosParaLoja } from '@/lib/fidelidade';
import '../../vitrine.css';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Seu pedido', robots: { index: false } };

export default async function Pagina({ params }: { params: Promise<{ slug: string; token: string }> }) {
  const { slug, token } = await params;
  const { data: loja } = await db().from('pd_lojas').select('*').eq('slug', slug).maybeSingle();
  if (!loja) notFound();
  const { data: ped } = await db().from('pd_pedidos').select('*').eq('token', token).eq('loja_id', loja.id).maybeSingle();
  if (!ped) notFound();
  const l = loja as Loja, p = ped as Pedido;
  const { data: cli } = p.cliente_id ? await db().from('pd_clientes').select('nome,selos,cashback').eq('id', p.cliente_id).single() : { data: null };

  let pix: { codigo: string; qr: string } | null = null;
  if (p.pagamento === 'pix' && !p.pago && Number(p.total) > 0 && l.chave_pix) {
    const codigo = gerarPix({ chave: l.chave_pix, nome: l.nome_pix || l.nome, cidade: l.cidade_pix || l.cidade || 'BRASIL', valor: Number(p.total), txid: `PD${p.numero}` });
    pix = { codigo, qr: await QRCode.toDataURL(codigo, { margin: 1, width: 440 }) };
  }
  const premios = await premiosParaLoja(l);
  const cor = corValida(l.cor);
  return (
    <div className="vt tema-claro" style={{ ['--acento' as string]: cor, ['--acento-txt' as string]: textoSobre(cor), paddingBottom: 0 }}>
      <Acompanhar
        inicial={p} pix={pix}
        loja={{ slug: l.slug, nome: l.nome, logo_url: l.logo_url, whatsapp: l.whatsapp, google_review_url: l.google_review_url, fidelidade: l.fidelidade, premios, tem_pix: !!l.chave_pix }}
        cliente={cli ? { nome: cli.nome, selos: cli.selos, cashback: Number(cli.cashback) } : null}
      />
    </div>
  );
}
