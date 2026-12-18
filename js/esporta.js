// Esporta la classifica come immagine PNG (canvas, nessuna dipendenza), pensata per essere condivisa su WhatsApp.
import { pizzaSVG, trofeoSVG } from './pizza.js';
import { TIPI, MAX_TOTALE, fmt, nomeGiudice, fraseVittoria } from './logic.js';

const W = 1080, M = 60;
const C = { forno: '#1a1210', carbone: '#271b17', brace: '#3b2a23', crema: '#f4e6c3', oro: '#e8b24c', salvia: '#bda98a', rosso: '#c92f1b', rossoChiaro: '#ff6a4d' };
const SERIF = 'Georgia, "Iowan Old Style", "Times New Roman", serif';
const SANS = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

const svgImg = (svg) => new Promise((ok, ko) => {
  const i = new Image();
  i.onload = () => ok(i); i.onerror = () => ko(new Error('immagine non caricata'));
  i.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" '));
});
function rr(ctx, x, y, w, h, r) {
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
const font = (peso, px, fam) => `${peso} ${px}px ${fam}`;
// Riduce il corpo del testo finché sta nella larghezza; se non basta, lo tronca con "…".
function adatta(ctx, testo, maxW, px, min, peso, fam) {
  let s = px; ctx.font = font(peso, s, fam);
  while (ctx.measureText(testo).width > maxW && s > min) { s -= 2; ctx.font = font(peso, s, fam); }
  let t = testo;
  while (ctx.measureText(t).width > maxW && t.length > 1) t = t.slice(0, -1);
  return { testo: t === testo ? t : t.trimEnd() + '…', px: s };
}
function righe(ctx, testo, maxW) {
  const out = []; let riga = '';
  for (const p of testo.split(' ')) {
    const prova = riga ? riga + ' ' + p : p;
    if (ctx.measureText(prova).width > maxW && riga) { out.push(riga); riga = p; } else riga = prova;
  }
  if (riga) out.push(riga);
  return out;
}
function tovaglia(ctx, y, h) {
  const q = h / 2;
  ctx.fillStyle = C.crema; ctx.fillRect(0, y, W, h);
  ctx.fillStyle = 'rgba(201,47,27,.7)';
  for (let x = 0; x < W; x += q * 2) ctx.fillRect(x, y, q, h);
  for (let yy = y; yy < y + h; yy += q * 2) ctx.fillRect(0, yy, W, q);
}

export async function creaImmagine(s, cl) {
  const tipo = TIPI[s.tipo] || TIPI.prosciutto, vin = cl.vincitrice;
  const mis = document.createElement('canvas').getContext('2d');

  // --- misure (due passate: prima si calcola l'altezza, poi si disegna) ---
  mis.font = font('800', 38, SANS);
  const fraseR = vin ? righe(mis, fraseVittoria(s.tipo), W - 2 * M - 120) : [];
  mis.font = font('600', 28, SANS);
  const giudiciR = righe(mis, 'Giudici: ' + Array.from({ length: s.n }, (_, w) => nomeGiudice(s, w)).join(', '), W - 2 * M);
  mis.font = font('600', 32, SANS);
  const noteR = vin ? [] : righe(mis, 'Stessa media e stesso gusto complessivo: spareggio col quartino dal freezer.', W - 2 * M - 80);
  const H_TESTA = 300;
  const H_CARD = vin ? 40 + 308 + 24 + 40 + 92 + 120 + fraseR.length * 50 + 40 : 40 + 100 + cl.pariTesta.length * 64 + 70 + noteR.length * 44 + 40;
  const RIGA = 128, H_LISTA = 120 + cl.righe.length * (RIGA + 12);
  const H_PIEDE = 50 + giudiciR.length * 38 + 90;
  const H = H_TESTA + H_CARD + H_LISTA + H_PIEDE;

  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d'); ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = C.forno; ctx.fillRect(0, 0, W, H);
  tovaglia(ctx, 0, 28);

  // --- testata ---
  ctx.textAlign = 'center'; ctx.fillStyle = C.crema;
  ctx.font = font('800', 80, SERIF); ctx.fillText('Pizza Surgelata', W / 2, 150);
  ctx.fillStyle = C.oro; ctx.font = font('italic 800', 80, SERIF); ctx.fillText('Championship', W / 2, 238);
  ctx.fillStyle = C.salvia; ctx.font = font('600', 30, SANS);
  const data = new Date().toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' });
  ctx.fillText(`${tipo.nome} · ${s.n} giudici · ${s.np} pizze · ${data}`, W / 2, 282);

  // --- vincitrice o parità ---
  let y = H_TESTA;
  const g = ctx.createLinearGradient(0, y, 0, y + H_CARD); g.addColorStop(0, '#4a2a14'); g.addColorStop(1, C.carbone);
  rr(ctx, M, y, W - 2 * M, H_CARD - 24, 44); ctx.fillStyle = g; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#7b5224'; ctx.stroke();
  if (vin) {
    const tr = await svgImg(trofeoSVG(250, { tipo: s.tipo }));
    ctx.drawImage(tr, (W - 250) / 2, y + 36, 250, 250 * 172 / 140);
    let yy = y + 36 + 308 + 24;
    ctx.fillStyle = C.oro; ctx.font = font('700', 36, SERIF); ctx.fillText(`Pizza n. ${vin.i + 1}${vin.perSpareggio ? ' · vince lo spareggio' : ''}`, W / 2, yy + 10);
    yy += 76;
    const nm = adatta(ctx, vin.nome, W - 2 * M - 100, 84, 40, '800', SERIF);
    ctx.fillStyle = C.crema; ctx.font = font('800', nm.px, SERIF); ctx.fillText(nm.testo, W / 2, yy);
    yy += 110;
    ctx.fillStyle = C.oro; ctx.font = font('800', 112, SERIF);
    const val = fmt(vin.media), wv = ctx.measureText(val).width;
    ctx.font = font('600', 40, SANS); const sx = ctx.measureText(` / ${MAX_TOTALE}`).width;
    const x0 = (W - wv - sx) / 2; ctx.textAlign = 'left';
    ctx.font = font('800', 112, SERIF); ctx.fillText(val, x0, yy);
    ctx.fillStyle = C.salvia; ctx.font = font('600', 40, SANS); ctx.fillText(` / ${MAX_TOTALE}`, x0 + wv, yy);
    ctx.textAlign = 'center'; yy += 76;
    ctx.fillStyle = C.crema; ctx.font = font('800', 38, SANS);
    fraseR.forEach((r, k) => ctx.fillText(r, W / 2, yy + k * 50));
  } else {
    let yy = y + 120;
    ctx.fillStyle = C.crema; ctx.font = font('800', 76, SERIF); ctx.fillText('Parità al vertice', W / 2, yy);
    ctx.font = font('700', 46, SERIF);
    cl.pariTesta.forEach((i, k) => { const r = cl.righe.find((x) => x.i === i); const nm = adatta(ctx, `${r.nome} · ${fmt(r.media)}`, W - 2 * M - 100, 46, 28, '700', SERIF); ctx.font = font('700', nm.px, SERIF); ctx.fillStyle = C.oro; ctx.fillText(nm.testo, W / 2, yy + 90 + k * 64); });
    ctx.fillStyle = C.salvia; ctx.font = font('600', 32, SANS);
    noteR.forEach((r, k) => ctx.fillText(r, W / 2, yy + 90 + cl.pariTesta.length * 64 + 36 + k * 44));
  }

  // --- classifica ---
  y = H_TESTA + H_CARD;
  ctx.textAlign = 'left'; ctx.fillStyle = C.crema; ctx.font = font('800', 56, SERIF); ctx.fillText('Classifica finale', M, y + 60);
  y += 100;
  const miniature = await Promise.all(cl.righe.map((r) => svgImg(pizzaSVG(r.i + 1, { size: 96, cut: false, tipo: s.tipo, label: '' }))));
  cl.righe.forEach((r, k) => {
    const ry = y + k * (RIGA + 12), primo = (r.pos === 1 && !cl.spareggio) || r.perSpareggio;
    rr(ctx, M, ry, W - 2 * M, RIGA, 30); ctx.fillStyle = C.carbone; ctx.fill(); ctx.lineWidth = primo ? 4 : 2; ctx.strokeStyle = primo ? C.oro : C.brace; ctx.stroke();
    ctx.textAlign = 'center'; ctx.fillStyle = C.oro; ctx.font = font('800', 54, SERIF); ctx.fillText(`${r.pos}°`, M + 56, ry + RIGA / 2 + 19);
    ctx.drawImage(miniature[k], M + 112, ry + (RIGA - 92) / 2, 92, 92);
    ctx.textAlign = 'left'; const xt = M + 224, maxT = W - M - 24 - 210 - xt;
    const nm = adatta(ctx, r.nome, maxT, 42, 26, '700', SERIF); ctx.fillStyle = C.crema; ctx.font = font('700', nm.px, SERIF); ctx.fillText(nm.testo, xt, ry + 56);
    const tot = (r.parita ? 'ex aequo · ' : '') + r.t.map((x, w) => `${nomeGiudice(s, w)} ${x}`).join('  ·  ');
    const tt = adatta(ctx, tot, maxT, 28, 20, '600', SANS); ctx.fillStyle = r.parita ? C.rossoChiaro : C.salvia; ctx.font = font('600', tt.px, SANS); ctx.fillText(tt.testo, xt, ry + 98);
    ctx.textAlign = 'right'; ctx.fillStyle = C.crema; ctx.font = font('800', 60, SERIF); ctx.fillText(fmt(r.media), W - M - 28, ry + 66);
    ctx.fillStyle = C.salvia; ctx.font = font('600', 24, SANS); ctx.fillText(`media /${MAX_TOTALE}`, W - M - 28, ry + 100);
  });

  // --- piede ---
  y = H_TESTA + H_CARD + H_LISTA;
  ctx.textAlign = 'center'; ctx.fillStyle = C.salvia; ctx.font = font('600', 28, SANS);
  giudiciR.forEach((r, k) => ctx.fillText(r, W / 2, y + 40 + k * 38));
  tovaglia(ctx, H - 28, 28);

  return new Promise((ok, ko) => cv.toBlob((b) => (b ? ok(b) : ko(new Error('PNG non creato'))), 'image/png'));
}
