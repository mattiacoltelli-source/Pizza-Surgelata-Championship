# design-preview — locandina dei risultati (SOLO ANTEPRIMA)

Cartella isolata: **non fa parte dell'app** (non è nel service worker, non cambia la versione, nessun file dell'app è stato toccato). Tutti i dati sono **DEMO** (`demo-data.json`, nomi e voti inventati).

Apri `preview.html`: mostra Feed 1080×1350, Story 1080×1920 e alta risoluzione 2160×2700, con download PNG.

## Scelte grafiche
- Palette: espresso scuro, avorio, oro caldo, rosso pomodoro solo come sigillo; grana leggera, raggi dorati, vignettatura.
- Tipografia: Bodoni Moda (titoli, numeri in corsivo), Oswald (punteggi e titolo), Inter (testo piccolo). Font locali, nessuna dipendenza.
- Vincitore protagonista: la pizza stessa è lo "0" di "01", corona, sigillo "Campione", punteggio in oro.
- Podio: argento e bronzo in schede con cornice metallica; si adatta a 2, 3 o più pizze e alle parità (variante "Parità al vertice").
- Statistiche: solo curiosità reali calcolate dalla logica dell'app (distacco, criterio decisivo, giudice generoso); 2 nel Feed, 3 nella Story.
- Composizione per formato, non semplice ridimensionamento; hi-res = Feed a 2×.
- Piede: "Il gusto non mente."

## Rigenerare
`python3 -m http.server 8765` nella radice del repo, poi `node design-preview/tools/export-png.cjs` (Playwright). `node design-preview/tools/make-demo.mjs` rigenera i dati demo.
