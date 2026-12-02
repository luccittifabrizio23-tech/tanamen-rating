/* TANAMEN RATING Web Push service worker */
self.addEventListener('push', event => {
  let payload = {};
  try { payload = event.data ? event.data.json() : {}; } catch (_) {}
  const title = payload.title || 'TANAMEN RATING';
  const options = {
    body: payload.body || 'Hai, c’è un aggiornamento.',
    icon: payload.icon || '/assets/icon.svg',
    badge: payload.badge || '/assets/icon.svg',
    data: { url: payload.url || '/' }
  };
  event.waitUntil(self.registration.showNotification(title, options));
});
self.addEventListener('notificationclick', event => {
  event.notification.close();
  const url = event.notification.data && event.notification.data.url || '/';
  event.waitUntil(clients.openWindow(url));
});
