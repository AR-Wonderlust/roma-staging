self.addEventListener("push", (event) => {
  let data = {};
  try { data = event.data ? event.data.json() : {}; } catch { data = {}; }
  const basePath = new URL(self.registration.scope).pathname;
  const title = data.title || "Novedades de ROMA";
  const options = {
    body: data.body || "Hay una novedad para tu próximo viaje.",
    icon: `${basePath}assets/images/roma-icon-192.png`,
    badge: `${basePath}assets/images/roma-badge-72.png`,
    tag: data.tag || "roma-update",
    renotify: false,
    data: { url: data.url || "/" }
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const basePath = new URL(self.registration.scope).pathname;
  const target = new URL(event.notification.data?.url || basePath, self.location.origin);
  if (target.origin !== self.location.origin || !target.pathname.startsWith(basePath)) target.href = new URL(basePath, self.location.origin).href;
  event.waitUntil((async () => {
    const clients = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const client of clients) {
      if (new URL(client.url).origin === self.location.origin) {
        await client.navigate(target.href);
        return client.focus();
      }
    }
    return self.clients.openWindow(target.href);
  })());
});
