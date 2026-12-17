import { redirect } from 'next/navigation';

// Resultados agora ficam no Início (embaixo dos pedidos).
export default function Pagina() {
  redirect('/painel#resultados');
}
