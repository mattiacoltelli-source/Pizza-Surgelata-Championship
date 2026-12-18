// Proposta C — "Figurina da collezione": notte blu, verde acqua + arancio, la pizza vincitrice come carta da gioco.
// Solo anteprima di design: non fa parte dell'app.
import { caricaFont, caricaImg, pizzaImg, fmt, adatta, testo, fnt, texture, OSWALD, INTER } from './poster.js';

const K = { notte: '#070d1c', blu: '#0f1c3a', teal: '#19d3c5', tealScuro: '#0c8f9a', arancio: '#ff7a1a', bianco: '#ffffff', argento: '#c9d3df', bronzo: '#d9904f' };
const W = 1080, H = 1920;
const DATA_IT = (iso) => new Date(iso + 'T12:00:00').toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' });
const elenco = (g) => (g.length <= 3 ? g.slice(0, -1).join(', ') + (g.length > 1 ? ' e ' : '') + g.at(-1) : `${g.length} giudici`);
const rr = (ctx, x, y, w, h, r) => { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); };

function sfondo(ctx) {
  const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#0b1733'); g.addColorStop(.55, K.notte); g.addColorStop(1, '#0a0f1f'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const glow = (x, y, r, c) => { const q = ctx.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, c); q.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = q; ctx.fillRect(0, 0, W, H); };
  glow(540, 780, 760, 'rgba(25,211,197,.30)'); glow(1020, 1500, 620, 'rgba(255,122,26,.22)'); glow(0, 120, 520, 'rgba(60,110,255,.18)');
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
    ctx.font = fnt(700, 62, OSWALD); ctx.textAlign = 'center'; ctx.letterSpacing = '12px'; ctx.fillStyle = K.bianco; ctx.fillText('PIZZA SURGELATA', 540 + 6, 212); ctx.letterSpacing = '0px';
    const g = ctx.createLinearGradient(100, 0, 980, 0); g.addColorStop(0, K.teal); g.addColorStop(1, '#7affd5');
    const ch = adatta(ctx, 'CHAMPIONSHIP', 940, 152, 80, 700, OSWALD); ctx.font = fnt(700, ch.px, OSWALD); ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.fillText('CHAMPIONSHIP', 546, 344); ctx.fillStyle = g; ctx.fillText('CHAMPIONSHIP', 540, 338);
  }, 540, 280);
  const pill = `${DATA_IT(d.data).toUpperCase()}  ·  ${elenco(d.giudici).toUpperCase()}`; const pp = adatta(ctx, pill, 860, 28, 20, 600, OSWALD);
  ctx.font = fnt(600, pp.px, OSWALD); ctx.letterSpacing = '3px'; const pw = ctx.measureText(pp.testo).width + 64;
  rr(ctx, 540 - pw / 2, 366, pw, 50, 25); ctx.fillStyle = 'rgba(255,255,255,.1)'; ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,.28)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = K.bianco; ctx.textAlign = 'center'; ctx.fillText(pp.testo, 541, 366 + 35); ctx.letterSpacing = '0px';
}
function foglia(ctx, x, y, w, h) {    // bordo "foil" della carta
  const g = ctx.createLinearGradient(x, y, x + w, y + h); [[0, K.teal], [.35, '#9bffe9'], [.55, K.arancio], [.8, K.teal], [1, '#2a7cff']].forEach(([o, c]) => g.addColorStop(o, c));
  rr(ctx, x - 9, y - 9, w + 18, h + 18, 52); ctx.fillStyle = g; ctx.fill();
}

function medaglia(ctx, cx, cy, R) {   // medaglia d'oro con nastro: il "1°" del vincitore
  const oro = (y0, y1) => { const g = ctx.createLinearGradient(cx - R, y0, cx + R, y1); [[0, '#fff6d2'], [.25, '#f6d77f'], [.5, '#c8922f'], [.72, '#f0c766'], [1, '#8a5a14']].forEach(([o, c]) => g.addColorStop(o, c)); return g; };
  // nastro (due code dietro la medaglia)
  ctx.save(); ctx.translate(cx, cy);
  [[-1, -.16], [1, .16]].forEach(([s, rot]) => {
    ctx.save(); ctx.rotate(rot); ctx.beginPath(); ctx.moveTo(s * R * .12, R * .5); ctx.lineTo(s * R * .12 + s * R * .62, R * .5); ctx.lineTo(s * R * .12 + s * R * .62, R * 1.72); ctx.lineTo(s * R * .12 + s * R * .31, R * 1.5); ctx.lineTo(s * R * .12, R * 1.72); ctx.closePath();
    const g = ctx.createLinearGradient(0, R * .5, 0, R * 1.7); g.addColorStop(0, '#19d3c5'); g.addColorStop(1, '#0c8f9a'); ctx.fillStyle = g; ctx.shadowColor = 'rgba(0,0,0,.5)'; ctx.shadowBlur = 14; ctx.shadowOffsetY = 6; ctx.fill(); ctx.shadowColor = 'transparent';
    ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.stroke(); ctx.restore();
  });
  ctx.restore();
  // bordo dentellato
  ctx.save(); ctx.shadowColor = 'rgba(255,200,90,.6)'; ctx.shadowBlur = 30; ctx.beginPath();
  const N = 28; for (let i = 0; i < N * 2; i++) { const a = (i / (N * 2)) * 6.2832, r = i % 2 ? R * .93 : R; ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); } ctx.closePath(); ctx.fillStyle = oro(cy - R, cy + R); ctx.fill(); ctx.restore();
  ctx.lineWidth = 2; ctx.strokeStyle = '#6e4a14'; ctx.stroke();
  // anelli e disco interno
  ctx.beginPath(); ctx.arc(cx, cy, R * .8, 0, 7); ctx.lineWidth = R * .05; ctx.strokeStyle = '#7a5115'; ctx.stroke();
  ctx.beginPath(); ctx.arc(cx, cy, R * .74, 0, 7); const gi = ctx.createLinearGradient(cx - R * .6, cy - R * .6, cx + R * .6, cy + R * .6); [[0, '#ffe9a3'], [.5, '#e3b04a'], [1, '#b17a22']].forEach(([o, c]) => gi.addColorStop(o, c)); ctx.fillStyle = gi; ctx.fill();
  ctx.beginPath(); ctx.arc(cx, cy, R * .66, 0, 7); ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,248,215,.8)'; ctx.stroke();
  // tre stelline e numero
  [[-.3, -.5, .1], [0, -.58, .13], [.3, -.5, .1]].forEach(([dx, dy, s]) => { ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = -1.5708 + i * .6283, r = (i % 2 ? .45 : 1) * R * s; ctx.lineTo(cx + dx * R + Math.cos(a) * r, cy + dy * R + Math.sin(a) * r); } ctx.closePath(); ctx.fillStyle = '#6e4a14'; ctx.fill(); });
  ctx.font = fnt(700, R * .98, OSWALD); ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(255,240,190,.7)'; ctx.fillText('1°', cx + 2, cy + R * .4 + 2); ctx.fillStyle = '#4a2c05'; ctx.fillText('1°', cx, cy + R * .4);
}
function carta(ctx, d, im, cor, v, top, parita) {
  const x = 190, y = 520, w = 700, h = 780;
  ctx.save(); ctx.shadowColor = 'rgba(25,211,197,.55)'; ctx.shadowBlur = 70; foglia(ctx, x, y, w, h); ctx.restore();
  rr(ctx, x, y, w, h, 44); const bg = ctx.createLinearGradient(0, y, 0, y + h); bg.addColorStop(0, '#16284f'); bg.addColorStop(.55, '#0b1630'); bg.addColorStop(1, '#070d1c'); ctx.fillStyle = bg; ctx.fill();
  ctx.save(); rr(ctx, x, y, w, h, 44); ctx.clip();
  const gl = ctx.createRadialGradient(540, y + 380, 20, 540, y + 380, 400); gl.addColorStop(0, 'rgba(25,211,197,.38)'); gl.addColorStop(1, 'rgba(25,211,197,0)'); ctx.fillStyle = gl; ctx.fillRect(x, y, w, h);
  ctx.fillStyle = 'rgba(255,255,255,.07)'; ctx.beginPath(); ctx.moveTo(x + 40, y); ctx.lineTo(x + 330, y); ctx.lineTo(x + 40 + 140, y + h); ctx.lineTo(x - 150, y + h); ctx.closePath(); ctx.fill();
  if (!parita) {
    ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = 40; ctx.shadowOffsetY = 20; ctx.drawImage(im[0], 540 - 250, y + 118, 500, 500); ctx.restore();
    // punteggio (stile carta da gioco)
    ctx.textAlign = 'left'; ctx.font = fnt(700, 92, OSWALD); ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.fillText(fmt(v.media), x + 36 + 4, y + 112 + 5); const sg = ctx.createLinearGradient(0, y + 40, 0, y + 112); sg.addColorStop(0, '#9bffe9'); sg.addColorStop(1, K.teal); ctx.fillStyle = sg; ctx.fillText(fmt(v.media), x + 36, y + 112);
    ctx.font = fnt(800, 20, INTER); ctx.letterSpacing = '2px'; ctx.fillStyle = K.teal; ctx.fillText('SU 90 PUNTI', x + 40, y + 142); ctx.letterSpacing = '0px';
    // posizione
    medaglia(ctx, x + w - 36 - 84, y + 122, 84);
    const nm = adatta(ctx, v.nome.toUpperCase(), w - 70, 100, 48, 700, OSWALD);
    testo(ctx, nm.testo, 540 + 3, y + 700 + 4, { font: fnt(700, nm.px, OSWALD), fill: 'rgba(0,0,0,.5)' });
    testo(ctx, nm.testo, 540, y + 700, { font: fnt(700, nm.px, OSWALD), fill: K.bianco });
    const fr = adatta(ctx, `La migliore pizza surgelata ${d.tipo.titolo}`, w - 80, 30, 20, 800, INTER);
    testo(ctx, fr.testo, 540, y + h - 32, { font: fnt(800, fr.px, INTER), fill: K.teal });
  } else {
    [[365, 0], [715, 1]].forEach(([cx, k]) => {
      ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = 30; ctx.shadowOffsetY = 14; ctx.drawImage(im[k], cx - 160, y + 130, 320, 320); ctx.restore();
      const nm = adatta(ctx, top[k].nome.toUpperCase(), 320, 50, 30, 700, OSWALD); testo(ctx, nm.testo, cx, y + 530, { font: fnt(700, nm.px, OSWALD), fill: K.bianco });
      testo(ctx, fmt(top[k].media), cx, y + 610, { font: fnt(700, 70, OSWALD), fill: K.teal });
    });
    rr(ctx, 540 - 250, y + 40, 500, 70, 35); ctx.fillStyle = K.arancio; ctx.fill(); testo(ctx, 'PARITÀ AL VERTICE', 540, y + 90, { font: fnt(700, 44, OSWALD), fill: '#1a0d00' });
    testo(ctx, 'SI DECIDE COL QUARTINO DAL FREEZER', 540, y + h - 50, { font: fnt(800, 25, INTER), fill: K.teal });
  }
  ctx.restore();
  rr(ctx, x, y, w, h, 44); ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.stroke();
  // corona sul bordo alto
  const ch = 210 * cor.height / cor.width; ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = 24; ctx.shadowOffsetY = 10; ctx.drawImage(cor, 540 - 105, y - ch + 34, 210, ch); ctx.restore();
}
function podio(ctx, r, img, x, y, w, h) {
  const c = r.pos === 3 ? K.bronzo : K.argento;
  vetro(ctx, x, y, w, h, 28, { barra: c });
  ctx.save(); ctx.beginPath(); ctx.arc(x + 34 + 56, y + h / 2, 56, 0, 7); ctx.clip(); ctx.drawImage(img, x + 34, y + h / 2 - 56, 112, 112); ctx.restore();
  ctx.lineWidth = 4; ctx.strokeStyle = c; ctx.beginPath(); ctx.arc(x + 34 + 56, y + h / 2, 56, 0, 7); ctx.stroke();
  const tx = x + 170, tw = w - 170 - 24;
  ctx.font = fnt(700, 28, OSWALD); ctx.fillStyle = c; ctx.textAlign = 'left'; ctx.fillText(`${r.pos}° POSTO`, tx, y + 48);
  testo(ctx, fmt(r.media), x + w - 24, y + 56, { font: fnt(700, 54, OSWALD), fill: K.teal, align: 'right' });
  const nm = adatta(ctx, r.nome.toUpperCase(), tw, 40, 24, 700, OSWALD); testo(ctx, nm.testo, tx, y + 100, { font: fnt(700, nm.px, OSWALD), fill: K.bianco, align: 'left' });
  if (r.parita) testo(ctx, 'EX AEQUO', tx, y + 126, { font: fnt(800, 18, INTER), fill: 'rgba(255,255,255,.6)', align: 'left' });
}
function tessere(ctx, d, y) {
  const c = d.curiosita, voci = [];
  if (c.distacco) voci.push(['DISTACCO', c.distacco.punti === 0 ? 'Deciso dal gusto' : `${fmt(c.distacco.punti)} ${Math.abs(c.distacco.punti - 1) < 1e-9 ? 'punto' : 'punti'} dal 2°`, K.teal]);
  if (c.decisivo) voci.push(['CRITERIO DECISIVO', c.decisivo.criteri[0], K.teal]);
  if (c.generoso) voci.push(['GIUDICE PIÙ GENEROSO', c.generoso.nome, K.teal]);
  if (c.severo) voci.push(['GIUDICE PIÙ SEVERO', c.severo.nome, K.teal]);
  const w = 474, h = 122, gap = 22;
  voci.forEach(([et, val, col], i) => {
    const x = 60 + (i % 2) * (w + gap), yy = y + Math.floor(i / 2) * (h + gap);
    vetro(ctx, x, yy, w, h, 26, { barra: col });
    ctx.font = fnt(800, 22, INTER); ctx.letterSpacing = '2px'; ctx.fillStyle = col; ctx.textAlign = 'left'; ctx.fillText(et, x + 34, yy + 44); ctx.letterSpacing = '0px';
    const vv = adatta(ctx, val.toUpperCase(), w - 64, 50, 28, 700, OSWALD); testo(ctx, vv.testo, x + 34, yy + 102, { font: fnt(700, vv.px, OSWALD), fill: K.bianco, align: 'left' });
  });
}

export async function renderPosterC(d) {
  await caricaFont();
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const ctx = cv.getContext('2d');
  const tipo = d.tipo.id, parita = d.spareggio, top = d.classifica.filter((r) => r.pos === 1), v = d.classifica[0];
  const cor = await caricaImg(new URL('./assets/corona.png', import.meta.url).href);
  const im = parita ? await Promise.all(top.map((r) => pizzaImg(r.i + 1, 400, tipo))) : [await pizzaImg(v.i + 1, 620, tipo)];
  const riga = parita ? d.classifica.slice(top.length, top.length + 2) : d.classifica.slice(1, 3);
  const imP = await Promise.all(riga.map((r) => pizzaImg(r.i + 1, 240, tipo)));
  sfondo(ctx); titolo(ctx, d); carta(ctx, d, im, cor, v, top, parita);
  const n = riga.length, WC = n === 1 ? 600 : 474, gap = 24, x0 = 540 - (n * WC + (n - 1) * gap) / 2;
  riga.forEach((r, k) => podio(ctx, r, imP[k], x0 + k * (WC + gap), 1336, WC, 140));
  tessere(ctx, d, 1500);
  ctx.font = fnt(700, 28, OSWALD); ctx.letterSpacing = '8px'; ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.textAlign = 'center'; ctx.fillText('IL GUSTO NON MENTE', 544, 1862); ctx.letterSpacing = '0px';
  texture(ctx, W, H);
  return cv;
}
