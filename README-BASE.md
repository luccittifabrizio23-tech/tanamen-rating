# TANAMEN RATING

Web-app mobile-first per la squadra di calcetto: partite, votazioni anonime tra compagni, rating automatico e classifiche.

Funziona in **due modalità**:

| Modalità | Quando | Dati |
|---|---|---|
| **Demo** | `js/config.js` vuoto (com'è ora) | Esempio con i tuoi 8 giocatori e 12 partite, salvati solo nel browser |
| **Reale** | `js/config.js` compilato con Supabase | Database condiviso, account, voti protetti |

Non serve installare nulla né compilare: sono file statici (HTML/CSS/JS).

---

## Passo 0 — Provarla subito (2 minuti)

Nella cartella del progetto:

```bash
python3 -m http.server 8000
```

Apri `http://localhost:8000`, scegli un giocatore. **Condor è l'amministratore**, gli altri votano.
(Aprendo `index.html` con doppio click funziona quasi tutto, ma meglio usare il server.)

---

## Passo 1 — Creare il database (Supabase, gratuito)

1. Vai su <https://supabase.com> → **Start your project** → registrati.
2. **New project**: nome `tanamen`, scegli una password per il database (salvala) e la regione **Frankfurt / EU**.
   Attendi 1–2 minuti.
3. Menu a sinistra → **SQL Editor** → **New query**.
4. Apri `supabase/schema.sql`, copia **tutto**, incolla, premi **Run**. Deve dire *Success*.
   Crea tabelle, regole di sicurezza, i tuoi 8 giocatori e un codice invito per ciascuno.
5. Menu **Authentication → Sign In / Providers → Email**: disattiva **Confirm email**
   (così gli amici entrano subito; con la conferma attiva funziona, ma devono cliccare un link nella posta).

## Passo 2 — Collegare l'app al database

1. In Supabase: **Project Settings → API** (o **Connect**).
2. Copia **Project URL** e la chiave **anon / publishable**.
3. Apri `js/config.js` e incollale:

```js
window.TANAMEN_CONFIG = {
  SUPABASE_URL: 'https://xxxx.supabase.co',
  SUPABASE_ANON_KEY: 'eyJ...',
  TEAM_NAME: 'TANAMEN',
};
```

> La chiave `anon`/`publishable` **è fatta per essere pubblica**: la protezione sta nelle regole del database.
> **Non** incollare mai la chiave `service_role` / `secret`.

Riapri l'app: ora vedrai la schermata **Accedi** invece di quella demo.

## Passo 3 — Pubblicarla online (link per tutti)

Scegli **una** strada, tutte gratuite. Si pubblica l'intera cartella.

**Netlify Drop (la più semplice, nessun account tecnico):**
1. Vai su <https://app.netlify.com/drop>.
2. Trascina la cartella `tanamen-rating` sulla pagina.
3. Dopo qualche secondo ottieni un link tipo `https://nome-casuale.netlify.app`. Puoi rinominarlo in *Site configuration → Change site name*.

**GitHub Pages:** crea un repository, carica i file, *Settings → Pages → Deploy from branch → main / root*. Link: `https://tuonome.github.io/repo/`.

**Cloudflare Pages / Vercel:** collega il repository, nessun comando di build, cartella di output `/`.

Poi, in Supabase → **Authentication → URL Configuration**, imposta **Site URL** con il tuo link (serve solo per le email di conferma).

## Passo 4 — Primo accesso e inviti

1. In Supabase → **SQL Editor** esegui, per leggere i codici:

```sql
select p.name, i.code from public.player_invites i join public.players p on p.id = i.player_id order by p.name;
```

2. Apri il tuo link → **Prima volta qui? Registrati** con la tua email → inserisci il **codice di Condor**.
   Diventi amministratore.
3. Dalla scheda **Admin → Giocatori** vedi i codici invito degli altri, con tasto *Copia*.
   Mandali su WhatsApp con il link: ognuno si registra con la propria email e inserisce il **proprio** codice (una volta sola).
4. Se Condor non è l'admin giusto: dopo esserti collegato, da Admin → Giocatori usa *Rendi admin* sul nome giusto.

> Chi sbaglia email? **Admin → Giocatori → Scollega**: genera un nuovo codice.

---

## Come si usa

1. **Admin → Partite → Nuova**: data, squadre, risultato, presenti (A/B), gol e assist. Lascia spuntato *Apri subito le votazioni*.
2. Ogni presente apre l'app → banner **Vota ora** → dà 1–10 ai compagni → **Invia** (non si può cambiare né rivotare).
3. Quando vuoi, **Chiudi votazioni**: il database calcola le medie e l'app calcola rating, MVP e classifiche.
4. Se serve, **Riapri votazioni** (i rating spariscono finché non richiudi; i voti già dati restano).

## Il rating

`rating = 70% voti dei compagni + 20% bonus offensivo + 10% prestazione`

- **Bonus offensivo**: parte da 6. Gol: +1,5 / +1,2 / +0,9 / poi +0,6. Assist: +1,0 / +0,8 / +0,6 / poi +0,4. Massimo 10. Sul rating finale pesa **al massimo +0,8**.
- **Prestazione**: parte da 6, +1,5 per ogni punto di voto sopra la media della partita, +0,8 vittoria / −0,8 sconfitta, +0,7 al miglior voto.
- Chi non segna non è penalizzato (parte da 6): **un difensore con voti alti batte un attaccante con voti mediocri** (è verificato dai test).
- Sotto 3 partite valutate il rating è segnato «provvisorio».

Tutti i parametri sono in cima a `js/rating.js` (`CFG`). Il calcolo è fatto dal browser sui dati del database, quindi puoi ritoccare la formula **senza toccare il database** e lo storico si ricalcola.

## Sicurezza (cosa garantisce il database)

- Solo utenti loggati leggono; **nessuno scrive direttamente**: tutto passa da funzioni che controllano ruolo e regole.
- **Voti anonimi**: la tabella `votes` non è leggibile da nessuno, nemmeno dall'admin. Si vede solo *chi* ha votato (per la barra di avanzamento), non *cosa*, e le medie dopo la chiusura.
- **Un solo voto**: lo impone il database (chiave primaria) → regge a doppi click e richieste manomesse.
- **Niente auto-voto**, solo i presenti votano, solo a votazioni aperte, voti interi 1–10, scheda completa.
- Le partite in **bozza** le vede solo l'admin. Ci deve sempre essere almeno un admin.

Avvertenza onesta: con soli 3 votanti per giocatore, chi conosce i voti e il proprio può in teoria dedurre qualcosa dalle medie; è il limite di qualunque votazione in piccoli gruppi.

## Struttura

```
index.html            pagina unica (app a una sola pagina, routing con #)
css/style.css         tema scuro/viola
js/config.js          ← qui le chiavi Supabase
js/rating.js          formula di rating e classifiche (logica pura)
js/store.js           accesso ai dati: modalità demo e Supabase
js/ui.js              icone, avatar, grafici SVG, modali
js/app.js             schermate e azioni
supabase/schema.sql   database + sicurezza + giocatori iniziali
tests/rating.test.js  test del motore:  node tests/rating.test.js
```

## Installarla sul telefono

Apri il link da Chrome (Android) o Safari (iPhone) → **Aggiungi a schermata Home**: si comporta come un'app.

## Limiti attuali / prossimi passi

- Gli utenti si riconoscono solo con email + password (nessun recupero password personalizzato: usa quello di Supabase).
- Serve connessione (non è offline-first).
- Idee: notifiche quando si aprono i voti, foto profilo, statistiche per squadra, export CSV.

## TANAMEN RATING 2.0 preview (working copy)

La copia di preview include un layer grafico aggiornato, monogramma TR, podio Home, collegamento Hall of Fame, archivio stagioni e avversario facoltativo in creazione partita. Non caricare questa preview in produzione prima di provarla con l'account e i dati Supabase reali.
