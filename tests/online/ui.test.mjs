// Test browser (Playwright) della modalità "Più telefoni" contro il database vero, con stanze di prova "T_...".
// Uso: node tests/online/ui.test.mjs   (avvia da solo un server statico locale; serve Playwright installato)
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const req = createRequire(import.meta.url);
const { chromium } = req('playwright');
let jsQR; try { jsQR = req('jsqr'); } catch { try { jsQR = req(join(process.env.JSQR_DIR || '', 'jsqr')); } catch { console.error('jsqr non trovato: npm i --no-save jsqr'); process.exit(2); } }
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2' };
const srv = createServer(async (req, res) => {
  try { let p = normalize(decodeURIComponent(req.url.split('?')[0])); if (p.endsWith('/')) p += 'index.html';
    const b = await readFile(join(ROOT, p)); res.writeHead(200, { 'content-type': MIME[extname(p)] || 'application/octet-stream' }); res.end(b);
  } catch { res.writeHead(404); res.end(); }
}).listen(0);
const URL0 = `http://localhost:${srv.address().port}/index.html`;
const SB = 'https://quwkqaovjxczuahjcmmh.supabase.co/rest/v1/rpc/', KEY = 'sb_publishable_1FWxC_BAnvblEtpTdUXrEg_iLKZDb6d';

const creati = []; // stanze create dai telefoni di prova: a fine corsa si eliminano (psc_close), così non restano righe di prova nel database
const chiudiTutte = async () => { for (const c of creati.splice(0)) await fetch(SB + 'psc_close', { method: 'POST', headers: { apikey: KEY, 'content-type': 'application/json' }, body: JSON.stringify({ p_code: c.code, p_token: c.token }) }).catch(() => {}); };
let fail = 0;
const ok = (c, m) => { console.log((c ? '  ok   ' : '  FAIL ') + m); if (!c) fail++; };
const browser = await chromium.launch();
const tutti = [];
const diagnostica = async (e) => {
  console.error('\nERRORE:', e.message.split('\n')[0]);
  for (const p of tutti) { try { console.error(` - ${p.nome}: vista=${await p.evaluate(() => document.getElementById('app')?.dataset.on)} msg="${await p.evaluate(() => document.querySelector('.avviso-on')?.textContent || '')}" richieste_fallite=${JSON.stringify(p.fails)}`); } catch { /* pagina chiusa */ } }
  await chiudiTutte();
  process.exit(1);
};
process.on('uncaughtException', diagnostica); process.on('unhandledRejection', diagnostica);
async function tel(nome, { vp = { width: 390, height: 844 }, senzaWS = false, storage } = {}) {
  const ctx = await browser.newContext({ viewport: vp, serviceWorkers: 'block', storageState: storage });
  const p = await ctx.newPage(); p.errs = []; p.nome = nome; p.ctx = ctx; p.rpcRichieste = []; p.fails = []; p.t0 = Date.now();
  p.on('pageerror', (e) => p.errs.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|net::|Failed to fetch/.test(m.text())) p.errs.push(m.text()); });
  p.on('response', async (r) => { if (r.url().includes('/rpc/psc_create') && r.ok()) { try { const b = await r.json(); if (b?.code && b?.token) creati.push({ code: b.code, token: b.token }); } catch { /* pagina chiusa */ } } });
  p.on('request', (r) => { if (r.url().includes('/rpc/psc_')) p.rpcRichieste.push(r.url().split('/rpc/')[1]); });
  p.on('requestfailed', (r) => { if (r.url().includes('supabase')) p.fails.push(`${((Date.now() - p.t0) / 1000).toFixed(1)}s ${r.url().split('supabase.co')[1].slice(0, 40)} ${r.failure()?.errorText}`); });
  p.on('response', (r) => { if (r.url().includes('/rpc/psc_') && r.status() >= 500) p.fails.push(`${((Date.now() - p.t0) / 1000).toFixed(1)}s ${r.status()} ${r.url().split('/rpc/')[1]}`); });
  if (senzaWS) await p.addInitScript(() => { window.WebSocket = class { constructor() { throw new Error('websocket bloccato dal test'); } }; });
  tutti.push(p); return p;
}
const vaiOnline = async (p, nome) => { await p.goto(URL0); await p.click('[data-modo=online]'); await p.waitForSelector('[data-on-nome]'); await p.fill('[data-on-nome]', nome); };
const crea = async (p, nome) => { await vaiOnline(p, nome); await p.click('[data-on=crea]'); await p.waitForSelector('.codice'); return (await p.textContent('.codice')).trim(); };
const entra = async (p, nome, code) => { await vaiOnline(p, nome); await p.fill('[data-on-codice]', code); await p.click('[data-on=entra]'); await p.waitForSelector('.codice'); };
const sess = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('psc.on')));
const stDB = async (p) => { const s = await sess(p); const r = await fetch(SB + 'psc_state', { method: 'POST', headers: { apikey: KEY, 'content-type': 'application/json' }, body: JSON.stringify({ p_code: s.code, p_token: s.token }) }); return r.json(); };
const nGiud = (p) => p.locator('#lista-giudici li').count();
const compila = async (p, pizza, val) => { await p.click(`[data-on-vota="${pizza}"]`); for (let k = 0; k < 9; k++) await p.click(`[data-c="${k}"][data-v="${val}"]`); };
const salva = async (p) => { await p.click('#conferma'); };
const vota = async (p, pizza, val) => { await compila(p, pizza, val); await salva(p); await p.waitForSelector('[data-on-vota]'); };
const cerimoniaFine = async (p) => { await p.waitForSelector('#c-b-esci', { timeout: 10000 }); await p.locator('#c-b-esci').dispatchEvent('click'); };
const overflow = (p) => p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
async function partita(np = 2) { // host + 1 ospite in gara
  const H = await tel('host'), G = await tel('ospite');
  const code = await crea(H, 'T_Host'); await entra(G, 'T_Luca', code);
  await H.waitForFunction(() => document.querySelectorAll('#lista-giudici li').length === 2, null, { timeout: 25000 });
  for (let i = 5; i > np; i--) await H.click('[data-on-pizze="-1"]');
  await H.locator('[data-on=inizia]').dispatchEvent('click'); await G.waitForSelector('[data-on-vota]', { timeout: 25000 }); await H.waitForSelector('[data-on-vota]');
  return { H, G, code };
}

console.log('1. Partita completa a 3 telefoni');
{
  const H = await tel('host'), G = await tel('luca'), A = await tel('anna');
  const code = await crea(H, 'T_Host'); await entra(G, 'T_Luca', code); await entra(A, 'T_Anna', code);
  await H.waitForFunction(() => document.querySelectorAll('#lista-giudici li').length === 3, null, { timeout: 25000 });
  ok(await H.locator('.rete.on').count() === 1 || await H.locator('.rete').count() === 1, 'indicatore di connessione visibile');
  for (let i = 0; i < 3; i++) await H.click('[data-on-pizze="-1"]');
  await H.fill('[data-on-marca="0"]', 'Buitoni');
  await H.locator('[data-on=inizia]').dispatchEvent('click');
  for (const p of [G, A]) await p.waitForSelector('[data-on-vota]', { timeout: 25000 });
  await vota(H, 0, 8); await vota(H, 1, 8);
  await G.waitForFunction(() => document.querySelectorAll('.giudici li.fatto').length === 1, null, { timeout: 25000 }).catch(() => {});
  ok(await G.locator('.giudici li.fatto').count() === 1, 'gli altri vedono chi ha finito (senza punteggi)');
  const testoG = await G.locator('body').innerText();
  ok(!/\b72\b|\b8\b.*\b8\b.*\b8\b/.test(testoG) && !/Il tuo voto: 72/.test(testoG), 'nessun punteggio altrui visibile prima della rivelazione');
  await vota(G, 0, 5); await vota(G, 1, 9); await vota(A, 0, 6); await vota(A, 1, 7);
  await H.waitForFunction(() => !document.querySelector('[data-on=svela]').disabled, null, { timeout: 25000 });
  await H.locator('[data-on=svela]').dispatchEvent('click');
  for (const p of [G, A]) await p.waitForFunction(() => !document.getElementById('finale').hidden, null, { timeout: 25000 });
  ok(true, 'la cerimonia parte su tutti i telefoni');
  for (const p of [G, A, H]) { await cerimoniaFine(p); await p.waitForSelector('.classifica', { timeout: 25000 }); }
  const nomi = await H.locator('.classifica li b').allTextContents();
  ok(nomi.length === 2 && nomi.includes('Buitoni'), 'risultati su tutti, marca salvata: ' + nomi.join(' > '));
  ok(await G.locator('[data-on=nuova]').count() === 0 && await H.locator('[data-on=nuova]').count() === 1, '"Nuova partita" solo per l’organizzatore');
  ok(![H, G, A].some((p) => p.errs.length), 'nessun errore in console ' + [H, G, A].flatMap((p) => p.errs).join('|'));
  for (const p of [H, G, A]) await p.ctx.close();
}

console.log('2. Rete interrotta durante il salvataggio del voto');
{
  const { H, G } = await partita(2);
  await compila(G, 0, 7);
  await G.ctx.setOffline(true);
  await G.locator('#conferma').dispatchEvent('click');
  await G.waitForSelector('.rete.off', { timeout: 15000 }).catch(() => {});
  await G.waitForTimeout(2500);
  const prima = await stDB(G);
  ok(prima.mine.length === 0, 'offline: il voto NON risulta salvato sul database');
  ok(await G.locator('#conferma').count() === 1, 'offline: resta la schermata di voto con la bozza (non si avanza)');
  ok(await G.locator('.scala button[aria-pressed=true]').count() === 9, 'offline: la bozza è intatta');
  await G.ctx.setOffline(false);
  await G.waitForTimeout(300);
  await G.locator('#conferma').dispatchEvent('click');
  await G.waitForSelector('[data-on-vota]', { timeout: 40000 });
  const dopo = await stDB(G);
  ok(dopo.mine.length === 1 && dopo.mine[0].v.every((x) => x === 7), 'tornata la rete: voto salvato una volta sola');
  ok(await G.locator('.voce-pizza.fatta').count() === 1, 'la schermata mostra "salvato" solo dopo la conferma del database');
  for (const p of [H, G]) await p.ctx.close();
}

console.log('3. Risposta persa (la richiesta arriva, la risposta no)');
{
  const { H, G } = await partita(2);
  let n = 0;
  await G.route(/rpc\/psc_vote/, async (route) => { if (n++ === 0) { await route.fetch(); await route.abort('connectionreset'); } else await route.continue(); });
  await compila(G, 1, 6); await G.locator('#conferma').dispatchEvent('click');
  await G.waitForSelector('[data-on-vota]', { timeout: 40000 });
  const s = await stDB(G);
  ok(s.mine.length === 1 && s.done.filter((d) => d.slot === 1).length === 1, 'risposta persa: il voto è salvato UNA volta, senza duplicati');
  ok(await G.locator('.voce-pizza.fatta').count() === 1, 'e l’app lo mostra salvato');
  for (const p of [H, G]) await p.ctx.close();
}

console.log('3b. Errore transitorio del database (timeout di istruzione)');
{
  const { H, G } = await partita(2);
  let n = 0;
  await G.route(/rpc\/psc_vote/, async (route) => {
    if (n++ < 2) await route.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ code: '57014', message: 'canceling statement due to statement timeout' }) });
    else await route.continue();
  });
  await compila(G, 0, 7); await G.locator('#conferma').dispatchEvent('click');
  await G.waitForSelector('[data-on-vota]', { timeout: 20000 });
  const s = await stDB(G);
  ok(n >= 3 && s.mine.length === 1, `due timeout del database di fila: l'app ritenta da sola e il voto viene salvato (${n} tentativi)`);
  for (const p of [H, G]) await p.ctx.close();
}

console.log('4. Realtime non disponibile: polling di riserva');
{
  const H = await tel('host'), G = await tel('ospite-senza-ws', { senzaWS: true });
  const code = await crea(H, 'T_Host'); await entra(G, 'T_Luca', code);
  await H.waitForFunction(() => document.querySelectorAll('#lista-giudici li').length === 2, null, { timeout: 25000 });
  ok(await G.locator('.rete.mid, .rete.off').count() === 1, 'indicatore: non connesso in tempo reale');
  await H.locator('[data-on=inizia]').dispatchEvent('click');
  await G.waitForSelector('[data-on-vota]', { timeout: 12000 });
  ok(true, 'senza realtime l’ospite vede comunque l’inizio gara (polling)');
  ok(!G.errs.length, 'nessun errore in console ' + G.errs.join('|'));
  for (const p of [H, G]) await p.ctx.close();
}

console.log('5. Refresh, chiusura e riapertura, rientro');
{
  const { H, G, code } = await partita(2);
  await vota(G, 0, 4); await compila(G, 1, 3);
  await G.reload(); await G.waitForSelector('[data-on-vota]', { timeout: 10000 });
  ok(await G.locator('.voce-pizza.fatta').count() === 1, 'ricarico la pagina: voto già confermato ancora lì');
  await G.click('[data-on-vota="1"]'); ok(await G.locator('.scala button[aria-pressed=true]').count() === 9, 'ricarico la pagina: bozza non confermata ripresa');
  await G.click('[data-on=indietro]');
  const stato = await G.ctx.storageState(); await G.ctx.close();
  const G2 = await tel('riaperto', { storage: stato }); await G2.goto(URL0);
  await G2.waitForSelector('[data-on-vota]', { timeout: 10000 });
  ok((await sess(G2)).code === code && await G2.locator('.voce-pizza.fatta').count() === 1, 'chiusura e riapertura del browser: stessa stanza, stesso stato');
  await H.reload(); await H.waitForSelector('[data-on-vota]', { timeout: 10000 });
  ok(await H.locator('.giudici li').count() === 2, 'rientro dell’organizzatore: stanza e giudici al loro posto');
  for (const p of [H, G2]) await p.ctx.close();
}

console.log('6. Telefono sospeso e poi di nuovo online');
{
  const { H, G } = await partita(2);
  await G.ctx.setOffline(true); await G.waitForSelector('.rete.off', { timeout: 6000 }).catch(() => {});
  await vota(H, 0, 8);
  await G.ctx.setOffline(false);
  await G.evaluate(() => window.dispatchEvent(new Event('online')));
  await G.waitForFunction(() => document.querySelectorAll('.giudici li.g0 small').length > 0 && /1\/2/.test(document.querySelector('.giudici li.g0')?.textContent || ''), null, { timeout: 6000 })
    .then(() => ok(true, 'al ritorno online lo stato si aggiorna da solo, senza ricaricare'), () => ok(false, 'al ritorno online lo stato si aggiorna da solo'));
  await G.waitForSelector('.rete.on, .rete.mid', { timeout: 6000 });
  for (const p of [H, G]) await p.ctx.close();
}

console.log('7. Impersonificazione e recupero identità');
{
  const { H, G, code } = await partita(2);
  const X = await tel('intruso'); await vaiOnline(X, 'T_Luca'); await X.fill('[data-on-codice]', code); await X.click('[data-on=entra]');
  await X.waitForSelector('[data-on-recupero]', { timeout: 25000 });
  ok(!(await X.evaluate(() => localStorage.getItem('psc.on'))), 'col solo nome si resta fuori: viene chiesto il codice di recupero');
  await X.fill('[data-on-recupero]', 'AAAAAA'); await X.click('[data-on=entra]');
  await X.waitForFunction(() => /sbagliato/.test(document.querySelector('.avviso-on, .err-campo')?.textContent || ''), null, { timeout: 25000 }).catch(() => {});
  ok(/sbagliato/.test(await X.locator('.avviso-on, .err-campo').textContent()) && !(await X.evaluate(() => localStorage.getItem('psc.on'))), 'codice sbagliato rifiutato');
  await G.click('[data-on=menu]'); const rec = (await G.locator('.rec').first().textContent()).trim(); await G.click('[data-on=chiudi]');
  await X.fill('[data-on-recupero]', rec); await X.click('[data-on=entra]');
  await X.waitForSelector('[data-on-vota]', { timeout: 10000 });
  ok(true, 'col codice giusto si rientra nel proprio posto, da un altro telefono');
  await G.waitForFunction(() => !document.querySelector('[data-on-vota]'), null, { timeout: 14000 });
  ok(true, 'il vecchio telefono perde l’accesso');
  for (const p of [H, G, X]) await p.ctx.close();
}

console.log('8. Doppi tocchi');
{
  const H = await tel('host'); await vaiOnline(H, 'T_Host');
  await H.evaluate(() => { const b = document.querySelector('[data-on=crea]'); b.click(); b.click(); b.click(); });
  await H.waitForSelector('.codice', { timeout: 10000 });
  ok(H.rpcRichieste.filter((r) => r.startsWith('psc_create')).length === 1, 'tre tocchi su "Crea": una sola stanza creata');
  const G = await tel('ospite'); await entra(G, 'T_Luca', (await H.textContent('.codice')).trim());
  await H.waitForFunction(() => document.querySelectorAll('#lista-giudici li').length === 2, null, { timeout: 25000 });
  await H.evaluate(() => { const b = document.querySelector('[data-on=inizia]'); b.click(); b.click(); });
  await G.waitForSelector('[data-on-vota]', { timeout: 25000 });
  ok(H.rpcRichieste.filter((r) => r.startsWith('psc_start')).length === 1, 'doppio tocco su "Inizia": un solo avvio');
  await compila(G, 0, 7);
  await G.evaluate(() => { const b = document.getElementById('conferma'); b.click(); b.click(); b.click(); });
  await G.waitForSelector('[data-on-vota]', { timeout: 10000 });
  ok(G.rpcRichieste.filter((r) => r.startsWith('psc_vote')).length === 1, 'doppio tocco su "Conferma": un solo invio');
  for (const p of [H, G]) await p.ctx.close();
}

console.log('9. Giudice sparito: l’organizzatore lo rimuove');
{
  const H = await tel('host'), G = await tel('luca'), A = await tel('assente');
  const code = await crea(H, 'T_Host'); await entra(G, 'T_Luca', code); await entra(A, 'T_Assente', code);
  await H.waitForFunction(() => document.querySelectorAll('#lista-giudici li').length === 3, null, { timeout: 25000 });
  for (let i = 0; i < 3; i++) await H.click('[data-on-pizze="-1"]');
  await H.locator('[data-on=inizia]').dispatchEvent('click'); await G.waitForSelector('[data-on-vota]', { timeout: 25000 });
  await vota(H, 0, 8); await vota(H, 1, 8); await vota(G, 0, 5); await vota(G, 1, 5);
  await H.waitForFunction(() => /ha finito/.test(document.body.innerText), null, { timeout: 25000 });
  ok(await H.locator('[data-on=svela]').isDisabled(), 'con un giudice che manca la rivelazione è bloccata');
  ok(await G.locator('[data-on=rimuovi]').count() === 0, 'gli ospiti non vedono il pulsante di rimozione');
  await H.locator('[data-on=rimuovi][data-slot="2"]').click(); await H.locator('[data-on=rimuovi-ok]').click();
  await H.waitForFunction(() => !document.querySelector('[data-on=svela]').disabled, null, { timeout: 25000 });
  ok(true, 'dopo la rimozione l’organizzatore può svelare i risultati');
  for (const p of [H, G, A]) await p.ctx.close();
}

console.log('11. Aggiornamenti in arrivo mentre l’organizzatore scrive');
{
  const H = await tel('host'), G = await tel('ospite'), A = await tel('ospite2');
  const code = await crea(H, 'T_Host');
  await H.focus('[data-on-marca="0"]');
  const testo = 'Buitoni Gustorotondo';
  for (let i = 0; i < testo.length; i++) {
    await H.keyboard.type(testo[i]);
    if (i === 5) entra(G, 'T_Luca', code); // un ospite entra a metà scrittura: arriva un aggiornamento dal server
    if (i === 12) entra(A, 'T_Anna', code);
    await H.waitForTimeout(90);
  }
  await H.waitForFunction(() => document.querySelectorAll('#lista-giudici li').length === 3, null, { timeout: 25000 });
  ok(await H.inputValue('[data-on-marca="0"]') === testo, 'il testo che l’organizzatore sta scrivendo non viene cancellato dagli aggiornamenti');
  await H.locator('[data-on=inizia]').dispatchEvent('click'); await G.waitForSelector('[data-on-vota]', { timeout: 25000 });
  const sv = await stDB(H); ok(sv.setup.marche[0] === testo, 'la marca completa è arrivata sul database');
  for (const p of [H, G, A]) await p.ctx.close();
}

console.log('9b. App più vecchia del protocollo del database');
{
  const { H, G } = await partita(2);
  await G.route(/rpc\/psc_state/, async (route) => {
    const r = await route.fetch(); const j = await r.json(); j.proto = 99;
    await route.fulfill({ response: r, json: j });
  });
  await G.evaluate(() => window.dispatchEvent(new Event('online')));
  await G.waitForSelector('[data-on=aggiorna-app]', { timeout: 15000 });
  ok(/Serve l'aggiornamento/.test(await G.locator('body').innerText()), 'protocollo più nuovo del client: appare «Serve l\'aggiornamento»');
  await G.unroute(/rpc\/psc_state/);
  for (const p of [H, G]) await p.ctx.close();
}

console.log('10. Layout mobile e console');
{
  const H = await tel('host', { vp: { width: 360, height: 640 } }), G = await tel('ospite', { vp: { width: 360, height: 640 } });
  H.shot = true;
  const code = await crea(H, 'T_Host'); ok(!(await overflow(H)), 'lobby 360px senza overflow orizzontale');
  await entra(G, 'T_Luca', code); await H.waitForFunction(() => document.querySelectorAll('#lista-giudici li').length === 2, null, { timeout: 25000 });
  await H.locator('[data-on=inizia]').dispatchEvent('click'); await G.waitForSelector('[data-on-vota]', { timeout: 25000 });
  ok(!(await overflow(G)), 'gara 360px senza overflow orizzontale');
  await H.screenshot({ path: process.env.PSC_SHOT_DIR ? process.env.PSC_SHOT_DIR + '/gara.png' : undefined }).catch(() => {});
  await G.click('[data-on-vota="0"]'); ok(!(await overflow(G)), 'schermata di voto 360px senza overflow orizzontale');
  ok(![H, G].some((p) => p.errs.length), 'nessun errore JavaScript ' + [H, G].flatMap((p) => p.errs).join('|'));
  for (const p of [H, G]) await p.ctx.close();
}

console.log('12. Invito: link e QR code');
{
  const H = await tel('host', { vp: { width: 360, height: 640 } }), G = await tel('ospite', { vp: { width: 360, height: 640 } });
  await H.context().grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => {});
  const code = await crea(H, 'T_Host');
  const bt = async (sel) => (await H.locator(sel).first().textContent()).trim();
  ok(await bt('[data-on=invita]') === 'Condividi link' && await bt('[data-on=copia-link]') === 'Copia link', 'pulsanti «Condividi link» e «Copia link» presenti');
  const w = async (sel) => (await H.locator(sel).first().boundingBox());
  const [bi, bq] = [await w('[data-on=invita]'), await w('[data-on=mostra-qr]')];
  ok(bi.height > bq.height && bi.height >= 44 && bq.height >= 44, '«Condividi link» è un pulsante pieno, il QR una riga di testo; tocchi ≥ 44px (' + Math.round(bi.height) + ' / ' + Math.round(bq.height) + ')');
  ok((await bt('[data-on=mostra-qr]')) === 'Oppure mostra QR code', 'azione discreta «Oppure mostra QR code»');
  ok(!(await overflow(H)), 'lobby 360px senza overflow con i nuovi pulsanti');
  const link = await H.locator('[data-on=invita]').getAttribute('data-link');
  await H.locator('[data-on=copia-link]').dispatchEvent('click');
  const copiato = await H.evaluate(() => navigator.clipboard.readText()).catch(() => null);
  ok(copiato === null || copiato === link, 'Copia link mette negli appunti esattamente il link');
  await H.locator('[data-on=mostra-qr]').dispatchEvent('click');
  await H.waitForSelector('dialog[open] svg.qr');
  const box = await H.locator('dialog[open] .qr-box').boundingBox();
  ok(box.width <= 360 && box.width >= 200 && !(await overflow(H)), 'QR visibile e leggibile a 360px senza overflow (' + Math.round(box.width) + 'px)');
  const img = await H.evaluate(async () => {
    const svg = document.querySelector('dialog[open] svg.qr'); const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(svg)], { type: 'image/svg+xml' }));
    const im = new Image(); im.src = url; await im.decode(); const c = document.createElement('canvas'); c.width = c.height = 600;
    const x = c.getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(im, 0, 0, 600, 600); return Array.from(x.getImageData(0, 0, 600, 600).data);
  });
  const letto = jsQR(new Uint8ClampedArray(img), 600, 600)?.data;
  ok(letto === link, 'il QR decodificato è identico al link di invito');
  ok(new URL(letto).searchParams.get('stanza') === code, 'il QR contiene il codice della stanza corretta');
  await H.locator('dialog[open] [data-on=chiudi]').dispatchEvent('click');
  await H.waitForFunction(() => !document.querySelector('dialog[open]'));
  ok(await H.locator('#lista-giudici').count() === 1 && (await H.locator('.codice').textContent()).trim() === code, 'chiuso il QR si torna alla lobby, stessa stanza');
  await G.goto(letto); await G.click('[data-modo=online]').catch(() => {});
  await G.waitForSelector('[data-on-nome]'); ok((await G.inputValue('[data-on-codice]')) === code, 'aprendo l\'URL del QR il codice è già inserito');
  await G.fill('[data-on-nome]', 'T_Luca'); await G.click('[data-on=entra]'); await G.waitForSelector('.codice');
  await H.waitForFunction(() => document.querySelectorAll('#lista-giudici li').length === 2, null, { timeout: 25000 });
  ok(true, 'un ospite entra nella stanza dall\'URL del QR');
  await H.locator('[data-on=inizia]').dispatchEvent('click'); await G.waitForSelector('[data-on-vota]', { timeout: 25000 });
  ok(true, 'la partita prosegue normalmente dopo aver usato il QR');
  for (const p of [H, G]) await p.ctx.close();
}

console.log('13. Fine partita: chiudere la partita con conferma');
{
  const { H, G, code } = await partita(2);
  for (const p of [H, G]) { await vota(p, 0, 7); await vota(p, 1, 6); }
  await H.waitForFunction(() => !document.querySelector('[data-on=svela]').disabled, null, { timeout: 25000 });
  await H.locator('[data-on=svela]').dispatchEvent('click');
  for (const p of [H, G]) { await cerimoniaFine(p); await p.waitForSelector('.classifica', { timeout: 25000 }); }
  ok(await G.locator('[data-on=chiudi-partita]').count() === 1 && await H.locator('[data-on=chiudi-partita]').count() === 1, '«Chiudi la partita» presente per organizzatore e giudici');
  ok(!(await overflow(G)), 'risultati 390px senza overflow orizzontale');
  await G.locator('[data-on=chiudi-partita]').dispatchEvent('click');
  await G.waitForSelector('dialog[open] [data-on=esci-stanza]');
  ok(/Chiudere la partita\?/.test(await G.locator('dialog[open]').innerText()), 'chiede conferma prima di chiudere');
  await G.locator('dialog[open] [data-on=chiudi]').dispatchEvent('click');
  ok(await G.locator('.classifica').count() === 1 && (await sess(G)) !== null, 'Annulla: si resta ai risultati, sessione intatta');
  await G.locator('[data-on=chiudi-partita]').dispatchEvent('click');
  await G.locator('dialog[open] [data-on=esci-stanza]').dispatchEvent('click');
  await G.waitForSelector('[data-on=crea]');
  ok((await sess(G)) === null, 'confermato: sessione cancellata su questo telefono');
  await G.reload(); await G.waitForSelector('[data-on=crea]');
  ok(await G.locator('.classifica').count() === 0, 'riaprendo l’app non c’è più la partita precedente');
  const dopo = await stDB(H);
  ok(dopo.fase === 'risultati' && dopo.judges.length === 2, 'gli altri giudici restano nella stanza (risultati intatti)');
  ok(await H.locator('.classifica').count() === 1, 'l’organizzatore vede ancora i risultati');
  await H.locator('[data-on=nuova]').dispatchEvent('click'); await H.waitForSelector('dialog[open] [data-on=nuova-ok]');
  await H.locator('dialog[open] [data-on=nuova-ok]').dispatchEvent('click');
  await H.waitForSelector('#lista-giudici', { timeout: 25000 });
  ok(true, '«Nuova partita» funziona dai risultati (stessa stanza)');
  for (const p of [H, G]) await p.ctx.close();
}

console.log('14. Partita aperta ben visibile');
{
  const H = await tel('host');
  const code = await crea(H, 'T_Host');
  await H.click('[data-on=menu]'); await H.waitForSelector('dialog[open] .aperta');
  const tx = await H.locator('dialog[open] .aperta').innerText();
  ok(tx.includes(code) && /in attesa/.test(tx), 'il menu dice «Partita aperta · stanza ' + code + '» e la fase (' + tx.replace(/\n/g, ' ') + ')');
  await H.locator('dialog[open] [data-modo=locale]').dispatchEvent('click');
  await H.waitForSelector('.modo-aperta');
  ok((await H.locator('.modo-aperta').innerText()).includes(code) && await H.locator('.modo .pt').count() === 1, 'in «Un telefono» compare «Hai una partita aperta» col codice e il pallino su «Più telefoni»');
  ok(!(await overflow(H)), 'nessun overflow orizzontale');
  await H.click('[data-modo=online]'); await H.waitForSelector('.codice');
  await H.click('[data-on=menu]'); await H.locator('dialog[open] [data-on=chiudi-partita]').dispatchEvent('click');
  await H.waitForSelector('dialog[open] [data-on=esci-stanza]');
  ok(/Chiudere la partita\?/.test(await H.locator('dialog[open]').innerText()) && (await sess(H)) !== null, 'dal menu «Chiudi la partita» chiede conferma e non chiude subito');
  await H.locator('dialog[open] [data-on=esci-stanza]').dispatchEvent('click'); await H.waitForSelector('[data-on=crea]');
  await H.click('[data-modo=locale]'); await H.waitForSelector('[data-modo=online]');
  ok(await H.locator('.modo-aperta').count() === 0 && await H.locator('.modo .pt').count() === 0, 'chiusa la partita l’avviso sparisce');
  await H.ctx.close();
}

console.log('15. Home: errori sotto al campo giusto');
{
  const H = await tel('host', { vp: { width: 360, height: 740 } });
  await H.goto(URL0); await H.click('[data-modo=online]'); await H.waitForSelector('[data-on-nome]');
  await H.fill('[data-on-nome]', 'T_Host'); await H.click('[data-on=entra]');
  await H.waitForSelector('.err-campo');
  ok(await H.locator('.blocco .err-campo').count() === 1 && /codice della stanza/.test(await H.locator('.err-campo').innerText()), 'codice mancante: messaggio sotto al campo del codice, non in un riquadro in alto');
  ok(await H.locator('.avviso-on').count() === 0, 'nessun riquadro rosso separato');
  ok(await H.evaluate(() => document.activeElement?.matches('[data-on-codice]')), 'il cursore va nel campo da compilare');
  await H.keyboard.type('zzzzz');
  ok(await H.locator('.err-campo').count() === 0, 'appena si scrive l’errore sparisce');
  ok((await H.inputValue('[data-on-codice]')) === 'ZZZZZ', 'il campo accetta il testo (maiuscolo)');
  await H.click('[data-on=entra]'); await H.waitForSelector('.err-campo');
  ok(/Stanza non trovata/.test(await H.locator('.err-campo').innerText()), 'codice inesistente: «Stanza non trovata» sotto al campo');
  await H.fill('[data-on-nome]', ''); await H.fill('[data-on-codice]', ''); await H.click('[data-on=crea]'); await H.waitForSelector('.err-campo');
  ok(/nome/.test(await H.locator('.err-campo').innerText()) && await H.evaluate(() => document.activeElement?.matches('[data-on-nome]')), 'nome mancante: messaggio sotto al nome');
  ok(!(await overflow(H)), 'nessun overflow a 360px');
  ok((await H.locator('.blocco h2').allTextContents()).join('|') === 'Organizzi tu?|Ti hanno invitato?', 'due blocchi distinti: «Organizzi tu?» e «Ti hanno invitato?»');
  await H.ctx.close();
}

console.log('16. Nome ricordato senza simboli aggiunti; codici di recupero');
{
  const H = await tel('host'), G = await tel('luca');
  const code = await crea(H, 'T_Host');
  for (let i = 0; i < 3; i++) { await H.reload(); await H.waitForSelector('.codice'); }
  await H.evaluate(() => { const s = JSON.parse(localStorage.getItem('psc.nome')); return s; });
  ok(JSON.parse(await H.evaluate(() => localStorage.getItem('psc.nome'))) === 'T_Host', 'dopo 3 ricaricamenti il nome salvato resta «T_Host»');
  const P = await tel('pulito');
  await P.addInitScript(() => localStorage.setItem('psc.nome', JSON.stringify(JSON.stringify('"\\"Cos\\""'))));
  await P.goto(URL0); await P.click('[data-modo=online]'); await P.waitForSelector('[data-on-nome]');
  ok((await P.inputValue('[data-on-nome]')) === 'Cos', 'un nome già sporco di virgolette e backslash viene ripulito («Cos»)');
  await entra(G, 'T_Luca', code);
  await H.waitForFunction(() => document.querySelectorAll('#lista-giudici li').length === 2, null, { timeout: 25000 });
  ok(await H.locator('.nota .rec').count() === 0, 'il codice di recupero non è più in vista nella lobby');
  await H.click('[data-on=menu]'); await H.waitForSelector('dialog[open] .rec-tutti');
  await H.locator('dialog[open] .rec-tutti summary').click();
  const righe = await H.locator('dialog[open] .rec-tutti li').allTextContents();
  const recG = (await stDB(G)).recovery;
  ok(righe.length === 2 && righe.some((r) => r.includes('T_Luca') && r.includes(recG)), 'nel menu l’organizzatore trova il codice di T_Luca');
  await H.locator('dialog[open] [data-on=chiudi]').dispatchEvent('click');
  await G.click('[data-on=menu]'); await G.waitForSelector('dialog[open]');
  ok(await G.locator('dialog[open] .rec-tutti').count() === 0 && await G.locator('dialog[open] .rec').count() === 1, 'il giudice vede solo il proprio codice nel menu');
  for (const p of [H, G, P]) await p.ctx.close();
}

console.log('17. Le tue partite aperte: riapri o elimina');
{
  const H = await tel('host', { vp: { width: 360, height: 740 } }), G = await tel('luca');
  const code = await crea(H, 'T_Host'); await entra(G, 'T_Luca', code);
  await H.waitForFunction(() => document.querySelectorAll('#lista-giudici li').length === 2, null, { timeout: 25000 });
  await H.click('[data-on=menu]'); await H.locator('dialog[open] [data-on=chiudi-partita]').dispatchEvent('click');
  ok(await H.locator('dialog[open] [data-on=elimina-mia-ok]').count() === 1 && await H.locator('dialog[open] [data-on=esci-stanza]').count() === 1, 'l’organizzatore sceglie: elimina per tutti oppure esco solo io');
  await H.locator('dialog[open] [data-on=esci-stanza]').dispatchEvent('click'); await H.waitForSelector('[data-on=crea]');
  ok((await H.locator('.mie summary').innerText()).includes('(1)'), 'dopo essere uscito la stanza è in «Le tue partite aperte (1)»');
  ok(!(await overflow(H)), 'nessun overflow a 360px');
  await H.locator('.mie summary').click(); await H.locator('.mie [data-on=apri-mia]').dispatchEvent('click');
  await H.waitForSelector('.codice', { timeout: 25000 });
  ok((await H.locator('.codice').textContent()).trim() === code, '«Apri» riporta nella stessa stanza come organizzatore');
  await H.click('[data-on=menu]'); await H.locator('dialog[open] [data-on=chiudi-partita]').dispatchEvent('click');
  await H.locator('dialog[open] [data-on=esci-stanza]').dispatchEvent('click'); await H.waitForSelector('[data-on=crea]');
  await H.locator('.mie summary').click(); await H.locator('.mie [data-on=elimina-mia]').dispatchEvent('click');
  await H.waitForSelector('dialog[open] [data-on=elimina-mia-ok]');
  ok(/Eliminare la stanza/.test(await H.locator('dialog[open]').innerText()), 'prima di eliminare chiede conferma');
  await H.locator('dialog[open] [data-on=chiudi]').dispatchEvent('click');
  ok(await H.locator('.mie li').count() === 1, 'Annulla: la stanza resta');
  await H.locator('.mie [data-on=elimina-mia]').dispatchEvent('click');
  await H.locator('dialog[open] [data-on=elimina-mia-ok]').dispatchEvent('click');
  await H.waitForFunction(() => !document.querySelector('.mie'), null, { timeout: 25000 });
  ok(true, 'confermato: la stanza sparisce dall’elenco');
  const r = await fetch(SB + 'psc_state', { method: 'POST', headers: { apikey: KEY, 'content-type': 'application/json' }, body: JSON.stringify({ p_code: code, p_token: (await sess(G)).token }) });
  ok(!r.ok && /stanza_inesistente|non_autorizzato/.test(await r.text()), 'la stanza è davvero cancellata dal database');
  await G.waitForFunction(() => document.querySelector('[data-on=crea]'), null, { timeout: 25000 });
  ok(true, 'il giudice nella stanza viene riportato alla schermata iniziale');
  for (const p of [H, G]) await p.ctx.close();
}

const errTot = tutti.flatMap((p) => p.errs);
ok(errTot.length === 0, 'nessun errore JavaScript in tutti i test ' + errTot.slice(0, 3).join('|'));
await chiudiTutte(); await browser.close(); srv.close();
console.log(fail ? `\n${fail} controlli FALLITI` : '\nTutti i controlli browser passati');
process.exit(fail ? 1 : 0);
