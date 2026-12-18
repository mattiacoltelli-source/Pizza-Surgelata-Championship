// Illustrazioni SVG: pizze generate in modo deterministico (ogni numero ha la sua farcitura), trofeo e logo.
let uid = 0;
function rng(seed) { // mulberry32
  let a = seed * 2654435761 >>> 0;
  return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
const f = (n) => n.toFixed(1);

export function pizzaSVG(n, { cut = true, size = 96, label = '' } = {}) {
  const id = `pz${++uid}`;
  const r = rng(n + 7);
  let cheese = '', ham = '', basil = '', spots = '';
  for (let k = 0; k < 15; k++) {
    const a = r() * 6.283, d = Math.sqrt(r()) * 70;
    cheese += `<ellipse cx="${f(Math.cos(a) * d)}" cy="${f(Math.sin(a) * d)}" rx="${f(13 + r() * 12)}" ry="${f(11 + r() * 10)}" transform="rotate(${f(r() * 180)} ${f(Math.cos(a) * d)} ${f(Math.sin(a) * d)})"/>`;
  }
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * 6.283 + r() * 0.7, d = 24 + r() * 42;
    const x = Math.cos(a) * d, y = Math.sin(a) * d, w = 15 + r() * 7;
    ham += `<path d="M${f(x - w)} ${f(y)}q${f(w * .3)} ${f(-w * 1.1)} ${f(w)} ${f(-w * .8)}q${f(w * .9)} ${f(w * .1)} ${f(w)} ${f(w * .9)}q${f(-w * .5)} ${f(w * .9)} ${f(-w)} ${f(w * .8)}q${f(-w * .8)} ${f(-w * .2)} ${f(-w)} ${f(-w * .9)}z" transform="rotate(${f(r() * 360)} ${f(x)} ${f(y)})"/>`;
  }
  for (let k = 0; k < 22; k++) {
    const a = r() * 6.283, d = Math.sqrt(r()) * 76;
    spots += `<circle cx="${f(Math.cos(a) * d)}" cy="${f(Math.sin(a) * d)}" r="${f(1.5 + r() * 2.5)}"/>`;
  }
  for (let k = 0; k < 3; k++) {
    const a = r() * 6.283, d = 18 + r() * 48, x = Math.cos(a) * d, y = Math.sin(a) * d;
    basil += `<path d="M0 0c5-9 15-9 20 0c-5 9-15 9-20 0z" transform="translate(${f(x - 10)} ${f(y)}) rotate(${f(r() * 360)} 10 0)"/>`;
  }
  const cuts = cut ? `<path d="M0-95V95M-95 0H95" stroke="#1a0e0a" stroke-opacity=".55" stroke-width="2.4" stroke-linecap="round"/>` : '';
  return `<svg class="pizza" viewBox="-100 -100 200 200" width="${size}" height="${size}" role="img" aria-label="${label || `Pizza ${n}`}">
<defs><radialGradient id="${id}c" cx=".5" cy=".5" r=".5"><stop offset=".86" stop-color="#d79a45"/><stop offset="1" stop-color="#8f5320"/></radialGradient>
<radialGradient id="${id}s" cx=".5" cy=".5" r=".5"><stop offset=".6" stop-color="#cf3a22"/><stop offset="1" stop-color="#a62514"/></radialGradient>
<clipPath id="${id}k"><circle r="82"/></clipPath></defs>
<circle r="97" fill="#000" opacity=".28" cy="4"/>
<circle r="96" fill="url(#${id}c)"/>
<circle r="82" fill="url(#${id}s)"/>
<g clip-path="url(#${id}k)"><g fill="#f7e5ab">${cheese}</g><g fill="#c98a3a" opacity=".75">${spots}</g>
<g fill="#ec9f9c" stroke="#c9706f" stroke-width="1.6">${ham}</g><g fill="#5f9a43" stroke="#3f6f2b" stroke-width="1">${basil}</g></g>
${cuts}</svg>`;
}

export function trofeoSVG(size = 120) {
  const id = `tr${++uid}`;
  return `<svg class="trofeo" viewBox="0 0 120 140" width="${size}" height="${size * 140 / 120}" aria-hidden="true">
<defs><linearGradient id="${id}" x1="0" x2="1"><stop offset="0" stop-color="#b9792a"/><stop offset=".35" stop-color="#ffe08a"/><stop offset=".7" stop-color="#e8b24c"/><stop offset="1" stop-color="#9a611f"/></linearGradient></defs>
<path d="M28 20H10c0 26 10 40 28 44M92 20h18c0 26-10 40-28 44" fill="none" stroke="url(#${id})" stroke-width="7" stroke-linecap="round"/>
<path d="M26 8h68v34c0 26-15 42-34 42S26 68 26 42z" fill="url(#${id})"/>
<path d="M36 14v28c0 18 8 30 18 36" fill="none" stroke="#fff" stroke-opacity=".45" stroke-width="5" stroke-linecap="round"/>
<path d="M54 84h12v22H54z" fill="url(#${id})"/>
<path d="M36 106h48l6 18H30z" fill="url(#${id})"/><rect x="26" y="124" width="68" height="12" rx="3" fill="#7b4a17"/>
<circle cx="60" cy="40" r="15" fill="#c92f1b"/><circle cx="60" cy="40" r="15" fill="none" stroke="#fff3c9" stroke-width="2" stroke-dasharray="4 3"/>
</svg>`;
}

export function logoSVG(size = 28) {
  return pizzaSVG(1, { cut: true, size, label: '' }).replace('role="img"', 'aria-hidden="true"');
}
