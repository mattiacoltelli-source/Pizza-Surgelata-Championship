// Esporta la classifica come immagine PNG (canvas, nessuna dipendenza), pensata per essere condivisa su WhatsApp.
import { pizzaSVG, trofeoSVG } from './pizza.js';
import { infoTipo, MAX_TOTALE, fmt, nomeGiudice, fraseVittoria } from './logic.js';

const W = 1080, M = 60;
const C = { forno: '#1a1210', carbone: '#271b17', brace: '#3b2a23', crema: '#f4e6c3', oro: '#e8b24c', salvia: '#bda98a', rosso: '#c92f1b', rossoChiaro: '#ff6a4d' };
const SERIF = 'Georgia, "Iowan Old Style", "Times New Roman", serif';
const SANS = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

let _icona;
const caricaIcona = () => (_icona ||= new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => { _icona = null; ko(new Error('icona')); }; i.src = 'icons/icon-512.png'; }));
// Le foto delle pizze dentro un SVG usato come immagine non si caricano da URL esterni: vanno incorporate come data URI.
const _b64 = {};
const dataUri = (url) => (_b64[url] ||= fetch(url).then((r) => { if (!r.ok) throw new Error('foto pizza'); return r.blob(); })
  .then((b) => new Promise((ok, ko) => { const fr = new FileReader(); fr.onload = () => ok(fr.result); fr.onerror = ko; fr.readAsDataURL(b); }))
  .catch((e) => { delete _b64[url]; throw e; }));
const svgImg = async (svg) => {
  for (const u of new Set(svg.match(/icons\/pizze\/[a-z]+\.webp/g) || [])) svg = svg.split(u).join(await dataUri(u));
  return new Promise((ok, ko) => {
    const i = new Image();
    i.onload = () => ok(i); i.onerror = () => ko(new Error('immagine non caricata'));
    i.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" '));
  });
};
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
  const tipo = infoTipo(s.tipo, s.gusto), vin = cl.vincitrice;
  const mis = document.createElement('canvas').getContext('2d');

  // --- misure (due passate: prima si calcola l'altezza, poi si disegna) ---
  mis.font = font('800', 38, SANS);
  const fraseR = vin ? righe(mis, fraseVittoria(s.tipo, s.gusto), W - 2 * M - 120) : [];
  mis.font = font('600', 28, SANS);
  const giudiciR = righe(mis, 'Giudici: ' + Array.from({ length: s.n }, (_, w) => nomeGiudice(s, w)).join(', '), W - 2 * M);
  mis.font = font('600', 32, SANS);
  const noteR = vin ? [] : righe(mis, 'Stessa media e stesso gusto complessivo: spareggio col quartino dal freezer.', W - 2 * M - 80);
  const H_TESTA = 396, TR_H = 184, BAR = [260, 205, 172];
  const podio = vin ? cl.righe.slice(0, 3) : [];
  const nota = vin && vin.perSpareggio ? 1 : 0;
  const H_CARD = vin ? 40 + TR_H + 12 + 150 + 12 + 44 + BAR[0] + 40 + nota * 50 + fraseR.length * 50 + 40 + 24 : 40 + 100 + cl.pariTesta.length * 64 + 70 + noteR.length * 44 + 40;
  const lista = vin ? cl.righe.slice(3) : cl.righe;
  const COMPATTA = lista.length > 4, RIGA = COMPATTA ? 84 : 128, GAPR = COMPATTA ? 10 : 12;
  const H_LISTA = lista.length ? 120 + lista.length * (RIGA + GAPR) : 0;
  const H_PIEDE = 50 + giudiciR.length * 38 + 90;
  const H = H_TESTA + H_CARD + H_LISTA + H_PIEDE;
  const SH = 1920, SAFE = 90;      // formato Storia 1080x1920, con un po' di margine dove l'app di Instagram copre i bordi

  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d'); ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = C.forno; ctx.fillRect(0, 0, W, H);
  
  // --- testata ---
  ctx.textAlign = 'center'; ctx.fillStyle = C.crema;
  ctx.font = font('800', 80, SERIF); ctx.fillText('Pizza Surgelata', W / 2, 246);
  ctx.fillStyle = C.oro; ctx.font = font('italic 800', 80, SERIF); ctx.fillText('Championship', W / 2, 334);
  ctx.fillStyle = C.salvia; ctx.font = font('600', 30, SANS);
  const data = new Date().toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' });
  ctx.fillText(`${tipo.nome} · ${s.n} giudici · ${s.np} pizze · ${data}`, W / 2, 378);
  try { const ic = await caricaIcona(); ctx.save(); rr(ctx, (W - 120) / 2, 46, 120, 120, 30); ctx.clip(); ctx.drawImage(ic, (W - 120) / 2, 46, 120, 120); ctx.restore(); } catch { /* senza icona */ }

  // --- vincitrice o parità ---
  let y = H_TESTA;
  const g = ctx.createLinearGradient(0, y, 0, y + H_CARD); g.addColorStop(0, '#4a2a14'); g.addColorStop(1, C.carbone);
  rr(ctx, M, y, W - 2 * M, H_CARD - 24, 44); ctx.fillStyle = g; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#7b5224'; ctx.stroke();
  if (vin) {
    const CW = 300, GAP = 30, ordine = podio.length === 3 ? [1, 0, 2] : podio.length === 2 ? [1, 0] : [0];
    const x00 = (W - (ordine.length * CW + (ordine.length - 1) * GAP)) / 2, base = y + 40 + TR_H + 12 + 150 + 12 + 44 + BAR[0];
    const mini = await Promise.all(podio.map((r) => svgImg(pizzaSVG(r.i + 1, { size: 150, cut: false, tipo: s.tipo, label: '' }))));
    const tr = await svgImg(trofeoSVG(TR_H * 140 / 172, { tipo: s.tipo }));
    const MED = [['#f3c95e', '#b27b1e'], ['#d5d9dc', '#8c929a'], ['#d9935a', '#8c5226']];
    ordine.forEach((k, c) => {
      const r = podio[k], x = x00 + c * (CW + GAP), h = BAR[Math.min(k, 2)], cx = x + CW / 2, top = base - h;
      const gr = ctx.createLinearGradient(0, top, 0, base); gr.addColorStop(0, MED[Math.min(k, 2)][0]); gr.addColorStop(1, MED[Math.min(k, 2)][1]);
      ctx.beginPath(); ctx.moveTo(x, base); ctx.lineTo(x, top + 28); ctx.arcTo(x, top, x + 28, top, 28); ctx.lineTo(x + CW - 28, top); ctx.arcTo(x + CW, top, x + CW, top + 28, 28); ctx.lineTo(x + CW, base); ctx.closePath();
      ctx.fillStyle = gr; ctx.fill();
      ctx.textAlign = 'center'; ctx.fillStyle = '#2a1708';
      ctx.font = font('800', k === 0 ? 84 : 64, SERIF); ctx.fillText(`${r.pos}°`, cx, top + (k === 0 ? 92 : 70));
      ctx.font = font('800', k === 0 ? 52 : 42, SERIF); ctx.fillText(fmt(r.media), cx, top + (k === 0 ? 156 : 122));
      ctx.font = font('700', 24, SANS); ctx.fillText(`media /${MAX_TOTALE}`, cx, top + (k === 0 ? 194 : 152));
      const nm = adatta(ctx, r.nome, CW - 8, k === 0 ? 40 : 34, 22, '800', SERIF);
      ctx.fillStyle = k === 0 ? C.oro : C.crema; ctx.font = font('800', nm.px, SERIF); ctx.fillText(nm.testo, cx, top - 18);
      ctx.drawImage(mini[k], cx - 75, top - 18 - 44 - 150 + 12, 150, 150);
      if (k === 0) ctx.drawImage(tr, cx - TR_H * 140 / 172 / 2, top - 18 - 44 - 150 - 12 - TR_H + 12, TR_H * 140 / 172, TR_H);
    });
    let yy = base + 56;
    ctx.textAlign = 'center';
    if (nota) { ctx.fillStyle = C.oro; ctx.font = font('700', 34, SERIF); ctx.fillText('Vince lo spareggio', W / 2, yy); yy += 50; }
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

  // --- classifica (le altre in gara dopo il podio, oppure tutte in caso di parità) ---
  y = H_TESTA + H_CARD;
  if (lista.length) {
    ctx.textAlign = 'left'; ctx.fillStyle = C.crema; ctx.font = font('800', 52, SERIF); ctx.fillText(vin ? 'Le altre in gara' : 'Classifica', M, y + 60);
    y += 100;
    const miniature = await Promise.all(lista.map((r) => svgImg(pizzaSVG(r.i + 1, { size: 96, cut: false, tipo: s.tipo, label: '' }))));
    const IM = COMPATTA ? 60 : 92;
    lista.forEach((r, k) => {
      const ry = y + k * (RIGA + GAPR), primo = (r.pos === 1 && !cl.spareggio) || r.perSpareggio;
      rr(ctx, M, ry, W - 2 * M, RIGA, 30); ctx.fillStyle = C.carbone; ctx.fill(); ctx.lineWidth = primo ? 4 : 2; ctx.strokeStyle = primo ? C.oro : C.brace; ctx.stroke();
      ctx.textAlign = 'center'; ctx.fillStyle = C.oro; ctx.font = font('800', COMPATTA ? 44 : 54, SERIF); ctx.fillText(`${r.pos}°`, M + 56, ry + RIGA / 2 + (COMPATTA ? 15 : 19));
      ctx.drawImage(miniature[k], M + 112, ry + (RIGA - IM) / 2, IM, IM);
      ctx.textAlign = 'left'; const xt = M + 112 + IM + 20, maxT = W - M - 24 - 210 - xt;
      const nm = adatta(ctx, r.nome, maxT, COMPATTA ? 38 : 42, 24, '700', SERIF); ctx.fillStyle = C.crema; ctx.font = font('700', nm.px, SERIF);
      if (COMPATTA) ctx.fillText(nm.testo, xt, ry + RIGA / 2 + 12);
      else {
        ctx.fillText(nm.testo, xt, ry + 56);
        const tot = (r.parita ? 'ex aequo · ' : '') + r.t.map((x, w) => `${nomeGiudice(s, w)} ${x}`).join('  ·  ');
        const tt = adatta(ctx, tot, maxT, 28, 20, '600', SANS); ctx.fillStyle = r.parita ? C.rossoChiaro : C.salvia; ctx.font = font('600', tt.px, SANS); ctx.fillText(tt.testo, xt, ry + 98);
      }
      ctx.textAlign = 'right'; ctx.fillStyle = C.crema; ctx.font = font('800', COMPATTA ? 50 : 60, SERIF); ctx.fillText(fmt(r.media), W - M - 28, ry + (COMPATTA ? 56 : 66));
      if (!COMPATTA) { ctx.fillStyle = C.salvia; ctx.font = font('600', 24, SANS); ctx.fillText(`media /${MAX_TOTALE}`, W - M - 28, ry + 100); }
    });
  }

  // --- piede ---
  y = H_TESTA + H_CARD + H_LISTA;
  ctx.textAlign = 'center'; ctx.fillStyle = C.salvia; ctx.font = font('600', 28, SANS);
  giudiciR.forEach((r, k) => ctx.fillText(r, W / 2, y + 40 + k * 38));

  // --- composizione finale in formato Storia ---
  const out = document.createElement('canvas'); out.width = W; out.height = SH;
  const o = out.getContext('2d'); o.fillStyle = C.forno; o.fillRect(0, 0, W, SH);
  const sc = Math.min(1, (SH - 2 * SAFE) / H), hh = H * sc, ww = W * sc;
  o.drawImage(cv, (W - ww) / 2, (SH - hh) / 2, ww, hh);
  tovaglia(o, 0, 28); tovaglia(o, SH - 28, 28);

  return new Promise((ok, ko) => out.toBlob((b) => (b ? ok(b) : ko(new Error('PNG non creato'))), 'image/png'));
}
