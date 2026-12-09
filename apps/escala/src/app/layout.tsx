import type { Metadata, Viewport } from 'next';
import './globals.css';
import { StoreProvider } from '@/lib/store';
import { Toasts } from '@/components/ui';

const base = process.env.NEXT_PUBLIC_BASE_PATH || '';

export const metadata: Metadata = {
  title: 'Queiroz Escala · a escala que se monta sozinha',
  description: 'Coloque as regras do seu negócio e a escala da semana se monta sozinha, sem furo e dentro da lei. Feito pela Queiroz Gestão, de Frutal-MG.',
  manifest: `${base}/manifest.webmanifest`,
  icons: { icon: `${base}/icon.svg`, apple: `${base}/icon-192.png` },
  appleWebApp: { capable: true, title: 'Queiroz Escala', statusBarStyle: 'black-translucent' },
};

export const viewport: Viewport = { themeColor: '#0E1116', width: 'device-width', initialScale: 1, viewportFit: 'cover' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          href="https://fonts.googleapis.com/css2?family=Outfit:wght@600;700;800&family=Instrument+Serif:ital@1&family=Geist:wght@400;500;600;700&family=Geist+Mono:wght@500;600&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>
        <StoreProvider>
          {children}
          <Toasts />
        </StoreProvider>
        <script
          dangerouslySetInnerHTML={{
            __html: `if('serviceWorker' in navigator){addEventListener('load',function(){navigator.serviceWorker.register('${base}/sw.js').catch(function(){})})}`,
          }}
        />
      </body>
    </html>
  );
}
