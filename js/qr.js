// Generatore di QR code minimale (modalità byte, correzione errori M, versioni 1-10: fino a 213 caratteri).
// Nessuna dipendenza. Algoritmo standard ISO/IEC 18004. qrSvg(testo) restituisce un SVG, o lancia un errore se il testo è troppo lungo.
const ECC = [10, 16, 26, 18, 24, 16, 18, 22, 22, 26];   // codici di correzione per blocco, versioni 1..10
const BLK = [1, 1, 1, 2, 2, 4, 4, 4, 5, 5];             // numero di blocchi, versioni 1..10

const mul = (x, y) => { let z = 0; for (let i = 7; i >= 0; i--) { z = (z << 1) ^ ((z >>> 7) * 0x11D); z ^= ((y >>> i) & 1) * x; } return z; };
function resto(dati, d) {
  const div = Array(d).fill(0); div[d - 1] = 1;
  for (let i = 0, r = 1; i < d; i++) { for (let j = 0; j < d; j++) { div[j] = mul(div[j], r); if (j + 1 < d) div[j] ^= div[j + 1]; } r = mul(r, 2); }
  const res = Array(d).fill(0);
  for (const b of dati) { const f = b ^ res.shift(); res.push(0); div.forEach((c, i) => { res[i] ^= mul(c, f); }); }
  return res;
}
const rawModuli = (v) => { let r = (16 * v + 128) * v + 64; if (v >= 2) { const n = Math.floor(v / 7) + 2; r -= (25 * n - 10) * n - 55; if (v >= 7) r -= 36; } return r; };
const datiCapienza = (v) => Math.floor(rawModuli(v) / 8) - ECC[v - 1] * BLK[v - 1];

function codewords(bytes, v) {
  const bits = [], put = (val, n) => { for (let i = n - 1; i >= 0; i--) bits.push((val >>> i) & 1); };
  put(4, 4); put(bytes.length, v < 10 ? 8 : 16); bytes.forEach((b) => put(b, 8));
  const cap = datiCapienza(v) * 8;
  put(0, Math.min(4, cap - bits.length)); put(0, (8 - bits.length % 8) % 8);
  const dati = []; for (let i = 0; i < bits.length; i += 8) dati.push(parseInt(bits.slice(i, i + 8).join(''), 2));
  for (let p = 0xEC; dati.length < cap / 8; p ^= 0xEC ^ 0x11) dati.push(p);
  const nb = BLK[v - 1], el = ECC[v - 1], raw = Math.floor(rawModuli(v) / 8), corti = nb - raw % nb, lc = Math.floor(raw / nb);
  const blocchi = []; let k = 0;
  for (let i = 0; i < nb; i++) {
    const d = dati.slice(k, k + lc - el + (i < corti ? 0 : 1)); k += d.length;
    const e = resto(d, el); if (i < corti) d.push(0); blocchi.push(d.concat(e));
  }
  const out = [];
  for (let i = 0; i < blocchi[0].length; i++) blocchi.forEach((b, j) => { if (i !== lc - el || j >= corti) out.push(b[i]); });
  return out;
}

function matrice(cw, v) {
  const n = v * 4 + 17, m = Array.from({ length: n }, () => Array(n).fill(false)), fn = Array.from({ length: n }, () => Array(n).fill(false));
  const set = (x, y, c) => { m[y][x] = c; fn[y][x] = true; };
  for (let i = 0; i < n; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
  for (const [cx, cy] of [[3, 3], [n - 4, 3], [3, n - 4]]) for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
    const d = Math.max(Math.abs(dx), Math.abs(dy)), x = cx + dx, y = cy + dy; if (x >= 0 && x < n && y >= 0 && y < n) set(x, y, d !== 2 && d !== 4);
  }
  if (v > 1) {
    const na = Math.floor(v / 7) + 2, passo = Math.ceil((v * 4 + 4) / (na * 2 - 2)) * 2, pos = [6];
    for (let p = n - 7; pos.length < na; p -= passo) pos.splice(1, 0, p);
    pos.forEach((x, i) => pos.forEach((y, j) => {
      if ((i === 0 && j === 0) || (i === 0 && j === na - 1) || (i === na - 1 && j === 0)) return;
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(x + dx, y + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
    }));
  }
  const formato = (mask) => {
    const dati = mask; let r = dati; for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537);
    const b = ((dati << 10) | r) ^ 0x5412, bit = (i) => ((b >>> i) & 1) !== 0;
    for (let i = 0; i <= 5; i++) set(8, i, bit(i)); set(8, 7, bit(6)); set(8, 8, bit(7)); set(7, 8, bit(8));
    for (let i = 9; i < 15; i++) set(14 - i, 8, bit(i));
    for (let i = 0; i < 8; i++) set(n - 1 - i, 8, bit(i));
    for (let i = 8; i < 15; i++) set(8, n - 15 + i, bit(i));
    set(8, n - 8, true);
  };
  formato(0);
  if (v >= 7) {
    let r = v; for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1F25);
    const b = (v << 12) | r;
    for (let i = 0; i < 18; i++) { const c = ((b >>> i) & 1) !== 0, a = n - 11 + i % 3, q = Math.floor(i / 3); set(a, q, c); set(q, a, c); }
  }
  let i = 0;
  for (let dx = n - 1; dx >= 1; dx -= 2) {
    if (dx === 6) dx = 5;
    for (let vert = 0; vert < n; vert++) for (let j = 0; j < 2; j++) {
      const x = dx - j, y = ((dx + 1) & 2) === 0 ? n - 1 - vert : vert;
      if (!fn[y][x] && i < cw.length * 8) { m[y][x] = ((cw[i >>> 3] >>> (7 - (i & 7))) & 1) !== 0; i++; }
    }
  }
  const MASCHERE = [(x, y) => (x + y) % 2 === 0, (x, y) => y % 2 === 0, (x) => x % 3 === 0, (x, y) => (x + y) % 3 === 0,
    (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0, (x, y) => x * y % 2 + x * y % 3 === 0,
    (x, y) => (x * y % 2 + x * y % 3) % 2 === 0, (x, y) => ((x + y) % 2 + x * y % 3) % 2 === 0];
  const applica = (k) => { for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!fn[y][x] && MASCHERE[k](x, y)) m[y][x] = !m[y][x]; };
  const penalita = () => {
    let p = 0;
    for (let a = 0; a < n; a++) for (const rig of [true, false]) {
      let run = 1;
      for (let b = 1; b < n; b++) {
        const c = rig ? m[a][b] === m[a][b - 1] : m[b][a] === m[b - 1][a];
        if (c) { run++; if (run === 5) p += 3; else if (run > 5) p++; } else run = 1;
      }
    }
    for (let y = 0; y < n - 1; y++) for (let x = 0; x < n - 1; x++) if (m[y][x] === m[y][x + 1] && m[y][x] === m[y + 1][x] && m[y][x] === m[y + 1][x + 1]) p += 3;
    return p;
  };
  let migliore = 0, minP = Infinity;
  for (let k = 0; k < 8; k++) { applica(k); formato(k); const p = penalita(); if (p < minP) { minP = p; migliore = k; } applica(k); }
  applica(migliore); formato(migliore);
  return m;
}

export function qrMatrice(testo) {
  const bytes = [...new TextEncoder().encode(testo)];
  let v = 1; while (v <= 10 && datiCapienza(v) * 8 < 4 + (v < 10 ? 8 : 16) + bytes.length * 8) v++;
  if (v > 10) throw new Error('testo troppo lungo per il QR');
  return matrice(codewords(bytes, v), v);
}
export function qrSvg(testo, { etichetta = 'QR code' } = {}) {
  const m = qrMatrice(testo), n = m.length, q = 4;
  let d = ''; m.forEach((r, y) => r.forEach((c, x) => { if (c) d += `M${x + q} ${y + q}h1v1h-1z`; }));
  return `<svg class="qr" viewBox="0 0 ${n + 2 * q} ${n + 2 * q}" role="img" aria-label="${etichetta}" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
}
