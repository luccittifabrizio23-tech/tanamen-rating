# TANAMEN RATING 2.0 — Avvio lavori

## Regole
- Questa cartella è una copia di lavoro: NON sovrascrivere subito la versione pubblica.
- Prima del deploy verificare login, votazioni, chiusura voti, rating, gol/assist, admin e Supabase.
- Non inserire mai chiavi Supabase `service_role` o altri segreti nei file pubblici.

## Obiettivi concordati
1. Design minimal nero/viola e monogramma TR.
2. Dashboard: rating squadra, ultima partita, podio, classifica e statistiche.
3. Profili: rating, gol, assist, presenze, MVP, storico/forma.
4. Partite: avversario facoltativo; la partita deve poter essere creata e votata anche senza nome avversario.
5. Votazioni: un voto per utente, voti nascosti finché l'admin chiude, test di flusso.
6. Classifiche: rating, marcatori, assist, MVP, presenze, forma.
7. Hall of Fame e archivio stagioni.
8. Area admin.
9. Notifiche push cross-platform (iPhone e Android/Samsung).

## Piano notifiche (fase dedicata)
- PWA installabile e Service Worker.
- Permesso notifiche richiesto dopo un gesto dell'utente, non automaticamente.
- Web Push/VAPID e sottoscrizioni per dispositivo conservate nel database.
- Backend sicuro (es. Supabase Edge Function) con chiavi segrete nelle Secrets, mai nel frontend.
- Eventi: votazioni aperte; promemoria solo per chi non ha votato; MVP annunciato alla chiusura; record/riconoscimenti opzionali.
- Impostazioni utente per opt-in/opt-out e preferenze.
- Test reali su iPhone (iOS 16.4+ web app aggiunta alla Home) e Android/Samsung (browser compatibile), con permesso, notifica, tap e disattivazione.
- Non considerare le push pronte finché backend, database, permessi e dispositivi reali non sono testati.

## Procedura di prova sul Mac
1. Estrai questo ZIP in una cartella separata.
2. Apri la cartella `tanamen-rating` in VS Code.
3. Avvia il server locale (`python3 -m http.server 8080`) dal terminale dentro la cartella.
4. Apri `http://localhost:8080` nel browser.
5. Testa senza modificare il sito pubblico.
6. Annotare bug e correggerli prima di pubblicare.

## Test pre-pubblicazione
- Login e logout.
- Creazione partita senza avversario e con avversario.
- Votazione: apertura, voto, blocco doppio voto, segretezza e chiusura.
- Gol/assist e statistiche.
- Calcolo rating e classifica.
- Profilo giocatore, Hall of Fame, archivio stagioni.
- Admin e permessi.
- Responsive su iPhone e Android/Samsung.
- Notifiche: test separato quando il backend push sarà implementato.
