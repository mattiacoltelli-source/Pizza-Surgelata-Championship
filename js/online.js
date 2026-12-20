// Modalità "più telefoni": ogni giudice vota dal proprio cellulare, la partita è condivisa tramite Supabase.
// Caricato solo quando serve (import dinamico da app.js): la modalità "un telefono" resta offline e non lo usa.
// Tutto passa dalle funzioni psc_* del database (schema privato): vedi online/supabase/psc_online.sql.
import { TIPI, ID_TIPI, infoTipo, MAX_GUSTO, criteri, N_CRITERI, MAX_TOTALE, MIN_P, MAX_P, PAROLE, completo, totale, votati, nomePizza } from './logic.js';
import { pizzaSVG, logoSVG } from './pizza.js';
import { avviaCerimonia } from './cerimonia.js';
import { creaImmagine } from './esporta.js';
import { vRisultati } from './risultati.js';
import { classifica } from './logic.js';

const SUPABASE_URL = 'https://quwkqaovjxczuahjcmmh.supabase.co';
const SUPABASE_KEY = 'sb_publishable_1FWxC_BAnvblEtpTdUXrEg_iLKZDb6d'; // chiave pubblica: l'accesso ai dati passa solo dalle funzioni psc_*
const KEY_SESS = 'psc.on', KEY_NOME = 'psc.nome', KEY_BOZZA = 'psc.on.bozza';
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ERR = {
  stanza_inesistente: 'Stanza non trovata: controlla il codice.', partita_iniziata: 'La partita è già iniziata. Per rientrare usa lo stesso nome di prima.',
  stanza_piena: 'La stanza è piena (8 giudici).', nome_mancante: 'Scrivi il tuo nome.', servono_due_giudici: 'Servono almeno due giudici.',
  mancano_voti: 'Mancano ancora dei voti.', non_autorizzato: 'Sessione non più valida: rientra nella stanza.', solo_organizzatore: 'Può farlo solo l’organizzatore.',
};

let C = null; // contesto fornito da app.js: { $app, $dlg, $finale, toast, dialogo, chiudiDlg, setModo, topbar }
const O = { live: false, sb: null, ch: null, sess: null, st: null, nome: '', bozza: {}, pizza: null, ceri: false, ceriVista: false, muto: false, caricando: false, offline: false, msg: '', timer: null, pending: null };
let attiva = false;

const leggi = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const scrivi = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage pieno */ } };

/* ---------- Rete ---------- */
async function client() {
  if (O.sb) return O.sb;
  const { createClient } = await import('../vendor/supabase-sdk.js');
  O.sb = createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
  return O.sb;
}
async function rpc(fn, args) {
  const sb = await client();
  const { data, error } = await sb.rpc(fn, args);
  if (error) throw new Error(error.message);
  return data;
}
const testoErr = (e) => ERR[e.message] || (navigator.onLine === false ? 'Sei offline.' : 'Qualcosa non ha funzionato. Riprova.');

async function refresh(forza = false) {
  if (!O.sess) return;
  if (O.pending) return O.pending;
  O.pending = (async () => {
    try {
      const st = await rpc('psc_state', { p_code: O.sess.code, p_token: O.sess.token });
      const eraOff = O.offline; O.offline = false; if (eraOff) render();
      if (forza || !O.st || st.rev !== O.st.rev) { const prima = O.st?.fase; O.st = st; dopoStato(prima); render(); }
      else if (O.caricando) { O.caricando = false; render(); }
    } catch (e) {
      if (e.message === 'non_autorizzato' || e.message === 'stanza_inesistente') { C.toast(ERR[e.message]); esciStanza(); }
      else { const eraOn = !O.offline; O.offline = true; if (eraOn || !O.st) render(); }
    } finally { O.pending = null; }
  })();
  return O.pending;
}

async function collega() {
  scollega();
  if (!O.sess) return;
  try {
    const sb = await client();
    O.ch = sb.channel('psc:' + O.sess.code).on('broadcast', { event: 'update' }, () => refresh())
      .subscribe((stato) => { const v = stato === 'SUBSCRIBED'; if (v !== O.live) { O.live = v; render(); } });
  } catch { /* resta il polling */ }
  O.timer = setInterval(() => { if (!document.hidden) refresh(); }, 5000);
}
function scollega() {
  clearInterval(O.timer); O.timer = null;
  if (O.ch && O.sb) { try { O.sb.removeChannel(O.ch); } catch { /* ok */ } }
  O.ch = null; O.live = false;
}

/* ---------- Stato derivato ---------- */
function dopoStato(prima) {
  const st = O.st;
  if (st.fase === 'lobby' && prima && prima !== 'lobby') { O.bozza = {}; O.pizza = null; O.ceriVista = false; salvaBozza(); }
  if (st.fase === 'reveal' && (prima !== 'reveal') && !O.ceri) { O.ceriVista = false; lanciaCerimonia(); }
  else if (st.fase === 'reveal' && !O.ceri && !O.ceriVista) lanciaCerimonia();
}
// Stato nello stesso formato della modalità "un telefono", per riusare classifica, risultati e cerimonia.
function stato() {
  const st = O.st, np = st.setup.np, n = st.judges.length;
  const nomi = Array(8).fill(''); st.judges.forEach((j) => { nomi[j.slot] = j.nome; });
  const marche = Array.from({ length: MAX_P }, (_, i) => st.setup.marche[i] || '');
  const voti = Array.from({ length: np }, () => Array.from({ length: n }, () => ({ v: Array(N_CRITERI).fill(null), ok: false })));
  (st.votes || []).forEach((x) => { if (voti[x.pizza]?.[x.slot]) voti[x.pizza][x.slot] = { v: x.v, ok: true }; });
  return { v: 3, fase: 'risultati', tipo: st.setup.tipo, gusto: st.setup.gusto, n, np, nomi, marche, voti, spareggio: st.spareggio, muto: O.muto };
}
const sono = () => O.st.me;
const orga = () => O.st.me === 0;
const fatto = (p, slot) => O.st.done.some((d) => d.pizza === p && d.slot === slot);
const mio = (p) => O.st.mine.find((m) => m.pizza === p)?.v || null;
const tuttiHannoVotato = () => O.st.done.length >= O.st.judges.length * O.st.setup.np;
const salvaBozza = () => scrivi(KEY_BOZZA, O.sess ? { code: O.sess.code, b: O.bozza } : null);

/* ---------- Viste ---------- */
const barraModo = (attivo) => `<div class="modo" role="group" aria-label="Modalità di gioco">
  <button type="button" data-modo="locale" aria-pressed="${attivo === 'locale'}">Un telefono</button>
  <button type="button" data-modo="online" aria-pressed="${attivo === 'online'}">Più telefoni</button></div>`;
const rete = () => O.offline ? ['off', 'Offline'] : O.live ? ['on', 'Connesso'] : ['mid', 'Connessione…'];
const top = () => `<header class="top"><div class="marchio">${logoSVG(30)}<span>Pizza Surgelata<br>Championship</span></div>
${O.sess ? `<span class="rete ${rete()[0]}" role="status">${rete()[1]}</span>` : ''}
<button class="icona" data-on="menu" aria-label="Menu"><svg viewBox="0 0 24 24"><path d="M4 7h16M4 12h16M4 17h16"/></svg></button></header>`;
const msg = () => (O.msg ? `<p class="avviso-on" role="alert">${esc(O.msg)}</p>` : '') + (O.offline ? '<p class="avviso-on">Connessione assente: riprovo da solo.</p>' : '');

function vHome() {
  const url = new URLSearchParams(location.search).get('stanza') || '';
  return `<section class="view"><header class="top"><div class="marchio">${logoSVG(30)}<span>Pizza Surgelata<br>Championship</span></div></header>
  ${barraModo('online')}
  <h1 class="titolo">Tutti i giudici, <em>ognuno col suo telefono</em></h1>
  <p class="sottotitolo">Una partita condivisa: ognuno vota in segreto e i risultati si svelano insieme.</p>
  ${msg()}
  <div class="gruppo"><h2>Il tuo nome</h2><label class="campo"><span class="sr" hidden>Il tuo nome</span><input data-on-nome value="${esc(O.nome)}" placeholder="Come ti chiami?" maxlength="24" autocomplete="given-name" enterkeyhint="done"></label></div>
  <div class="azioni"><button class="btn oro" data-on="crea">Crea una partita</button></div>
  <div class="gruppo"><h2>Oppure entra con un codice</h2><label class="campo"><span class="sr" hidden>Codice della stanza</span><input class="codice-in" data-on-codice value="${esc(url.toUpperCase())}" placeholder="CODICE" maxlength="5" autocapitalize="characters" autocomplete="off" spellcheck="false" enterkeyhint="go"></label>
  <button class="btn tenue" data-on="entra">Entra nella stanza</button></div></section>`;
}

function vCarico() {
  return `<section class="view">${top()}<div class="passa"><p class="piccolo-testo">${O.offline ? 'Non riesco a collegarmi' : 'Mi collego alla stanza…'}</p></div>
  ${msg()}<button class="btn tenue" data-on="esci-stanza">Esci</button></section>`;
}

function vLobby() {
  const st = O.st, su = st.setup, host = orga(), t = infoTipo(su.tipo, su.gusto), dis = host ? '' : 'disabled';
  const link = `${location.origin}${location.pathname}?stanza=${st.code}`;
  return `<section class="view">${top()}
  <div class="stanza"><span class="piccolo-testo">Codice della stanza</span><b class="codice" aria-label="Codice ${st.code.split('').join(' ')}">${st.code}</b>
    <button class="btn tenue piccolo" data-on="invita" data-link="${esc(link)}">Invita gli amici</button></div>
  ${msg()}
  <div class="gruppo"><h2>Giudici in stanza (<span id="n-giud">${st.judges.length}</span>)</h2><ul class="giudici" id="lista-giudici">${listaGiudici()}</ul></div>
  <div class="gruppo"><h2>Che pizza assaggiate?</h2>
    <div class="tipi" role="group" aria-label="Tipo di pizza">${ID_TIPI.map((id) => (id === 'custom' && su.tipo === 'custom')
      ? `<label class="tipo tipo-custom">${pizzaSVG(3, { size: 26, cut: false, tipo: 'custom', label: '' })}<input data-on-gusto value="${esc(su.gusto)}" placeholder="Personalizzata: es. prosciutto e funghi" maxlength="${MAX_GUSTO}" autocomplete="off" ${dis}></label>`
      : `<button type="button" class="tipo" data-on-tipo="${id}" aria-pressed="${su.tipo === id}" ${dis}>${pizzaSVG(3, { size: id === 'custom' ? 26 : 44, cut: false, tipo: id, label: '' })}<span>${TIPI[id].nome}</span></button>`).join('')}</div></div>
  <div class="gruppo inriga"><h2>Quante pizze?</h2><div class="passo" role="group" aria-label="Numero di pizze">
    <button type="button" data-on-pizze="-1" aria-label="Una pizza in meno" ${dis || (su.np <= MIN_P ? 'disabled' : '')}>−</button>
    <output aria-live="polite"><b>${su.np}</b> pizze</output>
    <button type="button" data-on-pizze="1" aria-label="Una pizza in più" ${dis || (su.np >= MAX_P ? 'disabled' : '')}>+</button></div></div>
  <div class="gruppo"><h2>Le pizze in gara</h2>${Array.from({ length: su.np }, (_, p) => host
    ? `<div class="riga-pizza">${pizzaSVG(p + 1, { size: 52, cut: false, tipo: su.tipo })}<label class="campo"><span class="sr" hidden>Pizza ${p + 1}</span><input data-on-marca="${p}" value="${esc(su.marche[p] || '')}" placeholder="Pizza ${p + 1}: marca e nome" maxlength="40" autocomplete="off"></label></div>`
    : `<div class="riga-pizza">${pizzaSVG(p + 1, { size: 52, cut: false, tipo: su.tipo })}<b>${esc(su.marche[p] || 'Pizza ' + (p + 1))}</b></div>`).join('')}</div>
  <div class="azioni">${host
    ? `<button class="btn" data-on="inizia" ${st.judges.length < 2 ? 'disabled' : ''}>${st.judges.length < 2 ? 'Aspetto almeno un altro giudice' : 'Inizia la gara'}</button>`
    : '<p class="nota">Aspetta che l’organizzatore avvii la gara. Tipo e pizze li decide lui.</p>'}</div>
  <p class="piccolo-testo" style="margin-top:14px">Tipo di pizza: ${esc(t.nome)}</p></section>`;
}
const listaGiudici = () => O.st.judges.map((j) => `<li class="g${j.slot}"><span class="pallino"></span>${esc(j.nome)}${j.slot === 0 ? ' <small>organizzatore</small>' : ''}${j.slot === O.st.me ? ' <small>tu</small>' : ''}</li>`).join('');

function vGara() {
  const st = O.st, su = st.setup, me = sono(), np = su.np, nj = st.judges.length;
  const miei = Array.from({ length: np }, (_, p) => fatto(p, me));
  const finito = miei.every(Boolean), tot = np * nj, fatti = st.done.length;
  const attesa = st.judges.filter((j) => !Array.from({ length: np }, (_, p) => fatto(p, j.slot)).every(Boolean)).map((j) => esc(j.nome));
  return `<section class="view">${top()}
  <div class="striscia" style="grid-template-columns:repeat(${Math.min(np, 5)},1fr)">${Array.from({ length: np }, (_, p) => {
    const ok = st.judges.filter((j) => fatto(p, j.slot)).length;
    return `<div class="pz ${ok === nj ? 'fatta' : ''}">${pizzaSVG(p + 1, { size: 54, cut: false, tipo: su.tipo })}<span class="pip ${nj > 4 ? 'fitto' : ''}">${st.judges.map((j) => `<i class="${fatto(p, j.slot) ? 'ok' : ''}"></i>`).join('')}</span></div>`;
  }).join('')}</div>
  <div class="avanz" role="progressbar" aria-valuemin="0" aria-valuemax="${tot}" aria-valuenow="${fatti}"><span>${fatti} di ${tot} schede completate</span><div class="barra"><i style="transform:scaleX(${fatti / tot})"></i></div></div>
  ${msg()}
  <div class="gruppo"><h2>${finito ? 'Hai votato tutto' : 'Assaggia e vota'}</h2>
  ${Array.from({ length: np }, (_, p) => `<button class="voce-pizza ${miei[p] ? 'fatta' : ''}" data-on-vota="${p}">${pizzaSVG(p + 1, { size: 46, cut: false, tipo: su.tipo })}<span><b>${esc(nomePizza(stato0(), p))}</b><small>${miei[p] ? `Il tuo voto: ${totale(mio(p))} / ${MAX_TOTALE} · tocca per modificare` : 'Da votare'}</small></span></button>`).join('')}</div>
  ${finito ? `<p class="nota">${tuttiHannoVotato() ? 'Hanno votato tutti.' : `Aspettiamo ${attesa.join(', ')}.`}</p>` : ''}
  <div class="azioni">${orga()
    ? `<button class="btn oro grande" data-on="svela" ${tuttiHannoVotato() ? '' : 'disabled'}>${tuttiHannoVotato() ? 'SVELA I RISULTATI' : 'Aspetto i voti degli altri'}</button>`
    : (tuttiHannoVotato() ? '<p class="nota">Ora l’organizzatore svelerà i risultati.</p>' : '')}</div></section>`;
}
const stato0 = () => ({ marche: Array.from({ length: MAX_P }, (_, i) => O.st.setup.marche[i] || ''), np: O.st.setup.np });

function vVoto() {
  const p = O.pizza, su = O.st.setup, v = O.bozza[p], CR = criteri(su.tipo, su.gusto), me = sono();
  return `<section class="view votazione">
  <div class="testa-voto"><div class="riga"><div><span class="chip g${me}">${esc(O.st.judges[me].nome)}</span><h2>${su.marche[p] ? `Pizza ${p + 1} · ${esc(su.marche[p])}` : `Pizza ${p + 1}`}</h2></div>
    <div class="punti" aria-live="polite"><span id="tot">${totale(v)}</span> <small>/ ${MAX_TOTALE}</small></div></div><div class="barra" aria-hidden="true"><i id="barra"></i></div></div>
  <p class="legenda">Scala di voto: 1 = pessimo · 6 = sufficiente · 10 = eccezionale. Il tuo voto resta segreto fino alla rivelazione.</p>
  ${CR.map((c, k) => `<div class="crit" data-riga="${k}"><h3><span>${esc(c.nome)}</span><output id="o${k}">${v[k] ?? ''}</output></h3><p>${esc(c.hint)}</p>
    <div class="scala" role="group" aria-label="Voto per ${esc(c.nome)}">${Array.from({ length: 10 }, (_, i) => `<button type="button" data-c="${k}" data-v="${i + 1}" aria-pressed="${v[k] === i + 1}" class="${i === 5 ? 'ancora' : ''}">${i + 1}</button>`).join('')}</div></div>`).join('')}
  <div class="barra-conferma"><button class="btn tenue piccolo" data-on="indietro">Indietro</button><button class="btn" id="conferma" data-on="conferma" disabled></button></div></section>`;
}
function aggiornaVoto() {
  const v = O.bozza[O.pizza];
  document.querySelectorAll('.scala button').forEach((b) => b.setAttribute('aria-pressed', String(v[+b.dataset.c] === +b.dataset.v)));
  v.forEach((x, k) => { document.getElementById('o' + k).textContent = x ?? ''; });
  document.getElementById('tot').textContent = totale(v);
  document.getElementById('barra').style.transform = `scaleX(${votati(v) / N_CRITERI})`;
  const b = document.getElementById('conferma'), man = N_CRITERI - votati(v);
  b.disabled = !completo(v) || !!O.pending2;
  b.textContent = completo(v) ? 'Conferma il voto' : `Mancano ${man} ${man === 1 ? 'voto' : 'voti'}`;
}

function vAttesaCeri() {
  return `<section class="view">${top()}<div class="fine"><h1>La rivelazione è in corso…</h1><button class="btn oro" data-on="rivedi">Guarda la cerimonia</button></div></section>`;
}

function vRis() {
  const S = stato();
  return vRisultati(S, { topbar: top, ospite: !orga() });
}

/* ---------- Render ---------- */
function render() {
  if (!attiva || !C) return;
  if (!C.$finale.hidden) return; // cerimonia in corso
  const st = O.st;
  let nome, html;
  if (!O.sess) { nome = 'home'; html = vHome(); }
  else if (!st) { nome = 'carico'; html = vCarico(); }
  else if (st.fase === 'lobby') {
    // l'organizzatore sta scrivendo: non si ridisegna la pagina, si aggiorna solo l'elenco dei giudici
    const a = document.activeElement;
    if (a && a.tagName === 'INPUT' && C.$app.contains(a) && C.$app.querySelector('#lista-giudici')) {
      C.$app.querySelector('#lista-giudici').innerHTML = listaGiudici();
      const n = C.$app.querySelector('#n-giud'); if (n) n.textContent = st.judges.length;
      return;
    }
    nome = 'lobby'; html = vLobby();
  }
  else if (st.fase === 'gara') { if (O.pizza !== null && O.bozza[O.pizza]) { nome = 'voto'; html = vVoto(); } else { O.pizza = null; nome = 'gara'; html = vGara(); } }
  else if (st.fase === 'reveal' && !O.ceriVista) { nome = 'ceri'; html = vAttesaCeri(); }
  else { nome = 'ris'; html = vRis(); }
  const prima = C.$app.dataset.on;
  C.$app.innerHTML = `<div class="app">${html}</div>`;
  C.$app.dataset.on = nome;
  if (nome === prima) { const v = C.$app.querySelector('.view'); if (v) v.style.animation = 'none'; } // stessa schermata aggiornata: niente dissolvenza
  if (nome === 'voto') aggiornaVoto();
  if (nome !== prima) window.scrollTo(0, 0);
}

/* ---------- Cerimonia ---------- */
function lanciaCerimonia() {
  if (!O.st || O.ceri) return;
  O.ceri = true;
  avviaCerimonia({
    el: C.$finale, s: stato(), muto: O.muto, onMuto: (m) => { O.muto = m; },
    onCondividi: condividi,
    onFine: async () => {
      O.ceri = false; O.ceriVista = true;
      if (O.st.fase === 'reveal' && orga()) { try { await rpc('psc_finish', { p_code: O.sess.code, p_token: O.sess.token }); } catch (e) { O.msg = testoErr(e); } }
      await refresh(true); render();
    },
  });
}
async function condividi() {
  try {
    const blob = await creaImmagine(stato(), classifica(stato()));
    const file = new File([blob], 'classifica-storia.png', { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: 'Pizza Surgelata Championship' }); return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = file.name; document.body.appendChild(a); a.click(); a.remove();
    C.toast('Immagine salvata');
  } catch (e) { if (e.name !== 'AbortError') C.toast('Non riesco a creare l’immagine.'); }
}

/* ---------- Azioni ---------- */
function esciStanza() {
  scollega(); O.sess = null; O.st = null; O.bozza = {}; O.pizza = null; O.ceriVista = false; O.msg = '';
  scrivi(KEY_SESS, null); salvaBozza(); render();
}
async function entra(code, creando) {
  const nome = O.nome.trim();
  if (!nome) { O.msg = ERR.nome_mancante; return render(); }
  O.msg = ''; scrivi(KEY_NOME, nome);
  try {
    const r = creando
      ? await rpc('psc_create', { p_setup: { tipo: 'prosciutto', np: 5, marche: [] }, p_nome: nome })
      : await rpc('psc_join', { p_code: code, p_nome: nome, p_token: null });
    O.sess = { code: r.code, token: r.token, nome }; scrivi(KEY_SESS, O.sess);
    O.st = null; O.caricando = true; history.replaceState(null, '', location.pathname);
    await collega(); await refresh(true);
  } catch (e) { O.msg = testoErr(e); render(); }
}
let tSetup = null, inVolo = Promise.resolve();
// Le modifiche a pizze e marche partono dopo 500 ms (si scrive a raffica); chi preme "Inizia" aspetta che l'ultima sia arrivata al server.
function salvaSetup(immediato = false) {
  clearTimeout(tSetup);
  const vai = () => {
    tSetup = null;
    inVolo = inVolo.then(() => rpc('psc_set_setup', { p_code: O.sess.code, p_token: O.sess.token, p_setup: O.st.setup }));
    return inVolo.catch((e) => { O.msg = testoErr(e); render(); });
  };
  if (immediato) return vai(); tSetup = setTimeout(vai, 500);
}
async function svuotaSetup() { if (tSetup) { clearTimeout(tSetup); salvaSetup(true); } await inVolo.catch(() => {}); }
const setupTocca = (fn) => { if (!O.st || !orga() || O.st.fase !== 'lobby') return; fn(O.st.setup); O.st.setup.marche = Array.from({ length: O.st.setup.np }, (_, i) => O.st.setup.marche[i] || ''); salvaSetup(true); render(); };

async function azione(a, el) {
  switch (a) {
    case 'menu': C.dialogo(`<h2>Menu</h2><div class="menu">
      ${O.sess ? '<button class="btn tenue" data-on="esci-stanza">Esci dalla stanza</button>' : ''}
      <button class="btn tenue" data-modo="locale">Passa a “Un telefono”</button><button class="btn tenue" data-on="chiudi">Chiudi</button></div>`); break;
    case 'chiudi': C.chiudiDlg(); break;
    case 'esci-stanza': C.chiudiDlg(); esciStanza(); break;
    case 'crea': entra(null, true); break;
    case 'entra': { const c = (C.$app.querySelector('[data-on-codice]')?.value || '').trim().toUpperCase(); if (c.length < 4) { O.msg = 'Scrivi il codice della stanza.'; return render(); } entra(c, false); break; }
    case 'invita': {
      const link = el.dataset.link, testo = `Entra nella mia partita di Pizza Surgelata Championship! Codice: ${O.st.code}`;
      try { if (navigator.share) { await navigator.share({ title: 'Pizza Surgelata Championship', text: testo, url: link }); break; } } catch (e) { if (e.name === 'AbortError') break; }
      try { await navigator.clipboard.writeText(`${testo}\n${link}`); C.toast('Invito copiato'); } catch { C.toast(`Codice: ${O.st.code}`); }
      break;
    }
    case 'inizia': try { await svuotaSetup(); await rpc('psc_start', { p_code: O.sess.code, p_token: O.sess.token }); await refresh(true); } catch (e) { O.msg = testoErr(e); render(); } break;
    case 'indietro': O.pizza = null; render(); break;
    case 'conferma': {
      const p = O.pizza, v = O.bozza[p]; if (!completo(v)) return;
      O.pending2 = true; aggiornaVoto();
      try {
        await rpc('psc_vote', { p_code: O.sess.code, p_token: O.sess.token, p_pizza: p, p_v: v });
        delete O.bozza[p]; salvaBozza(); O.pizza = null; O.msg = '';
        try { navigator.vibrate && navigator.vibrate(25); } catch { /* ok */ }
        await refresh(true);
      } catch (e) { O.msg = testoErr(e); C.toast(O.msg); }
      O.pending2 = false; render(); break;
    }
    case 'svela': try { await rpc('psc_reveal', { p_code: O.sess.code, p_token: O.sess.token }); await refresh(true); } catch (e) { O.msg = testoErr(e); render(); } break;
    case 'rivedi': O.ceriVista = false; lanciaCerimonia(); break;
    case 'condividi': condividi(); break;
    case 'spareggio': try {
      await rpc('psc_finish', { p_code: O.sess.code, p_token: O.sess.token, p_spareggio: +el.dataset.i, p_solo_spareggio: true });
      await rpc('psc_reveal', { p_code: O.sess.code, p_token: O.sess.token }); await refresh(true);
    } catch (e) { O.msg = testoErr(e); render(); } break;
    case 'annulla-spareggio': try { await rpc('psc_finish', { p_code: O.sess.code, p_token: O.sess.token, p_spareggio: null, p_solo_spareggio: true }); await refresh(true); } catch (e) { O.msg = testoErr(e); render(); } break;
    case 'nuova': C.dialogo(`<h2>Nuova partita?</h2><p>Tutti i voti verranno cancellati e si torna alla stanza. Non si può annullare.</p>
      <div class="menu"><button class="btn" data-on="nuova-ok">Cancella e ricomincia</button><button class="btn tenue" data-on="chiudi">Annulla</button></div>`); break;
    case 'nuova-ok': C.chiudiDlg(); try { await rpc('psc_reset', { p_code: O.sess.code, p_token: O.sess.token }); await refresh(true); } catch (e) { O.msg = testoErr(e); render(); } break;
  }
}

function eventi() {
  const gestisci = (e) => {
    if (!attiva) return;
    const sc = e.target.closest('.scala button');
    if (sc && O.pizza !== null) {
      const k = +sc.dataset.c, val = +sc.dataset.v, v = O.bozza[O.pizza], eraVuoto = v[k] === null;
      v[k] = val; salvaBozza(); aggiornaVoto();
      if (eraVuoto) { const next = v.findIndex((x, j) => j > k && x === null); if (next >= 0) setTimeout(() => document.querySelector(`[data-riga="${next}"]`)?.scrollIntoView({ block: 'start', behavior: 'smooth' }), 220); }
      return;
    }
    const vt = e.target.closest('[data-on-vota]');
    if (vt) { const p = +vt.dataset.onVota; O.pizza = p; O.bozza[p] = O.bozza[p] || (mio(p) ? mio(p).slice() : Array(N_CRITERI).fill(null)); salvaBozza(); return render(); }
    const tp = e.target.closest('[data-on-tipo]'); if (tp) return setupTocca((s) => { s.tipo = tp.dataset.onTipo; });
    const pz = e.target.closest('[data-on-pizze]'); if (pz) return setupTocca((s) => { s.np = Math.min(MAX_P, Math.max(MIN_P, s.np + +pz.dataset.onPizze)); });
    const b = e.target.closest('[data-on]'); if (b) azione(b.dataset.on, b);
  };
  C.$app.addEventListener('click', gestisci);
  C.$dlg.addEventListener('click', (e) => { if (!attiva) return; const b = e.target.closest('[data-on]'); if (b) azione(b.dataset.on, b); });
  C.$app.addEventListener('input', (e) => {
    if (!attiva) return; const i = e.target;
    if (i.dataset.onNome !== undefined) O.nome = i.value;
    else if (i.dataset.onCodice !== undefined) i.value = i.value.toUpperCase();
    else if (i.dataset.onMarca !== undefined && O.st) { O.st.setup.marche[+i.dataset.onMarca] = i.value.slice(0, 40); salvaSetup(); }
    else if (i.dataset.onGusto !== undefined && O.st) { O.st.setup.gusto = i.value.slice(0, MAX_GUSTO); salvaSetup(); }
  });
  document.addEventListener('visibilitychange', () => { if (attiva && !document.hidden) refresh(); });
  window.addEventListener('online', () => { if (attiva) refresh(true); });
}

/* ---------- Interfaccia verso app.js ---------- */
export function avvia(ctx) {
  C = ctx; eventi();
  O.nome = String(localStorage.getItem(KEY_NOME) || '').slice(0, 24);
  const s = leggi(KEY_SESS);
  if (s && s.code && s.token) {
    O.sess = s; O.caricando = true;
    const b = leggi(KEY_BOZZA); if (b && b.code === s.code && b.b) O.bozza = b.b;
  }
}
export function mostra() { attiva = true; if (O.sess && !O.ch) { collega(); refresh(true); } render(); }
export function nascondi() { attiva = false; scollega(); }
export const barraModoHtml = barraModo;
