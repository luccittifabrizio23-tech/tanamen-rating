# Web Push setup (completamento necessario)

La UI 2.0 include il pulsante di opt-in nel menu Account. L'invio reale richiede ancora backend/server e chiavi.

1. Generare coppia VAPID (public/private) con un generatore VAPID o `npx web-push generate-vapid-keys`.
2. Inserire la chiave pubblica in `js/config.js` nel campo `VAPID_PUBLIC_KEY`. La chiave privata NON va nel frontend.
3. Eseguire `supabase/push-subscriptions.sql` nell'SQL Editor Supabase.
4. Creare un sender server-side (Supabase Edge Function o server) e configurare VAPID_PRIVATE_KEY e VAPID_SUBJECT come secrets.
5. Implementare trigger/eventi: reminder ai soli utenti non votanti, avviso MVP a chiusura voti, eventuali record. Il sender non è incluso/attivo in questo pacchetto.
6. Test iOS: iOS 16.4+, installare la web app sulla Home Screen, aprirla e concedere il permesso. Test Android/Samsung: browser supportato e permesso.

Il pulsante di iscrizione tenta di salvare la subscription per l'account. Il sender backend e le automazioni non sono ancora attivi.
