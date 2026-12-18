// Logica pura della gara: nessun accesso al DOM, testabile in Node.
export const N_PIZZE = 5;
export const N_GIUDICI = 2;

// Nove criteri, nell'ordine e con le descrizioni della scheda di gara ufficiale.
export const CRITERI = [
  { id: 'impasto', nome: 'Impasto', hint: 'Consistenza, morbidezza e croccantezza.', premio: 'Miglior impasto' },
  { id: 'pomodoro', nome: 'Pomodoro', hint: 'Sapore, qualità e gusto del pomodoro.', premio: 'Miglior pomodoro' },
  { id: 'mozzarella', nome: 'Mozzarella', hint: 'Gusto, consistenza e qualità della mozzarella.', premio: 'Miglior mozzarella' },
  { id: 'prosciutto', nome: 'Prosciutto cotto', hint: 'Sapore, qualità e gusto del prosciutto.', premio: 'Miglior prosciutto cotto' },
  { id: 'gusto', nome: 'Gusto complessivo', hint: "Piacere generale all'assaggio e armonia dei sapori.", premio: 'Miglior gusto complessivo' },
  { id: 'fedelta', nome: 'Fedeltà alla confezione', hint: 'Quanto la pizza reale assomiglia alla fotografia sulla scatola.', premio: 'La più fedele alla confezione' },
  { id: 'estetica', nome: 'Aspetto estetico', hint: 'Quanto è bella e invitante la pizza una volta cotta.', premio: 'La più bella da vedere' },
  { id: 'distribuzione', nome: 'Distribuzione degli ingredienti', hint: 'Quanto gli ingredienti sono distribuiti uniformemente sulla pizza.', premio: 'La meglio distribuita' },
  { id: 'quantita', nome: 'Quantità degli ingredienti', hint: 'Quanto sono abbondanti pomodoro, mozzarella e prosciutto.', premio: 'La più generosa negli ingredienti' },
];
export const N_CRITERI = CRITERI.length;
export const IDX_GUSTO = CRITERI.findIndex((c) => c.id === 'gusto');
export const MAX_TOTALE = N_CRITERI * 10; // 90

export function nuovoStato(muto = false) {
  return {
    v: 1,
    fase: 'setup', // setup | gara | risultati
    nomi: ['', ''],
    marche: Array(N_PIZZE).fill(''),
    voti: Array.from({ length: N_PIZZE }, () =>
      Array.from({ length: N_GIUDICI }, () => ({ v: Array(N_CRITERI).fill(null), ok: false }))),
    spareggio: null, // indice della pizza scelta dopo lo spareggio col quartino
    muto,
  };
}

const votoValido = (x) => x === null || (Number.isInteger(x) && x >= 1 && x <= 10);

// Rende sicuro uno stato letto da localStorage; ritorna null se inutilizzabile.
export function sanifica(raw) {
  try {
    if (!raw || raw.v !== 1) return null;
    const s = nuovoStato(!!raw.muto);
    s.fase = ['setup', 'gara', 'risultati'].includes(raw.fase) ? raw.fase : 'setup';
    for (let i = 0; i < N_GIUDICI; i++) s.nomi[i] = String(raw.nomi?.[i] ?? '').slice(0, 24);
    for (let p = 0; p < N_PIZZE; p++) {
      s.marche[p] = String(raw.marche?.[p] ?? '').slice(0, 40);
      for (let w = 0; w < N_GIUDICI; w++) {
        const r = raw.voti?.[p]?.[w];
        if (!r || !Array.isArray(r.v) || r.v.length !== N_CRITERI || !r.v.every(votoValido)) continue;
        s.voti[p][w].v = r.v.slice();
        s.voti[p][w].ok = !!r.ok && completo(r.v);
      }
    }
    s.spareggio = Number.isInteger(raw.spareggio) && raw.spareggio >= 0 && raw.spareggio < N_PIZZE ? raw.spareggio : null;
    return s;
  } catch { return null; }
}

export const completo = (v) => v.length === N_CRITERI && v.every((x) => Number.isInteger(x) && x >= 1 && x <= 10);
export const totale = (v) => v.reduce((a, x) => a + (x || 0), 0);
export const votati = (v) => v.filter((x) => x !== null).length;

export const nomeGiudice = (s, w) => s.nomi[w].trim() || `Partecipante ${w + 1}`;
export const nomePizza = (s, p) => s.marche[p].trim() || `Pizza ${p + 1}`;

// Prossimo voto da dare: ordine pizza 1..5, per ciascuna Partecipante 1 poi 2.
export function prossimo(s) {
  for (let p = 0; p < N_PIZZE; p++)
    for (let w = 0; w < N_GIUDICI; w++) if (!s.voti[p][w].ok) return { p, w };
  return null;
}
export const garaCompleta = (s) => prossimo(s) === null;

/**
 * Classifica. Tutto in interi: somma = T1 + T2 (la media è somma/2, quindi mai errori di virgola mobile).
 * Ordine: media desc, poi media del "Gusto complessivo" desc. Se ancora pari -> parità
 * (spareggio col quartino dal freezer); se s.spareggio punta a una pizza del gruppo in testa, vince lei.
 */
export function classifica(s) {
  const righe = [];
  for (let p = 0; p < N_PIZZE; p++) {
    const a = s.voti[p][0].v, b = s.voti[p][1].v;
    const t = [totale(a), totale(b)];
    righe.push({
      i: p, nome: nomePizza(s, p), t,
      somma: t[0] + t[1], media: (t[0] + t[1]) / 2,
      gustoSomma: (a[IDX_GUSTO] || 0) + (b[IDX_GUSTO] || 0),
      gusto: ((a[IDX_GUSTO] || 0) + (b[IDX_GUSTO] || 0)) / 2,
      pos: 0, parita: false, perSpareggio: false,
    });
  }
  righe.sort((x, y) => y.somma - x.somma || y.gustoSomma - x.gustoSomma || x.i - y.i);
  const stessa = (x, y) => x.somma === y.somma && x.gustoSomma === y.gustoSomma;
  righe.forEach((r, k) => {
    if (k > 0 && stessa(r, righe[k - 1])) { r.pos = righe[k - 1].pos; r.parita = righe[k - 1].parita = true; }
    else r.pos = k + 1;
  });
  const testa = righe.filter((r) => r.pos === 1);
  let spareggio = testa.length > 1;
  if (spareggio && s.spareggio !== null) {
    const w = testa.find((r) => r.i === s.spareggio);
    if (w) {
      righe.splice(righe.indexOf(w), 1);
      righe.unshift(w);
      w.perSpareggio = true; w.parita = false;
      testa.forEach((r) => { if (r !== w) { r.pos = 2; } });
      const resto = testa.filter((r) => r !== w);
      resto.forEach((r) => { r.parita = resto.length > 1; });
      spareggio = false;
    }
  }
  return { righe, spareggio, pariTesta: spareggio ? testa.map((r) => r.i) : [], vincitrice: spareggio ? null : righe[0] };
}

// Premi extra: per ogni criterio vince la media più alta (a pari merito, tutte le pizze a pari).
export function premi(s) {
  const out = [];
  CRITERI.forEach((c, k) => {
    const somme = Array.from({ length: N_PIZZE }, (_, p) => (s.voti[p][0].v[k] || 0) + (s.voti[p][1].v[k] || 0));
    const max = Math.max(...somme);
    out.push({ id: c.id, titolo: c.premio, valore: max / 2, pizze: somme.flatMap((x, p) => (x === max ? [p] : [])) });
  });
  const diff = Array.from({ length: N_PIZZE }, (_, p) => Math.abs(totale(s.voti[p][0].v) - totale(s.voti[p][1].v)));
  const dMax = Math.max(...diff), dMin = Math.min(...diff);
  out.push({ id: 'divisa', titolo: 'La pizza che divide', valore: dMax, pizze: diff.flatMap((x, p) => (x === dMax ? [p] : [])), nota: 'punti di scarto tra i due giudici' });
  out.push({ id: 'unanime', titolo: 'La più unanime', valore: dMin, pizze: diff.flatMap((x, p) => (x === dMin ? [p] : [])), nota: 'punti di scarto tra i due giudici' });
  return out;
}

// 61 -> "61", 61.5 -> "61,5"
export const fmt = (n) => String(n).replace('.', ',');
