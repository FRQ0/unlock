import Link from 'next/link';
import { FormEntrar } from './Form';

export const metadata = { title: 'Entrar' };

export default function Pagina() {
  return (
    <main className="pontos" style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 20 }}>
      <div className="card brilho" style={{ width: 'min(420px,100%)', padding: 28 }}>
        <Link href="/"><img src="/marca/logo-fundo-escuro.svg" alt="Queiroz Gestão" style={{ height: 34, marginBottom: 26 }} /></Link>
        <h1 className="h2">Entrar no painel</h1>
        <p className="peq" style={{ margin: '6px 0 22px' }}>Pedidos, cardápio e o quanto você deixou de pagar ao iFood.</p>
        <FormEntrar />
        <p className="peq" style={{ marginTop: 20, textAlign: 'center' }}>Ainda não tem? <Link href="/cadastro" className="laranja" style={{ fontWeight: 700 }}>Teste grátis por 14 dias</Link></p>
      </div>
    </main>
  );
}
