// PWA: registrazione del service worker e banner «Aggiornamento disponibile · AGGIORNA».
// Un aggiornamento non si applica mai da solo: il nuovo service worker resta "in attesa" finché non si preme AGGIORNA.
// La partita è salvata a ogni tocco, quindi ricaricare è sempre sicuro.
const $ = (id) => document.getElementById(id);
let reg = null, reloading = false, checking = null, lastCheck = -Infinity, retry = null;
const watched = new WeakSet();
let controlled = 'serviceWorker' in navigator && !!navigator.serviceWorker.controller;
let rimandato = false; // «Più tardi»: niente banner fino alla prossima apertura

// Il banner non compare durante la scena finale.
const libero = () => !document.hidden && $('finale')?.hidden !== false;

function mostra(worker) {
  if (!navigator.serviceWorker.controller || worker.state !== 'installed' || rimandato) return;
  const b = $('upd'); if (!b) return; b.hidden = false;
  const go = $('updgo'); go.disabled = false; go.textContent = 'AGGIORNA';
  go.onclick = () => applica(reg.waiting || worker);
  $('updno').onclick = () => { rimandato = true; b.hidden = true; };
}
function applica(worker) {
  const go = $('updgo'); if (go) { go.disabled = true; go.textContent = '…'; }
  worker.postMessage('SKIP_WAITING');
  clearTimeout(retry);
  retry = setTimeout(() => { if (!reloading) { rimandato = false; mostra(reg.waiting || worker); } }, 15000);
}
function osserva(worker) {
  if (!worker || watched.has(worker)) return;
  watched.add(worker);
  const cambia = () => { if (worker.state === 'installed') mostra(worker); };
  worker.addEventListener('statechange', cambia); cambia();
}
function controlla(forza = false) {
  if (!reg || !libero() || navigator.onLine === false || checking) return checking;
  if (!forza && Date.now() - lastCheck < 30000) return;
  lastCheck = Date.now();
  if (reg.waiting) mostra(reg.waiting);
  checking = reg.update().then(() => { osserva(reg.installing); if (reg.waiting) mostra(reg.waiting); })
    .catch(() => {}).finally(() => { checking = null; });
  return checking;
}

if ('serviceWorker' in navigator) {
  const avvia = async () => {
    try {
      reg = await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' });
      reg.addEventListener('updatefound', () => osserva(reg.installing));
      osserva(reg.installing); if (reg.waiting) mostra(reg.waiting);
      controlla(true);
      document.addEventListener('visibilitychange', () => controlla());
      window.addEventListener('focus', () => controlla());
      window.addEventListener('pageshow', () => controlla());
      window.addEventListener('online', () => controlla(true));
      setInterval(() => controlla(), 60 * 1000);
    } catch (e) { console.warn('service worker non disponibile', e); }
  };
  if (document.readyState === 'complete') avvia(); else window.addEventListener('load', avvia, { once: true });
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    // La prima installazione prende solo il controllo della pagina: non deve ricaricarla.
    if (!controlled) { controlled = true; return; }
    if (reloading) return; reloading = true; clearTimeout(retry); location.reload();
  });
}
