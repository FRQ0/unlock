// Recebe os avisos do garçom e da cozinha e mostra a notificação (som do celular + vibração),
// mesmo com o app fechado ou outro app aberto. Não guarda nada em cache.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));

self.addEventListener("push", e => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch {}
  e.waitUntil((async () => {
    // a tela da função aberta e na frente já toca o próprio som: não repete o aviso
    const abertas = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    if (abertas.some(c => c.visibilityState === "visible" && c.focused && c.url.includes(d.url))) return;
    await self.registration.showNotification(d.titulo || "Aviso novo", {
      body: d.corpo || "",
      icon: "img/qz-192.png",
      badge: "img/qz-96.png",
      tag: d.tag,
      renotify: true,
      requireInteraction: true,
      vibrate: d.som === "pedido" ? [400, 150, 400, 150, 400, 150, 400] : [300, 120, 300, 120, 300],
      data: { url: d.url || "equipe.html" },
    });
  })());
});

self.addEventListener("notificationclick", e => {
  e.notification.close();
  const alvo = new URL(e.notification.data?.url || "equipe.html", self.registration.scope).href;
  e.waitUntil((async () => {
    const abertas = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const mesma = abertas.find(c => c.url.split("?")[0] === alvo);
    if (mesma) return mesma.focus();
    return self.clients.openWindow(alvo);
  })());
});
