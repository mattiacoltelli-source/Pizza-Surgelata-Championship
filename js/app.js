import {
  TIPI, ID_TIPI, infoTipo, MAX_GUSTO, pulisciGusto, criteri, ORDINE_VOTO, prossimoCriterio, N_CRITERI, MAX_TOTALE, MIN_G, MAX_G, MIN_P, MAX_P, nuovoStato, impostaGiudici, impostaPizze, sanifica, prossimo,
  completo, totale, votati, nomeGiudice, nomePizza, classifica, premi, curiosita, fmt, fraseVittoria, PAROLE,
} from './logic.js';
import { pizzaSVG, trofeoSVG, logoSVG } from './pizza.js';
import { avviaCerimonia } from './cerimonia.js';
import { scegliFoto, imgPizza } from './foto.js';
import './pwa.js';
import { creaImmagine } from './esporta.js';
import { vRisultati as _vRisultati } from './risultati.js';

const KEY = 'psc.v1';
const KEY_VECCHIA = 'pscm.v1'; // salvataggio dell'anteprima /multi/: letto solo se manca quello principale
const $app = document.getElementById('app');
const $dlg = document.getElementById('dlg');
const $toast = document.getElementById('toast');
const $finale = document.getElementById('finale');
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- Stato e salvataggio ---------- */
function carica() {
  try {
    // Il salvataggio può essere del formato a 2 giudici (v1) o del formato attuale: sanifica() converte.
    for (const k of [KEY, KEY_VECCHIA]) {
      const raw = localStorage.getItem(k);
      if (raw) { const s = sanifica(JSON.parse(raw)); if (s) return s; }
    }
  } catch { /* storage non disponibile o dati rovinati */ }
  return nuovoStato();
}
let S = carica();
if (S.fase === 'setup') impostaGiudici(S, 2); // a ogni apertura in setup il selettore riparte da 2 giudici
let avvisato = false;
function salva() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); }
  catch { if (!avvisato) { avvisato = true; toast('Salvataggio non disponibile: se chiudi l’app la partita non verrà ripresa.'); } }
}
let tt;
function toast(msg) { $toast.textContent = msg; $toast.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => $toast.classList.remove('on'), 3600); }

// Solo memoria: chi ha già preso in mano il telefono. Dopo un riavvio si passa sempre da "passa il telefono".
const sess = { pronto: null, modifica: false };

/* ---------- Modalità: un telefono (default, offline) o più telefoni (js/online.js, caricato solo quando serve) ---------- */
// Chi arriva da un invito (link o QR con ?stanza=CODICE) va dritto alla modalità «Più telefoni», senza dover cercare il tasto.
const daInvito = new URLSearchParams(location.search).has('stanza');
let modo = daInvito || localStorage.getItem('psc.modo') === 'online' ? 'online' : 'locale';
let onlineMod = null;
const stanzaAperta = () => { try { return JSON.parse(localStorage.getItem('psc.on'))?.code || ''; } catch { return ''; } };
const barraModo = () => { const c = stanzaAperta(); return `<div class="modo" role="group" aria-label="Modalità di gioco"><button type="button" data-modo="locale" aria-pressed="${modo === 'locale'}">Un telefono</button><button type="button" data-modo="online" aria-pressed="${modo === 'online'}">Più telefoni${c ? '<i class="pt" aria-hidden="true"></i>' : ''}</button></div>${c ? `<p class="modo-aperta">Hai una partita aperta · stanza ${c}</p>` : ''}`; };
async function caricaOnline() {
  if (!onlineMod) { onlineMod = await import('./online.js'); onlineMod.avvia({ $app, $dlg, $finale, toast, dialogo, chiudiDlg }); }
  return onlineMod;
}
function setModo(m) {
  modo = m === 'online' ? 'online' : 'locale';
  try { localStorage.setItem('psc.modo', modo); } catch { /* ok */ }
  chiudiDlg();
  if (modo === 'locale') {
    onlineMod?.nascondi();
    if (new URLSearchParams(location.search).has('stanza')) history.replaceState(null, '', location.pathname); // uscendo dall'invito, un ricaricamento non riporta in stanza
  }
  vai();
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-modo]');
  if (b && b.dataset.modo !== modo && !(modo === 'locale' && S.fase !== 'setup')) setModo(b.dataset.modo);
});
const giudici = () => Array.from({ length: S.n }, (_, w) => w);

/* ---------- Viste ---------- */
const topbar = () => `<header class="top"><div class="marchio">${logoSVG(30)}<span>Pizza Surgelata<br>Championship</span></div>
<button class="icona" data-act="menu" aria-label="Menu">
<svg viewBox="0 0 24 24"><path d="M4 7h16M4 12h16M4 17h16"/></svg></button></header>`;

function vSetup() {
  const mod = sess.modifica, dis = mod ? 'disabled' : '', t = infoTipo(S.tipo, S.gusto);
  return `<section class="view">${topbar()}
  ${mod ? '' : barraModo()}
  <h1 class="titolo">Chi è la miglior <em>pizza surgelata</em> <span id="titolo-tipo">${esc(t.titolo)}</span>?</h1>
  <p class="sottotitolo">${PAROLE[S.np]} pizze, ${PAROLE[S.n].toLowerCase()} giudici, nove criteri. Si assaggia senza benda: marca e nome sono sotto gli occhi di tutti.</p>
  <div class="gruppo"><h2>Quanti giudici?</h2>
    <div class="quanti" role="group" aria-label="Numero di giudici">${Array.from({ length: MAX_G - MIN_G + 1 }, (_, i) => MIN_G + i).map((n) => `<button type="button" data-quanti="${n}" aria-pressed="${S.n === n}" ${dis}>${n}</button>`).join('')}</div>
  </div>
  <div class="gruppo inriga"><h2>Quante pizze?</h2>
    <div class="passo" role="group" aria-label="Numero di pizze">
      <button type="button" data-pizze="-1" aria-label="Una pizza in meno" ${dis || (S.np <= MIN_P ? 'disabled' : '')}>−</button>
      <output aria-live="polite"><b>${S.np}</b> pizze</output>
      <button type="button" data-pizze="1" aria-label="Una pizza in più" ${dis || (S.np >= MAX_P ? 'disabled' : '')}>+</button></div>
  </div>
  <div class="gruppo"><h2>Che pizza assaggiate?</h2>
    <div class="tipi" role="group" aria-label="Tipo di pizza">${ID_TIPI.map((id) => (id === 'custom' && S.tipo === 'custom')
      ? `<label class="tipo tipo-custom">${pizzaSVG(3, { size: 26, cut: false, tipo: 'custom', label: '' })}<input data-gusto value="${esc(S.gusto)}" placeholder="Personalizzata: es. prosciutto e funghi" aria-label="Cosa c’è sulla pizza personalizzata" maxlength="${MAX_GUSTO}" autocomplete="off" enterkeyhint="done"></label>`
      : `<button type="button" class="tipo" data-tipo="${id}" aria-pressed="${S.tipo === id}" ${dis}>${pizzaSVG(3, { size: id === 'custom' ? 26 : 44, cut: false, tipo: id, label: '' })}<span>${TIPI[id].nome}</span></button>`).join('')}</div>
    ${mod ? '<p class="nota">Per cambiare tipo di pizza, numero di pizze o di giudici serve una nuova partita.</p>' : ''}
  </div>
  <div class="gruppo"><h2>I giudici</h2>
    ${giudici().map((w) => `<label class="campo"><span class="sr" hidden>Giudice ${w + 1}</span><input data-nome="${w}" value="${esc(S.nomi[w])}" placeholder="Giudice ${w + 1}" maxlength="24" autocomplete="off" enterkeyhint="next"></label>`).join('')}
  </div>
  <div class="gruppo"><h2>Le pizze in gara</h2>
    ${Array.from({ length: S.np }, (_, p) => `<div class="riga-pizza">${pizzaSVG(p + 1, { size: 52, cut: false, tipo: S.tipo })}
      <label class="campo"><span class="sr" hidden>Pizza ${p + 1}</span><input data-marca="${p}" value="${esc(S.marche[p])}" placeholder="Pizza ${p + 1}: marca e nome" maxlength="40" autocomplete="off" enterkeyhint="${p === S.np - 1 ? 'done' : 'next'}"></label>
      <button type="button" class="foto-btn ${S.foto[p] ? 'piena' : ''}" data-act="foto" data-p="${p}" aria-label="${S.foto[p] ? 'Foto della confezione della pizza ' + (p + 1) + ': cambia o rimuovi' : 'Aggiungi la foto della confezione della pizza ' + (p + 1)}">${S.foto[p] ? `<img src="${S.foto[p]}" alt="">` : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h3l1.5-2h7L17 8h3v11H4z"/><circle cx="12" cy="13" r="3.2"/></svg>'}</button></div>`).join('')}
  </div>
  <div class="azioni"><button class="btn" data-act="${mod ? 'salva-setup' : 'inizia'}">${mod ? 'Salva' : 'Inizia la gara'}</button>
  ${mod ? '<button class="btn tenue" data-act="annulla-setup">Annulla</button>' : '<button class="link" data-act="regole">Leggi il regolamento</button>'}</div>
  </section>`;
}

const striscia = (cur) => `<div class="striscia">${Array.from({ length: S.np }, (_, p) => {
  const ok = S.voti[p].filter((x) => x.ok).length;
  return `<div class="pz ${ok === S.n ? 'fatta' : ''} ${cur === p ? 'attuale' : ''}">${pizzaSVG(p + 1, { size: 54, cut: false, tipo: S.tipo })}<span class="pip ${S.n > 4 ? 'fitto' : ''}" aria-label="${ok} di ${S.n} giudici hanno votato">${S.voti[p].map((x) => `<i class="${x.ok ? 'ok' : ''}"></i>`).join('')}</span></div>`;
}).join('')}</div>`;

const avanzamento = () => {
  const tot = S.np * S.n, fatti = S.voti.reduce((a, r) => a + r.filter((x) => x.ok).length, 0);
  return `<div class="avanz" role="progressbar" aria-valuemin="0" aria-valuemax="${tot}" aria-valuenow="${fatti}" aria-label="Avanzamento della gara"><span>${fatti} di ${tot} schede completate</span><div class="barra"><i style="transform:scaleX(${fatti / tot})"></i></div></div>`;
};

function vPassa() {
  const { p, w } = prossimo(S);
  const primo = p === 0 && w === 0 && votati(S.voti[0][0].v) === 0;
  const bozza = votati(S.voti[p][w].v) > 0;
  return `<section class="view">${topbar()}
  ${striscia(p)}
  ${avanzamento()}
  <div class="passa">
    <p class="piccolo-testo">${primo ? 'Si comincia con' : 'Passa il telefono a'}</p>
    <h1 class="nome g${w}">${esc(nomeGiudice(S, w))}</h1>
    <div class="scheda-pizza">${imgPizza(S, p, { size: 76, label: '', tipo: S.tipo })}<div>${S.marche[p].trim() ? `<span>Pizza ${p + 1}</span>` : ''}<b>${esc(nomePizza(S, p))}</b></div></div>
    <p class="riservato">I voti restano nascosti ${S.n === 2 ? 'all’altro giudice' : 'agli altri giudici'} fino alla rivelazione finale.</p>
  </div>
  <button class="btn ${w < 2 ? (w ? 'verde' : 'oro') : `gc g${w}`}" data-act="pronto">${bozza ? 'Riprendo i miei voti' : `Sono ${esc(nomeGiudice(S, w))}, voto`}</button>
  </section>`;
}

function vVoto() {
  const { p, w } = prossimo(S);
  const v = S.voti[p][w].v, CR = criteri(S.tipo, S.gusto);
  return `<section class="view votazione">
  <div class="testa-voto"><div class="riga">
    <div><span class="chip g${w}">${esc(nomeGiudice(S, w))}</span><h2>${S.marche[p].trim() ? `Pizza ${p + 1} · ${esc(nomePizza(S, p))}` : esc(nomePizza(S, p))}</h2></div>
    <div class="punti" aria-live="polite"><span id="tot">${totale(v)}</span> <small>/ ${MAX_TOTALE}</small></div></div>
    <div class="barra" aria-hidden="true"><i id="barra"></i></div></div>
  <p class="legenda">Scala di voto: 1 = pessimo · 6 = sufficiente · 10 = eccezionale. Ogni criterio si valuta per conto suo.</p>
  ${ORDINE_VOTO.map((k) => { const c = CR[k]; return `<div class="crit" data-riga="${k}"><h3><span>${esc(c.nome)}${c.peso > 1 ? ' <em class="doppio">vale doppio</em>' : ''}</span><output id="o${k}">${v[k] ?? ''}</output></h3><p>${esc(c.hint)}</p>
    <div class="scala" role="group" aria-label="Voto per ${esc(c.nome)}">${Array.from({ length: 10 }, (_, i) => `<button type="button" data-c="${k}" data-v="${i + 1}" aria-pressed="${v[k] === i + 1}" class="${i === 5 ? 'ancora' : ''}">${i + 1}</button>`).join('')}</div></div>`; }).join('')}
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
  const ultimo = p === S.np - 1 && w === S.n - 1;
  b.textContent = ok ? (ultimo ? 'Conferma l’ultimo voto' : 'Conferma e passa il telefono') : `Mancano ${man} ${man === 1 ? 'voto' : 'voti'}`;
}

function vFine() {
  return `<section class="view">${topbar()}
  <div class="fine">
    <div class="piatto">${Array.from({ length: S.np }, (_, p) => pizzaSVG(p + 1, { size: 90, cut: true, tipo: S.tipo })).join('')}</div>
    <h1>Tutti i voti sono dentro.</h1>
    <p>Nessuno ha visto i voti ${S.n === 2 ? 'dell’altro' : 'degli altri'}. Ora si scopre quale pizza vince.</p>
    <button class="btn oro grande" data-act="decreta">DECRETA LA VINCITRICE</button>
  </div></section>`;
}

const vRisultati = () => _vRisultati(S, { topbar });

/* ---------- Render ---------- */
let vistaCorrente = '';
function render(silenzioso = false) {
  if (modo === 'online') {
    caricaOnline().then((m) => m.mostra()).catch((e) => { console.warn(e); toast('Per giocare su più telefoni serve internet.'); modo = 'locale'; render(); });
    return;
  }
  let nome, html;
  if (S.fase === 'setup' || sess.modifica) { nome = 'setup'; html = vSetup(); }
  else if (S.fase === 'risultati' && !prossimo(S)) { nome = 'risultati'; html = vRisultati(); }
  else if (!prossimo(S)) { nome = 'fine'; html = vFine(); }
  else {
    const { p, w } = prossimo(S);
    if (sess.pronto === `${p}-${w}`) { nome = 'voto'; html = vVoto(); } else { nome = 'passa'; html = vPassa(); }
  }
  $app.innerHTML = `<div class="app">${html}</div>`;
  if (silenzioso) { const v = $app.querySelector('.view'); if (v) v.style.animation = 'none'; }
  if (nome === 'voto') aggiornaVoto();
  if (nome !== vistaCorrente) window.scrollTo(0, 0);
  vistaCorrente = nome;
}
function vai() { vistaCorrente = ''; render(); }

/* ---------- Dialog ---------- */
function dialogo(html) { $dlg.innerHTML = `<div class="dlg">${html}</div>`; if (!$dlg.open) $dlg.showModal(); $dlg.focus({ preventScroll: true }); }
function chiudiDlg() { if ($dlg.open) $dlg.close(); }
function regole() {
  const t = infoTipo(S.tipo, S.gusto), n = S.n;
  const R = [
    `La gara prevede ${S.np} pizze surgelate di marche diverse, tutte della categoria ${t.nome.toLowerCase()}.`,
    'Marca e nome restano visibili a ' + (n === 2 ? 'entrambi' : 'tutti') + ' i giudici.',
  ];
  if (n === 2) R.push(`Ogni pizza viene divisa in 4 quartini, ma se ne cuociono solo 2: uno per ciascun giudice. Ogni giudice assaggia così ${S.np} quartini, uno per pizza.`);
  else R.push(`Ogni pizza viene divisa in tante fette quanti sono i giudici (${n}): ogni giudice assaggia una fetta di ogni pizza.`);
  R.push('Dopo ogni assaggio, ciascun giudice assegna autonomamente un voto da 1 a 10 a ogni criterio.',
    'Si sommano i 9 voti di ciascun giudice, ma il “Gusto complessivo” vale doppio: il suo voto conta due volte, perché conta soprattutto quanto è buona la pizza. Ogni pizza può ottenere un massimo di 100 punti per giudice.',
    n === 2 ? 'Per la classifica si calcola la media dei due punteggi totali. La media più alta decreta la vincitrice.'
      : `Per la classifica si calcola la media ${n === 8 ? 'degli' : 'dei'} ${n} punteggi totali. La media più alta decreta la vincitrice.`,
    'In caso di parità vale la media del criterio “Gusto complessivo”. Se la parità resta, si decide con ' + (n === 2 ? 'un quartino' : 'una fetta') + ' dal freezer.');
  return R;
}
function dlgRegole() {
  dialogo(`<h2>Regolamento</h2><ol class="regole">${regole().map((r) => `<li>${esc(r)}</li>`).join('')}</ol>
  <h2>I nove criteri</h2><ul class="criteri-elenco">${ORDINE_VOTO.map((k) => criteri(S.tipo, S.gusto)[k]).map((c) => `<li><b>${esc(c.nome)}${c.peso > 1 ? ' <em class="doppio">vale doppio</em>' : ''}</b><span>${esc(c.hint)}</span></li>`).join('')}</ul>
  <p>Scala di voto: 1 = pessimo · 6 = sufficiente · 10 = eccezionale. Ogni criterio si valuta per conto suo.</p>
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
/* ---------- Immagine della classifica ---------- */
let anteprima = null;
async function condividi() {
  toast('Preparo l’immagine…');
  try {
    const blob = await creaImmagine(S, classifica(S));
    if (anteprima) URL.revokeObjectURL(anteprima.url);
    anteprima = { blob, url: URL.createObjectURL(blob), file: new File([blob], 'classifica-storia.png', { type: 'image/png' }) };
    const puoCondividere = !!(navigator.canShare && navigator.canShare({ files: [anteprima.file] }));
    $toast.classList.remove('on');
    dialogo(`<h2>La classifica per la storia</h2><img class="anteprima" src="${anteprima.url}" alt="Anteprima della classifica finale">
      <div class="menu">${puoCondividere ? '<button class="btn oro" data-act="invia-img">Condividi</button>' : ''}
      <button class="btn ${puoCondividere ? 'tenue' : 'oro'}" data-act="salva-img">Salva l’immagine</button>
      <button class="btn tenue" data-act="chiudi-dlg">Chiudi</button></div>`);
  } catch (e) { console.error(e); toast('Non riesco a creare l’immagine. Riprova.'); }
}
async function inviaImmagine() {
  if (!anteprima) return;
  try { await navigator.share({ files: [anteprima.file], title: 'Pizza Surgelata Championship' }); }
  catch (e) { if (e.name !== 'AbortError') toast('Condivisione non riuscita: usa “Salva l’immagine”.'); }
}
function salvaImmagine() {
  if (!anteprima) return;
  const a = document.createElement('a'); a.href = anteprima.url; a.download = 'classifica-storia.png';
  document.body.appendChild(a); a.click(); a.remove(); toast('Immagine salvata');
}
$dlg.addEventListener('close', () => { if (anteprima) { URL.revokeObjectURL(anteprima.url); anteprima = null; } });

function lanciaFinale() {
  avviaCerimonia({
    el: $finale, s: S, muto: S.muto,
    onMuto: (m) => { S.muto = m; salva(); },
    onCondividi: condividi,
    onFine: () => { S.fase = 'risultati'; salva(); vai(); },
  });
}

/* ---------- Eventi ---------- */
$app.addEventListener('input', (e) => {
  if (modo === 'online') return;
  const i = e.target;
  if (i.dataset.nome !== undefined) S.nomi[+i.dataset.nome] = i.value;
  else if (i.dataset.marca !== undefined) S.marche[+i.dataset.marca] = i.value;
  else if (i.dataset.gusto !== undefined) { S.gusto = i.value.slice(0, MAX_GUSTO); const h = document.getElementById('titolo-tipo'); if (h) h.textContent = infoTipo(S.tipo, S.gusto).titolo; }
  else return;
  salva();
});

$app.addEventListener('click', (e) => {
  if (modo === 'online') return;
  const sc = e.target.closest('.scala button');
  if (sc) return votaTap(sc);
  const q = e.target.closest('[data-quanti]');
  if (q) { if (S.fase !== 'setup' || sess.modifica) return; impostaGiudici(S, +q.dataset.quanti); salva(); return render(true); }
  const np = e.target.closest('[data-pizze]');
  if (np) { if (S.fase !== 'setup' || sess.modifica) return; impostaPizze(S, S.np + +np.dataset.pizze); salva(); return render(true); }
  const tp = e.target.closest('[data-tipo]');
  if (tp) { if (S.fase !== 'setup' || sess.modifica) return; S.tipo = tp.dataset.tipo; salva(); render(true); if (S.tipo === 'custom') document.querySelector('[data-gusto]')?.focus(); return; }
  const b = e.target.closest('[data-act]');
  if (b) azione(b.dataset.act, b);
});
$dlg.addEventListener('click', (e) => {
  if (modo === 'online') { if (e.target === $dlg) chiudiDlg(); return; }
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
    const next = prossimoCriterio(v, k);
    if (next >= 0) setTimeout(() => document.querySelector(`[data-riga="${next}"]`)?.scrollIntoView({ block: 'start', behavior: reduced ? 'auto' : 'smooth' }), 220);
  }
}

async function scegli(p) {
  try { const d = await scegliFoto(); if (!d) return; S.foto[p] = d; salva(); render(true); }
  catch { toast('Non riesco a usare questa foto: prova con un’altra.'); }
}
function dlgFoto(p) {
  dialogo(`<h2>Pizza ${p + 1}</h2><img class="foto-grande" src="${S.foto[p]}" alt="Foto della confezione">
  <button class="btn" data-act="foto-cambia" data-p="${p}">Cambia foto</button>
  <button class="btn tenue" data-act="foto-togli" data-p="${p}">Rimuovi foto</button>
  <button class="link" data-act="chiudi-dlg">Chiudi</button>`);
}
function azione(a, b) {
  switch (a) {
    case 'menu': dlgMenu(); break;
    case 'regole': dlgRegole(); break;
    case 'installa': { const i = invitoInstall; invitoInstall = null; chiudiDlg(); if (i) { i.prompt(); i.userChoice.catch(() => {}); } break; }
    case 'chiudi-dlg': chiudiDlg(); break;
    case 'foto': { const p = +b.dataset.p; if (S.foto[p]) dlgFoto(p); else scegli(p); break; }
    case 'foto-cambia': chiudiDlg(); scegli(+b.dataset.p); break;
    case 'foto-togli': S.foto[+b.dataset.p] = ''; salva(); chiudiDlg(); render(true); break;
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
    case 'condividi': condividi(); break;
    case 'invia-img': inviaImmagine(); break;
    case 'salva-img': salvaImmagine(); break;
    case 'spareggio': S.spareggio = +b.dataset.i; salva(); vai(); lanciaFinale(); break;
    case 'annulla-spareggio': S.spareggio = null; salva(); vai(); break;
    case 'nuova': dlgNuova(); break;
    case 'nuova-ok': S = nuovoStato(S.muto); sess.pronto = null; sess.modifica = false; salva(); chiudiDlg(); vai(); break;
  }
}

render();
