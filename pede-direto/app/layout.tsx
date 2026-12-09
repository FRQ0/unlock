import './globals.css';
import type { Metadata, Viewport } from 'next';
import { Outfit, Geist, Geist_Mono, Instrument_Serif } from 'next/font/google';

// Fontes da identidade Queiroz, servidas do próprio site (sem esperar o Google no celular)
const outfit = Outfit({ subsets: ['latin'], weight: ['500', '600', '700', '800'], variable: '--f-display', display: 'swap' });
const geist = Geist({ subsets: ['latin'], weight: ['400', '500', '600'], variable: '--f-body', display: 'swap' });
const mono = Geist_Mono({ subsets: ['latin'], weight: ['500'], variable: '--f-mono', display: 'swap', preload: false });
const serif = Instrument_Serif({ subsets: ['latin'], weight: '400', style: 'italic', variable: '--f-serif', display: 'swap', preload: false });

export const metadata: Metadata = {
  title: { default: 'Pede Direto · Queiroz Gestão', template: '%s · Pede Direto' },
  description: 'Delivery próprio sem taxa por pedido. O cliente pede direto com você e volta toda semana.',
  icons: { icon: '/marca/icone-laranja.svg' },
};
export const viewport: Viewport = { themeColor: '#0E1116', width: 'device-width', initialScale: 1, viewportFit: 'cover' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={`${outfit.variable} ${geist.variable} ${mono.variable} ${serif.variable}`}>
      <body>{children}</body>
    </html>
  );
}
