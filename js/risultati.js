// Vista dei risultati: condivisa tra la modalità "un telefono" (app.js) e "più telefoni" (online.js).
import { MAX_TOTALE, criteri, ORDINE_VOTO, nomeGiudice, nomePizza, classifica, premi, curiosita, fmt, fraseVittoria } from './logic.js';
import { pizzaSVG, trofeoSVG } from './pizza.js';
import { imgPizza } from './foto.js';
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function vRisultati(S, { topbar, ospite = false, chiudi = false } = {}) {
  const giudici = () => Array.from({ length: S.n }, (_, w) => w);
  const cl = classifica(S);
  const vin = cl.vincitrice;
  const pr = premi(S).filter((x) => x.pizze.length < S.np), CR = criteri(S.tipo, S.gusto);
  const nomiP = (arr) => (arr.length === S.np ? 'Tutte a pari merito' : arr.map((i) => esc(nomePizza(S, i))).join(', '));
  const blocco = vin
    ? `<div class="vincitrice">${trofeoSVG(118, { tipo: S.tipo })}<div class="num">${[vin.nome === `Pizza ${vin.i + 1}` ? '' : `Pizza ${vin.i + 1}`, vin.perSpareggio ? 'vince lo spareggio' : ''].filter(Boolean).join(' · ')}</div><div class="marca">${esc(vin.nome)}</div>
       <div class="media">${fmt(vin.media)} <small>/ ${MAX_TOTALE}</small></div>
       <div class="mnota">media dei ${S.n} giudici</div>
       <p class="frase">${esc(fraseVittoria(S.tipo, S.gusto))}</p>
       ${vin.perSpareggio && !ospite ? '<button class="link" data-act="annulla-spareggio">Annulla lo spareggio</button>' : ''}</div>`
    : `<div class="avviso"><h2>Parità al vertice</h2>
       <p>${nomiP(cl.pariTesta)}: stessa media e stesso gusto complessivo. Spareggio: ${S.n === 2 ? 'un quartino' : 'una fetta'} dal freezer per ciascuna, poi dichiarate chi vince.</p>
       ${ospite ? '<p>L’organizzatore decide lo spareggio.</p>' : `<div class="scelte">${cl.pariTesta.map((i) => `<button class="btn oro piccolo" data-act="spareggio" data-i="${i}">Vince ${esc(nomePizza(S, i))}</button>`).join('')}</div>`}</div>`;
  const cu = curiosita(S), nc = (a) => a.join(', ');
  const cur = [
    cu.distacco && [cu.distacco.punti === 0 ? 'Stessa media' : 'Distacco tra 1ª e 2ª', cu.distacco.punti === 0 ? 'Ha deciso il gusto complessivo' : `${fmt(cu.distacco.punti)} ${cu.distacco.punti === 1 ? 'punto' : 'punti'} di media`, `${esc(nomePizza(S, cu.distacco.primo))} su ${esc(nomePizza(S, cu.distacco.secondo))}`],
    cu.decisivo && ['Il criterio che ha fatto la differenza', esc(nc(cu.decisivo.criteri)), `+${fmt(cu.decisivo.punti)} di media per la vincitrice sulla seconda`],
    cu.discusso && ['Il criterio più discusso', esc(nc(cu.discusso.criteri)), `${fmt(cu.discusso.scarto)} ${cu.discusso.scarto === 1 ? 'punto' : 'punti'} di scarto medio tra i giudici`],
    cu.giudici && ['Il giudice più generoso', esc(nomeGiudice(S, cu.giudici.generoso)), `${fmt(cu.giudici.mediaGeneroso)} di media a pizza`],
    cu.giudici && ['Il giudice più severo', esc(nomeGiudice(S, cu.giudici.severo)), `${fmt(cu.giudici.mediaSevero)} di media a pizza`],
  ].filter(Boolean);
  return `<section class="view">${topbar()}
  ${blocco}
  <button class="btn oro condividi" data-act="condividi">Condividi la classifica</button>
  <div class="sezione"><h2>Classifica finale</h2>
  <ol class="classifica">${cl.righe.map((r) => `<li class="${r.pos === 1 && !cl.spareggio || r.perSpareggio ? 'primo' : ''}">
    <span class="pos">${r.pos}°</span>${imgPizza(S, r.i, { size: 52, cut: false, tipo: S.tipo })}
    <div><b>${esc(r.nome)}</b>${S.n > 4 ? '' : `<span class="parziali ${S.n > 2 ? 'molti' : ''}">${r.t.map((x, w) => `<span>${esc(nomeGiudice(S, w))} ${x}</span>`).join(S.n > 2 ? '' : ' · ')}</span>`}${r.parita ? '<div class="exaequo">ex aequo</div>' : ''}</div>
    <div class="mediafin">${fmt(r.media)}<small>media / ${MAX_TOTALE}</small></div></li>`).join('')}</ol></div>
  <div class="sezione"><h2>Premi extra</h2><div class="premi">${pr.map((x) => `<div class="premio"><h3>${esc(x.titolo)}</h3><div class="chi">${nomiP(x.pizze)}</div><small>${fmt(x.valore)}${x.nota ? ' ' + x.nota : ' di media'}</small></div>`).join('')}</div></div>
  ${cur.length ? `<div class="sezione"><h2>Curiosità</h2><div class="premi">${cur.map((x) => `<div class="premio"><h3>${x[0]}</h3><div class="chi">${x[1]}</div><small>${x[2]}</small></div>`).join('')}</div></div>` : ''}
  <div class="sezione"><h2>Voti in dettaglio</h2>${cl.righe.map((r) => `<details class="dettaglio"><summary><span>${esc(r.nome)}</span><span class="serif">${S.n === 2 ? `${r.t[0]} + ${r.t[1]}` : `${fmt(r.media)} di media`}</span></summary>
    <div class="scorri"><table class="tabella ${S.n > 4 ? 'fitta' : ''}"><thead><tr><th>Criterio</th>${giudici().map((w) => `<th>${esc(nomeGiudice(S, w))}</th>`).join('')}</tr></thead>
    <tbody>${ORDINE_VOTO.map((k) => { const c = CR[k]; return `<tr><td>${esc(c.nome)}${c.peso > 1 ? ' <small>(×2)</small>' : ''}</td>${S.voti[r.i].map((x) => `<td>${x.v[k]}</td>`).join('')}</tr>`; }).join('')}</tbody>
    <tfoot><tr><td>Totale</td>${r.t.map((x) => `<td>${x}</td>`).join('')}</tr></tfoot></table></div></details>`).join('')}</div>
  <div class="piede"><button class="btn oro" data-act="rivedi">Rivedi la rivelazione</button>${ospite ? '' : '<button class="btn tenue" data-act="nuova">Nuova partita</button>'}
  ${chiudi ? '<button class="btn tenue" data-act="chiudi-partita">Chiudi la partita</button>' : ''}</div>
  </section>`;
}
