import { redirect } from 'next/navigation';
import { lerSessao } from '@/lib/auth';

// Não existe página de vendas: cada sistema é feito sob medida para um cliente.
// Quem abre o endereço principal cai direto na loja do cliente (LOJA_PRINCIPAL) ou no painel.
export const dynamic = 'force-dynamic';

export default async function Inicio() {
  const s = await lerSessao();
  if (s) redirect(s.papel === 'admin' && !s.como ? '/admin' : '/painel');
  const loja = process.env.LOJA_PRINCIPAL;
  redirect(loja ? `/${loja}` : '/entrar');
}
