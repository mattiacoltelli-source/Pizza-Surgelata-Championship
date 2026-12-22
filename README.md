# Pizza Surgelata Championship

Web app mobile (PWA) per giocare al torneo delle pizze surgelate: da 2 a 8 giudici, da 2 a 10 pizze, nove criteri, voto 1-10, con il «Gusto complessivo» che vale doppio (massimo 100 punti a pizza). Un solo telefono, ci si passa il dispositivo.

- Tipi di pizza: prosciutto cotto, margherita, funghi, salame piccante (cambia solo il quarto criterio, l'ingrediente).
- Classifica: media dei totali dei giudici; spareggio sul "Gusto complessivo"; se resta parità, un quartino dal freezer.
- Cerimonia finale “The Pizza Awards”: sipario, svelamento dal basso, suspense, trofeo dorato, musica e coriandoli.
- Vanilla JS (moduli ES), nessuna dipendenza, nessun backend. Salvataggio automatico in `localStorage` (`psc.v1`); le partite salvate dalla prima versione a 2 giudici vengono convertite da sole.
- Funziona offline (service worker) ed è installabile.

## Modalità "Più telefoni"
Interruttore in cima alla schermata iniziale: **Un telefono** (come sempre, offline) oppure **Più telefoni**: l'organizzatore crea una stanza con un codice di 5 caratteri, gli amici entrano dal proprio cellulare, ognuno vota in segreto e la cerimonia parte insieme su tutti. Chi esce rientra dallo stesso telefono in automatico; da un altro telefono servono nome e **codice di recupero** personale (menu ☰; l'organizzatore vede nel suo menu quelli di tutti, se qualcuno lo perde). L'organizzatore può rimuovere un giudice sparito.
- Codice: `js/online.js` (caricato solo quando serve), `js/risultati.js` (vista condivisa), `vendor/supabase-sdk.js`.
- Database (Supabase): schema privato `psc` + funzioni `psc_*`, vedi `online/supabase/psc_online.sql` e `psc_online_v2_hardening.sql` (da applicare in ordine). Il database è la fonte di verità: il realtime avvisa, il polling ogni 5 s è la riserva; voti e operazioni sono ripetibili senza duplicati. Nessuna tabella è leggibile direttamente; i voti degli altri restano nascosti anche lato server fino alla rivelazione. L'organizzatore può eliminare le sue stanze dall'app («Le tue partite aperte»); in più, ogni volta che si crea una partita si eliminano le stanze ferme da più di 72 ore, e un job pianificato il 1 e il 15 di ogni mese fa lo stesso anche se nessuno ne crea.

## Sviluppo
```
python3 -m http.server 8000   # poi apri http://localhost:8000
npm test                      # test della logica (Node, nessuna dipendenza)
npm run test:online           # test della modalità "Più telefoni" (backend + browser, contro Supabase; serve Playwright; crea stanze di prova "T_...")
```
Quando cambi i file in cache, incrementa `CACHE` in `sw.js`. Il service worker cancella solo le cache con prefisso `psc`: `github.io` è un dominio condiviso e le cache di altri siti non vanno toccate.

`multi/` contiene solo un rimando alla pagina principale e un service worker che ripulisce la vecchia installazione dell'anteprima: si può eliminare quando non serve più.
