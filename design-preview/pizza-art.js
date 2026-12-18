// Illustrazioni SVG: pizze (4 tipi) generate in modo deterministico, trofeo e logo.
let uid = 0;
function rng(seed) { // mulberry32
  let a = seed * 2654435761 >>> 0;
  return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
const f = (n) => n.toFixed(1);
const LEAF = 'M0 0c5-9 15-9 20 0c-5 9-15 9-20 0z';
const FUNGO = 'M-9 3C-9-9 9-9 9 3Z M-3 3h6v7h-6z';

function toppings(tipo, r) {
  let cheese = '', top = '', top2 = '', basil = '', spots = '';
  const nCheese = tipo === 'margherita' ? 21 : 15;
  for (let k = 0; k < nCheese; k++) {
    const a = r() * 6.283, d = Math.sqrt(r()) * 70, x = Math.cos(a) * d, y = Math.sin(a) * d;
    cheese += `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(13 + r() * 12)}" ry="${f(11 + r() * 10)}" transform="rotate(${f(r() * 180)} ${f(x)} ${f(y)})"/>`;
  }
  if (tipo === 'prosciutto') {
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * 6.283 + r() * 0.7, d = 24 + r() * 42, x = Math.cos(a) * d, y = Math.sin(a) * d, w = 15 + r() * 7;
      top += `<path d="M${f(x - w)} ${f(y)}q${f(w * .3)} ${f(-w * 1.1)} ${f(w)} ${f(-w * .8)}q${f(w * .9)} ${f(w * .1)} ${f(w)} ${f(w * .9)}q${f(-w * .5)} ${f(w * .9)} ${f(-w)} ${f(w * .8)}q${f(-w * .8)} ${f(-w * .2)} ${f(-w)} ${f(-w * .9)}z" transform="rotate(${f(r() * 360)} ${f(x)} ${f(y)})"/>`;
    }
  } else if (tipo === 'funghi') {
    for (let k = 0; k < 11; k++) {
      const a = (k / 11) * 6.283 + r() * 0.5, d = 14 + r() * 52, x = Math.cos(a) * d, y = Math.sin(a) * d;
      top += `<path d="${FUNGO}" transform="translate(${f(x)} ${f(y)}) rotate(${f(r() * 360)}) scale(${f(1.25 + r() * .5)})"/>`;
    }
  } else if (tipo === 'custom') {
    // pizza "mista": pezzi rosa e funghi alternati (il testo scelto non cambia il disegno)
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * 6.283 + r() * 0.6, d = 22 + r() * 44, x = Math.cos(a) * d, y = Math.sin(a) * d, w = 13 + r() * 5;
      top += `<path d="M${f(x - w)} ${f(y)}q${f(w * .3)} ${f(-w * 1.1)} ${f(w)} ${f(-w * .8)}q${f(w * .9)} ${f(w * .1)} ${f(w)} ${f(w * .9)}q${f(-w * .5)} ${f(w * .9)} ${f(-w)} ${f(w * .8)}q${f(-w * .8)} ${f(-w * .2)} ${f(-w)} ${f(-w * .9)}z" transform="rotate(${f(r() * 360)} ${f(x)} ${f(y)})"/>`;
    }
    for (let k = 0; k < 6; k++) {
      const a = ((k + .5) / 6) * 6.283 + r() * 0.5, d = 14 + r() * 50, x = Math.cos(a) * d, y = Math.sin(a) * d;
      top2 += `<path d="${FUNGO}" transform="translate(${f(x)} ${f(y)}) rotate(${f(r() * 360)}) scale(${f(1.2 + r() * .4)})"/>`;
    }
  } else if (tipo === 'salame') {
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * 6.283 + r() * 0.6, d = 16 + r() * 52, x = Math.cos(a) * d, y = Math.sin(a) * d, rad = 11 + r() * 3;
      top += `<g transform="translate(${f(x)} ${f(y)})"><circle r="${f(rad)}"/><circle cx="${f(-rad * .35)}" cy="${f(-rad * .25)}" r="1.9" fill="#f1c9b8" stroke="none"/><circle cx="${f(rad * .3)}" cy="${f(rad * .3)}" r="1.6" fill="#f1c9b8" stroke="none"/><circle cx="${f(rad * .35)}" cy="${f(-rad * .4)}" r="1.3" fill="#f1c9b8" stroke="none"/><circle cx="${f(-rad * .3)}" cy="${f(rad * .4)}" r="1.5" fill="#f1c9b8" stroke="none"/></g>`;
    }
  }
  for (let k = 0; k < 22; k++) {
    const a = r() * 6.283, d = Math.sqrt(r()) * 76;
    spots += `<circle cx="${f(Math.cos(a) * d)}" cy="${f(Math.sin(a) * d)}" r="${f(1.5 + r() * 2.5)}"/>`;
  }
  const nBasil = tipo === 'margherita' ? 8 : tipo === 'salame' ? 0 : 3;
  const sc = tipo === 'margherita' ? 1.35 : 1;
  for (let k = 0; k < nBasil; k++) {
    const a = r() * 6.283, d = tipo === 'margherita' ? 14 + r() * 52 : 18 + r() * 48, x = Math.cos(a) * d, y = Math.sin(a) * d;
    basil += `<path d="${LEAF}" transform="translate(${f(x - 10 * sc)} ${f(y)}) rotate(${f(r() * 360)} ${f(10 * sc)} 0) scale(${sc})"/>`;
  }
  const stilo = { prosciutto: 'fill="#ec9f9c" stroke="#c9706f" stroke-width="1.6"', funghi: 'fill="#c4a074" stroke="#7d5c38" stroke-width="1.4"', salame: 'fill="#b03a22" stroke="#7e2315" stroke-width="1.6"', margherita: '', custom: 'fill="#ec9f9c" stroke="#c9706f" stroke-width="1.6"' }[tipo];
  return { cheese, top, top2, basil, spots, stilo };
}

export function pizzaSVG(n, { cut = true, size = 96, label = '', tipo = 'prosciutto' } = {}) {
  const id = `pz${++uid}`;
  const r = rng(n + 7);
  const { cheese, top, top2, basil, spots, stilo } = toppings(tipo, r);
  const cuts = cut ? `<path d="M0-95V95M-95 0H95" stroke="#1a0e0a" stroke-opacity=".55" stroke-width="2.4" stroke-linecap="round"/>` : '';
  return `<svg class="pizza" viewBox="-100 -100 200 200" width="${size}" height="${size}" role="img" aria-label="${label || `Pizza ${n}`}">
<defs><radialGradient id="${id}c" cx=".5" cy=".5" r=".5"><stop offset=".86" stop-color="#d79a45"/><stop offset="1" stop-color="#8f5320"/></radialGradient>
<radialGradient id="${id}s" cx=".5" cy=".5" r=".5"><stop offset=".6" stop-color="#cf3a22"/><stop offset="1" stop-color="#a62514"/></radialGradient>
<clipPath id="${id}k"><circle r="82"/></clipPath></defs>
<circle r="97" fill="#000" opacity=".28" cy="4"/>
<circle r="96" fill="url(#${id}c)"/>
<circle r="82" fill="url(#${id}s)"/>
<g clip-path="url(#${id}k)"><g fill="#f7e5ab">${cheese}</g><g fill="#c98a3a" opacity=".75">${spots}</g>
<g ${stilo}>${top}</g>${top2 ? `<g fill="#c4a074" stroke="#7d5c38" stroke-width="1.4">${top2}</g>` : ''}<g fill="#5f9a43" stroke="#3f6f2b" stroke-width="1">${basil}</g></g>
${cuts}</svg>`;
}

// Farcitura semplificata del medaglione (raggio ~20)
function medaglione(tipo) {
  const cheese = '<g fill="#f7e5ab"><ellipse cx="-9" cy="-8" rx="7" ry="5.5" transform="rotate(-20 -9 -8)"/><ellipse cx="10" cy="-4" rx="6.5" ry="5"/><ellipse cx="-3" cy="10" rx="8" ry="5.5" transform="rotate(15 -3 10)"/><ellipse cx="12" cy="11" rx="4.5" ry="3.5"/><ellipse cx="-14" cy="5" rx="4" ry="3.5"/></g>';
  const leaf = (x, y, rot, s = 1) => `<path d="M0 0c2-4 7-4 9 0c-2 4-7 4-9 0z" transform="translate(${x} ${y}) rotate(${rot}) scale(${s})"/>`;
  const basilGroup = (s) => `<g fill="#5f9a43" stroke="#3f6f2b" stroke-width=".6">${s}</g>`;
  if (tipo === 'margherita') return cheese + basilGroup(leaf(-12, 9, -30, 1.5) + leaf(4, -12, 50, 1.5) + leaf(5, 7, 100, 1.4) + leaf(-10, -9, 190, 1.2));
  if (tipo === 'funghi') {
    const m = (x, y, rot) => `<path d="M-5 2C-5-5 5-5 5 2Z M-1.6 2h3.2v4h-3.2z" transform="translate(${x} ${y}) rotate(${rot}) scale(1.25)"/>`;
    return cheese + `<g fill="#c4a074" stroke="#7d5c38" stroke-width=".9">${m(-4, -3, 20) + m(9, 5, -60) + m(-11, 7, 110) + m(4, -13, 200) + m(0, 11, 160)}</g>`;
  }
  if (tipo === 'salame') {
    const d = (x, y) => `<g transform="translate(${x} ${y})"><circle r="5.6"/><circle cx="-1.8" cy="-1.2" r="1.1" fill="#f1c9b8" stroke="none"/><circle cx="1.8" cy="1.6" r="1" fill="#f1c9b8" stroke="none"/></g>`;
    return cheese + `<g fill="#b03a22" stroke="#7e2315" stroke-width="1">${d(-3, -3) + d(9, 5) + d(-12, 5) + d(4, -13) + d(-2, 12)}</g>`;
  }
  if (tipo === 'custom') {
    const m = (x, y, rot) => `<path d="M-5 2C-5-5 5-5 5 2Z M-1.6 2h3.2v4h-3.2z" transform="translate(${x} ${y}) rotate(${rot}) scale(1.2)"/>`;
    return cheese + '<g fill="#ee9f9c" stroke="#c9706f" stroke-width="1"><circle cx="-4" cy="-4" r="5"/><circle cx="9" cy="7" r="4.6"/><circle cx="-11" cy="6" r="4"/></g>' + `<g fill="#c4a074" stroke="#7d5c38" stroke-width=".9">${m(6, -8, 30) + m(-3, 10, 120) + m(-12, -6, 200)}</g>`;
  }
  return cheese + '<g fill="#ee9f9c" stroke="#c9706f" stroke-width="1"><circle cx="-3" cy="-2" r="5.6"/><circle cx="9" cy="6" r="4.8"/><circle cx="-12" cy="-4" r="4.2"/><circle cx="3" cy="-13" r="4.4"/></g>' + basilGroup(leaf(-10, 11, -30) + leaf(5, -9, 50));
}

export function trofeoSVG(size = 120, { lampi = false, tipo = 'prosciutto' } = {}) {
  const id = `tr${++uid}`;
  const stella = (x, y, s, d) => `<path class="lampo" style="animation-delay:${d}s" transform="translate(${x} ${y}) scale(${s})" d="M0-7L1.6-1.6L7 0L1.6 1.6L0 7L-1.6 1.6L-7 0L-1.6-1.6Z" fill="#fff8dc"/>`;
  return `<svg class="trofeo" viewBox="0 0 140 172" width="${size}" height="${(size * 172 / 140).toFixed(0)}" aria-hidden="true">
<defs>
<linearGradient id="${id}o" gradientUnits="userSpaceOnUse" x1="0" x2="140" y1="0" y2="0"><stop offset="0" stop-color="#7a4713"/><stop offset=".14" stop-color="#c98b2c"/><stop offset=".3" stop-color="#ffe9a0"/><stop offset=".46" stop-color="#f1bf55"/><stop offset=".7" stop-color="#d39633"/><stop offset=".88" stop-color="#97601a"/><stop offset="1" stop-color="#6a3f10"/></linearGradient>
<linearGradient id="${id}s" x1="0" x2="1"><stop offset="0" stop-color="#8d5817"/><stop offset=".35" stop-color="#ffe29a"/><stop offset=".6" stop-color="#e2a940"/><stop offset="1" stop-color="#85511a"/></linearGradient>
<linearGradient id="${id}r" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b5301d"/><stop offset="1" stop-color="#5b140b"/></linearGradient>
<radialGradient id="${id}c" cx=".5" cy=".5" r=".5"><stop offset=".8" stop-color="#d9a04a"/><stop offset="1" stop-color="#94561f"/></radialGradient>
<radialGradient id="${id}p" cx=".4" cy=".35" r=".8"><stop offset="0" stop-color="#e5452b"/><stop offset="1" stop-color="#a42513"/></radialGradient>
<clipPath id="${id}m"><circle r="23"/></clipPath>
</defs>
<ellipse cx="70" cy="165" rx="52" ry="5" fill="#000" opacity=".35"/>
<path d="M31 22C2 16-4 62 47 80" fill="none" stroke="url(#${id}o)" stroke-width="8" stroke-linecap="round"/>
<path d="M109 22C138 16 144 62 93 80" fill="none" stroke="url(#${id}o)" stroke-width="8" stroke-linecap="round"/>
<path d="M31 22C6 17 1 58 46 77" fill="none" stroke="#fff6cf" stroke-opacity=".5" stroke-width="1.8" stroke-linecap="round"/>
<path d="M27 12C27 12 25 58 43 77C53 89 60 91 61 97H79C80 91 87 89 97 77C115 58 113 12 113 12Z" fill="url(#${id}o)"/>
<ellipse cx="70" cy="12" rx="43" ry="7.5" fill="#6a3f10"/>
<ellipse cx="70" cy="12" rx="43" ry="7.5" fill="none" stroke="url(#${id}o)" stroke-width="3"/>
<ellipse cx="70" cy="13.5" rx="38" ry="5" fill="#3b2108" opacity=".7"/>
<path d="M36 24C36 50 41 66 52 78" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="4" stroke-linecap="round"/>
<path d="M104 26C104 48 100 62 92 73" fill="none" stroke="#fff" stroke-opacity=".18" stroke-width="3" stroke-linecap="round"/>
<ellipse cx="70" cy="99" rx="14" ry="5" fill="url(#${id}s)"/>
<path d="M63 99H77L75 124H65Z" fill="url(#${id}s)"/>
<ellipse cx="70" cy="112" rx="10" ry="4" fill="url(#${id}s)"/>
<path d="M44 130H96L102 141H38Z" fill="url(#${id}s)"/>
<rect x="30" y="141" width="80" height="24" rx="4" fill="url(#${id}r)"/>
<rect x="30" y="141" width="80" height="3.5" fill="url(#${id}s)"/>
<rect x="50" y="148" width="40" height="12" rx="2.5" fill="url(#${id}s)"/>
<text x="70" y="157.2" text-anchor="middle" font-family="Georgia, serif" font-weight="700" font-size="10" fill="#4a2a0a">1°</text>
<g transform="translate(70 49) scale(.66)">
<circle r="30" fill="url(#${id}o)"/><circle r="26.5" fill="#6a3f10"/>
<circle r="25" fill="url(#${id}c)"/>
<g clip-path="url(#${id}m)"><circle r="20" fill="url(#${id}p)"/>
${medaglione(tipo)}
<path d="M0-22V22M-22 0H22" stroke="#3b2108" stroke-opacity=".5" stroke-width="1.3"/>
<path d="M-18-10A21 21 0 0 1 -2-20" fill="none" stroke="#fff" stroke-opacity=".4" stroke-width="2.2" stroke-linecap="round"/></g>
</g>
${lampi ? stella(38, 30, 1.1, 0) + stella(104, 62, 0.9, 1.1) + stella(82, 8, 0.8, 2) : ''}
</svg>`;
}

export function logoSVG(size = 28) {
  return pizzaSVG(1, { cut: true, size, label: '' }).replace('role="img"', 'aria-hidden="true"');
}
