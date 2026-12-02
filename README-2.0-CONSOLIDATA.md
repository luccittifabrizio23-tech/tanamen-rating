# TANAMEN RATING 2.0 — pacchetto consolidato di lavoro

Questa copia separata include la modalità partita interna (avversario facoltativo), il saluto personalizzato con il nome del profilo associato all'account, lo starter per Web Push e il relativo SQL/guida.

## Modalità partita interna
- Il campo avversario è facoltativo.
- Se lasciato vuoto, la partita è interna TANAMEN: presenze, voti e statistiche si riferiscono ai nostri giocatori.
- Le funzioni di notifiche push non sono ancora completamente operative: lo starter include service worker e tabella di subscription, ma manca il sender server-side, la configurazione VAPID, la registrazione/gestione subscription nell'interfaccia e il collegamento dei trigger (promemoria non votanti, MVP, ecc.).

## Saluto personalizzato
La Home mostra il nome del giocatore collegato all'account, se il profilo è associato; in fallback usa la parte dell'email prima della @.

## Push: prossimi passaggi necessari prima di prod
Consultare `PUSH-SETUP.md` e `supabase/push-subscriptions.sql`. Servono chiavi VAPID, secret server-side e una Edge Function/sender. Non mettere chiavi private o service-role nel codice client.

## Test
I test del rating esistenti sono stati eseguiti con Node e sono passati. Questo non costituisce test end-to-end con Supabase, login, votazione o push su iOS/Android.

Questa copia non modifica il repository o il sito live.
