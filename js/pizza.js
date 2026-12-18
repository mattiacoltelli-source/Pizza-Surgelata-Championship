// Illustrazioni: pizze (foto vere, 4 tipi), trofeo e logo.
// "Personalizzata" usa la margherita come base neutra.
const FOTO = { prosciutto: 'prosciutto', funghi: 'funghi', salame: 'salame', margherita: 'margherita', custom: 'margherita' };
export const fotoPizza = (tipo) => `icons/pizze/${FOTO[tipo] || 'margherita'}.webp`;
let uid = 0;

export function pizzaSVG(n, { cut = true, size = 96, label = '', tipo = 'prosciutto' } = {}) {
  const cuts = cut ? `<path d="M0-97V97M-97 0H97" stroke="#1a0e0a" stroke-opacity=".55" stroke-width="2.4" stroke-linecap="round"/>` : '';
  return `<svg class="pizza" viewBox="-100 -100 200 200" width="${size}" height="${size}" role="img" aria-label="${label || `Pizza ${n}`}">
<circle r="96" fill="#000" opacity=".3" cy="4"/>
<image href="${fotoPizza(tipo)}" x="-100" y="-100" width="200" height="200" transform="rotate(${(n * 67) % 360})"/>
${cuts}</svg>`;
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
<g clip-path="url(#${id}m)"><image href="${fotoPizza(tipo)}" x="-23" y="-23" width="46" height="46"/>
<path d="M0-22V22M-22 0H22" stroke="#3b2108" stroke-opacity=".5" stroke-width="1.3"/>
<path d="M-18-10A21 21 0 0 1 -2-20" fill="none" stroke="#fff" stroke-opacity=".4" stroke-width="2.2" stroke-linecap="round"/></g>
</g>
${lampi ? stella(38, 30, 1.1, 0) + stella(104, 62, 0.9, 1.1) + stella(82, 8, 0.8, 2) : ''}
</svg>`;
}

export function logoSVG(size = 28) {
  return pizzaSVG(1, { cut: true, size, label: '' }).replace('role="img"', 'aria-hidden="true"');
}
