// Poster di fine partita (formato Storia 1080x1920): canvas, nessuna dipendenza. Font e corona sono incorporati nell'app (offline).
import { infoTipo, fmt, MAX_TOTALE, nomeGiudice, curiosita } from './logic.js';

const BODONI = '"Bodoni Moda", "Didot", "Bodoni 72", Georgia, serif', OSWALD = 'Oswald, "Arial Narrow", Impact, sans-serif', INTER = 'Inter, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
const fnt = (peso, px, fam, stile = '') => `${stile ? stile + ' ' : ''}${peso} ${px}px ${fam}`;

let fontPronti;
function caricaFont() {
  if (fontPronti) return fontPronti;
  const u = (f) => `url(${new URL('../fonts/' + f, import.meta.url)})`;
  const defs = [
    ['Bodoni Moda', 'bodoni-moda.woff2', { weight: '400 900', style: 'normal' }],
    ['Bodoni Moda', 'bodoni-moda-italic.woff2', { weight: '400 900', style: 'italic' }],
    ['Oswald', 'oswald.woff2', { weight: '200 700' }],
    ['Inter', 'inter.woff2', { weight: '100 900' }],
  ];
  fontPronti = Promise.all(defs.map(async ([nome, file, d]) => { const f = new FontFace(nome, u(file), d); await f.load(); document.fonts.add(f); })).then(() => document.fonts.ready)
    .catch((e) => { fontPronti = null; throw e; });
  return fontPronti;
}
const caricaImg = (src) => new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ko(new Error('immagine ' + src)); i.src = src; });
const FOTO = { prosciutto: 'prosciutto', funghi: 'funghi', salame: 'salame', margherita: 'margherita', custom: 'margherita' };
const pizzaImg = async (n, px, tipo) => { // stessa foto e stessa rotazione che si vedono nell'app
  const im = await caricaImg(new URL(`../icons/pizze/${FOTO[tipo] || 'margherita'}.webp`, import.meta.url).href), c = document.createElement('canvas');
  c.width = c.height = Math.round(px); const x = c.getContext('2d');
  x.translate(c.width / 2, c.height / 2); x.rotate(((n * 67) % 360) * Math.PI / 180); x.drawImage(im, -c.width / 2, -c.height / 2, c.width, c.height);
  return c;
};
function adatta(ctx, testo, maxW, px, min, peso, fam, stile = '') {
  let s = px;
  for (; s > min; s -= 2) { ctx.font = fnt(peso, s, fam, stile); if (ctx.measureText(testo).width <= maxW) return { testo, px: s }; }
  ctx.font = fnt(peso, min, fam, stile);
  let t = testo; while (ctx.measureText(t + '…').width > maxW && t.length > 1) t = t.slice(0, -1);
  return { testo: t === testo ? t : t.trimEnd() + '…', px: min };
}
const testo = (ctx, t, x, y, { font, fill, align = 'center' }) => { ctx.font = font; ctx.fillStyle = fill; ctx.textAlign = align; ctx.textBaseline = 'alphabetic'; ctx.fillText(t, x, y); };
let grana;
function texture(ctx, w, h) {
  if (!grana) {
    const t = document.createElement('canvas'); t.width = t.height = 256; const g = t.getContext('2d'), d = g.createImageData(256, 256); let s = 7;
    for (let i = 0; i < d.data.length; i += 4) { s = (s * 16807) % 2147483647; const v = (s % 255); d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 26; }
    g.putImageData(d, 0, 0); grana = t;
  }
  ctx.save(); ctx.globalCompositeOperation = 'overlay'; ctx.fillStyle = ctx.createPattern(grana, 'repeat'); ctx.fillRect(0, 0, w, h); ctx.restore();
}

const K = { notte: '#070d1c', blu: '#0f1c3a', teal: '#19d3c5', tealScuro: '#0c8f9a', arancio: '#ff7a1a', bianco: '#ffffff', argento: '#c9d3df', bronzo: '#d9904f' };
const W = 1080, H = 1920;
const DATA_IT = (iso) => new Date(iso + 'T12:00:00').toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' });
const elenco = (g) => (g.length <= 3 ? g.slice(0, -1).join(', ') + (g.length > 1 ? ' e ' : '') + g.at(-1) : `${g.length} giudici`);
const rr = (ctx, x, y, w, h, r) => {
  if (ctx.roundRect) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); return; }
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
};

function sfondo(ctx) {
  const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#0b1733'); g.addColorStop(.55, K.notte); g.addColorStop(1, '#0a0f1f'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const glow = (x, y, r, c) => { const q = ctx.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, c); q.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = q; ctx.fillRect(0, 0, W, H); };
  glow(540, 780, 760, 'rgba(25,211,197,.30)'); glow(1020, 1500, 620, 'rgba(25,211,197,.16)'); glow(0, 120, 520, 'rgba(60,110,255,.18)');
  // strisce di luce diagonali, come un riflettore sportivo
  ctx.save(); ctx.globalAlpha = .05; ctx.fillStyle = '#fff'; ctx.translate(540, 780); ctx.rotate(-.5);
  for (let i = -6; i < 7; i++) ctx.fillRect(i * 150 - 28, -1600, 56, 3200); ctx.restore();
  // reticolo punteggiato leggero
  ctx.save(); ctx.fillStyle = 'rgba(255,255,255,.07)'; for (let y = 40; y < H; y += 44) for (let x = 40; x < W; x += 44) { ctx.beginPath(); ctx.arc(x, y, 1.6, 0, 7); ctx.fill(); } ctx.restore();
}
function vetro(ctx, x, y, w, h, r, { bordo = 'rgba(255,255,255,.22)', fill = 'rgba(255,255,255,.075)', barra } = {}) {
  ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.5)'; ctx.shadowBlur = 30; ctx.shadowOffsetY = 12; rr(ctx, x, y, w, h, r); ctx.fillStyle = 'rgba(8,16,38,.82)'; ctx.fill(); ctx.restore();
  rr(ctx, x, y, w, h, r); ctx.fillStyle = fill; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = bordo; ctx.stroke();
  if (barra) { ctx.save(); rr(ctx, x, y, w, h, r); ctx.clip(); ctx.fillStyle = barra; ctx.fillRect(x, y, 10, h); ctx.restore(); }
}
function inclinato(ctx, fn, cx, cy, sk = -.2) { ctx.save(); ctx.translate(cx, cy); ctx.transform(1, 0, sk, 1, 0, 0); ctx.translate(-cx, -cy); fn(); ctx.restore(); }
function titolo(ctx, d) {
  inclinato(ctx, () => {
    ctx.font = fnt(700, 62, OSWALD); ctx.textAlign = 'center'; ctx.letterSpacing = '12px'; ctx.fillStyle = K.bianco; ctx.fillText('PIZZA SURGELATA', 540 + 6, 188); ctx.letterSpacing = '0px';
    const g = ctx.createLinearGradient(100, 0, 980, 0); g.addColorStop(0, K.teal); g.addColorStop(1, '#7affd5');
    const ch = adatta(ctx, 'CHAMPIONSHIP', 940, 152, 80, 700, OSWALD); ctx.font = fnt(700, ch.px, OSWALD); ctx.save(); ctx.shadowColor = 'rgba(25,211,197,.25)'; ctx.shadowBlur = 14; const gv = ctx.createLinearGradient(0, 314 - ch.px * .72, 0, 314); gv.addColorStop(0, '#8dffe6'); gv.addColorStop(1, '#19d3c5'); ctx.fillStyle = gv; ctx.fillText('CHAMPIONSHIP', 540, 314); ctx.restore();
  }, 540, 280);
  const pill = `${DATA_IT(d.data).toUpperCase()}  ·  ${elenco(d.giudici).toUpperCase()}`; const pp = adatta(ctx, pill, 860, 28, 20, 600, OSWALD);
  ctx.font = fnt(600, pp.px, OSWALD); ctx.letterSpacing = '3px'; const pw = ctx.measureText(pp.testo).width + 64;
  rr(ctx, 540 - pw / 2, 342, pw, 50, 25); ctx.fillStyle = 'rgba(255,255,255,.1)'; ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,.28)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = K.bianco; ctx.textAlign = 'center'; ctx.fillText(pp.testo, 541, 342 + 35); ctx.letterSpacing = '0px';
}
function foglia(ctx, x, y, w, h) {    // bordo "foil" della carta
  const g = ctx.createLinearGradient(x, y, x + w, y + h); [[0, K.teal], [.35, '#9bffe9'], [.55, '#5fe9dc'], [.8, K.teal], [1, '#0c8f9a']].forEach(([o, c]) => g.addColorStop(o, c));
  rr(ctx, x - 9, y - 9, w + 18, h + 18, 52); ctx.fillStyle = g; ctx.fill();
}


function carta(ctx, d, im, cor, v, top, parita) {
  const x = 190, y = 530, w = 700, h = 820;
  ctx.save(); ctx.shadowColor = 'rgba(25,211,197,.55)'; ctx.shadowBlur = 70; foglia(ctx, x, y, w, h); ctx.restore();
  rr(ctx, x, y, w, h, 44); const bg = ctx.createLinearGradient(0, y, 0, y + h); bg.addColorStop(0, '#16284f'); bg.addColorStop(.55, '#0b1630'); bg.addColorStop(1, '#070d1c'); ctx.fillStyle = bg; ctx.fill();
  ctx.save(); rr(ctx, x, y, w, h, 44); ctx.clip();
  const gl = ctx.createRadialGradient(540, y + 380, 20, 540, y + 380, 400); gl.addColorStop(0, 'rgba(25,211,197,.38)'); gl.addColorStop(1, 'rgba(25,211,197,0)'); ctx.fillStyle = gl; ctx.fillRect(x, y, w, h);
  ctx.fillStyle = 'rgba(255,255,255,.07)'; ctx.beginPath(); ctx.moveTo(x + 40, y); ctx.lineTo(x + 330, y); ctx.lineTo(x + 40 + 140, y + h); ctx.lineTo(x - 150, y + h); ctx.closePath(); ctx.fill();
  if (!parita) {
    ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = 40; ctx.shadowOffsetY = 20; ctx.drawImage(im[0], 540 - 260, y + 112, 520, 520); ctx.restore();
    // punteggio (stile carta da gioco)
    ctx.textAlign = 'left'; ctx.font = fnt(700, 92, OSWALD); ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.fillText(fmt(v.media), x + 36 + 4, y + 112 + 5); const sg = ctx.createLinearGradient(0, y + 62, 0, y + 112); sg.addColorStop(0, '#9bffe9'); sg.addColorStop(1, K.teal); ctx.fillStyle = sg; ctx.fillText(fmt(v.media), x + 36, y + 112);
    ctx.font = fnt(800, 20, INTER); ctx.letterSpacing = '2px'; ctx.fillStyle = K.teal; ctx.fillText(`MEDIA SU ${MAX_TOTALE} PUNTI`, x + 40, y + 142); ctx.letterSpacing = '0px';
    // posizione
    const gg = ctx.createLinearGradient(0, y + 36, 0, y + 150); [[0, '#fff2c6'], [.45, '#f3cf72'], [1, '#c8922f']].forEach(([o, c]) => gg.addColorStop(o, c));
    const bx = x + w - 36 - 70; ctx.textAlign = 'center'; ctx.font = fnt(700, 92, OSWALD); ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.fillText('1°', bx + 3, y + 112 + 4); ctx.fillStyle = gg; ctx.fillText('1°', bx, y + 112);
    ctx.font = fnt(700, 30, OSWALD); ctx.letterSpacing = '8px'; ctx.fillText('POSTO', bx + 4, y + 148); ctx.letterSpacing = '0px';
    const nm = adatta(ctx, v.nome.toUpperCase(), w - 70, 100, 48, 700, OSWALD);
    testo(ctx, nm.testo, 540 + 3, y + 722 + 4, { font: fnt(700, nm.px, OSWALD), fill: 'rgba(0,0,0,.5)' });
    testo(ctx, nm.testo, 540, y + 722, { font: fnt(700, nm.px, OSWALD), fill: K.bianco });
    const fr = adatta(ctx, `La migliore pizza surgelata ${d.tipo.titolo}.`, w - 80, 34, 22, 700, BODONI, 'italic');
    testo(ctx, fr.testo, 540, y + h - 30, { font: fnt(700, fr.px, BODONI, 'italic'), fill: '#f3cf72' });
  } else {
    const m = Math.min(top.length, 3), sz = m === 2 ? 320 : 210, py = m === 2 ? 130 : 180;
    Array.from({ length: m }, (_, k) => [x + (w / m) * (k + .5), k]).forEach(([cx, k]) => {
      ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = 30; ctx.shadowOffsetY = 14; ctx.drawImage(im[k], cx - sz / 2, y + py, sz, sz); ctx.restore();
      const nm = adatta(ctx, top[k].nome.toUpperCase(), sz + 20, 50, 24, 700, OSWALD); testo(ctx, nm.testo, cx, y + 530, { font: fnt(700, nm.px, OSWALD), fill: K.bianco });
      testo(ctx, fmt(top[k].media), cx, y + 610, { font: fnt(700, 70, OSWALD), fill: K.teal });
    });
    if (top.length > 3) testo(ctx, `+ ${top.length - 3} ${top.length - 3 === 1 ? 'altra pizza' : 'altre pizze'} a pari merito`, 540, y + 700, { font: fnt(800, 25, INTER), fill: 'rgba(255,255,255,.7)' });
    rr(ctx, 540 - 250, y + 40, 500, 70, 35); ctx.fillStyle = K.teal; ctx.fill(); testo(ctx, 'PARITÀ AL VERTICE', 540, y + 90, { font: fnt(700, 44, OSWALD), fill: '#041218' });
    testo(ctx, d.giudici.length === 2 ? 'SI DECIDE COL QUARTINO DAL FREEZER' : 'SI DECIDE CON UNA FETTA DAL FREEZER', 540, y + h - 50, { font: fnt(800, 25, INTER), fill: K.teal });
  }
  ctx.restore();
  rr(ctx, x, y, w, h, 44); ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.stroke();
  // corona sul bordo alto
  const ch = 190 * cor.height / cor.width; ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = 24; ctx.shadowOffsetY = 10; ctx.drawImage(cor, 540 - 95, y - ch + 34, 190, ch); ctx.restore();
}
function podio(ctx, r, img, x, y, w, h) {
  const c = r.pos === 3 ? K.bronzo : K.argento, R = 54, cx = x + 34 + R, cy = y + h / 2;
  vetro(ctx, x, y, w, h, 30, { barra: c });
  ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.clip(); ctx.drawImage(img, cx - R, cy - R, R * 2, R * 2); ctx.restore();
  ctx.lineWidth = 5; ctx.strokeStyle = c; ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.stroke();
  const tx = x + 34 + R * 2 + 20, tw = w - (tx - x) - 20;
  ctx.font = fnt(700, 32, OSWALD); ctx.fillStyle = c; ctx.textAlign = 'left'; ctx.fillText(`${r.pos}° POSTO`, tx, y + 56);
  testo(ctx, fmt(r.media), x + w - 26, y + 66, { font: fnt(700, 62, OSWALD), fill: K.teal, align: 'right' });
  const nm = adatta(ctx, r.nome.toUpperCase(), tw, 32, 32, 700, OSWALD); testo(ctx, nm.testo, tx, y + 118, { font: fnt(700, nm.px, OSWALD), fill: K.bianco, align: 'left' });
  if (r.parita) testo(ctx, 'EX AEQUO', tx, y + 150, { font: fnt(800, 18, INTER), fill: 'rgba(255,255,255,.6)', align: 'left' });
}
function tessere(ctx, d, y) {
  const c = d.curiosita, voci = [];
  if (c.distacco) voci.push(['DISTACCO', c.distacco.punti === 0 ? 'Deciso dal gusto' : `${fmt(c.distacco.punti)} ${Math.abs(c.distacco.punti - 1) < 1e-9 ? 'punto' : 'punti'} dal 2°`, K.teal]);
  if (c.generoso) voci.push(['GIUDICE PIÙ GENEROSO', c.generoso.nome, K.teal]);
  if (c.decisivo) voci.push(['CRITERIO DECISIVO', c.decisivo.criteri[0], K.teal]);
  if (c.severo) voci.push(['GIUDICE PIÙ SEVERO', c.severo.nome, K.teal]);
  const w = 474, h = 116, gap = 18;
  voci.forEach(([et, val, col], i) => {
    const x = 60 + (i % 2) * (w + gap), yy = y + Math.floor(i / 2) * (h + gap);
    vetro(ctx, x, yy, w, h, 26, { barra: col });
    ctx.font = fnt(700, 26, OSWALD); ctx.letterSpacing = '1px'; ctx.fillStyle = col; ctx.textAlign = 'left'; ctx.fillText(et, x + 30, yy + 46); ctx.letterSpacing = '0px';
    const vv = adatta(ctx, val.toUpperCase(), w - 48, 30, 30, 700, OSWALD); testo(ctx, vv.testo, x + 30, yy + 92, { font: fnt(700, vv.px, OSWALD), fill: K.bianco, align: 'left' });
  });
}

async function renderPosterC(d) {
  await caricaFont();
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const ctx = cv.getContext('2d');
  const tipo = d.tipo.id, parita = d.spareggio, top = d.classifica.filter((r) => r.pos === 1), v = d.classifica[0];
  const cor = await caricaImg(new URL('../icons/corona.webp', import.meta.url).href);
  const im = parita ? await Promise.all(top.map((r) => pizzaImg(r.i + 1, 400, tipo))) : [await pizzaImg(v.i + 1, 620, tipo)];
  const riga = parita ? d.classifica.slice(top.length, top.length + 2) : d.classifica.slice(1, 3);
  const imP = await Promise.all(riga.map(() => pizzaImg(v.i + 1, 240, tipo)));
  sfondo(ctx); titolo(ctx, d); carta(ctx, d, im, cor, v, top, parita);
  const n = riga.length, WC = n === 1 ? 600 : 474, gap = 24, x0 = 540 - (n * WC + (n - 1) * gap) / 2;
  riga.forEach((r, k) => podio(ctx, r, imP[k], x0 + k * (WC + gap), 1384, WC, 176));
  tessere(ctx, d, 1596);
  texture(ctx, W, H);
  return cv;
}

// Converte lo stato dell'app nei dati del poster (solo valori reali, niente di inventato).
export async function creaImmagine(s, cl) {
  const cu = curiosita(s), t = infoTipo(s.tipo, s.gusto), gi = (w) => nomeGiudice(s, w);
  const d = {
    data: new Date().toLocaleDateString('sv-SE'), giudici: Array.from({ length: s.n }, (_, w) => gi(w)), np: s.np,
    tipo: { id: s.tipo, nome: t.nome, titolo: t.titolo }, spareggio: cl.spareggio,
    classifica: cl.righe.map((r) => ({ pos: r.pos, i: r.i, nome: r.nome, media: r.media, parita: r.parita, perSpareggio: r.perSpareggio })),
    curiosita: {
      distacco: cu.distacco && { punti: cu.distacco.punti }, decisivo: cu.decisivo,
      generoso: cu.giudici && { nome: gi(cu.giudici.generoso) }, severo: cu.giudici && { nome: gi(cu.giudici.severo) },
    },
  };
  const cv = await renderPosterC(d);
  return new Promise((ok, ko) => cv.toBlob((b) => (b ? ok(b) : ko(new Error('PNG non creato'))), 'image/png'));
}
