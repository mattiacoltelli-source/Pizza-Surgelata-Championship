// Modalità "più telefoni": ogni giudice vota dal proprio cellulare, la partita è condivisa tramite Supabase.
// Caricato solo quando serve (import dinamico da app.js): la modalità "un telefono" resta offline e non lo usa.
// Tutto passa dalle funzioni psc_* del database (schema privato): vedi online/supabase/psc_online.sql.
import { TIPI, ID_TIPI, infoTipo, MAX_GUSTO, criteri, ORDINE_VOTO, prossimoCriterio, N_CRITERI, MAX_TOTALE, MIN_P, MAX_P, PAROLE, completo, totale, votati, nomePizza } from './logic.js';
import { pizzaSVG, logoSVG } from './pizza.js';
import { avviaCerimonia } from './cerimonia.js';
import { creaImmagine } from './esporta.js';
import { vRisultati } from './risultati.js';
import { classifica } from './logic.js';

const SUPABASE_URL = 'https://quwkqaovjxczuahjcmmh.supabase.co';
const SUPABASE_KEY = 'sb_publishable_1FWxC_BAnvblEtpTdUXrEg_iLKZDb6d'; // chiave pubblica: l'accesso ai dati passa solo dalle funzioni psc_*
const KEY_SESS = 'psc.on', KEY_NOME = 'psc.nome', KEY_BOZZA = 'psc.on.bozza', KEY_MIE = 'psc.mie';
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ERR = {
  stanza_inesistente: 'Stanza non trovata: controlla il codice.', partita_iniziata: 'La partita è già iniziata. Per rientrare usa il tuo nome e il codice di recupero.',
  stanza_piena: 'La stanza è piena (8 giudici).', nome_mancante: 'Scrivi il tuo nome.', servono_due_giudici: 'Servono almeno due giudici.',
  mancano_voti: 'Mancano ancora dei voti.', non_autorizzato: 'Non sei più in questa stanza (rimosso dall’organizzatore o stanza chiusa).', solo_organizzatore: 'Può farlo solo l’organizzatore.',
  nome_gia_usato: 'Questo nome è già in stanza. Se sei tu, scrivi il tuo codice di recupero.', recupero_errato: 'Codice di recupero sbagliato.',
  troppi_tentativi: 'Troppi tentativi: riprova tra 15 minuti.', server_pieno: 'Il servizio è pieno, riprova più tardi.',
  voto_non_consentito: 'I voti sono chiusi.', partita_non_pronta: 'La partita non è ancora pronta.', partita_non_iniziata: 'La partita non è ancora iniziata.',
  voti_non_validi: 'Voto non valido.', non_confermato: 'Il voto non risulta ancora salvato: riprova.', setup_non_salvato: 'Non riesco a salvare pizze e marche: controlla la connessione e riprova.', pizza_non_valida: 'Pizza non valida.', slot_non_valido: 'Giudice non valido.', partita_non_modificabile: 'Ora non si può più modificare.',
};

let C = null; // contesto fornito da app.js: { $app, $dlg, $finale, toast, dialogo, chiudiDlg, setModo, topbar }
const O = { live: false, sb: null, ch: null, sess: null, st: null, nome: '', bozza: {}, pizza: null, ceri: false, ceriVista: false, muto: false, caricando: false, offline: false, msg: '', timer: null, inRefresh: null, again: false, tent: null, chiediRecupero: false, setupSporco: 0, codiceIn: '', recIn: '' };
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
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : ([1e7] + -1e3 + -4e3 + -8e3 + -1e11).replace(/[018]/g, (c) => (c ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (c / 4)))).toString(16)));
// Chiamata al database con timeout e ripetizione. Si ripete SOLO se non è arrivata una risposta del server (rete, timeout):
// tutte le funzioni psc_* sono ripetibili senza effetti doppi (voto = upsert, create/join usano un token scelto dal client).
// Una risposta applicativa del database (vedi sotto) è definitiva e non si ripete.
async function rpc(fn, args, { tentativi = 4, timeout = 10000 } = {}) {
  let ultimo;
  for (let i = 0; i < tentativi; i++) {
    try {
      const sb = await client();
      const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), timeout);
      let res;
      try { res = await sb.rpc(fn, args).abortSignal(ctl.signal); } finally { clearTimeout(t); }
      if (res.error) {
        const e = new Error(res.error.message); e.code = res.error.code;
        // Definitivo = risposta applicativa del database (nostre eccezioni P0001, dati non validi 22/23/42). Tutto il resto è
        // transitorio e si ripete: timeout di istruzione 57014, blocchi 55P03/40P01, connessioni 08/53/57P, errori PGRST, 5xx.
        e.definitivo = res.error.code === 'P0001' || /^(22|23|42)/.test(res.error.code || '') || !!ERR[res.error.message];
        throw e;
      }
      return res.data;
    } catch (e) {
      ultimo = e; if (e.definitivo) throw e;
      if (i < tentativi - 1) await sleep(500 * 2 ** i);
    }
  }
  const err = new Error('rete'); err.rete = true; err.causa = ultimo; throw err;
}
const testoErr = (e) => ERR[e.message] || (e.rete || navigator.onLine === false ? 'Connessione assente: riprova tra poco.' : 'Qualcosa non ha funzionato. Riprova.');

function segnaRete(ok) { if (ok === !O.offline) return; O.offline = !ok; render(); }

// Un solo aggiornamento alla volta; se ne arriva un altro mentre il primo è in corso se ne fa subito un secondo
// (il primo potrebbe essere partito prima della modifica). Fonte di verità: sempre e solo il database.
function refresh(forza = false) {
  if (!O.sess) return Promise.resolve();
  if (O.inRefresh) { O.again = true; return O.inRefresh; }
  O.inRefresh = (async () => {
    try { let f = forza; do { O.again = false; await leggiStato(f); f = false; } while (O.again && O.sess); }
    finally { O.inRefresh = null; }
  })();
  return O.inRefresh;
}
async function leggiStato(forza) {
  const sess = O.sess; if (!sess) return;
  try {
    const st = await rpc('psc_state', { p_code: sess.code, p_token: sess.token }, { tentativi: 2, timeout: 8000 });
    if (O.sess !== sess) return;
    segnaRete(true);
    if (O.st && st.rev < O.st.rev) return; // risposta più vecchia di quella già mostrata
    if (O.setupSporco && O.st) st.setup = O.st.setup; // modifiche dell'organizzatore non ancora salvate: non si cancellano
    if (forza || !O.st || st.rev !== O.st.rev || (st.proto > PROTO) !== (O.st.proto > PROTO)) { const prima = O.st?.fase; O.st = st; O.caricando = false; dopoStato(prima); render(); }
    else if (O.caricando) { O.caricando = false; render(); }
  } catch (e) {
    if (e.definitivo && (e.message === 'non_autorizzato' || e.message === 'stanza_inesistente')) { C.toast(ERR.non_autorizzato); dimenticaMia(sess.code); esciStanza(); }
    else segnaRete(false);
  }
}
let tRef = null;
const pianificaRefresh = () => { clearTimeout(tRef); tRef = setTimeout(() => refresh(), 120); };

async function collega() {
  scollega();
  if (!O.sess) return;
  try {
    const sb = await client();
    O.ch = sb.channel('psc:' + O.sess.code).on('broadcast', { event: 'update' }, pianificaRefresh)
      .subscribe((stato) => { const v = stato === 'SUBSCRIBED'; if (v !== O.live) { O.live = v; render(); } });
  } catch { /* resta il polling di riserva */ }
  O.timer = setInterval(() => { if (!document.hidden) refresh(); }, 5000);
}
function scollega() {
  clearInterval(O.timer); O.timer = null;
  if (O.ch && O.sb) { try { O.sb.removeChannel(O.ch); } catch { /* ok */ } }
  O.ch = null; O.live = false;
}
// Ritorno in primo piano, rete tornata, telefono risvegliato: ricollega il canale e rilegge lo stato dal database.
function ripresa() {
  if (!attiva || !O.sess) return;
  if (!O.live) collega();
  if (O.setupSporco && !tSetup && O.st?.me === 0) salvaSetup(true); // modifiche non ancora arrivate al server: si riprova
  refresh(true);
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
  const st = O.st, np = st.setup.np, gs = st.judges.slice().sort((a, b) => a.slot - b.slot), n = gs.length;
  const idx = new Map(gs.map((g, k) => [g.slot, k]));
  const nomi = Array(8).fill(''); gs.forEach((g, k) => { nomi[k] = g.nome; });
  const marche = Array.from({ length: MAX_P }, (_, i) => st.setup.marche[i] || '');
  const voti = Array.from({ length: np }, () => Array.from({ length: n }, () => ({ v: Array(N_CRITERI).fill(null), ok: false })));
  (st.votes || []).forEach((x) => { const k = idx.get(x.slot); if (k !== undefined && voti[x.pizza]) voti[x.pizza][k] = { v: x.v, ok: true }; });
  return { v: 3, fase: 'risultati', tipo: st.setup.tipo, gusto: st.setup.gusto, n, np, nomi, marche, voti, spareggio: st.spareggio, muto: O.muto };
}
const sono = () => O.st.me;
const orga = () => O.st.me === 0;
const fatto = (p, slot) => O.st.done.some((d) => d.pizza === p && d.slot === slot);
const mio = (p) => O.st.mine.find((m) => m.pizza === p)?.v || null;
const giudiceMe = () => O.st.judges.find((g) => g.slot === O.st.me);
const votiDi = (slot) => O.st.done.filter((d) => d.slot === slot).length;
const tuttiHannoVotato = () => O.st.judges.every((g) => votiDi(g.slot) >= O.st.setup.np);
// Stanze create da questo telefono (con il token dell'organizzatore): servono a riaprirle o eliminarle anche dopo essere usciti.
const mie = () => (leggi(KEY_MIE) || []).filter((x) => x && x.code && x.token && Date.now() - x.t < 3 * 86400000);
const ricordaMia = (m) => scrivi(KEY_MIE, [m, ...mie().filter((x) => x.code !== m.code)].slice(0, 10));
const dimenticaMia = (code) => scrivi(KEY_MIE, mie().filter((x) => x.code !== code));
const quando = (t) => new Date(t).toLocaleString('it-IT', { weekday: 'short', hour: '2-digit', minute: '2-digit' });
// Il nome veniva salvato come JSON ma riletto come testo: a ogni apertura si aggiungevano virgolette e backslash.
const pulisciNome = (v) => { let t = String(v ?? ''); for (let i = 0; i < 6 && /^\s*"/.test(t); i++) { try { const x = JSON.parse(t); if (typeof x !== 'string') break; t = x; } catch { break; } } return t.replace(/["\\]/g, '').trim().slice(0, 24); };
const salvaBozza = () => scrivi(KEY_BOZZA, O.sess ? { code: O.sess.code, b: O.bozza } : null);

/* ---------- Viste ---------- */
const barraModo = (attivo) => `<div class="modo" role="group" aria-label="Modalità di gioco">
  <button type="button" data-modo="locale" aria-pressed="${attivo === 'locale'}">Un telefono</button>
  <button type="button" data-modo="online" aria-pressed="${attivo === 'online'}">Più telefoni</button></div>`;
const rete = () => (O.offline || navigator.onLine === false) ? ['off', 'Offline'] : O.live ? ['on', 'Connesso'] : ['mid', 'Connessione…'];
const reteHtml = () => `<span class="rete ${rete()[0]}" role="status">${rete()[1]}</span>`;
const top = () => `<header class="top"><div class="marchio">${logoSVG(30)}<span>Pizza Surgelata<br>Championship</span></div>
${O.sess ? reteHtml() : ''}
<button class="icona" data-on="menu" aria-label="Menu"><svg viewBox="0 0 24 24"><path d="M4 7h16M4 12h16M4 17h16"/></svg></button></header>`;
const msg = () => (O.msg ? `<p class="avviso-on" role="alert">${esc(O.msg)}</p>` : '') + (O.offline ? '<p class="avviso-on">Connessione assente: i voti già confermati sono al sicuro, riprovo da solo.</p>' : '');

const MSG_CODICE = () => ['Scrivi il codice della stanza.', ERR.stanza_inesistente, ERR.stanza_piena, ERR.partita_iniziata, ERR.recupero_errato, ERR.troppi_tentativi];
const MSG_NOME = () => [ERR.nome_mancante, ERR.nome_gia_usato];
function vMie() {
  const m = mie(); if (!m.length) return '';
  return `<details class="mie"><summary>Le tue partite aperte (${m.length})</summary><p class="nota">Le stanze create da questo telefono. «Elimina» le cancella per tutti.</p>
    <ul>${m.map((x) => `<li><span><b>${esc(x.code)}</b> · ${esc(quando(x.t))}</span><button type="button" class="link" data-on="apri-mia" data-code="${esc(x.code)}">Apri</button><button type="button" class="link" data-on="elimina-mia" data-code="${esc(x.code)}">Elimina</button></li>`).join('')}</ul></details>`;
}
function vHome() {
  const url = new URLSearchParams(location.search).get('stanza') || '';
  const eN = MSG_NOME().includes(O.msg) ? O.msg : '', eC = MSG_CODICE().includes(O.msg) ? O.msg : '';
  const generico = O.msg && !eN && !eC ? msg() : '';
  const errore = (t) => (t ? `<p class="err-campo" role="alert">${esc(t)}</p>` : '');
  return `<section class="view"><header class="top"><div class="marchio">${logoSVG(30)}<span>Pizza Surgelata<br>Championship</span></div></header>
  ${barraModo('online')}
  <h1 class="titolo">Tutti i giudici, <em>ognuno col suo telefono</em></h1>
  <p class="sottotitolo">Una partita condivisa: ognuno vota in segreto e i risultati si svelano insieme.</p>
  ${generico}
  <div class="gruppo"><h2>Il tuo nome</h2><label class="campo"><span class="sr" hidden>Il tuo nome</span><input data-on-nome class="${eN ? 'errore' : ''}" value="${esc(O.nome)}" placeholder="Come ti chiami?" maxlength="24" autocomplete="given-name" enterkeyhint="done"></label>${errore(eN)}</div>
  <div class="blocco"><h2>Organizzi tu?</h2><p class="nota">Crei la partita, scegli pizze e marche e dai il codice agli amici.</p>
    <button class="btn oro" data-on="crea">Crea una partita</button></div>
  <div class="blocco"><h2>Ti hanno invitato?</h2><p class="nota">Scrivi qui il codice di 5 lettere che ti ha dato l’organizzatore, oppure apri il suo link.</p>
  <label class="campo"><span class="sr" hidden>Codice della stanza</span><input class="codice-in ${eC ? 'errore' : ''}" data-on-codice value="${esc((O.codiceIn || url).toUpperCase())}" placeholder="CODICE" maxlength="5" autocapitalize="characters" autocomplete="off" spellcheck="false" enterkeyhint="go"></label>${errore(eC)}
  ${O.chiediRecupero ? `<label class="campo"><span class="sr" hidden>Codice di recupero</span><input class="codice-in" data-on-recupero value="${esc(O.recIn)}" placeholder="CODICE DI RECUPERO" maxlength="6" autocapitalize="characters" autocomplete="off" spellcheck="false"></label>
  <p class="nota">Il codice di recupero lo trovi nel menu ☰ del telefono con cui eri entrato.</p>` : ''}
  <button class="btn tenue" data-on="entra">${O.chiediRecupero ? 'Rientra nella stanza' : 'Entra nella stanza'}</button></div>
  ${vMie()}</section>`;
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
    <div class="invito"><button class="btn oro piccolo" data-on="invita" data-link="${esc(link)}">Condividi link</button>
      <button class="btn tenue piccolo" data-on="copia-link" data-link="${esc(link)}">Copia link</button></div>
    <button type="button" class="link-qr" data-on="mostra-qr" data-link="${esc(link)}">Oppure mostra QR code</button></div>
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
const btnRimuovi = (j) => (orga() && j.slot !== 0 ? `<button type="button" class="x" data-on="rimuovi" data-slot="${j.slot}" data-nome="${esc(j.nome)}" aria-label="Rimuovi ${esc(j.nome)}">✕</button>` : '');
const listaGiudici = () => O.st.judges.map((j) => `<li class="g${j.slot}"><span class="pallino"></span>${esc(j.nome)}${j.slot === 0 ? ' <small>organizzatore</small>' : ''}${j.slot === O.st.me ? ' <small>tu</small>' : ''}${btnRimuovi(j)}</li>`).join('');
const giudiciGara = () => O.st.judges.map((j) => { const n = votiDi(j.slot), ok = n >= O.st.setup.np; return `<li class="g${j.slot} ${ok ? 'fatto' : ''}"><span class="pallino"></span>${esc(j.nome)}${j.slot === O.st.me ? ' <small>tu</small>' : ''}<small>${ok ? 'ha finito ✓' : `${n}/${O.st.setup.np}`}</small>${btnRimuovi(j)}</li>`; }).join('');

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
  <div class="gruppo"><h2>I giudici</h2><ul class="giudici">${giudiciGara()}</ul></div>
  ${finito ? `<p class="nota">${tuttiHannoVotato() ? 'Hanno votato tutti.' : `Aspettiamo ${attesa.join(', ')}.`}</p>` : ''}
  <div class="azioni">${orga()
    ? `<button class="btn oro grande" data-on="svela" ${tuttiHannoVotato() ? '' : 'disabled'}>${tuttiHannoVotato() ? 'SVELA I RISULTATI' : 'Aspetto i voti degli altri'}</button>`
    : (tuttiHannoVotato() ? '<p class="nota">Ora l’organizzatore svelerà i risultati.</p>' : '')}</div></section>`;
}
const stato0 = () => ({ marche: Array.from({ length: MAX_P }, (_, i) => O.st.setup.marche[i] || ''), np: O.st.setup.np });

function vVoto() {
  const p = O.pizza, su = O.st.setup, v = O.bozza[p], CR = criteri(su.tipo, su.gusto), me = sono();
  return `<section class="view votazione">
  <div class="testa-voto"><div class="riga"><div><span class="chip g${me}">${esc(giudiceMe().nome)}</span><h2>${su.marche[p] ? `Pizza ${p + 1} · ${esc(su.marche[p])}` : `Pizza ${p + 1}`}</h2></div>
    <div class="punti" aria-live="polite"><span id="tot">${totale(v)}</span> <small>/ ${MAX_TOTALE}</small></div></div><div class="barra" aria-hidden="true"><i id="barra"></i></div></div>
  <p class="rete-riga">${reteHtml()}</p>
  ${msg()}
  <p class="legenda">Scala di voto: 1 = pessimo · 6 = sufficiente · 10 = eccezionale. Il tuo voto resta segreto fino alla rivelazione.</p>
  ${ORDINE_VOTO.map((k) => { const c = CR[k]; return `<div class="crit" data-riga="${k}"><h3><span>${esc(c.nome)}${c.peso > 1 ? ' <em class="doppio">vale doppio</em>' : ''}</span><output id="o${k}">${v[k] ?? ''}</output></h3><p>${esc(c.hint)}</p>
    <div class="scala" role="group" aria-label="Voto per ${esc(c.nome)}">${Array.from({ length: 10 }, (_, i) => `<button type="button" data-c="${k}" data-v="${i + 1}" aria-pressed="${v[k] === i + 1}" class="${i === 5 ? 'ancora' : ''}">${i + 1}</button>`).join('')}</div></div>`; }).join('')}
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
  return vRisultati(S, { topbar: top, ospite: !orga(), chiudi: true }).replace(/data-act=/g, 'data-on=');
}

/* ---------- Render ---------- */
const FASI = { lobby: 'in attesa dei giocatori', gara: 'in corso', reveal: 'rivelazione in corso', risultati: 'conclusa' };
const PROTO = 2; // versione del protocollo online: se il database ne dichiara una più nuova, questa copia dell'app è vecchia
function vVecchia() {
  return `<div class="stanza"><h2>Serve l'aggiornamento</h2>
  <p class="rete-riga">Questa partita usa una versione più nuova dell'app. Aggiorna per continuare: i voti già dati sono al sicuro.</p>
  <button class="btn oro" data-on="aggiorna-app">AGGIORNA</button></div>`;
}
async function aggiornaApp() {
  try {
    const r = await navigator.serviceWorker?.getRegistration();
    if (r) { await r.update(); (r.waiting || r.installing)?.postMessage?.('SKIP_WAITING'); }
  } catch { /* si ricarica comunque */ }
  setTimeout(() => location.reload(), 1500);
}
function render() {
  if (!attiva || !C) return;
  if (!C.$finale.hidden) return; // cerimonia in corso
  const st = O.st;
  let nome, html;
  if (!O.sess) { nome = 'home'; html = vHome(); }
  else if (!st) { nome = 'carico'; html = vCarico(); }
  else if (st.proto > PROTO) { nome = 'vecchia'; html = vVecchia(); }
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
  if (nome === 'home') { const e = C.$app.querySelector('input.errore'); if (e) { e.focus({ preventScroll: false }); e.scrollIntoView({ block: 'center' }); } }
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
  scollega(); clearTimeout(tSetup); tSetup = null; O.setupSporco = 0; O.sess = null; O.st = null; O.bozza = {}; O.pizza = null; O.ceriVista = false; O.msg = ''; O.tent = null;
  scrivi(KEY_SESS, null); salvaBozza(); render();
}
let occupato = false;
// Protezione dai doppi tocchi: finché un'operazione è in corso le altre vengono ignorate.
async function lavora(el, fn) {
  if (occupato) return; occupato = true;
  if (el) { el.disabled = true; el.setAttribute('aria-busy', 'true'); }
  document.body.classList.add('on-busy');
  try { await fn(); }
  catch (e) { O.msg = testoErr(e); if (O.st || !O.sess) C.toast(O.msg); }
  finally { occupato = false; document.body.classList.remove('on-busy'); render(); }
}

async function entra(code, creando) {
  const nome = O.nome.trim();
  if (!nome) { O.msg = ERR.nome_mancante; return render(); }
  O.msg = ''; scrivi(KEY_NOME, nome);
  // Il token lo sceglie questo telefono e resta lo stesso se la richiesta viene ripetuta: nessuna stanza o giudice doppi.
  const chiave = (creando ? 'new' : code) + '|' + nome.toLowerCase();
  if (O.tent?.chiave !== chiave) O.tent = { chiave, tok: uuid() };
  try {
    const r = creando
      ? await rpc('psc_create', { p_setup: { tipo: 'prosciutto', np: 5, marche: [] }, p_nome: nome, p_token: O.tent.tok })
      : await rpc('psc_join', { p_code: code, p_nome: nome, p_token: O.tent.tok, p_recovery: O.recIn.trim() || null });
    if (r.error) { O.tent = null; O.chiediRecupero = r.error !== 'troppi_tentativi'; O.msg = ERR[r.error] || ERR.recupero_errato; return; }
    O.tent = null; O.chiediRecupero = false; O.recIn = '';
    O.sess = { code: r.code, token: r.token, nome }; scrivi(KEY_SESS, O.sess);
    if (creando) ricordaMia({ code: r.code, token: r.token, nome, t: Date.now() });
    O.st = null; O.caricando = true; O.codiceIn = ''; history.replaceState(null, '', location.pathname);
    await collega(); await refresh(true);
  } catch (e) { if (!e.rete) O.tent = null; throw e; }
}

let tSetup = null, inVolo = Promise.resolve();
// Le modifiche a pizze e marche partono dopo 500 ms (si scrive a raffica) e in ordine. Finché non sono confermate dal
// server restano "sporche": un aggiornamento in arrivo non le cancella e "Inizia" le aspetta.
function salvaSetup(immediato = false) {
  O.setupSporco++; clearTimeout(tSetup);
  const vai = () => {
    tSetup = null; const gen = O.setupSporco;
    const pr = inVolo.then(() => rpc('psc_set_setup', { p_code: O.sess.code, p_token: O.sess.token, p_setup: O.st.setup })).then(() => { if (O.setupSporco === gen) O.setupSporco = 0; });
    inVolo = pr.catch(() => {});
    return pr.catch((e) => { O.msg = testoErr(e); render(); });
  };
  if (immediato) return vai(); tSetup = setTimeout(vai, 500);
}
async function svuotaSetup() {
  if (tSetup) { clearTimeout(tSetup); await salvaSetup(true); } else if (O.setupSporco) await salvaSetup(true);
  await inVolo;
  return O.setupSporco === 0;
}
const setupTocca = (fn) => { if (!O.st || !orga() || O.st.fase !== 'lobby') return; fn(O.st.setup); O.st.setup.marche = Array.from({ length: O.st.setup.np }, (_, i) => O.st.setup.marche[i] || ''); salvaSetup(true); render(); };
const SESS = () => ({ p_code: O.sess.code, p_token: O.sess.token });

async function azione(a, el) {
  switch (a) {
    case 'menu': C.dialogo(`<h2>Menu</h2><div class="menu">
      ${O.sess ? `<p class="aperta">Partita aperta · stanza <b>${esc(O.sess.code)}</b>${O.st ? ' · ' + FASI[O.st.fase] : ''}</p>` : ''}
      ${O.st?.recovery ? `<p class="nota">Il tuo codice di recupero (serve per rientrare da un altro telefono): <b class="rec">${esc(O.st.recovery)}</b></p>` : ''}
      ${O.st?.recoveries?.length > 1 ? `<details class="rec-tutti"><summary>Codici di recupero dei giudici</summary><p class="nota">Se qualcuno perde il suo codice, daglielo tu. Non mostrarli in giro.</p><ul>${O.st.recoveries.map((g) => `<li><span>${esc(g.nome)}</span><b class="rec">${esc(g.recovery)}</b></li>`).join('')}</ul></details>` : ''}
      ${O.sess ? '<button class="btn tenue" data-on="chiudi-partita">Chiudi la partita</button>' : ''}
      <button class="btn tenue" data-modo="locale">Passa a “Un telefono”</button><button class="btn tenue" data-on="chiudi">Chiudi</button></div>`); break;
    case 'chiudi': C.chiudiDlg(); break;
    case 'chiudi-partita': {
      const mia = O.st && orga() || mie().some((x) => x.code === O.sess.code && x.token === O.sess.token);
      C.dialogo(`<h2>Chiudere la partita?</h2>` + (mia
        ? `<p>Puoi eliminare la stanza ${esc(O.sess.code)} per tutti (voti compresi) oppure uscire soltanto tu: potrai riaprirla dalla schermata iniziale.</p>
      <div class="menu"><button class="btn" data-on="elimina-mia-ok" data-code="${esc(O.sess.code)}">Elimina la stanza per tutti</button><button class="btn tenue" data-on="esci-stanza">Esco solo io</button><button class="btn tenue" data-on="chiudi">Annulla</button></div>`
        : `<p>Esci dalla stanza ${esc(O.sess.code)} su questo telefono e torni alla schermata iniziale. Gli altri giudici restano nella stanza.</p>
      <div class="menu"><button class="btn" data-on="esci-stanza">Sì, chiudi la partita</button><button class="btn tenue" data-on="chiudi">Annulla</button></div>`));
      break;
    }
    case 'apri-mia': {
      const m = mie().find((x) => x.code === el.dataset.code); if (!m) break;
      O.sess = { code: m.code, token: m.token, nome: m.nome }; scrivi(KEY_SESS, O.sess);
      O.st = null; O.caricando = true; O.bozza = {}; O.pizza = null; O.msg = '';
      render(); await collega(); await refresh(true); break;
    }
    case 'elimina-mia': C.dialogo(`<h2>Eliminare la stanza ${esc(el.dataset.code)}?</h2><p>Viene cancellata per tutti i giudici, voti compresi. Non si può annullare.</p>
      <div class="menu"><button class="btn" data-on="elimina-mia-ok" data-code="${esc(el.dataset.code)}">Elimina la stanza</button><button class="btn tenue" data-on="chiudi">Annulla</button></div>`); break;
    case 'elimina-mia-ok': {
      const code = el.dataset.code, m = mie().find((x) => x.code === code), token = O.sess?.code === code ? O.sess.token : m?.token;
      C.chiudiDlg(); if (!token) break;
      await lavora(null, async () => {
        try { await rpc('psc_close', { p_code: code, p_token: token }); }
        catch (e) { if (!(e.definitivo && ['stanza_inesistente', 'non_autorizzato'].includes(e.message))) throw e; } // già sparita: va bene lo stesso
        dimenticaMia(code); C.toast('Stanza eliminata');
        if (O.sess?.code === code) esciStanza();
      });
      break;
    }
    case 'esci-stanza': C.chiudiDlg(); esciStanza(); break;
    case 'crea': await lavora(el, () => entra(null, true)); break;
    case 'entra': {
      const c = (O.codiceIn || C.$app.querySelector('[data-on-codice]')?.value || '').trim().toUpperCase(); // il codice può venire precompilato dal link (?stanza=) senza che nessuno abbia digitato
      if (c.length < 4) { O.msg = 'Scrivi il codice della stanza.'; return render(); }
      await lavora(el, () => entra(c, false)); break;
    }
    case 'invita': {
      const link = el.dataset.link, testo = `Entra nella mia partita di Pizza Surgelata Championship! Codice: ${O.st.code}`;
      try { if (navigator.share) { await navigator.share({ title: 'Pizza Surgelata Championship', text: testo, url: link }); break; } } catch (e) { if (e.name === 'AbortError') break; }
      try { await navigator.clipboard.writeText(`${testo}\n${link}`); C.toast('Invito copiato'); } catch { C.toast(`Codice: ${O.st.code}`); }
      break;
    }
    case 'copia-link': {
      try { await navigator.clipboard.writeText(el.dataset.link); C.toast('Link copiato'); } catch { C.toast(`Codice: ${O.st.code}`); }
      break;
    }
    case 'mostra-qr': {
      const link = el.dataset.link, codice = O.st.code;
      try {
        const { qrSvg } = await import('./qr.js');
        C.dialogo(`<h2>QR code della partita</h2><p>Chi lo inquadra con la fotocamera entra nella stanza ${esc(codice)}.</p>
          <div class="qr-box">${qrSvg(link, { etichetta: 'QR code per entrare nella stanza ' + codice })}</div>
          <p class="qr-link">${esc(link)}</p>
          <div class="menu"><button class="btn tenue" data-on="chiudi">Chiudi</button></div>`);
      } catch { C.toast('QR non disponibile: usa il link'); }
      break;
    }
    case 'inizia': await lavora(el, async () => {
      if (!(await svuotaSetup())) throw new Error('setup_non_salvato');
      await rpc('psc_start', SESS()); await refresh(true);
    }); break;
    case 'indietro': O.pizza = null; render(); break;
    case 'conferma': {
      const p = O.pizza, v = O.bozza[p]; if (!v || !completo(v)) return;
      await lavora(el, async () => {
        const uguale = (m) => !!m && m.length === v.length && m.every((x, i) => x === v[i]);
        // Il voto conta solo quando il database lo conferma. Se la risposta non arriva non si dà per perso né per salvato:
        // si rilegge lo stato dal database.
        try { await rpc('psc_vote', { ...SESS(), p_pizza: p, p_v: v }); }
        catch (e) { if (!e.rete) throw e; await refresh(true); if (!uguale(mio(p))) throw e; }
        await refresh(true);
        if (!uguale(mio(p))) throw new Error('non_confermato');
        delete O.bozza[p]; salvaBozza(); O.pizza = null; O.msg = '';
        try { navigator.vibrate && navigator.vibrate(25); } catch { /* ok */ }
        C.toast('Voto salvato ✓');
      }); break;
    }
    case 'svela': await lavora(el, async () => { await rpc('psc_reveal', SESS()); await refresh(true); }); break;
    case 'rivedi': O.ceriVista = false; lanciaCerimonia(); break;
    case 'condividi': condividi(); break;
    case 'spareggio': await lavora(el, async () => {
      await rpc('psc_finish', { ...SESS(), p_spareggio: +el.dataset.i, p_solo_spareggio: true });
      await rpc('psc_reveal', SESS()); await refresh(true);
    }); break;
    case 'annulla-spareggio': await lavora(el, async () => { await rpc('psc_finish', { ...SESS(), p_spareggio: null, p_solo_spareggio: true }); await refresh(true); }); break;
    case 'nuova': C.dialogo(`<h2>Nuova partita?</h2><p>Tutti i voti verranno cancellati e si torna alla stanza. Non si può annullare.</p>
      <div class="menu"><button class="btn" data-on="nuova-ok">Cancella e ricomincia</button><button class="btn tenue" data-on="chiudi">Annulla</button></div>`); break;
    case 'nuova-ok': C.chiudiDlg(); await lavora(null, async () => { await rpc('psc_reset', SESS()); await refresh(true); }); break;
    case 'aggiorna-app': aggiornaApp(); break;
    case 'rimuovi': C.dialogo(`<h2>Rimuovere ${esc(el.dataset.nome)}?</h2><p>Esce dalla stanza e i suoi voti vengono cancellati. Per rientrare servirà il suo codice di recupero.</p>
      <div class="menu"><button class="btn" data-on="rimuovi-ok" data-slot="${esc(el.dataset.slot)}">Rimuovi</button><button class="btn tenue" data-on="chiudi">Annulla</button></div>`); break;
    case 'rimuovi-ok': { const slot = +el.dataset.slot; C.chiudiDlg(); await lavora(null, async () => { await rpc('psc_remove', { ...SESS(), p_slot: slot }); await refresh(true); }); break; }
  }
}

function eventi() {
  const gestisci = (e) => {
    if (!attiva) return;
    const sc = e.target.closest('.scala button');
    if (sc && O.pizza !== null) {
      const k = +sc.dataset.c, val = +sc.dataset.v, v = O.bozza[O.pizza], eraVuoto = v[k] === null;
      v[k] = val; salvaBozza(); aggiornaVoto();
      if (eraVuoto) { const next = prossimoCriterio(v, k); if (next >= 0) setTimeout(() => document.querySelector(`[data-riga="${next}"]`)?.scrollIntoView({ block: 'start', behavior: 'smooth' }), 220); }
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
    if ((i.dataset.onNome !== undefined || i.dataset.onCodice !== undefined) && O.msg && i.classList.contains('errore')) { O.msg = ''; i.classList.remove('errore'); i.closest('.gruppo, .blocco')?.querySelector('.err-campo')?.remove(); }
    if (i.dataset.onNome !== undefined) O.nome = i.value;
    else if (i.dataset.onCodice !== undefined) { i.value = i.value.toUpperCase(); O.codiceIn = i.value; }
    else if (i.dataset.onRecupero !== undefined) { i.value = i.value.toUpperCase(); O.recIn = i.value; }
    else if (i.dataset.onMarca !== undefined && O.st) { O.st.setup.marche[+i.dataset.onMarca] = i.value.slice(0, 40); salvaSetup(); }
    else if (i.dataset.onGusto !== undefined && O.st) { O.st.setup.gusto = i.value.slice(0, MAX_GUSTO); salvaSetup(); }
  });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) ripresa(); });
  window.addEventListener('online', ripresa);
  window.addEventListener('offline', () => { if (attiva) segnaRete(false); });
  window.addEventListener('pageshow', ripresa);
  window.addEventListener('focus', ripresa);
}

/* ---------- Interfaccia verso app.js ---------- */
export function avvia(ctx) {
  C = ctx; eventi();
  O.nome = pulisciNome(leggi(KEY_NOME) ?? localStorage.getItem(KEY_NOME));
  const s = leggi(KEY_SESS);
  if (s && s.code && s.token) {
    O.sess = s; O.caricando = true;
    const b = leggi(KEY_BOZZA); if (b && b.code === s.code && b.b) O.bozza = b.b;
  }
}
export function mostra() { attiva = true; if (O.sess && !O.ch) { collega(); refresh(true); } render(); }
export function nascondi() { attiva = false; scollega(); }
export const barraModoHtml = barraModo;
