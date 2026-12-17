import { FormEntrar } from './Form';

export const metadata = { title: 'Entrar' };

export default function Pagina() {
  return (
    <main className="pontos" style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 20 }}>
      <div className="card brilho" style={{ width: 'min(420px,100%)', padding: 28 }}>
        <img src="/marca/logo-fundo-escuro.svg" alt="Queiroz Gestão" style={{ height: 34, marginBottom: 26 }} />
        <h1 className="h2">Entrar no Queiroz Delivery</h1>
        <p className="peq" style={{ margin: '6px 0 22px' }}>Pedidos, cardápio, clientes e resultados da sua loja.</p>
        <FormEntrar />
        <p className="peq" style={{ marginTop: 20, textAlign: 'center' }}>Sistema feito sob medida pela Queiroz Gestão · Frutal-MG</p>
      </div>
    </main>
  );
}
