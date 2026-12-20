// Il QR deve essere decodificabile e contenere esattamente il testo. Serve jsqr: npm i --no-save jsqr
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { join } from 'node:path';
import { qrMatrice } from '../js/qr.js';
const require = createRequire(import.meta.url);
let jsQR; try { jsQR = require('jsqr'); } catch { try { jsQR = require(join(process.env.JSQR_DIR || execSync('npm root -g').toString().trim(), 'jsqr')); } catch { console.error('jsqr non trovato: npm i --no-save jsqr'); process.exit(2); } }
let bad = 0; const ok = (c, m) => { console.log((c ? '  ok   ' : '  FAIL ') + m); if (!c) bad++; };
function leggi(testo) {
  const m = qrMatrice(testo), S = 8, Q = 4, W = (m.length + 2 * Q) * S, px = new Uint8ClampedArray(W * W * 4).fill(255);
  m.forEach((r, y) => r.forEach((c, x) => { if (!c) return; for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const o = (((y + Q) * S + j) * W + (x + Q) * S + i) * 4; px[o] = px[o + 1] = px[o + 2] = 0; } }));
  return jsQR(px, W, W)?.data;
}
const BASE = 'https://mattiacoltelli-source.github.io/Pizza-Surgelata-Championship/';
for (const code of ['ABCDE', '2K9XZ', 'Q7MPT', 'AAAAA', 'ZZZZZ']) { const u = `${BASE}?stanza=${code}`; ok(leggi(u) === u, `il QR si decodifica nello stesso link (${code})`); }
ok(leggi('http://localhost:8080/?stanza=ABCDE') === 'http://localhost:8080/?stanza=ABCDE', 'link breve (versione 2-3)');
for (const n of [10, 40, 78, 106, 154, 200]) { const t = 'https://x.it/' + 'a1'.repeat(n).slice(0, n); ok(leggi(t) === t, `lunghezza ${t.length} byte decodificata`); }
ok(leggi('Entra àèì ù 🍕') === 'Entra àèì ù 🍕', 'testo non ASCII (UTF-8)');
let err = null; try { qrMatrice('x'.repeat(400)); } catch (e) { err = e; } ok(!!err, 'testo troppo lungo: errore (il link resta usabile)');
console.log(bad ? `\n${bad} controlli falliti` : '\nTutti i controlli QR passati'); process.exit(bad ? 1 : 0);
