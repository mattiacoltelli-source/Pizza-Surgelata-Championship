import assert from 'node:assert/strict';
import { nuovoStato, impostaGiudici, impostaPizze, MAX_P, classifica, premi, curiosita, infoTipo, pulisciGusto, MAX_GUSTO, prossimo, totale, completo, sanifica, fmt, criteri, fraseVittoria, IDX_GUSTO, MAX_G, MAX_TOTALE } from '../js/logic.js';

const flat = (n) => Array(9).fill(n);
const put = (s, p, w, arr) => { s.voti[p][w] = { v: arr.slice(), ok: true }; };
const gusto = (base, g) => { const a = flat(base); a[IDX_GUSTO] = g; return a; };
const riempi = (s, tabella) => tabella.forEach((riga, p) => riga.forEach((x, w) => put(s, p, w, flat(x))));

// 1. Criteri: nove, il quarto dipende dal tipo, gli altri restano quelli della scheda
for (const t of ['prosciutto', 'margherita', 'funghi', 'salame']) {
  const c = criteri(t); assert.equal(c.length, 9); assert.equal(c[IDX_GUSTO].id, 'gusto'); assert.equal(c[8].id, 'quantita');
}
assert.equal(criteri('prosciutto')[3].nome, 'Prosciutto cotto');
assert.equal(criteri('prosciutto')[8].hint, 'Quanto sono abbondanti pomodoro, mozzarella e prosciutto.');
assert.equal(criteri('funghi')[3].nome, 'Funghi');
assert.equal(fraseVittoria('prosciutto'), 'ABBIAMO TROVATO LA MIGLIORE PIZZA SURGELATA AL PROSCIUTTO COTTO!');
assert.equal(fraseVittoria('margherita'), 'ABBIAMO TROVATO LA MIGLIORE PIZZA SURGELATA ALLA MARGHERITA!');

// 2. Due giudici: stesso risultato della versione originale
let s = nuovoStato();
riempi(s, [[7, 8], [9, 5], [6, 6], [4, 9], [8, 8]]);
let c = classifica(s);
assert.deepEqual(c.righe.map((r) => r.i), [4, 0, 1, 3, 2]);
assert.equal(c.righe[1].media, 75); assert.equal(fmt(c.righe[1].media), '75');
assert.equal(c.vincitrice.i, 4); assert.equal(c.spareggio, false);

// 3. Tre giudici: media = somma / 3, confronto esatto sugli interi
s = nuovoStato(); impostaGiudici(s, 3);
riempi(s, [[7, 8, 9], [10, 5, 9], [6, 6, 6], [4, 9, 8], [1, 1, 1]]);
c = classifica(s);
// somme (9 voti uguali pesano 10, perché il Gusto complessivo vale doppio): p0=240, p1=240, p2=180, p3=210, p4=30. p0 e p1 pari sulla somma
assert.equal(c.righe[0].somma, 240); assert.equal(c.righe[1].somma, 240);
assert.equal(c.righe[0].media, 80); assert.equal(fmt(210 / 3), '70');
assert.equal(fmt(100 / 3), '33,33');
assert.equal(c.spareggio, true, 'stessa media e stesso gusto -> spareggio col quartino');
s.spareggio = 1; c = classifica(s); assert.equal(c.vincitrice.i, 1); assert.equal(c.vincitrice.perSpareggio, true);

// 4. Spareggio sul gusto con 4 giudici
s = nuovoStato(); impostaGiudici(s, 4);
for (let p = 0; p < 5; p++) for (let w = 0; w < 4; w++) put(s, p, w, flat(2));
// p0 e p1: stesso totale (74 per giudice, il Gusto complessivo vale doppio); p0 ha il gusto più alto
for (let w = 0; w < 4; w++) { put(s, 0, w, gusto(7, 9)); }       // 8*7 + 9*2 = 74
for (let w = 0; w < 4; w++) { const a = gusto(7, 5); a[0] = 10; a[1] = 10; a[2] = 9; put(s, 1, w, a); } // 64 + 5*2 = 74
assert.equal(s.voti[0].reduce((x, y) => x + totale(y.v), 0), s.voti[1].reduce((x, y) => x + totale(y.v), 0));
c = classifica(s);
assert.equal(c.spareggio, false); assert.equal(c.righe[0].i, 0); assert.equal(c.righe[1].i, 1);

// 4b. Il Gusto complessivo vale doppio
assert.equal(MAX_TOTALE, 100); assert.equal(totale(flat(10)), 100); assert.equal(totale(flat(1)), 10);
assert.equal(totale(gusto(5, 10)), 40 + 20); assert.equal(totale(flat(null)), 0);
assert.equal(criteri('prosciutto')[IDX_GUSTO].peso, 2);
s = nuovoStato();
for (let w = 0; w < 2; w++) { put(s, 0, w, gusto(7, 8)); put(s, 1, w, flat(7)); for (let p = 2; p < 5; p++) put(s, p, w, flat(1)); }
c = classifica(s); assert.equal(c.righe[0].i, 0); assert.equal(c.righe[0].media, 72); assert.equal(c.righe[1].media, 70);
const cu0 = curiosita(s); assert.equal(cu0.distacco.punti, 2); assert.deepEqual(cu0.decisivo.criteri, ['Gusto complessivo']); assert.equal(cu0.decisivo.punti, 2);

// 5. Otto giudici, limiti e totale massimo
s = nuovoStato(); impostaGiudici(s, 8);
assert.equal(s.n, 8); assert.equal(s.voti[0].length, 8);
for (let p = 0; p < 5; p++) for (let w = 0; w < 8; w++) put(s, p, w, flat(p === 2 ? 10 : 5));
c = classifica(s);
assert.equal(c.righe[0].i, 2); assert.equal(c.righe[0].media, 100); assert.equal(c.righe[0].somma, 800);
assert.equal(prossimo(s), null);
impostaGiudici(s, 99); assert.equal(s.n, MAX_G);
impostaGiudici(s, 1); assert.equal(s.n, 2);

// 6. Ordine dei voti con 3 giudici
s = nuovoStato(); impostaGiudici(s, 3);
assert.deepEqual(prossimo(s), { p: 0, w: 0 });
s.voti[0][0].ok = s.voti[0][1].ok = true; assert.deepEqual(prossimo(s), { p: 0, w: 2 });
s.voti[0][2].ok = true; assert.deepEqual(prossimo(s), { p: 1, w: 0 });

// 7. Premi
s = nuovoStato(); impostaGiudici(s, 3);
for (let p = 0; p < 5; p++) for (let w = 0; w < 3; w++) put(s, p, w, flat(5));
const imp = flat(5); imp[0] = 10; put(s, 3, 0, imp);
let pr = premi(s);
assert.deepEqual(pr.find((x) => x.id === 'impasto').pizze, [3]); assert.equal(pr.find((x) => x.id === 'impasto').valore, 20 / 3);
assert.deepEqual(pr.find((x) => x.id === 'divisa').pizze, [3]); assert.equal(pr.find((x) => x.id === 'divisa').valore, 5);
assert.deepEqual(pr.find((x) => x.id === 'pomodoro').pizze, [0, 1, 2, 3, 4]);
// premio dell'ingrediente: usa l'id del tipo
s.tipo = 'salame'; assert.ok(premi(s).some((x) => x.id === 'salame'));

// 8. Persistenza
s = nuovoStato(); s.tipo = 'funghi'; impostaGiudici(s, 5); s.nomi[4] = 'Eva'; put(s, 1, 4, flat(7));
const rt = sanifica(JSON.parse(JSON.stringify(s)));
assert.equal(rt.tipo, 'funghi'); assert.equal(rt.n, 5); assert.equal(rt.nomi[4], 'Eva'); assert.ok(completo(rt.voti[1][4].v) && rt.voti[1][4].ok);
assert.equal(sanifica({ v: 2 }), null); assert.equal(sanifica(null), null);
const sporco = JSON.parse(JSON.stringify(s)); sporco.voti[2][1].v[3] = 11; sporco.tipo = 'boh'; sporco.n = 50;
const sp = sanifica(sporco); assert.equal(sp.voti[2][1].v[3], null); assert.equal(sp.tipo, 'prosciutto'); assert.equal(sp.n, 8);
assert.equal(sanifica({ ...JSON.parse(JSON.stringify(nuovoStato())), voti: [[{ v: Array(9).fill(null), ok: true }]] }).voti[0][0].ok, false);

// 9. Numero di pizze variabile (2-10)
s = nuovoStato(); impostaPizze(s, 3);
assert.equal(s.np, 3); assert.equal(s.voti.length, 3);
riempi(s, [[5, 5], [9, 9], [2, 2]]);
c = classifica(s); assert.equal(c.righe.length, 3); assert.deepEqual(c.righe.map((r) => r.i), [1, 0, 2]); assert.equal(prossimo(s), null);
assert.equal(premi(s).find((x) => x.id === 'impasto').pizze.length, 1);
impostaPizze(s, 99); assert.equal(s.np, MAX_P); assert.equal(s.voti.length, 10);
impostaPizze(s, 1); assert.equal(s.np, 2);
impostaPizze(s, 10); impostaGiudici(s, 3); assert.equal(s.voti.length, 10); assert.equal(s.voti[9].length, 3);
for (let p = 0; p < 10; p++) for (let w = 0; w < 3; w++) put(s, p, w, flat(p === 7 ? 10 : 4));
c = classifica(s); assert.equal(c.righe.length, 10); assert.equal(c.righe[0].i, 7); assert.equal(c.vincitrice.media, 100);
assert.deepEqual(prossimo({ ...s, voti: s.voti.map((x, p) => (p === 9 ? x.map((y) => ({ ...y, ok: false })) : x)) }), { p: 9, w: 0 });
s.spareggio = 15; assert.equal(sanifica(JSON.parse(JSON.stringify(s))).spareggio, null);
const r2 = sanifica(JSON.parse(JSON.stringify(s))); assert.equal(r2.np, 10); assert.equal(r2.voti.length, 10);
assert.equal(sanifica({ ...JSON.parse(JSON.stringify(s)), np: 77 }).np, 10);

// 10. Migrazione dal formato della prima versione (2 giudici, 5 pizze, prosciutto cotto)
const vecchio = { v: 1, fase: 'gara', nomi: ['Anna', 'Luca'], marche: ['A', 'B', 'C', 'D', 'E'], muto: true, spareggio: 2,
  voti: Array.from({ length: 5 }, (_, p) => [{ v: flat(p + 3), ok: true }, { v: Array(9).fill(null), ok: false }]) };
const mig = sanifica(JSON.parse(JSON.stringify(vecchio)));
assert.ok(mig); assert.equal(mig.v, 3); assert.equal(mig.n, 2); assert.equal(mig.np, 5); assert.equal(mig.tipo, 'prosciutto');
assert.equal(mig.nomi[1], 'Luca'); assert.equal(mig.marche[4], 'E'); assert.equal(mig.fase, 'gara'); assert.equal(mig.muto, true); assert.equal(mig.spareggio, 2);
assert.ok(mig.voti[3][0].ok && !mig.voti[3][1].ok); assert.deepEqual(prossimo(mig), { p: 0, w: 1 });
assert.equal(mig.nomi.length, 8);

// 11. A 2 giudici la nota dei premi è quella della scheda originale
assert.equal(premi(nuovoStato()).find((x) => x.id === 'divisa').nota, 'punti di scarto tra i due giudici');

console.log('tests/logic.test.js: tutti i test passati');

// --- curiosità ---
{
  const s = nuovoStato(); s.tipo = 'prosciutto';
  s.voti.forEach((r, p) => r.forEach((x, w) => { x.ok = true; x.v = Array(9).fill(5 + p * 0); }));
  s.voti[0][0].v = Array(9).fill(9); s.voti[0][1].v = Array(9).fill(8);   // pizza 1: 90 + 80 = 170 (il Gusto complessivo vale doppio: 9 voti uguali pesano 10 volte)
  s.voti[1][0].v = Array(9).fill(7); s.voti[1][1].v = Array(9).fill(7);   // pizza 2: 70 + 70 = 140
  s.voti[1][0].v[2] = 3;                                                  // ...ma Mozzarella più bassa
  const c = curiosita(s);
  assert.equal(c.distacco.primo, 0); assert.equal(c.distacco.secondo, 1);
  assert.equal(c.distacco.punti, (170 - (66 + 70)) / 2);
  assert.ok(c.decisivo.criteri.length >= 1 && c.decisivo.punti > 0);
  assert.equal(c.giudici.generoso, 0); assert.equal(c.giudici.severo, 1);
  // tutto uguale: nessuna voce di giudici/discusso
  const u = nuovoStato(); u.voti.forEach((r) => r.forEach((x) => { x.ok = true; x.v = Array(9).fill(6); }));
  const cu = curiosita(u); assert.equal(cu.giudici, undefined); assert.equal(cu.discusso, undefined); assert.equal(cu.distacco, undefined);
}

// --- pizza personalizzata ---
{
  const s = nuovoStato(); s.tipo = 'custom'; s.gusto = '  prosciutto   e funghi ';
  assert.equal(pulisciGusto(s.gusto), 'prosciutto e funghi');
  const i = infoTipo(s.tipo, s.gusto);
  assert.equal(i.titolo, 'con prosciutto e funghi'); assert.equal(i.nome, 'Prosciutto e funghi');
  assert.equal(fraseVittoria('custom', s.gusto), 'ABBIAMO TROVATO LA MIGLIORE PIZZA SURGELATA CON PROSCIUTTO E FUNGHI!');
  const cr = criteri('custom', s.gusto);
  assert.equal(cr.length, 9); assert.equal(cr[3].nome, 'Prosciutto e funghi'); assert.ok(cr[3].hint.includes('prosciutto e funghi'));
  assert.ok(criteri('custom', 'salame e cipolla')[3].hint.includes('salame e cipolla'));      // niente cache sbagliata
  assert.equal(criteri('prosciutto')[3].nome, 'Prosciutto cotto');                              // gli altri tipi non cambiano
  // vuoto: versione generica
  assert.equal(fraseVittoria('custom', ''), 'ABBIAMO TROVATO LA MIGLIORE PIZZA SURGELATA!');
  assert.equal(criteri('custom', '')[3].nome, 'Condimento');                                  // senza testo: voce generica
  assert.equal(criteri('custom', 'salsiccia')[3].nome, 'Salsiccia');
  assert.equal(criteri('custom', '')[3].hint, 'Sapore e qualità del condimento.');
  // persistenza e limiti
  s.fase = 'gara';
  const r = sanifica(JSON.parse(JSON.stringify(s)));
  assert.equal(r.tipo, 'custom'); assert.equal(r.gusto, 'prosciutto e funghi');
  assert.equal(sanifica({ ...JSON.parse(JSON.stringify(s)), gusto: 'x'.repeat(200) }).gusto.length, MAX_GUSTO);
  assert.equal(sanifica({ v: 3, fase: 'setup', tipo: 'margherita', n: 2, np: 5 }).gusto, '');
  assert.equal(premi(s).find((x) => x.id === 'condimento').titolo, 'Miglior prosciutto e funghi');
}

// --- salvataggio della breve versione a dieci criteri: si scarta "Croccantezza" (seconda voce), i voti restano ---
{
  const dieci = { v: 3, fase: 'gara', tipo: 'prosciutto', n: 2, np: 2, nomi: ['A', 'B'], marche: ['X', 'Y'], muto: true, spareggio: null,
    voti: [[{ v: [7, 9, 6, 5, 4, 3, 2, 1, 8, 9], ok: true }, { v: Array(10).fill(null), ok: false }], [{ v: Array(10).fill(5), ok: true }, { v: Array(10).fill(5), ok: true }]] };
  const m = sanifica(dieci);
  assert.deepEqual(m.voti[0][0].v, [7, 6, 5, 4, 3, 2, 1, 8, 9]); assert.equal(m.voti[0][0].ok, true);
  assert.equal(m.voti[0][1].v.length, 9);
}

// Ordine di voto: prima i 4 criteri visivi, poi quelli da assaggio; i dati restano nell'ordine originale.
{
  const { ORDINE_VOTO, prossimoCriterio, criteri } = await import('../js/logic.js');
  const cr = criteri('prosciutto');
  const assert = (await import('node:assert')).default;
  assert.deepStrictEqual([...ORDINE_VOTO].sort(), [0, 1, 2, 3, 4, 5, 6, 7, 8]);
  assert.deepStrictEqual(ORDINE_VOTO.slice(0, 4).map((k) => cr[k].id), ['fedelta', 'estetica', 'distribuzione', 'quantita']);
  const v = Array(9).fill(null); v[5] = 8;
  assert.strictEqual(prossimoCriterio(v, 5), 6);
  v[6] = v[7] = v[8] = 7; assert.strictEqual(prossimoCriterio(v, 8), 0);
  v.fill(5); assert.strictEqual(prossimoCriterio(v, 4), -1);
  console.log('ordine di voto ok');
}
