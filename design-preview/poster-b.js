// Proposta B — "Insegna di pizzeria": pop, saturo, rosso pomodoro + crema + senape + basilico.
// Solo anteprima di design: non fa parte dell'app.
import { caricaFont, caricaImg, pizzaImg, fmt, adatta, testo, fnt, texture, BODONI, OSWALD, INTER } from './poster.js';

const K = { rosso: '#d6301d', rossoChiaro: '#ea5a3a', rossoScuro: '#a01c0e', crema: '#f8eed7', ink: '#1d120c', senape: '#f4b83a', basilico: '#2f6b3a' };
const W = 1080, H = 1920;
const DATA_IT = (iso) => new Date(iso + 'T12:00:00').toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' });
const elenco = (g) => (g.length <= 3 ? g.slice(0, -1).join(', ') + (g.length > 1 ? ' e ' : '') + g.at(-1) : `${g.length} giudici`);

function rrect(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
// testo con ombra "tipografica" rigida (nessuna sfumatura): look da insegna / stampa
function titolo(ctx, t, x, y, px, fill, ombra, off = 6, track = 0) {
  ctx.font = fnt(700, px, OSWALD); ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  const w = [...t].map((c) => ctx.measureText(c).width), tot = w.reduce((a, b) => a + b, 0) + track * (t.length - 1); let cx = x - tot / 2;
  [[ombra, off], [fill, 0]].forEach(([c, o]) => { cx = x - tot / 2; ctx.fillStyle = c; [...t].forEach((ch, i) => { ctx.fillText(ch, cx + o, y + o); cx += w[i] + track; }); });
  return tot;
}
function gingham(ctx, y, h) {      // tovaglia a quadretti rossi
  const s = 36; ctx.save(); ctx.beginPath(); ctx.rect(0, y, W, h); ctx.clip(); ctx.fillStyle = K.crema; ctx.fillRect(0, y, W, h);
  ctx.fillStyle = 'rgba(214,48,29,.62)'; for (let r = 0; r * s < h + s; r++) ctx.fillRect(0, y + r * s, W, s / 2 > 0 && r % 2 === 0 ? s : 0);
  ctx.fillStyle = 'rgba(214,48,29,.62)'; ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = 'rgba(214,48,29,.0)'; ctx.restore();
  ctx.save(); ctx.beginPath(); ctx.rect(0, y, W, h); ctx.clip();
  for (let r = 0; r * s < h + s; r++) for (let c = 0; c * s < W + s; c++) { ctx.fillStyle = (r + c) % 2 ? 'rgba(214,48,29,.28)' : 'rgba(214,48,29,.0)'; ctx.fillRect(c * s, y + r * s, s, s); }
  ctx.fillStyle = 'rgba(214,48,29,.5)'; for (let r = 0; r * s < h + s; r += 2) ctx.fillRect(0, y + r * s, W, s);
  ctx.fillStyle = 'rgba(214,48,29,.5)'; for (let c = 0; c * s < W + s; c += 2) ctx.fillRect(c * s, y, s, h);
  ctx.restore();
  ctx.fillStyle = K.ink; ctx.fillRect(0, y + (y < 100 ? h - 6 : 0), W, 6);
}
function sfondo(ctx, cx, cy) {
  const g = ctx.createRadialGradient(cx, cy, 80, cx, cy, 1100); g.addColorStop(0, K.rossoChiaro); g.addColorStop(.55, K.rosso); g.addColorStop(1, K.rossoScuro);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.save(); ctx.translate(cx, cy); ctx.fillStyle = 'rgba(255,196,150,.14)';        // raggi dello stesso rosso, più chiari
  for (let i = 0; i < 24; i++) { const a = (i / 24) * 6.2832; ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, 1500, a, a + .13); ctx.closePath(); ctx.fill(); }
  ctx.restore();
  // mezzatinta (puntini) agli angoli bassi, come stampa serigrafica
  ctx.save(); ctx.fillStyle = 'rgba(29,18,12,.22)';
  for (let y = 1000; y < 1830; y += 26) for (let x = -10; x < W + 20; x += 26) {
    const dx = Math.min(x, W - x) / 380, dy = (y - 1000) / 830, t = Math.max(0, 1 - dx) * (.35 + dy * .65); if (t < .06) continue;
    ctx.beginPath(); ctx.arc(x + ((y / 26) % 2 ? 13 : 0), y, 1 + t * 6.5, 0, 7); ctx.fill();
  }
  ctx.restore();
}
function stella(ctx, cx, cy, R, n, fill) { ctx.beginPath(); for (let i = 0; i < n * 2; i++) { const a = (i / (n * 2)) * 6.2832 - 1.5708, r = i % 2 ? R * .78 : R; ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); } ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); }
function corona(ctx, cx, y, w) {
  const h = w * .62; ctx.save(); ctx.translate(cx, y); ctx.lineJoin = 'round'; ctx.lineWidth = 9; ctx.strokeStyle = K.ink;
  ctx.beginPath(); ctx.moveTo(-w / 2, 0); ctx.lineTo(-w / 2 - 8, -h * .85); ctx.lineTo(-w * .24, -h * .38); ctx.lineTo(0, -h); ctx.lineTo(w * .24, -h * .38); ctx.lineTo(w / 2 + 8, -h * .85); ctx.lineTo(w / 2, 0); ctx.closePath();
  ctx.fillStyle = K.senape; ctx.fill(); ctx.stroke();
  [[-w / 2 - 8, -h * .85], [0, -h], [w / 2 + 8, -h * .85]].forEach(([x, yy]) => { ctx.beginPath(); ctx.arc(x, yy, 13, 0, 7); ctx.fillStyle = K.crema; ctx.fill(); ctx.stroke(); });
  ctx.fillStyle = K.rosso; ctx.beginPath(); ctx.rect(-w / 2 + 14, -22, w - 28, 22); ctx.fill(); ctx.restore();
}
function adesivo(ctx, cx, cy, R, rot, fill, bordo, fn) {    // pallino adesivo con bordo e ombra rigida
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(rot);
  ctx.fillStyle = 'rgba(29,18,12,.55)'; ctx.beginPath(); ctx.arc(8, 10, R, 0, 7); ctx.fill();
  ctx.fillStyle = bordo; ctx.beginPath(); ctx.arc(0, 0, R, 0, 7); ctx.fill();
  ctx.fillStyle = fill; ctx.beginPath(); ctx.arc(0, 0, R - 12, 0, 7); ctx.fill();
  ctx.setLineDash([3, 11]); ctx.lineCap = 'round'; ctx.lineWidth = 4; ctx.strokeStyle = bordo === K.ink ? K.ink : K.crema; ctx.globalAlpha = .55; ctx.beginPath(); ctx.arc(0, 0, R - 28, 0, 7); ctx.stroke(); ctx.globalAlpha = 1; ctx.setLineDash([]);
  fn(ctx, R); ctx.restore();
}
function piatto(ctx, img, cx, cy, R, D) {
  ctx.fillStyle = 'rgba(29,18,12,.5)'; ctx.beginPath(); ctx.arc(cx + 14, cy + 18, R + 6, 0, 7); ctx.fill();
  ctx.fillStyle = K.ink; ctx.beginPath(); ctx.arc(cx, cy, R + 8, 0, 7); ctx.fill();
  ctx.fillStyle = K.crema; ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(29,18,12,.18)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(cx, cy, R - 22, 0, 7); ctx.stroke();
  ctx.save(); ctx.shadowColor = 'rgba(29,18,12,.45)'; ctx.shadowBlur = 26; ctx.shadowOffsetY = 12; ctx.drawImage(img, cx - D / 2, cy - D / 2, D, D); ctx.restore();
}

function scontrino(ctx, d, y, h) {
  const c = d.curiosita, voci = [];
  if (c.distacco) voci.push(['Distacco', c.distacco.punti === 0 ? 'Deciso dal gusto' : `${fmt(c.distacco.punti)} ${Math.abs(c.distacco.punti - 1) < 1e-9 ? 'punto' : 'punti'} dal 2°`]);
  if (c.decisivo) voci.push(['Criterio decisivo', c.decisivo.criteri[0]]);
  if (c.generoso) voci.push(['Giudice più generoso', c.generoso.nome]);
  if (c.severo) voci.push(['Giudice più severo', c.severo.nome]);
  if (!voci.length) return;
  const x = 70, w = 940, zz = 14;
  ctx.save(); ctx.translate(540, y + h / 2); ctx.rotate(.012); ctx.translate(-540, -(y + h / 2));
  const path = () => { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w, y + h - zz); for (let i = 0; i < w / (zz * 2); i++) { ctx.lineTo(x + w - zz * (2 * i + 1), y + h); ctx.lineTo(x + w - zz * (2 * i + 2), y + h - zz); } ctx.lineTo(x, y + h - zz); ctx.closePath(); };
  ctx.save(); ctx.translate(8, 10); path(); ctx.fillStyle = 'rgba(29,18,12,.5)'; ctx.fill(); ctx.restore();
  path(); ctx.fillStyle = K.crema; ctx.fill();
  ctx.font = fnt(700, 24, OSWALD); ctx.fillStyle = K.ink; ctx.textAlign = 'center'; ctx.letterSpacing = '5px'; ctx.fillText('I NUMERI DELLA SERATA', 540, y + 42); ctx.letterSpacing = '0px';
  ctx.setLineDash([10, 8]); ctx.strokeStyle = K.ink; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(x + 30, y + 58); ctx.lineTo(x + w - 30, y + 58); ctx.stroke(); ctx.setLineDash([]);
  voci.forEach(([et, val], i) => {
    const yy = y + 100 + i * 38;
    ctx.font = fnt(600, 22, INTER); ctx.textAlign = 'left'; ctx.fillStyle = K.ink; const t = et.toUpperCase(); ctx.letterSpacing = '1px'; ctx.fillText(t, x + 34, yy); const we = ctx.measureText(t).width; ctx.letterSpacing = '0px';
    const vv = adatta(ctx, val.toUpperCase(), w - 68 - we - 70, 34, 22, 700, OSWALD); ctx.font = fnt(700, vv.px, OSWALD); const wv = ctx.measureText(vv.testo).width;
    ctx.fillStyle = K.rosso; ctx.textAlign = 'right'; ctx.fillText(vv.testo, x + w - 34, yy + 2);
    ctx.setLineDash([2, 9]); ctx.lineCap = 'round'; ctx.strokeStyle = 'rgba(29,18,12,.55)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x + 34 + we + 14, yy - 6); ctx.lineTo(x + w - 34 - wv - 14, yy - 6); ctx.stroke(); ctx.setLineDash([]);
  });
  ctx.restore();
}
function schedaPodio(ctx, r, img, x, y, w, h, rot) {
  ctx.save(); ctx.translate(x + w / 2, y + h / 2); ctx.rotate(rot); ctx.translate(-w / 2, -h / 2);
  ctx.fillStyle = 'rgba(29,18,12,.55)'; rrect(ctx, 8, 10, w, h, 22); ctx.fill();
  ctx.fillStyle = K.ink; rrect(ctx, 0, 0, w, h, 22); ctx.fill(); ctx.fillStyle = K.crema; rrect(ctx, 6, 6, w - 12, h - 12, 17); ctx.fill();
  const D = 108; ctx.save(); ctx.beginPath(); ctx.arc(24 + D / 2 + 10, h / 2 + 6, D / 2, 0, 7); ctx.clip(); ctx.drawImage(img, 34, h / 2 + 6 - D / 2, D, D); ctx.restore();
  ctx.lineWidth = 5; ctx.strokeStyle = K.ink; ctx.beginPath(); ctx.arc(34 + D / 2, h / 2 + 6, D / 2, 0, 7); ctx.stroke();
  const tx = 34 + D + 22, tw = w - tx - 20;
  const nm = adatta(ctx, r.nome.toUpperCase(), tw, 38, 22, 700, OSWALD); testo(ctx, nm.testo, tx, h / 2 - 8, { font: fnt(700, nm.px, OSWALD), fill: K.ink, align: 'left' });
  ctx.font = fnt(700, 62, OSWALD); ctx.fillStyle = K.rosso; ctx.textAlign = 'left'; ctx.fillText(fmt(r.media), tx, h / 2 + 52); const ws = ctx.measureText(fmt(r.media)).width;
  testo(ctx, r.parita ? 'ex aequo' : '/ 90', tx + ws + 10, h / 2 + 50, { font: fnt(600, 22, INTER), fill: 'rgba(29,18,12,.6)', align: 'left' });
  // medaglietta con la posizione
  ctx.fillStyle = K.ink; ctx.beginPath(); ctx.arc(8, 8, 36, 0, 7); ctx.fill(); ctx.fillStyle = r.pos === 3 ? '#c97b3d' : '#c9cdd1'; ctx.beginPath(); ctx.arc(8, 8, 29, 0, 7); ctx.fill();
  testo(ctx, String(r.pos), 8, 26, { font: fnt(700, 44, OSWALD), fill: K.ink });
  ctx.restore();
}

export async function renderPosterB(d) {
  await caricaFont();
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const ctx = cv.getContext('2d');
  const tipo = d.tipo.id, parita = d.spareggio, top = d.classifica.filter((r) => r.pos === 1);
  const cx = 540, cy = 808, R = 360;
  const im = parita ? await Promise.all(top.map((r) => pizzaImg(r.i + 1, 560, tipo))) : [await pizzaImg(d.classifica[0].i + 1, 650, tipo)];
  const riga = parita ? d.classifica.slice(top.length, top.length + 2) : d.classifica.slice(1, 3);
  const imP = await Promise.all(riga.map((r) => pizzaImg(r.i + 1, 240, tipo)));

  sfondo(ctx, cx, cy);
  gingham(ctx, 0, 112); gingham(ctx, H - 112, 112);

  // titolo
  ctx.save(); ctx.translate(540, 250); ctx.rotate(-.035); ctx.translate(-540, -250);
  titolo(ctx, 'PIZZA SURGELATA', 540, 204, 94, K.crema, K.ink, 7, 5);
  const ch = adatta(ctx, 'CHAMPIONSHIP', 1000, 132, 80, 700, OSWALD); titolo(ctx, 'CHAMPIONSHIP', 540, 332, ch.px, K.senape, K.ink, 8, 4);
  const pill = `${DATA_IT(d.data).toUpperCase()}  ·  ${elenco(d.giudici).toUpperCase()}`;
  ctx.font = fnt(700, 26, INTER); const pp = adatta(ctx, pill, 880, 26, 18, 700, INTER), pw = ctx.measureText(pp.testo).width + 56;
  ctx.fillStyle = K.ink; rrect(ctx, 540 - pw / 2, 350, pw, 46, 23); ctx.fill();
  ctx.font = fnt(700, pp.px, INTER); ctx.fillStyle = K.crema; ctx.textAlign = 'center'; ctx.fillText(pp.testo, 540, 350 + 32);
  ctx.restore();

  const v = d.classifica[0];
  if (!parita) {
    piatto(ctx, im[0], cx, cy, R, 620);
    adesivo(ctx, 176, 640, 104, -.21, K.basilico, K.crema, (c, r) => { testo(c, 'N°', 0, -34, { font: fnt(700, 36, OSWALD), fill: K.crema }); testo(c, '1', 0, 62, { font: fnt(700, 132, OSWALD), fill: K.crema }); });
    ctx.save(); ctx.translate(176, 640); ctx.rotate(-.21); corona(ctx, 0, -92, 150); ctx.restore();
    adesivo(ctx, 888, 1056, 138, .14, K.senape, K.ink, (c, r) => {
      testo(c, 'CAMPIONE', 0, -56, { font: fnt(700, 26, OSWALD), fill: K.ink });
      const sc = adatta(c, fmt(v.media), 196, 104, 60, 700, OSWALD); testo(c, sc.testo, 0, 30 + (104 - sc.px) * .3, { font: fnt(700, sc.px, OSWALD), fill: K.rosso });
      testo(c, 'SU 90 PUNTI', 0, 68, { font: fnt(700, 22, OSWALD), fill: K.ink });
    });
  } else {
    [[300, 0], [780, 1]].forEach(([x, k]) => { piatto(ctx, im[k], x, cy + 10, 240, 410); corona(ctx, x, cy - 215, 170); });
    adesivo(ctx, 540, 1080, 112, .1, K.senape, K.ink, (c) => { testo(c, 'PARITÀ', 0, -2, { font: fnt(700, 40, OSWALD), fill: K.rosso }); testo(c, 'AL VERTICE', 0, 36, { font: fnt(700, 26, OSWALD), fill: K.ink }); });
  }

  // fascia col nome
  ctx.save(); ctx.translate(540, 1240); ctx.rotate(-.028);
  ctx.fillStyle = 'rgba(29,18,12,.5)'; ctx.fillRect(-640, -52, 1360, 138); ctx.fillStyle = K.ink; ctx.fillRect(-640, -60, 1360, 138);
  ctx.fillStyle = K.senape; ctx.fillRect(-640, -60, 1360, 7); ctx.fillRect(-640, 71, 1360, 7);
  const nome = (parita ? top.map((r) => r.nome).join(' & ') : v.nome).toUpperCase(), nn = adatta(ctx, nome, 900, 112, 44, 700, OSWALD);
  titolo(ctx, nn.testo, 0, 38, nn.px, K.crema, K.rosso, 5, 3);
  ctx.restore();
  const frase = parita ? 'Si decide con un quartino dal freezer.' : `La migliore pizza surgelata ${d.tipo.titolo}.`;
  const ff = adatta(ctx, frase, 900, 38, 26, 500, BODONI, 'italic'); testo(ctx, ff.testo, 540, 1356, { font: fnt(500, ff.px, BODONI, 'italic'), fill: K.crema });

  // podio
  const WC = 470, GAP = 28, n = riga.length, x0 = 540 - (n * WC + (n - 1) * GAP) / 2;
  riga.forEach((r, k) => schedaPodio(ctx, r, imP[k], x0 + k * (WC + GAP), 1386, WC, 138, k ? .02 : -.02));

  scontrino(ctx, d, 1556, 244);

  // motto sul bordo basso
  ctx.font = fnt(700, 30, OSWALD); const mw = 400; ctx.fillStyle = K.ink; rrect(ctx, 540 - mw / 2, H - 112 + 28, mw, 56, 28); ctx.fill();
  ctx.letterSpacing = '4px'; testo(ctx, 'IL GUSTO NON MENTE', 540 + 2, H - 112 + 66, { font: fnt(700, 30, OSWALD), fill: K.senape }); ctx.letterSpacing = '0px';
  texture(ctx, W, H);
  return cv;
}
