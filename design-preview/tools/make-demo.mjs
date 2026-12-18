// Genera demo-data.json con la logica REALE dell'app (solo lettura: importa ../../js/logic.js senza modificarlo).
// I dati sono DEMO: nomi e voti inventati. Esecuzione: node design-preview/tools/make-demo.mjs
import { writeFileSync } from 'node:fs';
import { nuovoStato, impostaGiudici, impostaPizze, classifica, curiosita, infoTipo, nomeGiudice, nomePizza } from '../../js/logic.js';

function partita({ tipo, gusto = '', giudici, marche, voto, spareggio = null }) {
  const s = nuovoStato(); s.tipo = tipo; s.gusto = gusto;
  impostaGiudici(s, giudici.length); impostaPizze(s, marche.length);
  giudici.forEach((g, i) => (s.nomi[i] = g)); marche.forEach((m, i) => (s.marche[i] = m));
  for (let p = 0; p < s.np; p++) for (let w = 0; w < s.n; w++) { s.voti[p][w].v = voto(p, w); s.voti[p][w].ok = true; }
  s.spareggio = spareggio; s.fase = 'risultati';
  return s;
}
// Converte lo stato dell'app nel formato che legge il poster.
function perPoster(s, data) {
  const cl = classifica(s), cu = curiosita(s), t = infoTipo(s.tipo, s.gusto);
  const nm = (i) => nomePizza(s, i), gi = (w) => nomeGiudice(s, w);
  return {
    data, giudici: Array.from({ length: s.n }, (_, w) => gi(w)), np: s.np, tipo: { id: s.tipo, nome: t.nome, titolo: t.titolo },
    spareggio: cl.spareggio,
    classifica: cl.righe.map((r) => ({ pos: r.pos, i: r.i, nome: r.nome, media: r.media, parita: r.parita, perSpareggio: r.perSpareggio })),
    curiosita: {
      distacco: cu.distacco && { punti: cu.distacco.punti, primo: nm(cu.distacco.primo), secondo: nm(cu.distacco.secondo) },
      decisivo: cu.decisivo, discusso: cu.discusso,
      generoso: cu.giudici && { nome: gi(cu.giudici.generoso), media: cu.giudici.mediaGeneroso },
      severo: cu.giudici && { nome: gi(cu.giudici.severo), media: cu.giudici.mediaSevero },
    },
  };
}
const gen = (a, b, c) => (p, w) => Array.from({ length: 9 }, (_, k) => 1 + ((p * a + w * b + k * c + (p * p) % 5) % 10));

const scenari = {
  'Classico: 2 giudici, 5 pizze': perPoster(partita({ tipo: 'prosciutto', giudici: ['Mattia', 'Matilde'], marche: ['Buitoni Classica', 'Cameo Ristorante', 'Roncadin', 'Findus Spadellata', 'Coop Bontà'],
    voto: (p, w) => [[7, 8, 6, 7, 8, 7, 6, 7, 8], [8, 7, 8, 9, 8, 7, 8, 8, 7], [6, 6, 7, 6, 6, 7, 6, 6, 7], [9, 8, 9, 8, 9, 9, 8, 9, 9], [7, 7, 6, 8, 7, 7, 7, 6, 7]][[0, 1, 2, 4, 3][p]].map((x, k) => Math.min(10, x + (w ? (k % 3 === 0 ? -1 : 0) : 0))) }), '2026-12-18'),
  'Tre pizze, 3 giudici': perPoster(partita({ tipo: 'funghi', giudici: ['Mattia', 'Matilde', 'Luca'], marche: ['Alfa Funghi', 'Beta Bosco', 'Gamma'], voto: (p, w) => gen(3, 5, 7)(p, w).map((x, k) => (p === 1 ? Math.min(10, x + 1) : x)) }), '2026-12-18'),
  'Solo due pizze': perPoster(partita({ tipo: 'margherita', giudici: ['Mattia', 'Matilde'], marche: ['Margherita Dop', 'Classica del Forno'], voto: gen(4, 3, 5) }), '2026-12-18'),
  'Dieci pizze, 8 giudici (nomi lunghi)': perPoster(partita({ tipo: 'salame', giudici: ['Mattia', 'Matilde', 'Giovanni', 'Francesca', 'Tommaso', 'Elisabetta', 'Dario', 'Anna'],
    marche: ['Buitoni Piccante Diavola Extra', 'Cameo', 'Roncadin Salame', 'Findus', 'Coop', 'Esselunga Piccante', 'Carrefour Bio', 'Lidl Pizzeria', 'Dr. Oetker Ristorante', 'Alce Nero'], voto: (p, w) => gen(7, 3, 11)(p, w).map((x, k) => (p === 3 && k % 2 ? Math.min(10, x + 1) : x)) }), '2026-12-18'),
  'Pizza personalizzata': perPoster(partita({ tipo: 'custom', gusto: 'prosciutto e funghi', giudici: ['Mattia', 'Matilde'], marche: ['Findus', 'Cameo', 'Buitoni', 'Coop'], voto: gen(5, 7, 3) }), '2026-12-18'),
  'Parità al vertice (prima dello spareggio)': perPoster(partita({ tipo: 'prosciutto', giudici: ['Mattia', 'Matilde'], marche: ['Findus', 'Cameo', 'Buitoni', 'Coop'], voto: (p, w) => (p < 2 ? Array(9).fill(8) : Array(9).fill(6)) }), '2026-12-18'),
};
writeFileSync(new URL('../demo-data.json', import.meta.url), JSON.stringify({ DEMO: true, avviso: 'DATI DIMOSTRATIVI: nomi e voti inventati, non provengono da nessuna partita reale.', scenari }, null, 1));
for (const [k, v] of Object.entries(scenari)) console.log(k, '->', v.classifica.map((r) => `${r.pos}° ${r.nome} ${r.media}`).slice(0, 3).join(' | '), v.spareggio ? '(PARITÀ)' : '');
