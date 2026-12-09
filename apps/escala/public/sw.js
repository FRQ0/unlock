// Versão antiga tinha app de celular offline. Este arquivo só desliga o service worker antigo.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.registration.unregister()));
