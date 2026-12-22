/* Pizza Surgelata Championship — service worker.
 * Shell (html/css/js/icone): precache, cache-first. Nuova versione => nuovo SW "in attesa" => banner nell'app (AGGIORNA).
 * La versione e l'elenco dei file li scrive tools/bump.sh a ogni modifica (hash del contenuto): non toccarli a mano.
 * Le cache si cancellano SOLO se hanno il prefisso "psc": github.io è condiviso con altri siti, le loro cache non vanno toccate. */
const VERSION = 'd55a2d932c';   // @version
const CACHE = 'psc-' + VERSION;
const FILES = ['./','./cerimonia/audio/applauso.mp3','./cerimonia/audio/brindisi.mp3','./cerimonia/audio/fanfara.mp3','./cerimonia/audio/flash.mp3','./cerimonia/audio/folla.mp3','./cerimonia/audio/intro.mp3','./cerimonia/audio/rullo.mp3','./cerimonia/audio/sipario.mp3','./cerimonia/audio/timpano.mp3','./cerimonia/img/confetti.webp','./cerimonia/img/frame.webp','./cerimonia/img/logo.webp','./cerimonia/img/medaglia2.webp','./cerimonia/img/medaglia3.webp','./cerimonia/img/pubblico.webp','./cerimonia/img/riflettori.webp','./cerimonia/img/stage.webp','./cerimonia/img/trophy.webp','./cerimonia/img/velluto.webp','./css/cerimonia.css','./css/style.css','./fonts/bodoni-moda-italic.woff2','./fonts/bodoni-moda.woff2','./fonts/inter.woff2','./fonts/oswald.woff2','./icons/apple-touch-icon.png','./icons/corona.webp','./icons/icon-192.png','./icons/icon-512.png','./icons/maskable-512.png','./icons/og.jpg','./icons/pizze/funghi.webp','./icons/pizze/margherita.webp','./icons/pizze/prosciutto.webp','./icons/pizze/salame.webp','./index.html','./js/app.js','./js/cerimonia-audio.js','./js/cerimonia-fx.js','./js/cerimonia.js','./js/esporta.js','./js/foto.js','./js/logic.js','./js/online.js','./js/pizza.js','./js/pwa.js','./js/qr.js','./js/risultati.js','./manifest.webmanifest']; // @files

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    // Se anche un solo file manca, il vecchio service worker resta attivo.
    await Promise.all(FILES.map((u) => c.add(new Request(u, { cache: 'reload' }))));
  })());
});
self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('psc') && k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});
self.addEventListener('message', (e) => { if (e.data === 'SKIP_WAITING') self.skipWaiting(); });

self.addEventListener('fetch', (e) => {
  const req = e.request; if (req.method !== 'GET') return;
  const url = new URL(req.url); if (url.origin !== location.origin) return;
  // La pagina di recupero deve sempre arrivare dalla rete, anche con una versione vecchia in cache.
  if (url.pathname === new URL('./aggiorna.html', self.location.href).pathname) {
    e.respondWith(fetch(new Request(req, { cache: 'no-store' }))); return;
  }
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(req, { ignoreSearch: true });
    if (hit) return hit;
    try {
      const res = await fetch(req);
      if (res.ok && req.mode !== 'navigate') cache.put(req, res.clone());
      return res;
    } catch (err) {
      if (req.mode === 'navigate') { const shell = await cache.match('./index.html') || await cache.match('./'); if (shell) return shell; }
      throw err;
    }
  })());
});
