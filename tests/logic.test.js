import assert from 'node:assert/strict';
import { nuovoStato, classifica, premi, prossimo, totale, completo, sanifica, fmt, CRITERI, IDX_GUSTO } from '../js/logic.js';

const put = (s, p, w, arr) => { s.voti[p][w] = { v: arr.slice(), ok: true }; };
const flat = (n) => Array(9).fill(n);
// 9 voti con un totale desiderato e gusto controllato
const conGusto = (base, gusto) => { const a = flat(base); a[IDX_GUSTO] = gusto; return a; };

// 1. Totali e criteri
assert.equal(CRITERI.length, 9);
assert.equal(totale(flat(10)), 90);
assert.equal(totale([1, 2, 3, 4, 5, 6, 7, 8, 9]), 45);
assert.ok(completo(flat(5)) && !completo([...flat(5).slice(1), null]));

// 2. Media e ordine: P1 pizza = 9x7=63, P2 = 9x8=72 -> media 67,5
let s = nuovoStato();
const tot = [[7, 8], [9, 5], [6, 6], [4, 9], [8, 8]]; // voto piatto per giudice
tot.forEach(([a, b], p) => { put(s, p, 0, flat(a)); put(s, p, 1, flat(b)); });
let c = classifica(s);
// somme: p0=135 p1=126 p2=108 p3=117 p4=144 -> ordine 4,0,1,3,2
assert.deepEqual(c.righe.map((r) => r.i), [4, 0, 1, 3, 2]);
assert.equal(c.righe[0].media, 72);
assert.equal(c.righe[1].media, 67.5);
assert.equal(fmt(c.righe[1].media), '67,5');
assert.equal(c.spareggio, false);
assert.equal(c.vincitrice.i, 4);
assert.deepEqual(c.righe.map((r) => r.pos), [1, 2, 3, 4, 5]);

// 3. Parità sulla media: spareggio sul gusto complessivo
s = nuovoStato();
// p0 e p1 stessa somma (T1+T2 = 140); p0 ha gusto medio più alto
put(s, 0, 0, conGusto(7, 10)); put(s, 0, 1, conGusto(8, 9));
put(s, 1, 0, conGusto(7, 2)); put(s, 1, 1, conGusto(8, 2));
const t0 = totale(s.voti[0][0].v) + totale(s.voti[0][1].v);
// riequilibra p1 alla stessa somma di p0 spostando un voto non-gusto
const a1 = conGusto(7, 2); a1[0] += t0 - (totale(a1) + totale(s.voti[1][1].v));
put(s, 1, 0, a1);
assert.equal(totale(s.voti[1][0].v) + totale(s.voti[1][1].v), t0);
for (let p = 2; p < 5; p++) { put(s, p, 0, flat(3)); put(s, p, 1, flat(3)); }
c = classifica(s);
assert.equal(c.spareggio, false, 'il gusto risolve la parità');
assert.equal(c.righe[0].i, 0);
assert.equal(c.righe[1].i, 1);
assert.equal(c.righe[0].pos, 1); assert.equal(c.righe[1].pos, 2);

// 4. Parità anche sul gusto: spareggio (quartino dal freezer) e risoluzione manuale
s = nuovoStato();
put(s, 0, 0, flat(7)); put(s, 0, 1, flat(8));
put(s, 1, 0, flat(8)); put(s, 1, 1, flat(7));
for (let p = 2; p < 5; p++) { put(s, p, 0, flat(2)); put(s, p, 1, flat(2)); }
c = classifica(s);
assert.equal(c.spareggio, true);
assert.equal(c.vincitrice, null);
assert.deepEqual(c.pariTesta.sort(), [0, 1]);
assert.ok(c.righe[0].parita && c.righe[1].parita);
s.spareggio = 1;
c = classifica(s);
assert.equal(c.spareggio, false);
assert.equal(c.vincitrice.i, 1);
assert.equal(c.vincitrice.perSpareggio, true);
assert.equal(c.righe[1].i, 0); assert.equal(c.righe[1].pos, 2);
// scelta di una pizza fuori dal gruppo in testa: ignorata
s.spareggio = 3; c = classifica(s); assert.equal(c.spareggio, true);

// 5. Parità non in testa: nessuno spareggio, ex aequo
s = nuovoStato();
const piatti = [10, 6, 6, 2, 1];
piatti.forEach((v, p) => { put(s, p, 0, flat(v)); put(s, p, 1, flat(v)); });
c = classifica(s);
assert.equal(c.spareggio, false);
assert.deepEqual(c.righe.map((r) => r.pos), [1, 2, 2, 4, 5]);

// 6. Premi
s = nuovoStato();
for (let p = 0; p < 5; p++) { put(s, p, 0, flat(5)); put(s, p, 1, flat(5)); }
const imp = flat(5); imp[0] = 10; put(s, 3, 0, imp); // impasto pizza 4: (10+5)/2 = 7,5
const pr = premi(s);
const pi = pr.find((x) => x.id === 'impasto');
assert.deepEqual(pi.pizze, [3]); assert.equal(pi.valore, 7.5);
assert.deepEqual(pr.find((x) => x.id === 'pomodoro').pizze, [0, 1, 2, 3, 4]); // tutti pari
assert.deepEqual(pr.find((x) => x.id === 'divisa').pizze, [3]);
assert.equal(pr.find((x) => x.id === 'divisa').valore, 5);

// 7. Ordine dei voti e persistenza
s = nuovoStato();
assert.deepEqual(prossimo(s), { p: 0, w: 0 });
s.voti[0][0].ok = true; assert.deepEqual(prossimo(s), { p: 0, w: 1 });
s.voti[0][1].ok = true; assert.deepEqual(prossimo(s), { p: 1, w: 0 });
const rt = sanifica(JSON.parse(JSON.stringify(s)));
assert.ok(rt);
// ok senza voti completi viene scartato
const corrotto = JSON.parse(JSON.stringify(s)); assert.equal(sanifica(corrotto).voti[0][0].ok, false);
assert.equal(sanifica({ v: 2 }), null);
assert.equal(sanifica(null), null);
const sporco = nuovoStato(); sporco.voti[2][1].v[3] = 11;
assert.equal(sanifica(JSON.parse(JSON.stringify(sporco))).voti[2][1].v[3], null, 'voto fuori scala scartato');

console.log('logic.test.js: tutti i test passati');
