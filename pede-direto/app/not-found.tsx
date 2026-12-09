import Link from 'next/link';
export default function NaoAchou() {
  return (
    <main className="pontos" style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', textAlign: 'center', padding: 20 }}>
      <div><img src="/marca/icone-laranja.svg" alt="" style={{ width: 64, margin: '0 auto 18px', borderRadius: '27%' }} /><h1 className="h2">Página não encontrada</h1><p className="peq" style={{ margin: '8px 0 20px' }}>Confira o endereço da loja.</p><Link href="/" className="btn btn-pri">Voltar ao início</Link></div>
    </main>
  );
}
