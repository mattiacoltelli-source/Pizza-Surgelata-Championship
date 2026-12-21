// Foto facoltativa della confezione: ridotta sul telefono (quadrata, ~25 KB) e salvata nello stato; non esce mai dal dispositivo.
import { pizzaSVG } from './pizza.js';

import { fotoValida, MAX_FOTO } from './logic.js';

// Ritaglia al centro in quadrato e riduce a 360 px.
export async function riduci(file, lato = 360) {
  let src, w, h;
  if (window.createImageBitmap) { src = await createImageBitmap(file); w = src.width; h = src.height; }
  else {
    src = await new Promise((ok, ko) => { const i = new Image(), u = URL.createObjectURL(file); i.onload = () => { URL.revokeObjectURL(u); ok(i); }; i.onerror = ko; i.src = u; });
    w = src.naturalWidth; h = src.naturalHeight;
  }
  const c = document.createElement('canvas'); c.width = c.height = lato;
  const q = Math.min(w, h), ctx = c.getContext('2d');
  ctx.drawImage(src, (w - q) / 2, (h - q) / 2, q, q, 0, 0, lato, lato);
  if (src.close) src.close();
  for (const qual of [.8, .65, .5]) { const d = c.toDataURL('image/jpeg', qual); if (d.length <= MAX_FOTO) return d; }
  throw new Error('foto troppo pesante');
}

// Scegli un'immagine (fotocamera o galleria). Restituisce il data URL o null se annullato.
export function scegliFoto() {
  return new Promise((ok, ko) => {
    const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*';
    i.onchange = async () => { const f = i.files && i.files[0]; if (!f) return ok(null); try { ok(await riduci(f)); } catch (e) { ko(e); } };
    i.oncancel = () => ok(null);
    i.click();
  });
}

// Miniatura rotonda della confezione, oppure la pizza disegnata se non c'è la foto.
export const imgPizza = (s, p, opz) => fotoValida(s.foto?.[p])
  ? `<img class="foto-conf" src="${s.foto[p]}" alt="" width="${opz.size}" height="${opz.size}">`
  : pizzaSVG(p + 1, opz);
