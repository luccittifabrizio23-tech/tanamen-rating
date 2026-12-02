# TANAMEN RATING 2.0 — Pacchetto di lavoro

Questa è una copia separata per lavorare sulla versione 2.0 senza sovrascrivere il sito live.

- Design e funzionalità della 2.0: inclusi nel progetto.
- Push: incluso service worker e SQL di base per le sottoscrizioni. L'invio reale richiede VAPID e backend server-side/Edge Function; non è ancora attivo.
- Leggi `START-2.0.md` e `PUSH-SETUP.md`.

Avvio locale: da questa cartella eseguire `python3 -m http.server 8080` e aprire `http://localhost:8080`.

Non pubblicare finché non sono verificati login, voti, statistiche e permessi, e non inserire segreti nei file frontend.
