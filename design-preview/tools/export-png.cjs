// Esporta i PNG di anteprima in design-preview/export/ (richiede Playwright, solo per sviluppo).
// Uso: node design-preview/tools/export-png.cjs [indice scenario ...]   (serve un http server sulla radice del repo: python3 -m http.server 8765)
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const OUT = path.join(__dirname, '..', 'export'); fs.mkdirSync(OUT, { recursive: true });
const URL_BASE = process.env.BASE || 'http://localhost:8765/design-preview/';
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1200, height: 900 } });
  p.on('pageerror', (e) => console.error('ERRORE', e.message)); p.on('console', (m) => m.type() === 'error' && console.error('console:', m.text()));
  await p.goto(URL_BASE + 'preview.html'); await p.waitForSelector('canvas');
  const nomi = await p.$$eval('#scenario option', (o) => o.map((x) => x.value));
  const quali = process.argv.slice(2).length ? process.argv.slice(2).map(Number) : nomi.map((_, i) => i);
  for (const i of quali) {
    await p.selectOption('#stile', process.env.STILE || 'a'); await p.selectOption('#scenario', nomi[i]); await p.waitForFunction(() => !document.querySelector('#vista').hasAttribute('aria-busy'));
    const files = await p.$$eval('#vista canvas', (cs) => cs.map((c) => c.toDataURL('image/png')));
    ['story'].forEach((k, j) => fs.writeFileSync(path.join(OUT, `scenario${i + 1}-${k}${process.env.STILE && process.env.STILE !== 'a' ? '-' + process.env.STILE.toUpperCase() : ''}-DEMO.png`), Buffer.from(files[j].split(',')[1], 'base64')));
    console.log('esportato', i + 1, nomi[i]);
  }
  await b.close();
})();
