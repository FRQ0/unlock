import Link from 'next/link';
import { FormCadastro } from '../entrar/Form';

export const metadata = { title: 'Teste grátis' };

export default function Pagina() {
  return (
    <main className="pontos" style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 20 }}>
      <div className="card brilho" style={{ width: 'min(520px,100%)', padding: 28 }}>
        <Link href="/"><img src="/marca/logo-fundo-escuro.svg" alt="Queiroz Gestão" style={{ height: 34, marginBottom: 26 }} /></Link>
        <h1 className="h2">Sua loja no ar <span className="grifo">hoje</span>.</h1>
        <p className="peq" style={{ margin: '6px 0 22px' }}>Crie a conta, monte o cardápio e receba o primeiro pedido direto ainda hoje.</p>
        <FormCadastro />
        <p className="peq" style={{ marginTop: 18, textAlign: 'center' }}>Já tem conta? <Link href="/entrar" className="laranja" style={{ fontWeight: 700 }}>Entrar</Link></p>
      </div>
    </main>
  );
}
