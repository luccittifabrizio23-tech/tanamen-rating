AGGIORNAMENTO TANAMEN RATING — CLASSIFICA GIOVEDÌ

1) Nel progetto attuale sostituire questi file con quelli inclusi nello ZIP:
   - js/app.js
   - js/store.js
   - css/style.css
2) In Supabase, sul progetto collegato all'app, eseguire una sola volta:
   supabase/thursday-match-mode-capture.sql
   La migrazione aggiunge il flag della modalità al momento della creazione della partita e un trigger che lo imposta automaticamente.
3) Non rieseguire le migrazioni già eseguite (numeri di maglia/classifica Giovedì).
4) Conservare il proprio js/config.js. Poi pubblicare i file aggiornati su GitHub Pages.

Le partite create da ora in poi vengono attribuite alla modalità attiva al momento della creazione. Le partite precedenti restano escluse dalla classifica Giovedì; non vengono riclassificate retroattivamente.
La classifica generale resta separata. In modalità Giovedì la dashboard mostra anche la classifica Giovedì con gol e assist di quelle partite; il riordino continua a essere riservato all'admin.
