import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { db } from '@/lib/db';
import { estaAberta, proximaAbertura } from '@/lib/horario';
import type { Bairro, Categoria, Loja, Produto } from '@/lib/tipos';
import { corValida, textoSobre } from '@/lib/cor';
import Vitrine from './Vitrine';
import './vitrine.css';

export const dynamic = 'force-dynamic';

async function carregar(slug: string) {
  const { data: loja } = await db().from('pd_lojas').select('*').eq('slug', slug).maybeSingle();
  if (!loja) return null;
  const [c, p, b] = await Promise.all([
    db().from('pd_categorias').select('*').eq('loja_id', loja.id).order('ordem'),
    db().from('pd_produtos').select('*').eq('loja_id', loja.id).eq('ativo', true).order('ordem'),
    db().from('pd_bairros').select('*').eq('loja_id', loja.id).eq('ativo', true).order('nome'),
  ]);
  return { loja: loja as Loja, categorias: (c.data || []) as Categoria[], produtos: (p.data || []) as Produto[], bairros: (b.data || []) as Bairro[] };
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const { data } = await db().from('pd_lojas').select('nome,cidade,logo_url').eq('slug', slug).maybeSingle();
  if (!data) return { title: 'Loja não encontrada' };
  return {
    title: { absolute: `${data.nome} · Peça direto` },
    description: `Cardápio e pedido direto da ${data.nome}${data.cidade ? ` em ${data.cidade}` : ''}. Sem taxa de aplicativo.`,
    icons: data.logo_url ? { icon: data.logo_url } : undefined,
  };
}

export default async function Pagina({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const d = await carregar(slug);
  if (!d) notFound();
  const { loja } = d;
  const cor = corValida(loja.cor);
  const aberta = estaAberta(loja) && loja.assinatura_status !== 'cancelada';
  const publica = {
    slug: loja.slug, nome: loja.nome, cor, logo_url: loja.logo_url, capa_url: loja.capa_url, whatsapp: loja.whatsapp, instagram: loja.instagram,
    endereco: loja.endereco, cidade: loja.cidade, pedido_minimo: Number(loja.pedido_minimo), tempo_entrega: loja.tempo_entrega,
    aceita_entrega: loja.aceita_entrega, aceita_retirada: loja.aceita_retirada, pagamentos: loja.pagamentos, fidelidade: loja.fidelidade,
  };
  return (
    <div className="vt" style={{ ['--acento' as string]: cor, ['--acento-txt' as string]: textoSobre(cor) }}>
      <Vitrine loja={publica} aberta={aberta} proxima={proximaAbertura(loja)} categorias={d.categorias} produtos={d.produtos} bairros={d.bairros} />
    </div>
  );
}
