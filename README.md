# Pizza Surgelata Championship

Web app mobile (PWA) per giocare al torneo delle pizze surgelate al prosciutto cotto: 5 pizze, 2 giudici, 9 criteri, voto 1-10, massimo 90 punti a pizza. Un solo telefono, ci si passa il dispositivo.

- Vanilla JS (moduli ES), nessuna dipendenza, nessun backend. Salvataggio automatico in `localStorage`.
- Funziona offline (service worker) ed è installabile.
- Classifica: media dei due totali; spareggio sul "Gusto complessivo"; se resta parità, un quartino dal freezer.
- Scena finale con audio sintetizzato (WebAudio), vibrazione e coriandoli.

## Sviluppo
```
python3 -m http.server 8000   # poi apri http://localhost:8000
npm test                      # test della logica (Node, nessuna dipendenza)
```
Quando cambi i file in cache, incrementa `CACHE` in `sw.js`.

## Versione 2-8 giudici
In `multi/`: da 2 a 8 giudici e quattro tipi di pizza (prosciutto cotto, margherita, funghi, salame piccante). È un'app separata (salvataggio `pscm.v1`, cache `pscm-*`, scope `/multi/`): la versione a 2 giudici nella radice non viene toccata.
`node multi/tests/logic.test.js` esegue i suoi test.
