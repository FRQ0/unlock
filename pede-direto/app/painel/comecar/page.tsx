import Link from 'next/link';
import { exigirDono } from '@/lib/auth';
import { db } from '@/lib/db';
import { Ic } from '@/lib/icones';

export const dynamic = 'force-dynamic';

export default async function Pagina() {
  const { loja } = await exigirDono();
  const [{ count: prods }, { count: bairros }, { count: peds }] = await Promise.all([
    db().from('pd_produtos').select('id', { count: 'exact', head: true }).eq('loja_id', loja.id),
    db().from('pd_bairros').select('id', { count: 'exact', head: true }).eq('loja_id', loja.id),
    db().from('pd_pedidos').select('id', { count: 'exact', head: true }).eq('loja_id', loja.id),
  ]);
  const passos = [
    { ok: !!loja.logo_url, t: 'Logo e cor da loja', d: 'Deixe o cardápio com a sua cara.', href: '/painel/configuracoes' },
    { ok: (prods || 0) >= 3, t: 'Monte o cardápio', d: 'Categorias, produtos, fotos e opções (tamanho, borda).', href: '/painel/cardapio' },
    { ok: (bairros || 0) > 0 || !loja.aceita_entrega, t: 'Bairros e horário', d: 'Taxa de entrega por bairro e horário de funcionamento.', href: '/painel/entrega' },
    { ok: !!loja.chave_pix, t: 'Chave Pix', d: 'O cliente paga direto na sua conta, sem taxa.', href: '/painel/configuracoes' },
    { ok: !!loja.google_review_url, t: 'Link de avaliação do Google', d: 'Depois da entrega, o cliente avalia você.', href: '/painel/configuracoes' },
    { ok: (peds || 0) > 0, t: 'Faça um pedido de teste', d: 'Peça no seu próprio cardápio e veja chegar no painel.', href: `/${loja.slug}` },
    { ok: false, t: 'Imprima os panfletos da sacola', d: 'Comece o desmame já no próximo pedido do iFood.', href: '/painel/desmame/panfleto' },
  ];
  const feitos = passos.filter((p) => p.ok).length;
  return (
    <>
      <div className="pn-topo"><h1>Bem-vindo! Vamos colocar sua loja no ar</h1></div>
      <div className="card" style={{ marginBottom: 16 }}>
        <div className="entre" style={{ marginBottom: 8 }}><b>{feitos} de {passos.length} passos</b><span className="peq">Leva uns 20 minutos</span></div>
        <div className="barra"><i style={{ width: `${(feitos / passos.length) * 100}%` }} /></div>
      </div>
      <div className="pilha">
        {passos.map((p, i) => (
          <Link key={p.t} href={p.href} target={p.href.startsWith('/painel') ? undefined : '_blank'} className="card linha" style={{ textDecoration: 'none', gap: 16 }}>
            <span className={`tag ${p.ok ? 't-ok' : 't-ne'}`} style={{ width: 34, height: 34, padding: 0, justifyContent: 'center' }}>{p.ok ? '✓' : i + 1}</span>
            <div style={{ flex: 1 }}><b>{p.t}</b><div className="peq">{p.d}</div></div>
            <Ic n="seta" />
          </Link>
        ))}
      </div>
      <Link href="/painel" className="btn btn-pri" style={{ marginTop: 20 }}>Ir para os pedidos</Link>
    </>
  );
}
