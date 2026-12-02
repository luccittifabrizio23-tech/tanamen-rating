/* TANAMEN RATING 2.0 Web Push */
self.addEventListener('push', event => { let data={}; try{data=event.data?event.data.json():{};}catch(_){}; event.waitUntil(self.registration.showNotification(data.title||'TANAMEN RATING',{body:data.body||'Hai un aggiornamento della squadra.',icon:'./assets/icon.svg',badge:'./assets/icon.svg',data:{url:data.url||'./'}})); });
self.addEventListener('notificationclick',event=>{event.notification.close();event.waitUntil(clients.openWindow(event.notification.data?.url||'./'));});
