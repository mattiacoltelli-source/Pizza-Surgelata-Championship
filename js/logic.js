// Logica pura (2-8 giudici, 4 tipi di pizza). Nessun accesso al DOM: testabile in Node.
export const MIN_P = 2;
export const MAX_P = 10;
export const DEFAULT_P = 5;
export const MIN_G = 2;
export const MAX_G = 8;

export const TIPI = {
  prosciutto: {
    nome: 'Prosciutto cotto', titolo: 'al prosciutto cotto', frase: 'AL PROSCIUTTO COTTO', abbondanza: 'pomodoro, mozzarella e prosciutto',
    c4: { id: 'prosciutto', nome: 'Prosciutto cotto', hint: 'Sapore, qualità e gusto del prosciutto.', premio: 'Miglior prosciutto cotto' },
  },
  margherita: {
    nome: 'Margherita', titolo: 'alla margherita', frase: 'ALLA MARGHERITA', abbondanza: 'pomodoro e mozzarella',
    c4: { id: 'basilico', nome: 'Basilico e condimento', hint: 'Sapore e freschezza del basilico, dell’olio e delle erbe.', premio: 'Miglior basilico e condimento' },
  },
  funghi: {
    nome: 'Funghi', titolo: 'ai funghi', frase: 'AI FUNGHI', abbondanza: 'pomodoro, mozzarella e funghi',
    c4: { id: 'funghi', nome: 'Funghi', hint: 'Sapore, qualità e consistenza dei funghi.', premio: 'Migliori funghi' },
  },
  salame: {
    nome: 'Salame piccante', titolo: 'al salame piccante', frase: 'AL SALAME PICCANTE', abbondanza: 'pomodoro, mozzarella e salame',
    c4: { id: 'salame', nome: 'Salame piccante', hint: 'Sapore, qualità e piccantezza del salame.', premio: 'Miglior salame piccante' },
  },
};
// Quinta scelta: pizza personalizzata. Il testo scritto dall'utente (s.gusto) finisce in titolo, regolamento,
// quarto criterio e frase finale; vuoto = versione generica.
TIPI.custom = {
  nome: 'Personalizzata', titolo: 'personalizzata', frase: '', abbondanza: 'pomodoro, mozzarella e condimento',
  c4: { id: 'condimento', nome: 'Condimento', hint: 'Sapore e qualità del condimento.', premio: 'Miglior condimento' },
};
export const MAX_GUSTO = 32;
export const pulisciGusto = (g) => String(g ?? '').replace(/\s+/g, ' ').trim().slice(0, MAX_GUSTO);
export function infoTipo(tipo, gusto = '') {
  if (tipo !== 'custom') return TIPI[tipo] || TIPI.prosciutto;
  const g = pulisciGusto(gusto);
  if (!g) return TIPI.custom;
  return {
    nome: g[0].toUpperCase() + g.slice(1), titolo: `con ${g}`, frase: `CON ${g.toUpperCase()}`, abbondanza: `pomodoro, mozzarella e ${g}`,
    c4: { id: 'condimento', nome: g[0].toUpperCase() + g.slice(1), hint: `Sapore e qualità di ${g}.`, premio: `Miglior ${g}` },
  };
}
export const ID_TIPI = Object.keys(TIPI);

// Ordine in cui si vota: prima i 4 criteri "da guardare" (fedeltà, aspetto, distribuzione, quantità), poi quelli da assaggio.
// Solo la presentazione: i voti restano salvati nell'ordine dei criteri qui sotto (nessuna migrazione).
export const ORDINE_VOTO = [5, 6, 7, 8, 0, 1, 2, 3, 4];
export const prossimoCriterio = (v, k) => { const i = ORDINE_VOTO.indexOf(k); return ORDINE_VOTO.slice(i + 1).find((j) => v[j] === null) ?? -1; };

// Nove criteri: gli stessi della scheda ufficiale; cambia solo il quarto (l'ingrediente) in base al tipo di pizza.
const cache = {};
export function criteri(tipo, gusto = '') {
  if (tipo !== 'custom' && cache[tipo]) return cache[tipo];
  const t = infoTipo(tipo, gusto);
  const lista = [
    { id: 'impasto', nome: 'Impasto', hint: 'Consistenza, morbidezza e croccantezza.', premio: 'Miglior impasto' },
    { id: 'pomodoro', nome: 'Pomodoro', hint: 'Sapore, qualità e gusto del pomodoro.', premio: 'Miglior pomodoro' },
    { id: 'mozzarella', nome: 'Mozzarella', hint: 'Gusto, consistenza e qualità della mozzarella.', premio: 'Miglior mozzarella' },
    t.c4,
    { id: 'gusto', nome: 'Gusto complessivo', hint: "Piacere generale all'assaggio e armonia dei sapori.", premio: 'Miglior gusto complessivo', peso: 2 },
    { id: 'fedelta', nome: 'Fedeltà alla confezione', hint: 'Quanto la pizza reale assomiglia alla fotografia sulla scatola.', premio: 'La più fedele alla confezione' },
    { id: 'estetica', nome: 'Aspetto estetico', hint: 'Quanto è bella e invitante la pizza una volta cotta.', premio: 'La più bella da vedere' },
    { id: 'distribuzione', nome: 'Distribuzione degli ingredienti', hint: 'Quanto gli ingredienti sono distribuiti uniformemente sulla pizza.', premio: 'La meglio distribuita' },
    { id: 'quantita', nome: 'Quantità degli ingredienti', hint: `Quanto sono abbondanti ${t.abbondanza}.`, premio: 'La più generosa negli ingredienti' },
  ];
  if (tipo !== 'custom') cache[tipo] = lista;
  return lista;
}
export const N_CRITERI = 9;
export const IDX_GUSTO = 4;
// Il "Gusto complessivo" vale doppio: il suo voto conta due volte nel totale. Massimo 8 × 10 + 2 × 10 = 100 punti per giudice.
export const PESI = Array.from({ length: N_CRITERI }, (_, k) => (k === IDX_GUSTO ? 2 : 1));
export const MAX_TOTALE = PESI.reduce((a, p) => a + p * 10, 0); // 100

const voti0 = (n, np) => Array.from({ length: np }, () => Array.from({ length: n }, () => ({ v: Array(N_CRITERI).fill(null), ok: false })));

export function nuovoStato(muto = false) {
  return {
    v: 3, fase: 'setup', tipo: 'prosciutto', gusto: '', n: 2, np: DEFAULT_P,
    nomi: Array(MAX_G).fill(''), marche: Array(MAX_P).fill(''), foto: Array(MAX_P).fill(''),
    voti: voti0(2, DEFAULT_P), spareggio: null, muto,
  };
}
// Cambia il numero di giudici: ammesso solo prima dell'inizio (i voti si azzerano).
export function impostaGiudici(s, n) {
  s.n = Math.min(MAX_G, Math.max(MIN_G, n | 0));
  s.voti = voti0(s.n, s.np);
  s.spareggio = null;
}
// Cambia il numero di pizze: ammesso solo prima dell'inizio (i voti si azzerano).
export function impostaPizze(s, np) {
  s.np = Math.min(MAX_P, Math.max(MIN_P, np | 0));
  s.voti = voti0(s.n, s.np);
  s.spareggio = null;
}

const votoValido = (x) => x === null || (Number.isInteger(x) && x >= 1 && x <= 10);
export const completo = (v) => v.length === N_CRITERI && v.every((x) => Number.isInteger(x) && x >= 1 && x <= 10);
export const totale = (v) => v.reduce((a, x, k) => a + (x || 0) * (PESI[k] ?? 1), 0);
export const votati = (v) => v.filter((x) => x !== null).length;

// Foto facoltativa della confezione (miniatura JPEG in data URL, creata sul telefono): si accetta solo quel formato.
export const MAX_FOTO = 70000;
const PREFISSO_FOTO = 'data:image/jpeg;base64,';
export const fotoValida = (v) => typeof v === 'string' && v.startsWith(PREFISSO_FOTO) && v.length <= MAX_FOTO && /^[A-Za-z0-9+/=]+$/.test(v.slice(PREFISSO_FOTO.length));

export function sanifica(raw) {
  try {
    if (raw && raw.v === 1) raw = { ...raw, v: 3, tipo: 'prosciutto', n: 2, np: 5 }; // formato della prima versione (2 giudici, 5 pizze)
    if (!raw || raw.v !== 3) return null;
    const s = nuovoStato(!!raw.muto);
    s.fase = ['setup', 'gara', 'risultati'].includes(raw.fase) ? raw.fase : 'setup';
    s.tipo = ID_TIPI.includes(raw.tipo) ? raw.tipo : 'prosciutto';
    s.gusto = pulisciGusto(raw.gusto);
    s.np = Math.min(MAX_P, Math.max(MIN_P, Number.isInteger(raw.np) ? raw.np : DEFAULT_P));
    impostaGiudici(s, Number.isInteger(raw.n) ? raw.n : 2);
    for (let i = 0; i < MAX_G; i++) s.nomi[i] = String(raw.nomi?.[i] ?? '').slice(0, 24);
    for (let p = 0; p < MAX_P; p++) s.marche[p] = String(raw.marche?.[p] ?? '').slice(0, 40);
    for (let p = 0; p < MAX_P; p++) s.foto[p] = fotoValida(raw.foto?.[p]) ? raw.foto[p] : '';
    for (let p = 0; p < s.np; p++) {
      s.marche[p] = String(raw.marche?.[p] ?? '').slice(0, 40);
      for (let w = 0; w < s.n; w++) {
        const r = raw.voti?.[p]?.[w];
        if (!r || !Array.isArray(r.v) || !r.v.every(votoValido)) continue;
        // Salvataggi della breve versione a dieci criteri (con "Croccantezza" in seconda posizione): si toglie quella voce.
        const v = r.v.length === N_CRITERI + 1 ? r.v.filter((_, k) => k !== 1) : r.v.slice();
        if (v.length !== N_CRITERI) continue;
        s.voti[p][w].v = v;
        s.voti[p][w].ok = !!r.ok && completo(v);
      }
    }
    s.spareggio = Number.isInteger(raw.spareggio) && raw.spareggio >= 0 && raw.spareggio < s.np ? raw.spareggio : null;
    return s;
  } catch { return null; }
}

export const nomeGiudice = (s, w) => s.nomi[w].trim() || `Giudice ${w + 1}`;
export const nomePizza = (s, p) => s.marche[p].trim() || `Pizza ${p + 1}`;

// Prossimo voto: pizza 1..5, per ciascuna i giudici nell'ordine.
export function prossimo(s) {
  for (let p = 0; p < s.np; p++)
    for (let w = 0; w < s.n; w++) if (!s.voti[p][w].ok) return { p, w };
  return null;
}

/**
 * Classifica. Si lavora con interi: somma = T1 + ... + Tn, media = somma / n (il confronto non usa mai la media
 * arrotondata). Ordine: media desc, poi media del "Gusto complessivo" desc. Se ancora pari -> parità (spareggio col
 * quartino dal freezer); se s.spareggio indica una pizza del gruppo in testa, vince lei.
 */
export function classifica(s) {
  const n = s.n, righe = [];
  for (let p = 0; p < s.np; p++) {
    const t = s.voti[p].map((x) => totale(x.v));
    const somma = t.reduce((a, x) => a + x, 0);
    const gustoSomma = s.voti[p].reduce((a, x) => a + (x.v[IDX_GUSTO] || 0), 0);
    righe.push({ i: p, nome: nomePizza(s, p), t, somma, media: somma / n, gustoSomma, gusto: gustoSomma / n, pos: 0, parita: false, perSpareggio: false });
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
      righe.splice(righe.indexOf(w), 1); righe.unshift(w);
      w.perSpareggio = true; w.parita = false;
      const resto = testa.filter((r) => r !== w);
      resto.forEach((r) => { r.pos = 2; r.parita = resto.length > 1; });
      spareggio = false;
    }
  }
  return { righe, spareggio, pariTesta: spareggio ? testa.map((r) => r.i) : [], vincitrice: spareggio ? null : righe[0] };
}

// Premi extra: per ogni criterio vince la media più alta (a pari merito, tutte le pizze a pari).
export function premi(s) {
  const cr = criteri(s.tipo, s.gusto), n = s.n, out = [];
  cr.forEach((c, k) => {
    const somme = Array.from({ length: s.np }, (_, p) => s.voti[p].reduce((a, x) => a + (x.v[k] || 0), 0));
    const max = Math.max(...somme);
    out.push({ id: c.id, titolo: c.premio, valore: max / n, pizze: somme.flatMap((x, p) => (x === max ? [p] : [])) });
  });
  const scarto = Array.from({ length: s.np }, (_, p) => { const t = s.voti[p].map((x) => totale(x.v)); return Math.max(...t) - Math.min(...t); });
  const dMax = Math.max(...scarto), dMin = Math.min(...scarto);
  const nota = n === 2 ? 'punti di scarto tra i due giudici' : 'punti di scarto tra il giudice più generoso e il più severo';
  out.push({ id: 'divisa', titolo: 'La pizza che divide', valore: dMax, pizze: scarto.flatMap((x, p) => (x === dMax ? [p] : [])), nota });
  out.push({ id: 'unanime', titolo: 'La più unanime', valore: dMin, pizze: scarto.flatMap((x, p) => (x === dMin ? [p] : [])), nota });
  return out;
}

/**
 * Curiosità (solo calcolo, nessuna IA): distacco 1°-2°, criterio decisivo, criterio più discusso,
 * giudice più generoso / più severo. Le voci che non hanno senso (parità, tutto uguale) restano assenti.
 */
export function curiosita(s) {
  const cl = classifica(s), cr = criteri(s.tipo, s.gusto), n = s.n, r = cl.righe, out = {};
  const somma = (p, k) => s.voti[p].reduce((a, x) => a + (x.v[k] || 0), 0);
  if (!cl.spareggio && r.length > 1) {
    out.distacco = { punti: (r[0].somma - r[1].somma) / n, primo: r[0].i, secondo: r[1].i };
    const d = cr.map((c, k) => (PESI[k] ?? 1) * (somma(r[0].i, k) - somma(r[1].i, k))); // pesato: la somma dei contributi è il distacco
    const mx = Math.max(...d);
    if (mx > 0) out.decisivo = { criteri: cr.filter((c, k) => d[k] === mx).map((c) => c.nome), punti: mx / n };
  }
  const sc = cr.map((c, k) => s.voti.reduce((a, g) => { const v = g.map((x) => x.v[k] || 0); return a + Math.max(...v) - Math.min(...v); }, 0) / s.np);
  const smax = Math.max(...sc);
  if (smax > 0) out.discusso = { criteri: cr.filter((c, k) => sc[k] === smax).map((c) => c.nome), scarto: smax };
  const tg = Array.from({ length: n }, (_, w) => s.voti.reduce((a, g) => a + totale(g[w].v), 0) / s.np);
  const gmax = Math.max(...tg), gmin = Math.min(...tg);
  if (gmax > gmin) out.giudici = { generoso: tg.indexOf(gmax), severo: tg.indexOf(gmin), mediaGeneroso: gmax, mediaSevero: gmin };
  return out;
}

// 61 -> "61", 61.5 -> "61,5", 61.3333 -> "61,33"
export const fmt = (n) => String(Math.round(n * 100) / 100).replace('.', ',');
export const PAROLE = { 2: 'Due', 3: 'Tre', 4: 'Quattro', 5: 'Cinque', 6: 'Sei', 7: 'Sette', 8: 'Otto', 9: 'Nove', 10: 'Dieci' };
export const fraseVittoria = (tipo, gusto = '') => { const f = infoTipo(tipo, gusto).frase; return `ABBIAMO TROVATO LA MIGLIORE PIZZA SURGELATA${f ? ' ' + f : ''}!`; };
