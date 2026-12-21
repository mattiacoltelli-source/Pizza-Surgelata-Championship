// Smoke test UI (Playwright). Non fa parte di `npm test`: serve Playwright installato.
// Uso: npm run test:ui   (avvia da solo un server statico locale)
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { execSync } from 'node:child_process';

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); }
catch { try { ({ chromium } = require(join(execSync('npm root -g').toString().trim(), 'playwright'))); }
  catch { console.error('Playwright non trovato: npm i -g playwright'); process.exit(2); } }

const ROOT = new URL('..', import.meta.url).pathname;
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2' };
const srv = createServer(async (req, res) => {
  try {
    let p = normalize(decodeURIComponent(req.url.split('?')[0])); if (p.endsWith('/')) p += 'index.html';
    const b = await readFile(join(ROOT, p)); res.writeHead(200, { 'content-type': MIME[extname(p)] || 'application/octet-stream' }); res.end(b);
  } catch { res.writeHead(404); res.end(); }
}).listen(0);
const URL0 = `http://localhost:${srv.address().port}/index.html`;

let fail = 0;
const ok = (c, m) => { console.log((c ? '  ok   ' : '  FAIL ') + m); if (!c) fail++; };

const stato = (np, n, extra = {}) => ({
  v: 3, fase: 'gara', tipo: 'prosciutto', gusto: '', n, np, muto: true, spareggio: null,
  nomi: ['Anna', 'Bruno', 'Carla', 'Dino', 'Elsa', 'Fabio', 'Gina', 'Hugo'].slice(0, n), marche: Array(np).fill(''),
  voti: Array.from({ length: np }, (_, p) => Array.from({ length: n }, (_, w) => ({ v: Array.from({ length: 9 }, (_, k) => Math.max(1, 9 - p - ((k + w) % 2))), ok: true }))), ...extra,
});

const browser = await chromium.launch();
async function pagina(st, vp = { width: 390, height: 844 }) {
  const ctx = await browser.newContext({ viewport: vp, serviceWorkers: 'block' });
  const p = await ctx.newPage(); const errs = [], dialogs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(m.text()); });
  p.on('response', (r) => { if (r.status() >= 400 && !/favicon/.test(r.url())) errs.push(r.status() + ' ' + r.url()); });
  p.on('dialog', (d) => { dialogs.push(d.message()); d.dismiss(); });
  if (st) await p.addInitScript((s) => { if (!localStorage.getItem('_i')) { localStorage.setItem('_i', '1'); localStorage.setItem('psc.v1', JSON.stringify(s)); } }, st);
  await p.goto(URL0); await p.waitForTimeout(500);
  return { p, errs, dialogs, ctx };
}
const overflow = (p) => p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);

console.log('Setup');
{
  const { p, errs, ctx } = await pagina(null);
  ok(await p.locator('.view').count() > 0, 'la schermata iniziale si carica');
  ok(!(await overflow(p)), 'nessun overflow orizzontale (390px)');
  ok(errs.length === 0, 'nessun errore in console ' + errs.join('|'));
  await ctx.close();
}

console.log('Cerimonia automatica (nessun tocco)');
{
  const { p, errs, ctx } = await pagina(stato(3, 2));
  await p.locator('[data-act=decreta]').dispatchEvent('click');
  await p.waitForSelector('#finale:not([hidden]) #cer', { timeout: 5000 });
  ok((await p.locator('#c-b-modo').textContent()) === 'Auto', 'la cerimonia parte in modo Auto');
  await p.waitForFunction(() => document.getElementById('finale').__cer?.D.fine, null, { timeout: 150000 });
  ok(await p.locator('#c-f-ris').count() === 1, 'arriva da sola alla schermata finale, senza toccare nulla');
  ok(errs.length === 0, 'nessun errore in console ' + errs.join('|'));
  await ctx.close();
}

console.log('Cerimonia e risultati (3 pizze, 2 giudici)');
{
  const { p, errs, ctx } = await pagina(stato(3, 2));
  await p.locator('[data-act=decreta]').dispatchEvent('click');
  await p.waitForSelector('#finale:not([hidden]) #cer', { timeout: 5000 });
  ok(true, 'la cerimonia si apre');
  await p.waitForFunction(() => document.getElementById('finale').__cer, null, { timeout: 5000 });
  await p.waitForFunction(() => document.getElementById('finale').__cer.D.cl && !document.querySelector('.caricamento'), null, { timeout: 15000 });
  await p.evaluate(() => document.getElementById('finale').__cer.alFinale());
  await p.waitForFunction(() => document.getElementById('finale').__cer.D.fine, null, { timeout: 30000 });
  ok(await p.locator('#c-f-ris').count() === 1, 'la schermata finale mostra "Vai ai risultati"');
  await p.locator('#c-f-ris').click(); await p.waitForTimeout(600);
  ok(await p.locator('#finale').evaluate((e) => e.hidden), 'la cerimonia si chiude');
  ok((await p.evaluate(() => JSON.parse(localStorage.getItem('psc.v1')).fase)) === 'risultati', 'fase = risultati');
  ok(await p.locator('.classifica li').count() === 3, 'classifica con 3 pizze');
  ok(await p.locator('.vincitrice').count() === 1, 'blocco vincitrice presente');
  ok(!(await overflow(p)), 'nessun overflow nei risultati');
  ok(errs.length === 0, 'nessun errore in console ' + errs.join('|'));
  await ctx.close();
}

console.log('8 giudici: lista compatta, premi a pari merito nascosti');
{
  const st = stato(3, 8); st.voti = st.voti.map(() => st.voti[0].map(() => ({ v: Array(9).fill(7), ok: true }))); st.fase = 'risultati';
  const { p, errs, ctx } = await pagina(st);
  ok(await p.locator('.parziali').count() === 0, 'niente elenco punteggi per giudice');
  ok(await p.locator('.premio h3').count() === 0 || !(await p.locator('.premio .chi').allTextContents()).some((t) => /pari merito/.test(t) && /^Tutte/.test(t)), 'nessun "Tutte a pari merito"');
  ok(errs.length === 0, 'nessun errore in console ' + errs.join('|'));
  await ctx.close();
}

console.log('Escape dei testi personalizzati (XSS)');
{
  const st = stato(2, 2, { fase: 'risultati', gusto: '<img src=x onerror=alert(1)>', nomi: ['<b>A</b>', '<i>B</i>'] });
  const { p, dialogs, errs, ctx } = await pagina(st);
  ok(await p.locator('#app img[src="x"]').count() === 0 && (await p.locator('#app').innerText()).includes('<b>A</b>'), 'nessun elemento iniettato, testo mostrato in chiaro');
  ok(dialogs.length === 0, 'nessun alert eseguito');
  ok(errs.length === 0, 'nessun errore in console ' + errs.join('|'));
  await ctx.close();
}

console.log('Foto facoltativa della confezione');
{
  const { p, errs, ctx } = await pagina(null);
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
  const [fc] = await Promise.all([p.waitForEvent('filechooser'), p.locator('.foto-btn').first().click()]);
  await fc.setFiles({ name: 'c.png', mimeType: 'image/png', buffer: png }); await p.waitForTimeout(700);
  const f = await p.evaluate(() => JSON.parse(localStorage.getItem('psc.v1')).foto[0]);
  ok(f.startsWith('data:image/jpeg;base64,'), 'la foto viene ridotta e salvata');
  ok(await p.locator('.foto-btn.piena img').count() === 1, 'la miniatura appare nel setup');
  await p.locator('.foto-btn.piena').click(); await p.locator('[data-act=foto-togli]').click(); await p.waitForTimeout(300);
  ok(await p.locator('.foto-btn.piena').count() === 0, 'la foto si rimuove');
  ok(errs.length === 0, 'nessun errore in console ' + errs.join('|'));
  await ctx.close();
}

console.log('Viewport piccolo / landscape');
for (const vp of [{ width: 360, height: 640 }, { width: 844, height: 390 }]) {
  const { p, errs, ctx } = await pagina(stato(10, 8, { fase: 'risultati' }), vp);
  ok(!(await overflow(p)), `risultati 10x8 senza overflow (${vp.width}x${vp.height})`);
  ok(errs.length === 0, 'nessun errore in console ' + errs.join('|'));
  await ctx.close();
}

await browser.close(); srv.close();
console.log(fail ? `\n${fail} controlli falliti` : '\nTutti i controlli UI passati');
process.exit(fail ? 1 : 0);
