import { notFound } from 'next/navigation';
import { db } from '@/lib/db';
import { salaoDaLoja } from '@/lib/salao';
import { TecladoPin } from './Teclado';

export const metadata = { title: 'Entrar', robots: { index: false } };
export const dynamic = 'force-dynamic';

/** Entrada do dono com PIN (lojas com salão). No site do restaurante, /entrar abre esta tela. */
export default async function Pagina({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ quem?: string }> }) {
  const { slug } = await params;
  const { quem } = await searchParams;
  const { data: loja } = await db().from('pd_lojas').select('id,nome,logo_url').eq('slug', slug).maybeSingle();
  const salao = loja ? await salaoDaLoja(loja.id) : null;
  if (!loja || !salao) notFound();
  return (
    <main className="pontos" style={{ minHeight: '100dvh', display: 'grid', placeItems: 'center', padding: 20 }}>
      <div className="card brilho" style={{ width: 'min(380px,100%)', padding: '28px 24px', textAlign: 'center' }}>
        {loja.logo_url && <img src={loja.logo_url} alt={loja.nome} style={{ height: 64, width: 64, objectFit: 'contain', borderRadius: 16, margin: '0 auto 14px', display: 'block' }} />}
        <h1 className="h2">Entrar</h1>
        <p className="peq" style={{ margin: '6px 0 20px' }}>{loja.nome} · quem é você?</p>
        <TecladoPin slug={slug} site={salao.site} inicio={quem === 'dono' ? 'dono' : null} />
      </div>
    </main>
  );
}
