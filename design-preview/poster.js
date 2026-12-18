// PIZZA SURGELATA CHAMPIONSHIP: locandina ufficiale dei risultati (anteprima di design, isolata dall'app).
// renderPoster(dati, 'feed' | 'story' | 'hires') -> canvas PNG-ready. Nessuna dipendenza, solo canvas.

const C = {
  espresso: '#150d09', espresso2: '#241810', crema: '#f3e7c9', avorio: '#fff7e2', oro: '#d9a441', oroChiaro: '#f1d089', cacio: '#b9792b', pomodoro: '#c8361f',
};
const METALLI = {
  oro: ['#fff2c6', '#ecc467', '#b9822a', '#f2d48d', '#946419'],
  argento: ['#ffffff', '#d9d5cc', '#8d897f', '#e9e5da', '#6c685f'],
  bronzo: ['#f8d6b3', '#cc8c57', '#8a5330', '#dba576', '#5c3519'],
};
export const FORMATI = {
  feed:  { chiave: 'feed',  nome: 'Instagram Feed 4:5',   w: 1080, h: 1350, k: 1 },
  story: { chiave: 'story', nome: 'Instagram Stories 9:16', w: 1080, h: 1920, k: 1 },
  hires: { chiave: 'hires', nome: 'Alta risoluzione 2160×2700', w: 1080, h: 1350, k: 2 },
};
const BODONI = '"Bodoni Moda", "Didot", "Bodoni 72", Georgia, serif', OSWALD = 'Oswald, "Arial Narrow", Impact, sans-serif', INTER = 'Inter, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
const fnt = (peso, px, fam, stile = '') => `${stile ? stile + ' ' : ''}${peso} ${px}px ${fam}`;

/* ---------- font (incorporati: la resa non dipende dal dispositivo) ---------- */
let fontPronti;
export function caricaFont() {
  if (fontPronti) return fontPronti;
  const u = (f) => `url(${new URL('./fonts/' + f, import.meta.url)})`;
  const defs = [
    ['Bodoni Moda', 'bodoni-moda.woff2', { weight: '400 900', style: 'normal' }],
    ['Bodoni Moda', 'bodoni-moda-italic.woff2', { weight: '400 900', style: 'italic' }],
    ['Oswald', 'oswald.woff2', { weight: '200 700' }],
    ['Inter', 'inter.woff2', { weight: '100 900' }],
  ];
  fontPronti = Promise.all(defs.map(async ([nome, file, d]) => { const f = new FontFace(nome, u(file), d); await f.load(); document.fonts.add(f); })).then(() => document.fonts.ready);
  return fontPronti;
}
const caricaImg = (src) => new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ko(new Error('immagine ' + src)); i.src = src; });
const svgImg = (svg) => caricaImg('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ')));
const FOTO = { prosciutto: 'prosciutto', funghi: 'funghi', salame: 'salame', margherita: 'margherita', custom: 'margherita' };
const pizzaImg = async (n, px, tipo) => { // foto reale della pizza (stesse immagini dell'app), ruotata come nell'app
  const im = await caricaImg(`../icons/pizze/${FOTO[tipo] || 'margherita'}.webp`), c = document.createElement('canvas');
  c.width = c.height = Math.round(px); const x = c.getContext('2d');
  x.translate(c.width / 2, c.height / 2); x.rotate(((n * 67) % 360) * Math.PI / 180); x.drawImage(im, -c.width / 2, -c.height / 2, c.width, c.height);
  return c;
};

/* ---------- primitive grafiche ---------- */
function metallo(ctx, tipo, y0, y1) {
  const g = ctx.createLinearGradient(0, y0, 0, y1), st = METALLI[tipo];
  st.forEach((c, i) => g.addColorStop(i / (st.length - 1), c));
  return g;
}
// testo con spaziatura tra le lettere (il letterSpacing del canvas non è ovunque disponibile)
function tracciato(ctx, testo, cx, y, { font, fill, track = 0, align = 'center' }) {
  ctx.font = font; ctx.fillStyle = fill; ctx.textBaseline = 'alphabetic';
  const w = [...testo].map((ch) => ctx.measureText(ch).width), tot = w.reduce((a, b) => a + b, 0) + track * (testo.length - 1);
  let x = align === 'center' ? cx - tot / 2 : align === 'right' ? cx - tot : cx;
  ctx.textAlign = 'left';
  [...testo].forEach((ch, i) => { ctx.fillText(ch, x, y); x += w[i] + track; });
  return tot;
}
function adatta(ctx, testo, maxW, px, min, peso, fam, stile = '') {
  let s = px;
  for (; s > min; s -= 2) { ctx.font = fnt(peso, s, fam, stile); if (ctx.measureText(testo).width <= maxW) return { testo, px: s }; }
  ctx.font = fnt(peso, min, fam, stile);
  let t = testo; while (ctx.measureText(t + '…').width > maxW && t.length > 1) t = t.slice(0, -1);
  return { testo: t === testo ? t : t.trimEnd() + '…', px: min };
}
const testo = (ctx, t, x, y, { font, fill, align = 'center' }) => { ctx.font = font; ctx.fillStyle = fill; ctx.textAlign = align; ctx.textBaseline = 'alphabetic'; ctx.fillText(t, x, y); };
function righe(ctx, t, maxW) {
  const out = []; let r = '';
  for (const p of t.split(' ')) { const prova = r ? r + ' ' + p : p; if (ctx.measureText(prova).width > maxW && r) { out.push(r); r = p; } else r = prova; }
  if (r) out.push(r); return out;
}
const fmt = (n) => String(Math.round(n * 100) / 100).replace('.', ',');
const pt = (n) => `${fmt(n)} ${Math.abs(n - 1) < 1e-9 ? 'punto' : 'punti'}`;

// cornice da biglietto d'epoca: angoli concavi
function cornice(ctx, x, y, w, h, n) {
  ctx.beginPath();
  ctx.moveTo(x + n, y); ctx.lineTo(x + w - n, y); ctx.arc(x + w, y, n, Math.PI, Math.PI / 2, true);
  ctx.lineTo(x + w, y + h - n); ctx.arc(x + w, y + h, n, -Math.PI / 2, -Math.PI, true);
  ctx.lineTo(x + n, y + h); ctx.arc(x, y + h, n, 0, -Math.PI / 2, true);
  ctx.lineTo(x, y + n); ctx.arc(x, y, n, Math.PI / 2, 0, true); ctx.closePath();
}
function rrect(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
function rombo(ctx, cx, cy, r, fill) { ctx.beginPath(); ctx.moveTo(cx, cy - r); ctx.lineTo(cx + r, cy); ctx.lineTo(cx, cy + r); ctx.lineTo(cx - r, cy); ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); }
function filetto(ctx, cx, y, larg, col = C.oro) {
  ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.globalAlpha = .85;
  ctx.beginPath(); ctx.moveTo(cx - larg / 2, y); ctx.lineTo(cx - 16, y); ctx.moveTo(cx + 16, y); ctx.lineTo(cx + larg / 2, y); ctx.stroke(); ctx.globalAlpha = 1;
  rombo(ctx, cx, y, 6, col);
}
function corona(ctx, cx, y, w) {   // y = bordo superiore
  const h = w * .62, x = cx - w / 2, P = (a, b) => [x + a * w, y + b * h];
  const pts = [[0, 1], [0, .36], [.125, .7], [.25, .2], [.375, .7], [.5, 0], [.625, .7], [.75, .2], [.875, .7], [1, .36], [1, 1]];
  ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.55)'; ctx.shadowBlur = w * .08; ctx.shadowOffsetY = w * .03;
  ctx.beginPath(); pts.forEach(([a, b], i) => { const [px, py] = P(a, b); i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }); ctx.closePath();
  ctx.fillStyle = metallo(ctx, 'oro', y, y + h); ctx.fill(); ctx.restore();
  ctx.lineWidth = 2.5; ctx.strokeStyle = '#6e4a14'; ctx.stroke();
  const [bx, by] = P(0, .8); ctx.fillStyle = '#7a5216'; ctx.fillRect(bx, by, w, h * .035);
  [[.25, .2], [.5, 0], [.75, .2], [0, .36], [1, .36]].forEach(([a, b]) => { const [px, py] = P(a, b); ctx.beginPath(); ctx.arc(px, py - w * .02, w * .032, 0, 7); ctx.fillStyle = metallo(ctx, 'oro', py - 20, py + 20); ctx.fill(); ctx.stroke(); });
  [.2, .5, .8].forEach((a, i) => { const [px, py] = P(a, .9); ctx.beginPath(); ctx.arc(px, py, w * .03, 0, 7); ctx.fillStyle = i === 1 ? C.pomodoro : '#3a7a42'; ctx.fill(); ctx.lineWidth = 1.5; ctx.stroke(); });
}
function sigillo(ctx, cx, cy, R, anno) {    // medaglia dentellata "Campione"
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(-.2);
  ctx.shadowColor = 'rgba(0,0,0,.55)'; ctx.shadowBlur = R * .3; ctx.shadowOffsetY = R * .1;
  ctx.beginPath(); const N = 32; for (let i = 0; i < N * 2; i++) { const a = (i / (N * 2)) * 6.2832, r = i % 2 ? R * .93 : R; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); } ctx.closePath();
  ctx.fillStyle = metallo(ctx, 'oro', -R, R); ctx.fill(); ctx.shadowColor = 'transparent';
  ctx.lineWidth = 2; ctx.strokeStyle = '#6e4a14'; ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 0, R * .8, 0, 7); ctx.strokeStyle = 'rgba(80,50,10,.8)'; ctx.lineWidth = R * .03; ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 0, R * .73, 0, 7); ctx.fillStyle = C.pomodoro; ctx.fill();
  ctx.beginPath(); ctx.arc(0, 0, R * .73, 0, 7); ctx.strokeStyle = 'rgba(255,230,170,.55)'; ctx.lineWidth = R * .025; ctx.stroke();
  // stella
  ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = -1.5708 + i * .6283, r = i % 2 ? R * .1 : R * .22; ctx.lineTo(Math.cos(a) * r, -R * .27 + Math.sin(a) * r); } ctx.closePath(); ctx.fillStyle = C.oroChiaro; ctx.fill();
  tracciato(ctx, 'CAMPIONE', 0, R * .2, { font: fnt(700, R * .22, OSWALD), fill: C.avorio, track: R * .03 });
  tracciato(ctx, String(anno), 0, R * .5, { font: fnt(500, R * .2, OSWALD), fill: C.oroChiaro, track: R * .05 });
  ctx.restore();
}
function pizzaZero(ctx, img, cx, cy, D, anello = 'oro') {   // la pizza fa da "0"
  ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = D * .1; ctx.shadowOffsetY = D * .04;
  ctx.beginPath(); ctx.arc(cx, cy, D / 2 + D * .035, 0, 7); ctx.fillStyle = metallo(ctx, anello, cy - D / 2, cy + D / 2); ctx.fill(); ctx.restore();
  ctx.beginPath(); ctx.arc(cx, cy, D / 2 + D * .008, 0, 7); ctx.fillStyle = C.espresso; ctx.fill();
  ctx.drawImage(img, cx - D / 2, cy - D / 2, D, D);
}
function cifra(ctx, ch, x, base, px, metal, { ombra = true } = {}) {   // numerale metallico (Bodoni)
  ctx.font = fnt(800, px, BODONI, 'italic'); ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  const cap = px * .75;
  if (ombra) { ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.fillText(ch, x + px * .02, base + px * .03); }
  ctx.fillStyle = metallo(ctx, metal, base - cap, base); ctx.fillText(ch, x, base);
  ctx.lineWidth = Math.max(1, px * .006); ctx.strokeStyle = 'rgba(255,240,200,.5)'; ctx.strokeText(ch, x, base);
  return ctx.measureText(ch).width;
}

/* ---------- sfondo: espresso, luce calda, raggi, grana ---------- */
let grana;
function texture(ctx, w, h) {
  if (!grana) {
    const t = document.createElement('canvas'); t.width = t.height = 256; const g = t.getContext('2d'), d = g.createImageData(256, 256); let s = 7;
    for (let i = 0; i < d.data.length; i += 4) { s = (s * 16807) % 2147483647; const v = (s % 255); d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 26; }
    g.putImageData(d, 0, 0); grana = t;
  }
  ctx.save(); ctx.globalCompositeOperation = 'overlay'; ctx.fillStyle = ctx.createPattern(grana, 'repeat'); ctx.fillRect(0, 0, w, h); ctx.restore();
}
function sfondo(ctx, W, H, cy, forte) {
  ctx.fillStyle = C.espresso; ctx.fillRect(0, 0, W, H);
  const g = ctx.createRadialGradient(W / 2, cy, 40, W / 2, cy, W * .85); g.addColorStop(0, forte ? '#6a3f1a' : '#4a2c15'); g.addColorStop(.45, '#2a1a0f'); g.addColorStop(1, C.espresso);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // raggi da locandina sportiva, dissolti verso i bordi
  const r = document.createElement('canvas'); r.width = W; r.height = H; const q = r.getContext('2d');
  q.translate(W / 2, cy); q.fillStyle = '#f1d089';
  for (let i = 0; i < 28; i++) { const a = (i / 28) * 6.2832; q.beginPath(); q.moveTo(0, 0); q.arc(0, 0, W * 1.4, a, a + .1); q.closePath(); q.fill(); }
  q.setTransform(1, 0, 0, 1, 0, 0); q.globalCompositeOperation = 'destination-in';
  const m = q.createRadialGradient(W / 2, cy, W * .12, W / 2, cy, W * .72); m.addColorStop(0, 'rgba(0,0,0,.9)'); m.addColorStop(1, 'rgba(0,0,0,0)'); q.fillStyle = m; q.fillRect(0, 0, W, H);
  ctx.globalAlpha = forte ? .13 : .075; ctx.drawImage(r, 0, 0); ctx.globalAlpha = 1;
  const v = ctx.createRadialGradient(W / 2, H / 2, H * .35, W / 2, H / 2, H * .75); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.5)'); ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
}

/* ---------- polvere d'oro: scintille deterministiche attorno alla protagonista ---------- */
function polvere(ctx, cx, cy, R, n = 70) {
  let s = 12345; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  ctx.save();
  for (let i = 0; i < n; i++) {
    const a = rnd() * 6.2832, d = R * (.62 + rnd() * .95), x = cx + Math.cos(a) * d * 1.05, y = cy + Math.sin(a) * d * .9, big = rnd() > .82, r = big ? 5 + rnd() * 6 : 1.2 + rnd() * 2.4;
    ctx.globalAlpha = (big ? .9 : .35 + rnd() * .45) * Math.max(0, 1 - (d - R * .6) / (R * 1.1));
    ctx.fillStyle = rnd() > .3 ? '#ffe3a0' : '#fff6dc';
    if (big) { ctx.beginPath(); for (let k = 0; k < 8; k++) { const aa = k * .7854, rr = k % 2 ? r * .22 : r * 1.9; ctx.lineTo(x + Math.cos(aa) * rr, y + Math.sin(aa) * rr); } ctx.closePath(); ctx.fill(); }
    else { ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); }
  }
  ctx.restore();
}
function cornici(ctx, W, H) {
  ctx.lineWidth = 3; ctx.strokeStyle = metallo(ctx, 'oro', 0, H); cornice(ctx, 34, 34, W - 68, H - 68, 30); ctx.stroke();
  ctx.lineWidth = 1.2; ctx.globalAlpha = .7; ctx.strokeStyle = C.oro; cornice(ctx, 50, 50, W - 100, H - 100, 18); ctx.stroke(); ctx.globalAlpha = 1;
  [[34, 34], [W - 34, 34], [W - 34, H - 34], [34, H - 34]].forEach(([x, y]) => rombo(ctx, x, y, 7, C.oro));
}

/* ---------- blocchi ---------- */
const DATA_IT = (iso) => new Date(iso + 'T12:00:00').toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' });
const elenco = (g) => (g.length <= 3 ? g.slice(0, -1).join(', ') + (g.length > 1 ? ' e ' : '') + g.at(-1) : `${g.length} giudici`);

function intestazione(ctx, d, im, o) {
  const cx = 540;
  // emblema: l'icona dell'app dentro un anello d'oro
  const E = o.emblema; ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.5)'; ctx.shadowBlur = 18;
  ctx.beginPath(); ctx.arc(cx, o.yEmblema, E / 2 + 5, 0, 7); ctx.fillStyle = metallo(ctx, 'oro', o.yEmblema - E / 2, o.yEmblema + E / 2); ctx.fill(); ctx.restore();
  ctx.save(); ctx.beginPath(); ctx.arc(cx, o.yEmblema, E / 2, 0, 7); ctx.clip(); ctx.drawImage(im.emblema, cx - E / 2, o.yEmblema - E / 2, E, E); ctx.restore();
  tracciato(ctx, 'PIZZA SURGELATA', cx, o.yTitolo, { font: fnt(700, o.pxTitolo, OSWALD), fill: C.crema, track: o.pxTitolo * .22 });
  const ch = adatta(ctx, 'Championship', 900, o.pxChamp, 60, 800, BODONI, 'italic');
  ctx.font = fnt(800, ch.px, BODONI, 'italic'); ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.fillText('Championship', cx + 2, o.yChamp + 3);
  ctx.fillStyle = metallo(ctx, 'oro', o.yChamp - ch.px * .7, o.yChamp + ch.px * .15); ctx.fillText('Championship', cx, o.yChamp);
  const riga = `${DATA_IT(d.data)}  ·  ${elenco(d.giudici)}`;
  const rr = adatta(ctx, riga, 900, o.pxData, 24, 500, INTER);
  testo(ctx, rr.testo, cx, o.yData, { font: fnt(500, rr.px, INTER), fill: 'rgba(243,231,201,.78)' });
}

function eroe(ctx, d, im, o) {
  const v = d.classifica[0], cx = 540, D = o.D, cy = o.yPizza + D / 2;
  // alone caldo dietro la protagonista
  const g = ctx.createRadialGradient(cx, cy, D * .2, cx, cy, D * 1.25); g.addColorStop(0, `rgba(255,196,90,${o.luce ? .42 : .30})`); g.addColorStop(1, 'rgba(255,196,90,0)'); ctx.fillStyle = g; ctx.fillRect(0, cy - D * 1.3, 1080, D * 2.6);
  // la cifra "1" accanto alla pizza (che fa da zero)
  const px = D * 1.33; ctx.font = fnt(800, px, BODONI, 'italic'); const w1 = ctx.measureText('1').width, gap = D * .06, tot = D + gap + w1, x0 = cx - tot / 2;
  const pcx = x0 + D / 2; pizzaZero(ctx, im.vincitrice, pcx, cy, D);
  cifra(ctx, '1', x0 + D + gap, cy + D / 2, px, 'oro');
  corona(ctx, pcx, o.yPizza - D * .2, D * .42);
  sigillo(ctx, pcx - D * .36, cy + D * .42, D * .22, new Date(d.data + 'T12:00:00').getFullYear());
  // nome della pizza
  const nm = adatta(ctx, v.nome, 940, o.pxNome, 52, 800, BODONI, 'italic');
  ctx.font = fnt(800, nm.px, BODONI, 'italic'); ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillText(nm.testo, cx + 2, o.yNome + 3); ctx.fillStyle = C.avorio; ctx.fillText(nm.testo, cx, o.yNome);
  filetto(ctx, cx, o.yFiletto, 560);
  // punteggio
  ctx.font = fnt(700, o.pxPunti, OSWALD); const ws = ctx.measureText(fmt(v.media)).width; ctx.font = fnt(500, o.pxPunti * .45, OSWALD); const w9 = ctx.measureText(' / 90').width;
  const sx = cx - (ws + w9) / 2; ctx.textAlign = 'left'; ctx.font = fnt(700, o.pxPunti, OSWALD); ctx.fillStyle = metallo(ctx, 'oro', o.yPunti - o.pxPunti * .75, o.yPunti); ctx.fillText(fmt(v.media), sx, o.yPunti);
  ctx.font = fnt(500, o.pxPunti * .45, OSWALD); ctx.fillStyle = 'rgba(243,231,201,.7)'; ctx.fillText(' / 90', sx + ws, o.yPunti);
  if (o.frase) {
    const f = `La migliore pizza surgelata ${d.tipo.titolo}.`; const ff = adatta(ctx, f, 900, o.pxFrase, 28, 500, BODONI, 'italic');
    testo(ctx, ff.testo, cx, o.yFrase, { font: fnt(500, ff.px, BODONI, 'italic'), fill: 'rgba(243,231,201,.85)' });
  }
}

function paritaVertice(ctx, d, im, o) {
  const cx = 540, top = d.classifica.filter((r) => r.pos === 1), D = Math.min(o.D * 1.12, 940 / top.length - 60);
  const sp = D + 56, x0 = cx - (top.length - 1) * sp / 2, cy = o.yPizza + o.D / 2 + 64;
  const g = ctx.createRadialGradient(cx, cy, D * .2, cx, cy, D * 1.7); g.addColorStop(0, 'rgba(255,196,90,.28)'); g.addColorStop(1, 'rgba(255,196,90,0)'); ctx.fillStyle = g; ctx.fillRect(0, cy - D * 1.8, 1080, D * 3.6);
  top.forEach((r, i) => {
    const x = x0 + i * sp; pizzaZero(ctx, im.alto[i], x, cy, D); corona(ctx, x, cy - D / 2 - D * .17, D * .36);
    const nm = adatta(ctx, r.nome, sp - 24, o.pxNome * .56, 30, 800, BODONI, 'italic');
    ctx.font = fnt(800, nm.px, BODONI, 'italic'); ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillText(nm.testo, x + 2, cy + D / 2 + 76 + 2); ctx.fillStyle = C.avorio; ctx.fillText(nm.testo, x, cy + D / 2 + 76);
    ctx.font = fnt(700, o.pxPunti * .85, OSWALD); ctx.fillStyle = metallo(ctx, 'oro', cy + D / 2 + 90, cy + D / 2 + 90 + o.pxPunti); ctx.fillText(fmt(r.media), x, cy + D / 2 + 76 + o.pxPunti * .85 + 14);
  });
  tracciato(ctx, 'PARITÀ AL VERTICE', cx, o.yPizza - 22, { font: fnt(700, o.pxData + 6, OSWALD), fill: C.oro, track: 10 });
  const yN = cy + D / 2 + 76 + o.pxPunti * .85 + 14 + o.pxFrase * 1.1 + 18;
  testo(ctx, 'Si decide con un quartino dal freezer.', cx, yN, { font: fnt(500, o.pxFrase, BODONI, 'italic'), fill: 'rgba(243,231,201,.85)' });
}

function scheda(ctx, x, y, w, h, metal) {   // basamento del podio: pannello scuro con bordo metallico
  const g = ctx.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, '#2d1e13'); g.addColorStop(1, '#170f0a');
  rrect(ctx, x, y, w, h, 26); ctx.fillStyle = g; ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = metallo(ctx, metal, y, y + h); rrect(ctx, x, y, w, h, 26); ctx.stroke();
  ctx.fillStyle = metallo(ctx, metal, y, y + 14); ctx.beginPath(); ctx.roundRect(x + 26, y - 1.5, w - 52, 7, 3); ctx.fill();
}
function podio(ctx, rows, im, o) {
  if (!rows.length) return;
  const GAP = 28, WC = rows.length === 1 ? 560 : (960 - GAP) / 2, x0 = 540 - (rows.length * WC + (rows.length - 1) * GAP) / 2, base = o.yPodio + o.hPodio;
  rows.forEach((r, k) => {
    const metal = r.pos === 3 ? 'bronzo' : 'argento', h = k === 0 ? o.hPodio : o.hPodio * .9, y = base - h, x = x0 + k * (WC + GAP);
    scheda(ctx, x, y, WC, h, metal);
    const D = o.dPodio * (k ? .94 : 1), px = D * 1.33, cy = y + 30 + D / 2;
    ctx.font = fnt(800, px, BODONI, 'italic'); const w1 = ctx.measureText(String(r.pos)).width;
    pizzaZero(ctx, im.podio[k], x + 34 + D / 2, cy, D, metal);
    cifra(ctx, String(r.pos), x + 34 + D + D * .08, cy + D / 2, px, metal);
    const ps = o.pxPodioPunti; ctx.font = fnt(700, ps, OSWALD); ctx.textAlign = 'right'; ctx.fillStyle = metallo(ctx, metal, cy - ps, cy + D / 2); ctx.fillText(fmt(r.media), x + WC - 34, cy + D / 2 - 2);
    const nm = adatta(ctx, r.nome, WC - 56, o.pxPodioNome * (k ? .94 : 1), 26, 800, BODONI, 'italic');
    testo(ctx, nm.testo, x + WC / 2, y + 30 + D + 22 + nm.px * .78, { font: fnt(800, nm.px, BODONI, 'italic'), fill: C.avorio });
    if (r.parita) testo(ctx, 'ex aequo', x + WC - 34, cy + D / 2 - ps - 10, { font: fnt(500, 22, INTER), fill: 'rgba(243,231,201,.65)', align: 'right' });
  });
}

function statistiche(ctx, d, o) {
  const c = d.curiosita, voci = [];
  if (c.distacco) voci.push(['Distacco', c.distacco.punti === 0 ? 'Deciso dal gusto' : `${pt(c.distacco.punti)} dal 2°`]);
  if (c.decisivo) voci.push(['Criterio decisivo', c.decisivo.criteri[0]]);
  if (c.generoso) voci.push(['Giudice più generoso', c.generoso.nome]);
  if (c.severo) voci.push(['Giudice più severo', c.severo.nome]);
  const scelte = voci.slice(0, o.nStat); if (!scelte.length) return;
  ctx.strokeStyle = 'rgba(217,164,65,.45)'; ctx.lineWidth = 1.5;
  if (o.registro) {   // formato Storia: righe a puntini, come un menu d'epoca
    scelte.forEach(([et, val], i) => {
      const y = o.yStat + i * o.passoStat;
      ctx.font = fnt(500, o.pxStatEt, OSWALD); const we = [...et.toUpperCase()].reduce((a, ch) => a + ctx.measureText(ch).width + 3, 0);
      tracciato(ctx, et.toUpperCase(), 70, y, { font: fnt(500, o.pxStatEt, OSWALD), fill: C.oro, track: 3, align: 'left' });
      const vv = adatta(ctx, val, 1010 - 70 - we - 60 - 30, o.pxStatVal, 26, 700, BODONI); ctx.font = fnt(700, vv.px, BODONI); const wv = ctx.measureText(vv.testo).width;
      ctx.save(); ctx.setLineDash([2, 9]); ctx.lineCap = 'round'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(70 + we + 16, y - 6); ctx.lineTo(1010 - wv - 16, y - 6); ctx.stroke(); ctx.restore();
      testo(ctx, vv.testo, 1010, y, { font: fnt(700, vv.px, BODONI), fill: C.avorio, align: 'right' });
    });
    return;
  }
  const W = 960, cw = W / scelte.length, x0 = 60;
  ctx.beginPath(); ctx.moveTo(x0, o.yStat - o.pxStatEt * 1.6); ctx.lineTo(x0 + W, o.yStat - o.pxStatEt * 1.6); ctx.stroke();
  scelte.forEach(([et, val], i) => {
    const cx = x0 + cw * i + cw / 2;
    if (i) { ctx.beginPath(); ctx.moveTo(x0 + cw * i, o.yStat - o.pxStatEt * .9); ctx.lineTo(x0 + cw * i, o.yStat + o.pxStatVal + 6); ctx.stroke(); }
    tracciato(ctx, et.toUpperCase(), cx, o.yStat, { font: fnt(500, o.pxStatEt, OSWALD), fill: C.oro, track: 3 });
    const vv = adatta(ctx, val, cw - 36, o.pxStatVal, 24, 700, BODONI); testo(ctx, vv.testo, cx, o.yStat + o.pxStatVal + 4, { font: fnt(700, vv.px, BODONI), fill: C.avorio });
  });
}
function resto(ctx, r, o) {
  if (!r.length || !o.resto) return;
  ctx.font = fnt(500, o.pxResto, INTER);
  const voci = r.map((x) => { const n = adatta(ctx, x.nome, 360, o.pxResto, o.pxResto, 500, INTER).testo; return `${x.pos}° ${n}  ${fmt(x.media)}`; });
  const maxRighe = o.resto; let lines = [], cur = '';
  for (const v of voci) { const prova = cur ? cur + '      ' + v : v; if (ctx.measureText(prova).width > 920 && cur) { lines.push(cur); cur = v; } else cur = prova; }
  if (cur) lines.push(cur);
  if (lines.length > maxRighe) { const taglio = lines.slice(0, maxRighe); const mostrate = taglio.join('      ').split('      ').length; taglio[maxRighe - 1] += `      +${voci.length - mostrate}`; lines = taglio; }
  lines.forEach((l, i) => testo(ctx, l, 540, o.yResto + i * (o.pxResto + 8), { font: fnt(500, o.pxResto, INTER), fill: 'rgba(243,231,201,.72)' }));
}
function piede(ctx, o) {
  if (o.filettoPiede) filetto(ctx, 540, o.yPiede - o.pxMotto - 30, 420);
  testo(ctx, 'Il gusto non mente.', 540, o.yPiede, { font: fnt(800, o.pxMotto, BODONI, 'italic'), fill: C.oroChiaro });
}

/* ---------- layout dei due formati ---------- */
const LAYOUT = {
  feed: { emblema: 70, yEmblema: 100, yTitolo: 172, pxTitolo: 30, yChamp: 242, pxChamp: 80, yData: 284, pxData: 28,
    yPizza: 362, D: 262, yNome: 748, pxNome: 96, yFiletto: 780, yPunti: 850, pxPunti: 72, frase: false,
    yPodio: 888, hPodio: 214, dPodio: 92, pxPodioNome: 44, pxPodioPunti: 56,
    nStat: 2, yStat: 1166, pxStatEt: 23, pxStatVal: 34, resto: 0, yPiede: 1268, pxMotto: 34, filettoPiede: false },
  story: { emblema: 92, yEmblema: 210, yTitolo: 304, pxTitolo: 34, yChamp: 388, pxChamp: 100, yData: 438, pxData: 30,
    yPizza: 588, D: 472, yNome: 1190, pxNome: 116, yFiletto: 1218, yPunti: 1302, pxPunti: 84, frase: true, yFrase: 1356, pxFrase: 36,
    yPodio: 1390, hPodio: 212, dPodio: 86, pxPodioNome: 42, pxPodioPunti: 54, luce: true,
    nStat: 4, registro: true, yStat: 1668, passoStat: 44, pxStatEt: 24, pxStatVal: 34, resto: 0, yResto: 1768, pxResto: 28, yPiede: 1866, pxMotto: 32, filettoPiede: false },
};

/* ---------- API ---------- */
export async function renderPoster(d, formato = 'feed') {
  await caricaFont();
  const F = FORMATI[formato], o = LAYOUT[formato === 'story' ? 'story' : 'feed'], W = F.w, H = F.h;
  const cv = document.createElement('canvas'); cv.width = W * F.k; cv.height = H * F.k;
  const ctx = cv.getContext('2d'); ctx.scale(F.k, F.k);
  const tipo = d.tipo.id, top = d.classifica.filter((r) => r.pos === 1), parita = d.spareggio;
  const im = { emblema: await caricaImg(new URL('./assets/emblema.png', import.meta.url).href) };
  const PX = Math.round(o.D * 1.6 * F.k);
  if (parita) im.alto = await Promise.all(top.map((r) => pizzaImg(r.i + 1, PX, tipo)));
  else im.vincitrice = await pizzaImg(d.classifica[0].i + 1, PX, tipo);
  const rigaPodio = parita ? d.classifica.slice(top.length, top.length + 2) : d.classifica.slice(1, 3), rigaResto = d.classifica.slice((parita ? top.length : 1) + rigaPodio.length);
  im.podio = await Promise.all(rigaPodio.map((r) => pizzaImg(r.i + 1, Math.round(o.dPodio * 1.6 * F.k), tipo)));

  sfondo(ctx, W, H, o.yPizza + o.D / 2, o.luce);
  if (o.luce) polvere(ctx, 540, o.yPizza + o.D / 2, o.D * .75);
  intestazione(ctx, d, im, o);
  if (parita) paritaVertice(ctx, d, im, o); else eroe(ctx, d, im, o);
  podio(ctx, rigaPodio, im, o);
  statistiche(ctx, d, o);
  resto(ctx, rigaResto, o);
  piede(ctx, o);
  cornici(ctx, W, H);
  texture(ctx, W, H);
  return cv;
}
export const scarica = (cv, nome) => cv.toBlob((b) => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = nome; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }, 'image/png');

// utilità condivise con le altre proposte grafiche (poster-b.js)
export { caricaImg, pizzaImg, fmt, adatta, testo, fnt, texture, BODONI, OSWALD, INTER };
