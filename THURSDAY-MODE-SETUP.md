TANAMEN RATING — Modalità Giovedì

Modifiche incluse:
- Modalità Giovedì controllabile dall'amministratore, con tema viola/infuocato e lampi grafici.
- Stato condiviso nel database e aggiornamento automatico sui dispositivi degli altri utenti (controllo ogni 12 secondi).
- Pallone animato al tocco di Partite e icona Giocatori animata.
- Logo TR rinnovato: T viola luminosa e R bianca.

ATTENZIONE — CONFIGURAZIONE DATABASE
Perché l'interruttore sia condiviso, esegui UNA VOLTA il file:
supabase/thursday-mode.sql
nel Supabase SQL Editor del progetto. Senza questa migrazione, il tema non può sincronizzarsi nel database.
L'accesso al comando è verificato lato server tramite public.is_admin(). Non basta nascondere il pulsante nell'interfaccia.

In modalità demo il tema resta locale al dispositivo, perché la demo non usa un database condiviso.

Prova prima in locale:
1. Avvia il progetto e accedi come amministratore.
2. Vai su Amministratore e attiva/disattiva Modalità Giovedì.
3. Accedi da un secondo dispositivo/account e verifica che il tema si aggiorni entro circa 12 secondi.
4. Controlla la barra in basso e il logo.

La modalità è indipendente dal giorno della settimana: puoi attivarla e disattivarla quando vuoi.
