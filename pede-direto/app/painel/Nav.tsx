'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Ic } from '@/lib/icones';

export const LINKS = [
  ['/painel', 'casa', 'Início'], ['/painel/resultados', 'grafico', 'Resultados'], ['/painel/cardapio', 'cardapio', 'Cardápio'],
  ['/painel/clientes', 'pessoa', 'Clientes'], ['/painel/desmame', 'qr', 'Desmame do iFood'], ['/painel/promocoes', 'megafone', 'Promoções'],
  ['/painel/cupons', 'ticket', 'Cupons'], ['/painel/entrega', 'moto', 'Entrega e horário'], ['/painel/configuracoes', 'ajustes', 'Configurações'],
] as const;

export default function Nav({ atendente }: { atendente: boolean }) {
  const p = usePathname();
  const links = atendente ? LINKS.filter(([h]) => h === '/painel' || h === '/painel/cardapio') : LINKS;
  return (
    <>
      {links.map(([href, ic, nome]) => (
        <Link key={href} href={href} className={`pn-link ${p === href ? 'on' : ''}`}><Ic n={ic} />{nome}</Link>
      ))}
    </>
  );
}
