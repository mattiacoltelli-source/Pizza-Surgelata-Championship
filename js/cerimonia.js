// Cerimonia di premiazione: finale della partita, a scene. Palco, sipario e trofeo dorato, musica, coriandoli.
// Regia con un orologio proprio che si ferma in pausa e con la scheda nascosta. Tutto è chiuso in avviaCerimonia().
import { classifica, premi, curiosita, criteri, fmt, MAX_TOTALE, infoTipo, fotoValida } from './logic.js';
import { fotoPizza } from './pizza.js';
import { creaAudio } from './cerimonia-audio.js';
import { creaFx } from './cerimonia-fx.js';

const esc = (x) => String(x).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
const MODELLO = `
  <div class="palco" id="c-palco">
    <div id="c-par"><div class="sfondo" id="c-sfondo"></div>
      <div class="nebbia"><i></i><i></i></div></div>
    <div class="raggi" id="c-raggi"></div><div class="pubblico" id="c-pubblico"></div>
    <div class="velo"></div>
    <div class="buio"></div>
  </div>
  <div class="tende via" id="c-tende"><div class="pannello l"></div><div class="pannello r"></div></div>
  <div class="cornice" id="c-cornice" style="z-index:4"></div>
  <div class="vignetta" id="c-vignetta"></div>
  <canvas id="c-fx"></canvas>
  <div class="confetti-img" id="c-cfimg"></div>
  <div class="flash" id="c-flash"></div>
  <div class="ui" id="c-ui"></div>
  <div class="corrente" id="c-corrente" aria-hidden="true"></div>
  <div class="pausa-vel"><span>In pausa</span></div>

  <div class="passi" id="c-passi" aria-hidden="true"></div>
  <div class="cima" id="c-top">
    <button class="chip" id="c-b-esci" type="button" aria-label="Esci dalla cerimonia">✕ Esci</button>
    <div style="display:flex;gap:8px">
      <button class="chip" id="c-b-modo" type="button" aria-label="Modo di avanzamento">Manuale</button>
      <button class="chip" id="c-b-fine" type="button" aria-label="Vai alla schermata finale">Finale ›</button>
    </div>
  </div>
  <div class="barra" id="c-barra">
    <button class="ib" id="c-b-pausa" type="button" aria-label="Pausa" aria-pressed="false">
      <svg viewBox="0 0 24 24" id="c-i-pausa"><path d="M8 5v14M16 5v14"/></svg>
    </button>
    <button class="avanti" id="c-b-avanti" type="button">Avanti</button>
    <button class="ib" id="c-b-audio" type="button" aria-label="Audio acceso" aria-pressed="false">
      <svg viewBox="0 0 24 24" id="c-i-audio"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/></svg>
    </button>
  </div>

  <div class="finale" id="c-finale" aria-live="polite"></div>
  <div class="toast" id="c-toast" role="status"></div>
`;

/**
 * @param {object} o
 * @param {HTMLElement} o.el    contenitore a schermo intero (#finale)
 * @param {object} o.s          stato della partita (voti compresi)
 * @param {boolean} o.muto      audio spento
 * @param {Function} o.onMuto   chiamata quando cambia l'audio
 * @param {Function} o.onCondividi  apre l'immagine per la storia
 * @param {Function} o.onFine   cerimonia finita o chiusa: si va ai risultati
 */
export function avviaCerimonia({ el: host, s, muto: muto0 = false, onMuto = () => {}, onCondividi = () => {}, onFine = () => {} }) {
  let vivo = true;
  const ac = new AbortController();
  host.hidden = false;
  host.setAttribute('role', 'dialog'); host.setAttribute('aria-modal', 'true'); host.setAttribute('aria-label', 'Cerimonia di premiazione');
  host.innerHTML = '<div id="cer" class="chiuso">' + MODELLO + '</div>';
  const cache = new Map();
  const $ = (id) => cache.get(id) || (cache.set(id, host.querySelector('#c-' + id)), cache.get(id));
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const CANCEL = { cancel: true };
  const root = host.querySelector('#cer'), ui = $('ui'), palco = $('palco'), tende = $('tende');
  const audio = creaAudio(new URL('../cerimonia/audio/', import.meta.url).href);
  audio.avvia(); // dentro il tocco che ha lanciato la cerimonia: serve per sbloccare l'audio
  const fx = creaFx($('fx'), { ridotto: RM });
/* ---------- Risorse (con ripiego se mancano) ---------- */
const BASE = new URL('../cerimonia/', import.meta.url).href;
const IMG = { frame: BASE + 'img/frame.webp', stage: BASE + 'img/stage.webp', trophy: BASE + 'img/trophy.webp', confetti: BASE + 'img/confetti.webp', riflettori: BASE + 'img/riflettori.webp', pubblico: BASE + 'img/pubblico.webp', logo: BASE + 'img/logo.webp', medaglia2: BASE + 'img/medaglia2.webp', medaglia3: BASE + 'img/medaglia3.webp',
  foto: new URL('../' + fotoPizza(s.tipo), import.meta.url).href };
const ok = {};
const utile = (p) => p.pizze.length < 3 && p.pizze.length < D.s.np;
const caricaImg = (k) => new Promise((res) => { const i = new Image(); i.onload = () => { ok[k] = true; res(); }; i.onerror = () => { ok[k] = false; res(); }; i.src = IMG[k]; });
const caricaFont = () => Promise.race([Promise.all(['italic 700 40px "Bodoni Moda"', '500 40px Oswald', '400 14px Inter'].map((f) => document.fonts.load(f).catch(() => {}))), new Promise((r) => setTimeout(r, 2500))]);
const pronte = Promise.all([...Object.keys(IMG).map(caricaImg), caricaFont()]);
const PIZZA_FB = 'radial-gradient(circle at 50% 50%,#f3c36a 0 28%,#c2401f 29% 62%,#e2a64c 63% 100%)';
const fotoStile = (i) => { const f = D.s.foto && D.s.foto[i]; if (fotoValida(f)) return `background-image:url(${f});background-size:cover;background-position:center;background-repeat:no-repeat`; return ok.foto ? `background-image:url(${IMG.foto});background-size:94%;background-position:center;background-repeat:no-repeat` : `background:${PIZZA_FB}`; };
const TROFEO_FB = `<svg class="fb" viewBox="0 0 120 180" aria-hidden="true"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffe7a6"/><stop offset=".5" stop-color="#c08a24"/><stop offset="1" stop-color="#f1c75c"/></linearGradient></defs><path d="M10 14 Q60 -2 110 14 L68 124 L52 124 Z" fill="url(#g)"/><rect x="40" y="124" width="40" height="14" fill="#1b1114"/><rect x="26" y="138" width="68" height="30" rx="3" fill="#0e0a0c" stroke="#c08a24"/></svg>`;
const trofeoHtml = () => ok.trophy ? `<img src="${IMG.trophy}" alt="" draggable="false">` : TROFEO_FB;

/* ---------- Orologio della regia: si ferma in pausa o con la scheda nascosta ---------- */
const D = { clock: 0, s, waits: [], paused: false, hidden: false, skipping: false, token: 0, mode: 'auto', gateRes: null, inGate: false, cl: null, scene: null, fine: false };
let ultimoT = performance.now();
function loop(t) {
  if (!vivo) return;
  const dt = Math.min(.1, (t - ultimoT) / 1000); ultimoT = t;
  if (!D.paused && !D.hidden) {
    D.clock += dt;
    for (const w of D.waits.filter((x) => x.at <= D.clock)) { D.waits.splice(D.waits.indexOf(w), 1); w.res(); }
  }
  fx.frame(t, D.paused || D.hidden);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
const T = (ms, tok) => new Promise((res, rej) => {
  if (tok !== D.token) return rej(CANCEL);
  if (D.skipping || ms <= 0) return res();
  D.waits.push({ at: D.clock + ms / 1000, res: () => (tok !== D.token ? rej(CANCEL) : res()), rej });
});
function annullaTutto() { D.token++; const w = D.waits; D.waits = []; w.forEach((x) => x.rej(CANCEL)); D.gateRes = null; D.inGate = false; D.skipping = false; root.classList.remove('turbo'); }
function salta() { if (D.skipping) return; D.skipping = true; root.classList.add('turbo'); const w = D.waits; D.waits = []; w.forEach((x) => x.res()); }
const raf = () => new Promise((r) => requestAnimationFrame(() => r()));

document.addEventListener('visibilitychange', () => { D.hidden = document.hidden; audio.sospendi(document.hidden || D.paused); }, { signal: ac.signal });

/* ---------- Helper scena ---------- */
function scena(cls, html) {
  const el = document.createElement('div'); el.className = 'scena ' + cls; el.innerHTML = html; ui.appendChild(el);
  void el.offsetWidth; requestAnimationFrame(() => el.classList.add('in')); return el;
}
async function togli(el, tok) { if (!el) return; el.classList.remove('in'); el.classList.add('esci'); try { await T(550, tok); } finally { el.remove(); } }
const pulisciUi = () => { ui.innerHTML = ''; };
const nomeP = (i) => D.s.marche[i].trim() || `Pizza ${i + 1}`;
const tipoTxt = () => { const t = infoTipo(D.s.tipo, D.s.gusto).titolo; return `Pizza ${t}`; };
async function contaSu(el, a, tok, dur = 900, passi = 16) {
  for (let i = 1; i <= passi; i++) { el.textContent = fmt(a * (i / passi)); await T(dur / passi, tok); }
  el.textContent = fmt(a);
}
const ordinale = (n) => `${n}<sup>°</sup>`;

/* ---------- Costruzione delle scene dai dati ---------- */
function costruisci(s) {
  const cl = classifica(s); D.cl = cl;
  const righe = cl.righe, n = s.n, N = righe.length;
  const sc = [];
  sc.push({ id: 'apertura', auto: 0, run: apertura });
  const daSvelare = righe.slice(cl.spareggio ? 0 : 1).filter((r) => r.pos > (cl.spareggio ? 1 : 1)).reverse();
  // si svela dall'ultima fino alla seconda; il suspense arriva quando ne restano due (seconda + prima)
  const secondi = daSvelare.filter((r) => r.pos === 2), altri = daSvelare.filter((r) => r.pos !== 2);
  altri.forEach((r, k) => sc.push({ id: 'pos' + r.pos, auto: 2000, run: (tok) => rivela(r, tok, N > 6 && r.pos > 3 ? 'rapido' : '') }));
  if (N >= 2) sc.push({ id: 'suspense', auto: 300, run: suspense });
  secondi.forEach((r) => sc.push({ id: 'pos2', auto: 2400, run: (tok) => rivela(r, tok, '') }));
  sc.push({ id: 'vincitrice', auto: 5000, run: cl.spareggio ? parita : vincitrice });
  // premi speciali (solo reali, mai inventati)
  const gr = gruppiPremi(s);
  gr.slice(0, 5).forEach((g, k) => sc.push({ id: 'premio' + k, auto: 3800, run: (tok) => premioScena(g, k === 0, tok) }));
  return sc;
}
function gruppiPremi(s) {
  const m = new Map();
  premi(s).filter(utile).forEach((p) => p.pizze.forEach((i) => { if (!m.has(i)) m.set(i, []); m.get(i).push(p); }));
  const pos = new Map(D.cl.righe.map((r, k) => [r.i, k]));
  return [...m.entries()].map(([i, lista]) => ({ i, lista })).sort((a, b) => b.lista.length - a.lista.length || pos.get(a.i) - pos.get(b.i));
}

/* ---------- Scena: apertura ---------- */
async function apertura(tok) {
  const t = (ms) => T(ms, tok);
  palco.className = 'palco'; $('cornice').classList.remove('on'); tende.className = 'tende via'; root.classList.remove('apri'); root.classList.add('chiuso');
  const el = scena('s-titolo', `<div class="bagliore"></div><div class="the">THE</div><div class="gr titolo oro">Pizza<br>Awards</div><div class="sotto">GOLDEN CINEMA EDITION</div>`);
  await t(600); el.classList.add('luce'); audio.titolo();
  await t(1300); el.classList.add('t1');
  await t(700); el.classList.add('t2');
  await t(1500); el.classList.add('t3');
  await t(1300);
  tende.className = 'tende'; // il velluto compare dietro il titolo
  $('cornice').classList.add('on'); tende.style.opacity = 0; void tende.offsetWidth; tende.style.transition = 'opacity 1.2s'; tende.style.opacity = 1;
  await t(1500);
  el.classList.add('esci'); audio.sipario();
  await t(500);
  palco.classList.add('on'); $('cornice').classList.add('on'); root.classList.add('apri'); root.classList.remove('chiuso');
  await t(1400); palco.classList.add('luci'); audio.luce(); fx.attiva(true); fx.luce(.6);
  await t(2000);
  await togli(el, tok);
}

/* ---------- Scena: rivelazione di una pizza ---------- */
async function rivela(r, tok, extra) {
  const t = (ms) => T(ms, tok);
  palco.classList.remove('dim', 'nero'); palco.classList.add('scrim'); $('vignetta').classList.remove('on'); $('corrente').style.opacity = 1;
  const el = scena('s-pos ' + extra, `
    <div class="pos-bloc"><div class="pos-num oro">${ordinale(r.pos)}</div><div class="pos-linea"></div></div>
    <div class="pos-bloc"><div class="medaglione"><div class="foto" style="${fotoStile(r.i)}"></div>${(r.pos === 2 || r.pos === 3) && ok['medaglia' + r.pos] ? `<img class="medaglia" src="${IMG['medaglia' + r.pos]}" alt="">` : ''}</div>
    <div class="pos-nome"></div><div class="pos-tipo">${esc(tipoTxt())}</div>
    <div class="punti"><b>0</b><span>media / ${MAX_TOTALE}</span></div>
    ${r.parita ? '<div class="pari">a pari merito</div>' : ''}</div>`);
  el.querySelector('.pos-nome').textContent = nomeP(r.i);
  await t(350);
  audio.rivela(r.pos); await raf(); el.classList.add('vedi'); D.scene = el;
  await t(extra ? 500 : 900);
  await contaSu(el.querySelector('.punti b'), r.media, tok, extra ? 500 : 1000);
  await t(extra ? 300 : 900);
  const c = $('corrente'); const d = document.createElement('div'); d.innerHTML = `<b>${r.pos}°</b><em></em><b style="min-width:0;color:var(--crema)">${fmt(r.media)}</b>`; d.querySelector('em').textContent = nomeP(r.i);
  c.appendChild(d); while (c.children.length > 4) c.firstChild.remove();
  return el;
}

/* ---------- Scena: suspense ---------- */
async function suspense(tok) {
  const t = (ms) => T(ms, tok);
  palco.classList.add('dim'); palco.classList.remove('nero', 'scrim'); $('vignetta').classList.add('on'); fx.luce(.3);
  const el = scena('s-susp', `<div class="verita">È il momento della verità…</div><div class="due"><i class="punto"></i><i class="punto"></i></div>`);
  audio.spegniIntro(2.5); await t(500); el.classList.add('vedi'); audio.rullo(4.4);
  await t(4400);
  return el;
}

/* ---------- Scena: vincitrice ---------- */
async function vincitrice(tok) {
  const t = (ms) => T(ms, tok); const cl = D.cl, r = cl.righe[0], r2 = cl.righe[1], n = D.s.n;
  palco.classList.remove('dim', 'scrim'); palco.classList.add('nero'); $('vignetta').classList.add('on'); fx.luce(.2); $('corrente').style.opacity = 0;
  const corto = innerHeight < 620 ? 'corto' : '';
  const dist = r2 ? (r.somma - r2.somma) / n : 0;
  const el = scena('s-win ' + corto, `
    <div class="annuncio" id="ann">AND THE WINNER IS…</div>
    <div class="palcotrofeo"><div class="alone"></div><div class="ombra"></div>
      <div class="trofeo"><div class="giro">${trofeoHtml()}<div class="riflesso" style="${ok.trophy ? `--maschera:url(${new URL(IMG.trophy, location.href).href})` : 'display:none'}"><i></i></div></div></div></div>
    <div class="vincitrice"><div class="etichetta">La migliore pizza surgelata</div><div class="nome"></div>
      <div class="riga"><div class="medaglione piccolo" style="opacity:1;transform:none"><div class="foto" style="${fotoStile(r.i)}"></div></div>
        <div class="punti"><b>0</b><span>media / ${MAX_TOTALE}</span></div></div>
      <div class="distacco">${r.perSpareggio ? 'Decisa allo spareggio' : dist > 0 ? `<b>+${fmt(dist)}</b> punti sulla seconda` : ''}</div></div>`);
  el.querySelector('.nome').textContent = nomeP(r.i);
  const ann = el.querySelector('#ann');
  await t(700); ann.classList.add('on'); const conFile = D.skipping ? true : audio.rulloVittoria(); // il colpo del file cade 4 s dopo l'inizio
  await t(conFile ? 3000 : 4200); ann.classList.remove('on');
  await t(conFile ? 900 : 1200);
  palco.classList.remove('nero'); palco.classList.add('fascio-forte', 'scrim'); fx.luce(1); audio.colpo();
  await t(conFile ? 100 : 700);
  el.classList.add('sale'); audio.fanfara();
  await t(2300);
  const fl = $('flash'); fl.classList.add('on'); setTimeout(() => fl.classList.remove('on'), 140);
  fx.coriandoli(); if (ok.confetti) { const c = $('cfimg'); c.style.backgroundImage = `url(${IMG.confetti})`; c.classList.remove('on'); void c.offsetWidth; c.classList.add('on'); }
  audio.scintille(); audio.folla(); audio.flash(); await t(600);
  el.classList.add('n1'); await t(900);
  el.classList.add('n2'); await t(1000);
  el.classList.add('n3'); await contaSu(el.querySelector('.punti b'), r.media, tok, 1200, 20);
  el.classList.add('n4'); fx.pioggia(36);
  await t(1400);
  palco.classList.remove('fascio-forte');
  return el;
}
async function parita(tok) { // testa a pari merito, spareggio ancora da fare
  const t = (ms) => T(ms, tok); const cl = D.cl, n = D.s.n;
  const nomi = cl.pariTesta.map(nomeP);
  palco.classList.remove('dim', 'nero'); palco.classList.add('scrim'); $('vignetta').classList.add('on'); fx.luce(.7);
  const fetta = n === 2 ? 'un quartino' : 'una fetta';
  const el = scena('s-pos', `<div class="pos-bloc"><div class="pos-num oro">1<sup>°</sup></div><div class="pos-linea"></div></div>
    <div class="pos-bloc"><div style="display:flex;gap:14px;justify-content:center">${cl.pariTesta.map((i) => `<div class="medaglione piccolo"><div class="foto" style="${fotoStile(i)}"></div></div>`).join('')}</div>
    <div class="pos-nome" id="pn"></div><div class="pos-tipo">Pari merito in testa · ${fmt(cl.righe[0].media)} / ${MAX_TOTALE}</div>
    <div class="punti"><span style="letter-spacing:.12em;text-transform:none;font-size:14px;max-width:26ch;line-height:1.4">Il trofeo aspetta: si decide con ${fetta} dal freezer.</span></div></div>`);
  el.querySelector('#pn').textContent = nomi.join(' e ');
  await t(500); audio.rivela(1); el.classList.add('vedi'); await t(2500);
  return el;
}

/* ---------- Scena: premio speciale ---------- */
async function premioScena(g, primo, tok) {
  const t = (ms) => T(ms, tok);
  palco.classList.remove('dim', 'nero'); palco.classList.add('scrim'); $('vignetta').classList.remove('on'); fx.luce(.6); $('corrente').style.opacity = 0;
  const righe = g.lista.map((p) => {
    const v = p.id === 'divisa' || p.id === 'unanime' ? `${fmt(p.valore)} pt` : `${fmt(p.valore)}<small>/10</small>`;
    const ex = p.pizze.length > 1 ? '<small>ex aequo</small>' : '';
    return `<li><span>${esc(p.titolo)}${ex}</span><em>${v}</em></li>`;
  }).join('');
  const el = scena('s-premio' + (g.lista.length > 5 ? ' fitto' : ''), `<div class="pr-a"><div class="etichetta">${primo ? 'I premi speciali' : 'Premio speciale'}</div>
    <div class="medaglione"><div class="foto" style="${fotoStile(g.i)}"></div></div><div class="pr-t"></div></div><div class="pr-b"><ul class="lista-premi">${righe}</ul></div>`);
  el.querySelector('.pr-t').textContent = nomeP(g.i);
  await t(350); audio.premio(); await raf(); el.classList.add('vedi');
  const lis = [...el.querySelectorAll('li')]; lis.forEach((li, k) => { li.style.transitionDelay = (.7 + k * .35) + 's'; });
  await t(1200 + lis.length * 350);
  return el;
}

/* ---------- Schermata finale ---------- */
function mostraFinale() {
  D.fine = true; D.inGate = false; audio.fanfaraGiu(); audio.brindisi(); pulisciUi(); $('corrente').style.opacity = 0; $('corrente').innerHTML = '';
  palco.className = 'palco on luci scrim'; $('cornice').classList.add('on'); tende.className = 'tende'; tende.style.opacity = 1; root.classList.add('apri');
  $('vignetta').classList.remove('on'); fx.attiva(true); fx.luce(.5);
  const s = D.s, cl = D.cl, r = cl.righe[0], pr = premi(s).filter(utile), cu = curiosita(s), cr = criteri(s.tipo, s.gusto);
  const nomi = (idx) => idx.map((i) => esc(nomeP(i))).join(' e ');
  const testa = cl.spareggio
    ? `<div class="etichetta" style="color:var(--oro)">Parità in testa</div><div class="fin-nome oro">${nomi(cl.pariTesta)}</div><div class="sottile" style="margin-top:8px">${fmt(r.media)} / ${MAX_TOTALE} · decide ${n2(s) ? 'un quartino' : 'una fetta'} dal freezer</div>`
    : `<div class="etichetta" style="color:var(--oro)">La migliore pizza surgelata</div><div class="fin-nome oro">${esc(nomeP(r.i))}</div><div class="sottile" style="margin-top:8px">${esc(tipoTxt())} · <b style="color:var(--oro-c);font:500 18px var(--num)">${fmt(r.media)}</b> / ${MAX_TOTALE}${r.perSpareggio ? ' · vinta allo spareggio' : ''}</div>`;
  const classi = cl.righe.map((x) => `<li class="${x.pos === 1 ? 'top' : ''}"><span class="p">${x.pos}°</span><span class="mini" style="${fotoStile(x.i)}"></span><span class="n">${esc(nomeP(x.i))}</span><span class="v">${fmt(x.media)}</span></li>`).join('');
  const spec = pr.map((p) => `<div class="sp"><span class="mini" style="${fotoStile(p.pizze.length === 1 ? p.pizze[0] : -1)}"></span><div><b>${esc(p.titolo)}</b><span>${nomi(p.pizze)} · ${p.id === 'divisa' || p.id === 'unanime' ? fmt(p.valore) + ' punti di scarto' : fmt(p.valore) + ' / 10'}</span></div></div>`).join('');
  const cur = [];
  if (cu.decisivo) cur.push(`Ha fatto la differenza: ${esc(cu.decisivo.criteri.join(', '))} (+${fmt(cu.decisivo.punti)} sulla seconda).`);
  if (cu.giudici) cur.push(`Giudice più generoso: ${esc(giud(cu.giudici.generoso))} · più severo: ${esc(giud(cu.giudici.severo))}.`);
  $('finale').innerHTML = `<div class="fin-wrap">
    ${ok.logo ? `<img class="fin-logo" src="${IMG.logo}" alt="Pizza Surgelata Championship">` : ''}<div class="etichetta" style="letter-spacing:.5em">THE PIZZA AWARDS</div>
    <div class="fin-tr">${trofeoHtml()}</div>${testa}
    <div class="fin-sec"><h2>Classifica</h2><ul class="classi">${classi}</ul></div>
    ${spec ? `<div class="fin-sec"><h2>Premi speciali</h2><div class="sp-gr">${spec}</div></div>` : ''}
    ${cur.length ? `<div class="fin-sec"><h2>Curiosità</h2><div class="sp-gr">${cur.map((x) => `<div class="sp"><div><span style="margin:0;color:var(--crema)">${x}</span></div></div>`).join('')}</div></div>` : ''}
    <div class="fin-az"><button class="btn-oro" id="c-f-cond" type="button">Condividi</button><button class="btn-ghost" id="c-f-riv" type="button">Rivedi la cerimonia</button><button class="btn-ghost" id="c-f-ris" type="button">Vai ai risultati</button></div></div>`;
  $('finale').scrollTop = 0; $('finale').classList.add('on'); $('barra').classList.add('nasc'); $('passi').style.opacity = 0; $('b-fine').hidden = true; $('b-modo').hidden = true;
  $('f-cond').onclick = () => onCondividi();
  $('f-riv').onclick = () => { parti(); };
  $('f-ris').onclick = () => { chiudi(); onFine(); };
  if (!RM) fx.pioggia(14);
}
const n2 = (s) => s.n === 2;
const giud = (w) => D.s.nomi[w].trim() || `Giudice ${w + 1}`;

/* ---------- Regia ---------- */
function setCue(attivo, ultima) {
  const b = $('b-avanti'); b.textContent = attivo ? (ultima ? 'Al finale' : 'Avanti') : 'Salta'; b.classList.toggle('pulsa', attivo);
}
function armaGate(tok, ms) {
  return new Promise((res) => {
    let fatto = false; const fine = () => { if (fatto) return; fatto = true; D.gateRes = null; res(); };
    D.gateRes = fine; D.gateAuto = () => { if (!fatto && D.mode === 'auto') T(Math.max(ms, 300), tok).then(fine, () => {}); };
    D.gateAuto();
  });
}
async function gate(tok, ms, ultima) {
  D.skipping = false; setTimeout(() => root.classList.remove('turbo'), 120); D.inGate = true; setCue(true, ultima);
  await armaGate(tok, ms); D.inGate = false; setCue(false);
}
function avanza() {
  if (D.fine) return;
  if (D.inGate && D.gateRes) { D.gateRes(); return; }
  salta();
}
async function play() {
  const tok = D.token, sc = costruisci(D.s); D.sc = sc;
  const pas = $('passi'); pas.innerHTML = sc.map(() => '<i></i>').join(''); pas.style.opacity = 1;
  try {
    for (let k = 0; k < sc.length; k++) {
      [...pas.children].forEach((e, j) => { e.className = j < k ? 'fatto' : j === k ? 'ora' : ''; });
      setCue(false);
      const el = await sc[k].run(tok);
      await gate(tok, sc[k].auto, k === sc.length - 1);
      if (el && sc[k].id !== 'suspense') await togli(el, tok); else if (el && sc[k].id === 'suspense') await togli(el, tok);
    }
    mostraFinale();
  } catch (e) { if (e !== CANCEL) { console.error(e); mostraFinale(); } }
}
function reset() {
  annullaTutto(); audio.ferma(.3); pulisciUi(); D.fine = false; D.paused = false; D.skipping = false;
  root.classList.remove('in-pausa', 'turbo', 'apri'); root.classList.add('chiuso');
  palco.className = 'palco'; $('cornice').classList.remove('on'); tende.className = 'tende via'; tende.style.opacity = '';
  $('vignetta').classList.remove('on'); $('cfimg').classList.remove('on'); $('corrente').innerHTML = ''; $('corrente').style.opacity = 1;
  $('finale').classList.remove('on'); $('finale').innerHTML = ''; $('barra').classList.remove('nasc'); $('passi').style.opacity = 1; $('b-fine').hidden = false; $('b-modo').hidden = false;
  fx.ferma(); fx.attiva(false); $('b-pausa').setAttribute('aria-pressed', 'false'); audio.sospendi(false);
}
async function parti() {
  reset();
  const cer = host.querySelector('#cer'), lo = document.createElement('div');
  lo.className = 'caricamento'; lo.setAttribute('role', 'status');
  lo.innerHTML = '<div class="ring"></div><div class="lt">Si alza il sipario…</div>';
  cer.appendChild(lo);
  await Promise.race([Promise.all([pronte, audio.pronti]), new Promise((r) => setTimeout(r, 6000))]);
  lo.remove();
  if (!vivo) return;
  $('sfondo').style.backgroundImage = ok.stage ? `url(${IMG.stage})` : 'radial-gradient(80% 60% at 50% 25%,#3a2a14,#0c0710 70%)';
  $('cornice').style.backgroundImage = ok.frame ? `url(${IMG.frame})` : 'none';
  if (ok.riflettori) $('raggi').style.backgroundImage = `url(${IMG.riflettori})`;
  if (ok.pubblico) $('pubblico').style.backgroundImage = `url(${IMG.pubblico})`;
  $('cornice').style.backgroundSize = 'cover'; $('cornice').style.backgroundPosition = 'center top';
  fx.ridim(); setCue(false); play();
}
function esci() { chiudi(); onFine(); }
function chiudi() {
  if (!vivo) return; vivo = false; annullaTutto(); audio.ferma(.4); setTimeout(() => audio.chiudi(), 700); ac.abort(); fx.distruggi();
  host.hidden = true; host.innerHTML = ''; host.removeAttribute('role'); host.removeAttribute('aria-modal'); host.removeAttribute('aria-label');
}

/* ---------- Pausa, audio, modo ---------- */
function setPausa(p) {
  D.paused = p; root.classList.toggle('in-pausa', p); $('b-pausa').setAttribute('aria-pressed', String(p)); $('b-pausa').setAttribute('aria-label', p ? 'Riprendi' : 'Pausa');
  $('i-pausa').innerHTML = p ? '<path d="M7 4.5v15l12-7.5z"/>' : '<path d="M8 5v14M16 5v14"/>'; audio.sospendi(p || D.hidden);
}
let muto = false;
function setMuto(m, notifica = true) {
  muto = m; audio.muto(m); if (notifica) onMuto(m); $('b-audio').setAttribute('aria-pressed', String(m)); $('b-audio').setAttribute('aria-label', m ? 'Audio spento' : 'Audio acceso');
  $('i-audio').innerHTML = m ? '<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M17 9l5 6M22 9l-5 6"/>' : '<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>';
}
function setModo(m) { D.mode = m; $('b-modo').textContent = m === 'auto' ? 'Auto' : 'Manuale'; try { localStorage.setItem('psc.cer.modo2', m); } catch { /* ok */ } if (m === 'auto' && D.inGate && D.gateAuto) D.gateAuto(); }
function alFinale() { annullaTutto(); audio.ferma(.5); pulisciUi(); palco.classList.remove('dim', 'nero'); $('cfimg').classList.remove('on'); fx.ferma(); D.paused && setPausa(false); mostraFinale(); }


  /* ---------- Avvio ---------- */
  addEventListener('keydown', (e) => {
    if (e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowRight') { if (e.target.tagName !== 'BUTTON') { e.preventDefault(); avanza(); } }
    else if (e.key === 'p' || e.key === 'P') setPausa(!D.paused);
    else if (e.key === 'm' || e.key === 'M') setMuto(!muto);
    else if (e.key === 'Escape') esci();
  }, { signal: ac.signal });
  $('b-avanti').addEventListener('click', avanza);
  $('b-pausa').addEventListener('click', () => setPausa(!D.paused));
  $('b-audio').addEventListener('click', () => setMuto(!muto));
  $('b-modo').addEventListener('click', () => setModo(D.mode === 'auto' ? 'manuale' : 'auto'));
  $('b-fine').addEventListener('click', alFinale);
  $('b-esci').addEventListener('click', esci);
  ui.addEventListener('click', (e) => { if (D.inGate && !e.target.closest('button')) avanza(); });
  addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse' || RM) return; const x = e.clientX / innerWidth - .5, y = e.clientY / innerHeight - .5; $('par').style.transform = `translate3d(${x * -14}px,${y * -9}px,0)`; $('cornice').style.transform = `translate3d(${x * 10}px,${y * 5}px,0)`; }, { passive: true, signal: ac.signal });
  addEventListener('resize', () => fx.ridim(), { signal: ac.signal });
  try { const m = localStorage.getItem('psc.cer.modo2'); if (m === 'auto' || m === 'manuale') D.mode = m; } catch { /* ok */ }
  $('b-modo').textContent = D.mode === 'auto' ? 'Auto' : 'Manuale';
  if (muto0) setMuto(true, false);
  host.__cer = { D, audio, ok, alFinale, esci };
  parti();
  return { chiudi };
}
