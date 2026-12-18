import {
  CRITERI, N_PIZZE, N_CRITERI, MAX_TOTALE, nuovoStato, sanifica, prossimo, completo, totale, votati,
  nomeGiudice, nomePizza, classifica, premi, fmt,
} from './logic.js';
import { pizzaSVG, trofeoSVG, logoSVG } from './pizza.js';
import { avviaFinale } from './finale.js';

const KEY = 'psc.v1';
const $app = document.getElementById('app');
const $dlg = document.getElementById('dlg');
const $toast = document.getElementById('toast');
const $finale = document.getElementById('finale');
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- Stato e salvataggio ---------- */
function carica() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) { const s = sanifica(JSON.parse(raw)); if (s) return s; }
  } catch { /* storage non disponibile o dati rovinati */ }
  return nuovoStato();
}
let S = carica();
let avvisato = false;
function salva() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); }
  catch { if (!avvisato) { avvisato = true; toast('Salvataggio non disponibile: se chiudi l’app la partita non verrà ripresa.'); } }
}
let tt;
function toast(msg) { $toast.textContent = msg; $toast.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => $toast.classList.remove('on'), 3600); }

// Solo memoria: chi ha già preso in mano il telefono. Dopo un riavvio si passa sempre dalla schermata "passa il telefono".
const sess = { pronto: null, modifica: false };

/* ---------- Viste ---------- */
const topbar = () => `<div class="tovaglia" aria-hidden="true"></div>
<header class="top"><div class="marchio">${logoSVG(30)}<span>Pizza Surgelata<br>Championship</span></div>
<button class="icona" data-act="menu" aria-label="Menu">
<svg viewBox="0 0 24 24"><path d="M4 7h16M4 12h16M4 17h16"/></svg></button></header>`;

function vSetup() {
  const mod = sess.modifica;
  return `<section class="view">${topbar()}
  <h1 class="titolo">Chi è la miglior <em>pizza surgelata</em> al prosciutto cotto?</h1>
  <p class="sottotitolo">Cinque pizze, due giudici, nove criteri. Si assaggia senza benda: marca e nome sono sotto gli occhi di tutti.</p>
  <div class="gruppo"><h2>I giudici</h2>
    ${[0, 1].map((w) => `<label class="campo"><span class="sr" hidden>Partecipante ${w + 1}</span><input data-nome="${w}" value="${esc(S.nomi[w])}" placeholder="Partecipante ${w + 1}" maxlength="24" autocomplete="off" enterkeyhint="next"></label>`).join('')}
  </div>
  <div class="gruppo"><h2>Le pizze in gara</h2>
    ${Array.from({ length: N_PIZZE }, (_, p) => `<div class="riga-pizza">${pizzaSVG(p + 1, { size: 52, cut: false })}
      <label class="campo"><span class="sr" hidden>Pizza ${p + 1}</span><input data-marca="${p}" value="${esc(S.marche[p])}" placeholder="Pizza ${p + 1}: marca e nome" maxlength="40" autocomplete="off" enterkeyhint="${p === N_PIZZE - 1 ? 'done' : 'next'}"></label></div>`).join('')}
  </div>
  <div class="azioni"><button class="btn" data-act="${mod ? 'salva-setup' : 'inizia'}">${mod ? 'Salva' : 'Inizia la gara'}</button>
  ${mod ? '<button class="btn tenue" data-act="annulla-setup">Annulla</button>' : '<button class="link" data-act="regole">Leggi il regolamento</button>'}</div>
  </section>`;
}

const striscia = (cur) => `<div class="striscia">${Array.from({ length: N_PIZZE }, (_, p) => {
  const fatta = S.voti[p][0].ok && S.voti[p][1].ok;
  return `<div class="pz ${fatta ? 'fatta' : ''} ${cur === p ? 'attuale' : ''}">${pizzaSVG(p + 1, { size: 54, cut: false })}<span class="pip" aria-label="${S.voti[p].filter((x) => x.ok).length} di 2 giudici hanno votato"><i class="${S.voti[p][0].ok ? 'ok' : ''}"></i><i class="${S.voti[p][1].ok ? 'ok' : ''}"></i></span></div>`;
}).join('')}</div>`;

function vPassa() {
  const { p, w } = prossimo(S);
  const primo = p === 0 && w === 0 && votati(S.voti[0][0].v) === 0;
  const bozza = votati(S.voti[p][w].v) > 0;
  return `<section class="view">${topbar()}
  ${striscia(p)}
  <div class="passa">
    <p class="piccolo-testo">${primo ? 'Si comincia con' : 'Passa il telefono a'}</p>
    <h1 class="nome g${w}">${esc(nomeGiudice(S, w))}</h1>
    <div class="scheda-pizza">${pizzaSVG(p + 1, { size: 76, label: '' })}<div><span>Pizza ${p + 1} di ${N_PIZZE}</span><b>${esc(nomePizza(S, p))}</b></div></div>
    <p class="riservato">I voti restano nascosti all’altro giudice fino alla rivelazione finale.</p>
  </div>
  <button class="btn ${w ? 'verde' : 'oro'}" data-act="pronto">${bozza ? 'Riprendo i miei voti' : `Sono ${esc(nomeGiudice(S, w))}, voto`}</button>
  </section>`;
}

function vVoto() {
  const { p, w } = prossimo(S);
  const v = S.voti[p][w].v;
  return `<section class="view votazione">
  <div class="tovaglia" aria-hidden="true"></div>
  <div class="testa-voto"><div class="riga">
    <div><span class="chip g${w}">${esc(nomeGiudice(S, w))}</span><h2>Pizza ${p + 1} · ${esc(nomePizza(S, p))}</h2></div>
    <div class="punti" aria-live="polite"><span id="tot">${totale(v)}</span><small>/${MAX_TOTALE}</small></div></div>
    <div class="barra" aria-hidden="true"><i id="barra"></i></div></div>
  <p class="legenda">1 pessimo, 5 sufficiente, 10 eccezionale. Valuta ogni criterio per conto suo.</p>
  ${CRITERI.map((c, k) => `<div class="crit" data-riga="${k}"><h3><span>${c.nome}</span><output id="o${k}">${v[k] ?? ''}</output></h3><p>${c.hint}</p>
    <div class="scala" role="group" aria-label="Voto per ${c.nome}">${Array.from({ length: 10 }, (_, i) => `<button type="button" data-c="${k}" data-v="${i + 1}" aria-pressed="${v[k] === i + 1}" class="${i === 4 ? 'ancora' : ''}">${i + 1}</button>`).join('')}</div></div>`).join('')}
  <div class="barra-conferma"><button class="btn" id="conferma" data-act="conferma" disabled></button></div>
  </section>`;
}

function aggiornaVoto() {
  const { p, w } = prossimo(S);
  const v = S.voti[p][w].v;
  document.querySelectorAll('.scala button').forEach((b) => b.setAttribute('aria-pressed', String(v[+b.dataset.c] === +b.dataset.v)));
  v.forEach((x, k) => { document.getElementById('o' + k).textContent = x ?? ''; });
  document.getElementById('tot').textContent = totale(v);
  document.getElementById('barra').style.transform = `scaleX(${votati(v) / N_CRITERI})`;
  const b = document.getElementById('conferma');
  const ok = completo(v), man = N_CRITERI - votati(v);
  b.disabled = !ok;
  const ultimo = p === N_PIZZE - 1 && w === 1;
  b.textContent = ok ? (ultimo ? 'Conferma l’ultimo voto' : `Conferma e passa il telefono`) : `Mancano ${man} ${man === 1 ? 'voto' : 'voti'}`;
}

function vFine() {
  return `<section class="view">${topbar()}
  <div class="fine">
    <div class="piatto">${Array.from({ length: N_PIZZE }, (_, p) => pizzaSVG(p + 1, { size: 90, cut: true })).join('')}</div>
    <h1>Tutti i voti sono dentro.</h1>
    <p>Nessuno ha visto i voti dell’altro. Ora si scopre quale pizza vince.</p>
    <button class="btn oro grande" data-act="decreta">DECRETA IL VINCITORE</button>
  </div></section>`;
}

function vRisultati() {
  const cl = classifica(S);
  const vin = cl.vincitrice;
  const pr = premi(S);
  const nomiP = (arr) => (arr.length === N_PIZZE ? 'Tutte a pari merito' : arr.map((i) => esc(nomePizza(S, i))).join(', '));
  const blocco = vin
    ? `<div class="vincitrice">${trofeoSVG(118)}<div class="num">Pizza n. ${vin.i + 1}${vin.perSpareggio ? ' · vince lo spareggio' : ''}</div><div class="marca">${esc(vin.nome)}</div>
       <div class="media">${fmt(vin.media)} <small>/ ${MAX_TOTALE}</small></div>
       <p class="frase">ABBIAMO TROVATO LA MIGLIORE PIZZA SURGELATA AL PROSCIUTTO COTTO!</p>
       ${vin.perSpareggio ? '<button class="link" data-act="annulla-spareggio">Annulla lo spareggio</button>' : ''}</div>`
    : `<div class="avviso"><h2>Parità al vertice</h2>
       <p>${nomiP(cl.pariTesta)}: stessa media e stesso gusto complessivo. Spareggio: un quartino dal freezer per ciascuna, poi dichiarate chi vince.</p>
       <div class="scelte">${cl.pariTesta.map((i) => `<button class="btn oro piccolo" data-act="spareggio" data-i="${i}">Vince ${esc(nomePizza(S, i))}</button>`).join('')}</div></div>`;
  return `<section class="view">${topbar()}
  ${blocco}
  <div class="sezione"><h2>Classifica finale</h2>
  <ol class="classifica">${cl.righe.map((r) => `<li class="${r.pos === 1 && !cl.spareggio || r.perSpareggio ? 'primo' : ''}">
    <span class="pos">${r.pos}°</span>${pizzaSVG(r.i + 1, { size: 52, cut: false })}
    <div><b>${esc(r.nome)}</b><span class="parziali"><span>${esc(nomeGiudice(S, 0))} ${r.t[0]}</span> · <span>${esc(nomeGiudice(S, 1))} ${r.t[1]}</span></span>${r.parita ? '<div class="exaequo">ex aequo</div>' : ''}</div>
    <div class="mediafin">${fmt(r.media)}<small>media /${MAX_TOTALE}</small></div></li>`).join('')}</ol></div>
  <div class="sezione"><h2>Premi extra</h2><div class="premi">${pr.map((x) => `<div class="premio"><h3>${x.titolo}</h3><div class="chi">${nomiP(x.pizze)}</div><small>${fmt(x.valore)}${x.nota ? ' ' + x.nota : ' di media'}</small></div>`).join('')}</div></div>
  <div class="sezione"><h2>Voti in dettaglio</h2>${cl.righe.map((r) => `<details class="dettaglio"><summary><span>${esc(r.nome)}</span><span class="serif">${r.t[0]} + ${r.t[1]}</span></summary>
    <table class="tabella"><thead><tr><th>Criterio</th><th>${esc(nomeGiudice(S, 0))}</th><th>${esc(nomeGiudice(S, 1))}</th></tr></thead>
    <tbody>${CRITERI.map((c, k) => `<tr><td>${c.nome}</td><td>${S.voti[r.i][0].v[k]}</td><td>${S.voti[r.i][1].v[k]}</td></tr>`).join('')}</tbody>
    <tfoot><tr><td>Totale</td><td>${r.t[0]}</td><td>${r.t[1]}</td></tr></tfoot></table></details>`).join('')}</div>
  <div class="piede"><button class="btn oro" data-act="rivedi">Rivedi la rivelazione</button><button class="btn tenue" data-act="nuova">Nuova partita</button></div>
  </section>`;
}

/* ---------- Render ---------- */
let vistaCorrente = '';
function render() {
  let nome, html;
  if (S.fase === 'setup' || sess.modifica) { nome = 'setup'; html = vSetup(); }
  else if (S.fase === 'risultati' && !prossimo(S)) { nome = 'risultati'; html = vRisultati(); }
  else if (!prossimo(S)) { nome = 'fine'; html = vFine(); }
  else {
    const { p, w } = prossimo(S);
    if (sess.pronto === `${p}-${w}`) { nome = 'voto'; html = vVoto(); } else { nome = 'passa'; html = vPassa(); }
  }
  $app.innerHTML = `<div class="app">${html}</div>`;
  if (nome === 'voto') aggiornaVoto();
  if (nome !== vistaCorrente) window.scrollTo(0, 0);
  vistaCorrente = nome;
}
function vai() { vistaCorrente = ''; render(); }

/* ---------- Dialog ---------- */
function dialogo(html) { $dlg.innerHTML = `<div class="dlg">${html}</div>`; if (!$dlg.open) $dlg.showModal(); }
function chiudiDlg() { if ($dlg.open) $dlg.close(); }
const REGOLE = [
  'La gara prevede 5 pizze surgelate di marche diverse, tutte della categoria prosciutto cotto.',
  'Ogni pizza viene identificata con un numero da 1 a 5. Marca e nome restano visibili a entrambi i partecipanti.',
  'Ogni pizza viene divisa in 4 quartini.',
  'Per ogni pizza si cuociono soltanto 2 quartini: uno per ciascun partecipante. Gli altri due quartini non vengono assaggiati durante questa degustazione.',
  'Ogni partecipante assaggia quindi 5 quartini complessivi, uno per ciascuna pizza.',
  'Dopo ogni assaggio, ciascun partecipante assegna autonomamente un voto da 1 a 10 a ogni criterio.',
  'Si sommano i 9 voti di ciascun partecipante: ogni pizza può ottenere un massimo di 90 punti per persona.',
  'Per la classifica si calcola la media dei due punteggi totali. La media più alta decreta la vincitrice.',
  'In caso di parità vale la media del criterio “Gusto complessivo”. Se la parità resta, si decide con un quartino dal freezer.',
];
function dlgRegole() {
  dialogo(`<h2>Regolamento</h2><ol class="regole">${REGOLE.map((r) => `<li>${r}</li>`).join('')}</ol>
  <h2>I nove criteri</h2><ul class="criteri-elenco">${CRITERI.map((c) => `<li><b>${c.nome}</b><span>${c.hint}</span></li>`).join('')}</ul>
  <p>Scala di voto: 1 = pessimo · 5 = sufficiente · 10 = eccezionale. Usate anche i voti intermedi e valutate ogni criterio separatamente.</p>
  <button class="btn tenue" data-act="chiudi-dlg">Chiudi</button>`);
}
let invitoInstall = null;
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); invitoInstall = e; });
window.addEventListener('appinstalled', () => { invitoInstall = null; toast('App installata'); });
const installata = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
function dlgMenu() {
  dialogo(`<h2>Menu</h2><div class="menu">
  ${installata() ? '' : invitoInstall ? '<button class="btn oro piccolo" data-act="installa">Installa l’app</button>'
    : '<p style="margin:0">Per installarla: menu ⋮ del browser, poi “Installa app” o “Aggiungi a schermata Home”.</p>'}
  <button class="btn tenue" data-act="modifica">Modifica nomi e pizze</button>
  <button class="btn tenue" data-act="regole">Regolamento e criteri</button>
  <button class="btn tenue" data-act="nuova">Nuova partita</button>
  <button class="btn tenue" data-act="chiudi-dlg">Chiudi</button></div>`);
}
function dlgNuova() {
  dialogo(`<h2>Nuova partita?</h2><p>Nomi, pizze e tutti i voti verranno cancellati. Non si può annullare.</p>
  <div class="menu"><button class="btn" data-act="nuova-ok">Cancella e ricomincia</button><button class="btn tenue" data-act="chiudi-dlg">Annulla</button></div>`);
}

/* ---------- Finale ---------- */
function lanciaFinale() {
  const cl = classifica(S);
  avviaFinale({
    el: $finale, cl, muto: S.muto,
    onMuto: (m) => { S.muto = m; salva(); },
    onFine: () => { S.fase = 'risultati'; salva(); vai(); },
  });
}

/* ---------- Eventi ---------- */
$app.addEventListener('input', (e) => {
  const i = e.target;
  if (i.dataset.nome !== undefined) S.nomi[+i.dataset.nome] = i.value;
  else if (i.dataset.marca !== undefined) S.marche[+i.dataset.marca] = i.value;
  else return;
  salva();
});

$app.addEventListener('click', (e) => {
  const sc = e.target.closest('.scala button');
  if (sc) return votaTap(sc);
  const b = e.target.closest('[data-act]');
  if (b) azione(b.dataset.act, b);
});
$dlg.addEventListener('click', (e) => {
  const b = e.target.closest('[data-act]');
  if (b) azione(b.dataset.act, b);
  else if (e.target === $dlg) chiudiDlg();
});

function votaTap(btn) {
  const pend = prossimo(S); if (!pend) return;
  const k = +btn.dataset.c, val = +btn.dataset.v;
  const v = S.voti[pend.p][pend.w].v;
  const eraVuoto = v[k] === null;
  v[k] = val;
  salva(); aggiornaVoto();
  if (eraVuoto) {
    const next = v.findIndex((x, j) => j > k && x === null);
    if (next >= 0) setTimeout(() => document.querySelector(`[data-riga="${next}"]`)?.scrollIntoView({ block: 'start', behavior: reduced ? 'auto' : 'smooth' }), 220);
  }
}

function azione(a, b) {
  switch (a) {
    case 'menu': dlgMenu(); break;
    case 'installa': { const i = invitoInstall; invitoInstall = null; chiudiDlg(); if (i) { i.prompt(); i.userChoice.catch(() => {}); } break; }
    case 'regole': dlgRegole(); break;
    case 'chiudi-dlg': chiudiDlg(); break;
    case 'modifica': chiudiDlg(); sess.modifica = true; vai(); break;
    case 'salva-setup': sess.modifica = false; salva(); vai(); break;
    case 'annulla-setup': sess.modifica = false; vai(); break;
    case 'inizia': S.fase = 'gara'; salva(); vai(); break;
    case 'pronto': { const { p, w } = prossimo(S); sess.pronto = `${p}-${w}`; vai(); break; }
    case 'conferma': {
      const pend = prossimo(S);
      if (!pend || !completo(S.voti[pend.p][pend.w].v)) return;
      S.voti[pend.p][pend.w].ok = true; sess.pronto = null; salva(); vai();
      try { navigator.vibrate && navigator.vibrate(25); } catch { /* ok */ }
      break;
    }
    case 'decreta': case 'rivedi': lanciaFinale(); break;
    case 'spareggio': S.spareggio = +b.dataset.i; salva(); vai(); lanciaFinale(); break;
    case 'annulla-spareggio': S.spareggio = null; salva(); vai(); break;
    case 'nuova': dlgNuova(); break;
    case 'nuova-ok': S = nuovoStato(S.muto); sess.pronto = null; sess.modifica = false; salva(); chiudiDlg(); vai(); break;
  }
}

render();
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}
