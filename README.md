# Pizza Surgelata Championship

Web app mobile (PWA) per giocare al torneo delle pizze surgelate: da 2 a 8 giudici, da 2 a 10 pizze, nove criteri, voto 1-10 (massimo 90 punti a pizza). Un solo telefono, ci si passa il dispositivo.

- Tipi di pizza: prosciutto cotto, margherita, funghi, salame piccante (cambia solo il quarto criterio, l'ingrediente).
- Classifica: media dei totali dei giudici; spareggio sul "Gusto complessivo"; se resta parità, un quartino dal freezer.
- Cerimonia finale “The Pizza Awards”: sipario, svelamento dal basso, suspense, trofeo dorato, musica e coriandoli.
- Vanilla JS (moduli ES), nessuna dipendenza, nessun backend. Salvataggio automatico in `localStorage` (`psc.v1`); le partite salvate dalla prima versione a 2 giudici vengono convertite da sole.
- Funziona offline (service worker) ed è installabile.

## Sviluppo
```
python3 -m http.server 8000   # poi apri http://localhost:8000
npm test                      # test della logica (Node, nessuna dipendenza)
```
Quando cambi i file in cache, incrementa `CACHE` in `sw.js`. Il service worker cancella solo le cache con prefisso `psc`: `github.io` è un dominio condiviso e le cache di altri siti non vanno toccate.

`multi/` contiene solo un rimando alla pagina principale e un service worker che ripulisce la vecchia installazione dell'anteprima: si può eliminare quando non serve più.
