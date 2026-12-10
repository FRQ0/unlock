'use client';
import Link from 'next/link';
import { useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { Ic } from '@/lib/icones';

export const LINKS = [
  ['/painel', 'casa', 'Início'], ['/painel/resultados', 'grafico', 'Resultados'], ['/painel/cardapio', 'cardapio', 'Cardápio'],
  ['/painel/clientes', 'pessoa', 'Clientes'], ['/painel/desmame', 'qr', 'Desmame do iFood'], ['/painel/promocoes', 'megafone', 'Promoções'],
  ['/painel/cupons', 'ticket', 'Cupons'], ['/painel/entrega', 'moto', 'Entrega e horário'], ['/painel/configuracoes', 'ajustes', 'Configurações'],
] as const;

export default function Nav({ atendente, salao = false }: { atendente: boolean; salao?: boolean }) {
  const p = usePathname();
  const router = useRouter();
  const base = atendente ? LINKS.filter(([h]) => h === '/painel' || h === '/painel/cardapio') : LINKS;
  // loja com salão (mesas com QR code): ganha a aba Salão logo depois do Início
  const links = salao && !atendente ? [base[0], ['/painel/salao', 'mesa', 'Salão'] as const, ...base.slice(1)] : base;
  // Deixa todas as abas prontas logo depois de abrir o painel (no celular, várias ficam escondidas no menu rolável)
  useEffect(() => {
    const t = setTimeout(() => links.forEach(([h]) => router.prefetch(h)), 600);
    return () => clearTimeout(t);
  }, [links, router]);
  return (
    <>
      {links.map(([href, ic, nome]) => (
        <Link key={href} href={href} prefetch className={`pn-link ${p === href ? 'on' : ''}`}><Ic n={ic} />{nome}</Link>
      ))}
    </>
  );
}
