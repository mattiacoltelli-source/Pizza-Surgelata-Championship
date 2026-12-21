// Test del backend "Più telefoni" (funzioni psc_* su Supabase) con la sola chiave pubblica, come farebbe un client qualsiasi.
// Crea stanze di prova con nomi "T_..." e non tocca altre partite. Uso: node tests/online/api.test.mjs
// Le stanze di prova scadono da sole dopo 14 giorni; per ripulirle subito:
//   delete from psc.rooms r using psc.judges j where j.code = r.code and j.slot = 0 and j.nome like 'T\_%';
const URL_ = 'https://quwkqaovjxczuahjcmmh.supabase.co', KEY = 'sb_publishable_1FWxC_BAnvblEtpTdUXrEg_iLKZDb6d';
const creati = []; // stanze create dal test: a fine corsa si eliminano (psc_close), così non restano righe di prova nel database
const call = async (f, a) => {
  const r = await fetch(`${URL_}/rest/v1/rpc/${f}`, { method: 'POST', headers: { apikey: KEY, 'content-type': 'application/json' }, body: JSON.stringify(a) });
  const b = await r.json().catch(() => null); if (f === 'psc_create' && b?.code && b?.token) creati.push({ code: b.code, token: b.token });
  return { s: r.status, b, err: r.status >= 400 ? (b?.message || 'errore') : (b?.error || null) };
};
const V = (x) => Array(9).fill(x);
let fail = 0, n = 0;
const ok = (c, m) => { n++; console.log((c ? '  ok   ' : '  FAIL ') + m); if (!c) fail++; };
const nuova = async (np = 2, nomi = ['T_Host', 'T_Luca']) => {
  const h = (await call('psc_create', { p_setup: { np, marche: ['A', 'B', 'C'].slice(0, np) }, p_nome: nomi[0] })).b;
  const j = [h]; for (const nome of nomi.slice(1)) j.push((await call('psc_join', { p_code: h.code, p_nome: nome })).b);
  return { code: h.code, j };
};
const st = async (code, t) => (await call('psc_state', { p_code: code, p_token: t })).b;

console.log('A. Stanze');
{
  const { code, j } = await nuova();
  ok(code?.length === 5 && j[0].token && j[1].slot === 1, 'creazione e ingresso');
  ok((await call('psc_join', { p_code: 'ZZZZZ', p_nome: 'T_x' })).err === 'stanza_inesistente', 'codice inesistente');
  const r = await nuova(2, ['T_H8', 'T_2', 'T_3', 'T_4', 'T_5', 'T_6', 'T_7', 'T_8']);
  ok((await call('psc_join', { p_code: r.code, p_nome: 'T_9' })).err === 'stanza_piena', 'stanza piena (8 giudici)');
  ok((await call('psc_join', { p_code: code, p_nome: 't_luca' })).b.error === 'nome_gia_usato', 'nome duplicato (anche con maiuscole diverse)');
  const par = await Promise.all(['T_a', 'T_b', 'T_c', 'T_d', 'T_e'].map((x) => call('psc_join', { p_code: code, p_nome: x })));
  const slots = par.map((p) => p.b.slot);
  ok(par.every((p) => p.s === 200 && !p.b.error) && new Set(slots).size === 5, 'cinque ingressi simultanei: nessun errore, posti tutti diversi');
  const dup = await Promise.all([1, 2, 3, 4].map(() => call('psc_join', { p_code: code, p_nome: 'T_Dup' })));
  ok(dup.filter((d) => d.b.token).length === 1 && dup.filter((d) => d.b.error === 'nome_gia_usato').length === 3, 'stesso nome in parallelo: un solo giudice registrato');
  const tok = crypto.randomUUID();
  const c1 = (await call('psc_create', { p_setup: { np: 2 }, p_nome: 'T_Idem', p_token: tok })).b, c2 = (await call('psc_create', { p_setup: { np: 2 }, p_nome: 'T_Idem', p_token: tok })).b;
  ok(c1.code === c2.code, 'creazione ripetuta con lo stesso token: stessa stanza, non due');
  const t2 = crypto.randomUUID();
  const a = (await call('psc_join', { p_code: code, p_nome: 'T_Re', p_token: t2 })).b, b = (await call('psc_join', { p_code: code, p_nome: 'T_Re', p_token: t2 })).b;
  ok(a.slot === b.slot && a.token === b.token, 'ingresso ripetuto con lo stesso token: stesso giudice');
}

console.log('B. Votazioni');
{
  const { code, j } = await nuova(2, ['T_Host', 'T_Luca', 'T_Anna']);
  const [h, l, a] = j.map((x) => x.token);
  ok((await call('psc_vote', { p_code: code, p_token: h, p_pizza: 0, p_v: V(5) })).err === 'voto_non_consentito', 'voto in lobby rifiutato');
  ok((await call('psc_start', { p_code: code, p_token: h })).s < 300, 'avvio gara');
  ok((await call('psc_vote', { p_code: code, p_token: h, p_pizza: 0, p_v: V(8) })).s < 300, 'voto completo');
  for (const [v, m] of [[[1, 2, 3], 'incompleto'], [V(0), 'valore 0'], [V(11), 'valore 11'], [[...V(5).slice(0, 8), null], 'valore nullo'], [[[1, 2], [3, 4]], 'matrice']])
    ok((await call('psc_vote', { p_code: code, p_token: h, p_pizza: 1, p_v: v })).s >= 400, `voto ${m} rifiutato`);
  ok((await call('psc_vote', { p_code: code, p_token: h, p_pizza: 9, p_v: V(5) })).err === 'pizza_non_valida', 'pizza inesistente rifiutata');
  await call('psc_vote', { p_code: code, p_token: h, p_pizza: 0, p_v: V(8) });
  await Promise.all([1, 2, 3, 4, 5].map(() => call('psc_vote', { p_code: code, p_token: h, p_pizza: 0, p_v: V(8) })));
  let s = await st(code, h);
  ok(s.done.filter((d) => d.slot === 0 && d.pizza === 0).length === 1, 'doppio invio (e invii simultanei): un solo voto salvato');
  await call('psc_vote', { p_code: code, p_token: h, p_pizza: 0, p_v: V(6) });
  s = await st(code, h); ok(s.mine[0].v[0] === 6, 'modifica di un voto');
  await Promise.all([[h, 1], [l, 0], [l, 1], [a, 0], [a, 1]].map(([t, p]) => call('psc_vote', { p_code: code, p_token: t, p_pizza: p, p_v: V(7) })));
  s = await st(code, h); ok(s.done.length === 6, 'voti simultanei da tre telefoni: tutti e sei salvati');
}

console.log('C. Sincronizzazione e fasi');
{
  const { code, j } = await nuova(3, ['T_Host', 'T_Luca']);
  const [h, l] = j.map((x) => x.token);
  const rev0 = (await st(code, h)).rev;
  await Promise.all([1, 2, 3, 4, 5, 6].map((i) => call('psc_set_setup', { p_code: code, p_token: h, p_setup: { np: 2 + (i % 3), marche: ['x' + i] } })));
  const a = await st(code, h), b = await st(code, l);
  ok(a.rev === b.rev && JSON.stringify(a.setup) === JSON.stringify(b.setup) && a.rev > rev0, 'aggiornamenti simultanei della lobby: stesso stato per tutti');
  ok((await call('psc_set_setup', { p_code: code, p_token: l, p_setup: { np: 9 } })).err === 'solo_organizzatore', 'un giudice non può cambiare la configurazione');
  const ra = await Promise.all([call('psc_start', { p_code: code, p_token: h }), call('psc_set_setup', { p_code: code, p_token: h, p_setup: { np: 10 } }), call('psc_start', { p_code: code, p_token: h })]);
  const fin = await st(code, h);
  ok(fin.fase === 'gara' && ra.filter((r) => r.s < 300).length >= 2, 'avvio ripetuto e modifica contemporanea: fase coerente');
  ok((await call('psc_set_setup', { p_code: code, p_token: h, p_setup: { np: 4 } })).err === 'partita_iniziata', 'configurazione bloccata a gara iniziata');
  ok((await call('psc_finish', { p_code: code, p_token: h })).err === 'partita_non_pronta', 'chiusura prima della rivelazione rifiutata');
  ok((await call('psc_set_setup', { p_code: 'ZZZZZ', p_token: h, p_setup: {} })).err === 'stanza_inesistente', 'stanza inesistente');
}

{
  const g = await nuova(2, ['T_Garb', 'T_G2']);
  for (const bad of [{ np: 'abc', tipo: 5, marche: 'x' }, { np: 99, tipo: 'diavola', marche: [1, null, {}] }, 'testo', null, [1, 2], { np: 1e9, gusto: 'x'.repeat(500) }]) {
    const r = await call('psc_set_setup', { p_code: g.code, p_token: g.j[0].token, p_setup: bad });
    const s2 = await st(g.code, g.j[0].token);
    ok(r.s < 300 && s2.setup.np >= 2 && s2.setup.np <= 10 && ['prosciutto', 'margherita', 'funghi', 'salame', 'custom'].includes(s2.setup.tipo) && s2.setup.marche.length === s2.setup.np && s2.setup.gusto.length <= 32, `configurazione spazzatura ${JSON.stringify(bad).slice(0, 40)}: ripulita, nessun errore`);
  }
}

console.log('D. Sicurezza');
{
  const { code, j } = await nuova(2, ['T_Host', 'T_Luca']);
  const [h, l] = j.map((x) => x.token);
  const rec = (await st(code, l)).recovery;
  ok(typeof rec === 'string' && rec.length === 6, 'ogni giudice riceve il proprio codice di recupero');
  { const sh = await st(code, h), sl = await st(code, l);
    ok(sh.recoveries.some((x) => x.recovery === rec) && JSON.stringify({ ...sh, recoveries: null }).includes(rec) === false, 'il codice di un giudice compare per l’organizzatore solo nell’elenco dedicato');
    ok(!JSON.stringify(sl).includes(sh.recovery), 'il codice dell’organizzatore non compare nello stato dei giudici'); }
  const imp = (await call('psc_join', { p_code: code, p_nome: 'T_Luca' })).b;
  ok(imp.error === 'nome_gia_usato' && !imp.token, 'impersonificazione col solo nome: NEGATA');
  ok((await call('psc_join', { p_code: code, p_nome: 'T_Luca', p_recovery: 'AAAAAA' })).b.error === 'recupero_errato', 'codice di recupero sbagliato');
  for (let i = 0; i < 4; i++) await call('psc_join', { p_code: code, p_nome: 'T_Luca', p_recovery: 'BBBBBB' });
  ok((await call('psc_join', { p_code: code, p_nome: 'T_Luca', p_recovery: rec })).b.error === 'troppi_tentativi', 'dopo 5 errori il posto si blocca (anche col codice giusto)');
  const r2 = await nuova(2, ['T_H2', 'T_L2']); const rec2 = (await st(r2.code, r2.j[1].token)).recovery;
  { // i codici di recupero li vede solo l'organizzatore
    const sH = await st(r2.code, r2.j[0].token), sG = await st(r2.code, r2.j[1].token);
    ok(!sG.recoveries, 'un giudice NON riceve i codici di recupero degli altri');
    ok(Array.isArray(sH.recoveries) && sH.recoveries.length === 2 && sH.recoveries.find((x) => x.slot === 1)?.recovery === rec2, 'l’organizzatore vede i codici di recupero di tutti');
    ok(!JSON.stringify(sG).includes(sH.recovery), 'nessuna traccia del codice dell’organizzatore nello stato di un giudice');
  }
  const nt = crypto.randomUUID();
  const ok2 = (await call('psc_join', { p_code: r2.code, p_nome: 't_l2', p_recovery: rec2.toLowerCase(), p_token: nt })).b;
  ok(ok2.token === nt && ok2.slot === 1, 'recupero col codice giusto: nuovo token');
  ok((await call('psc_state', { p_code: r2.code, p_token: r2.j[1].token })).err === 'non_autorizzato', 'il vecchio token smette di funzionare');
  ok((await call('psc_state', { p_code: code, p_token: crypto.randomUUID() })).err === 'non_autorizzato', 'token non valido: nessun accesso');
  ok((await call('psc_state', { p_code: r2.code, p_token: h })).err === 'non_autorizzato', 'token di un’altra stanza: nessun accesso');
  ok((await call('psc_start', { p_code: code, p_token: l })).err === 'solo_organizzatore', 'un giudice non può avviare la gara');
  await call('psc_start', { p_code: code, p_token: h });
  await call('psc_vote', { p_code: code, p_token: h, p_pizza: 0, p_v: V(9) });
  const sl = await st(code, l);
  ok(!('votes' in sl) && sl.mine.length === 0 && !JSON.stringify(sl).includes('"v":[9'), 'in gara nessun voto altrui è visibile');
  ok((await call('psc_reveal', { p_code: code, p_token: l })).err === 'solo_organizzatore', 'un giudice non può rivelare');
  ok((await call('psc_reveal', { p_code: code, p_token: h })).err === 'mancano_voti', 'rivelazione anticipata rifiutata');
  ok((await call('psc_remove', { p_code: code, p_token: l, p_slot: 0 })).err === 'solo_organizzatore', 'un giudice non può rimuovere nessuno');
  ok((await call('psc_reset', { p_code: code, p_token: l })).err === 'solo_organizzatore', 'un giudice non può azzerare la partita');
  ok((await fetch(`${URL_}/rest/v1/judges`, { headers: { apikey: KEY } })).status === 404 && (await fetch(`${URL_}/rest/v1/votes`, { headers: { apikey: KEY } })).status === 404, 'le tabelle non sono leggibili direttamente');
  ok((await call('psc_create', { p_setup: { np: 3, marche: [`<img src=x onerror=alert(1)>`] }, p_nome: 'T_<b>x</b>' })).s < 300, 'testi strani accettati come semplice testo (l’app li mostra sempre con escape)');
}

console.log('E. Recupero, rimozione, nuova partita');
{
  const { code, j } = await nuova(2, ['T_Host', 'T_Luca', 'T_Sparito']);
  const [h, l, x] = j.map((y) => y.token);
  await call('psc_start', { p_code: code, p_token: h });
  for (const t of [h, l]) for (const p of [0, 1]) await call('psc_vote', { p_code: code, p_token: t, p_pizza: p, p_v: V(7) });
  ok((await call('psc_reveal', { p_code: code, p_token: h })).err === 'mancano_voti', 'un giudice sparito blocca la rivelazione…');
  ok((await call('psc_remove', { p_code: code, p_token: h, p_slot: 0 })).err === 'slot_non_valido', 'l’organizzatore non può rimuovere se stesso');
  ok((await call('psc_remove', { p_code: code, p_token: h, p_slot: 2 })).s < 300, '…finché l’organizzatore lo rimuove');
  ok((await call('psc_state', { p_code: code, p_token: x })).err === 'non_autorizzato', 'il giudice rimosso non ha più accesso');
  ok((await call('psc_reveal', { p_code: code, p_token: h })).s < 300, 'rivelazione dopo la rimozione');
  const s = await st(code, l); ok(s.fase === 'reveal' && s.votes.length === 4, 'dopo la rivelazione i voti sono visibili a tutti');
  ok((await call('psc_vote', { p_code: code, p_token: l, p_pizza: 0, p_v: V(1) })).err === 'voto_non_consentito', 'voti chiusi dopo la rivelazione');
  ok((await call('psc_finish', { p_code: code, p_token: h })).s < 300 && (await call('psc_finish', { p_code: code, p_token: h })).s < 300, 'chiusura (ripetibile)');
  ok((await call('psc_reset', { p_code: code, p_token: h })).s < 300, 'nuova partita nella stessa stanza');
  const n2 = await st(code, l); ok(n2.fase === 'lobby' && n2.done.length === 0 && n2.judges.length === 2, 'stessa stanza, stessi giudici, voti azzerati');
  const re = (await call('psc_join', { p_code: code, p_nome: 'T_Luca', p_token: l })).b; ok(re.token === l, 'rientro dello stesso telefono (token)');
}

console.log('F. Chiusura della stanza da parte dell\'organizzatore');
{
  const { code, j } = await nuova(2, ['T_Host', 'T_Luca']); const [h, l] = j.map((x) => x.token);
  await call('psc_set_setup', { p_code: code, p_token: h, p_setup: { tipo: 'prosciutto', np: 2, marche: ['A', 'B'] } });
  await call('psc_start', { p_code: code, p_token: h });
  await call('psc_vote', { p_code: code, p_token: l, p_pizza: 0, p_v: V(5) });
  ok((await call('psc_close', { p_code: code, p_token: l })).err === 'solo_organizzatore', 'un giudice NON può eliminare la stanza');
  ok((await call('psc_close', { p_code: code, p_token: crypto.randomUUID() })).err === 'non_autorizzato', 'token non valido: non si elimina la stanza');
  ok((await st(code, h)).judges.length === 2, 'le richieste rifiutate non hanno toccato la stanza');
  ok((await call('psc_close', { p_code: code, p_token: h })).s < 300, 'l\'organizzatore elimina la stanza');
  ok((await call('psc_state', { p_code: code, p_token: l })).err === 'non_autorizzato', 'gli altri giudici non hanno più accesso (stanza sparita)');
  ok((await call('psc_state', { p_code: code, p_token: h })).err === 'non_autorizzato', 'anche l\'organizzatore: nessun residuo');
  ok((await call('psc_close', { p_code: code, p_token: h })).err === 'stanza_inesistente', 'ripetere l\'eliminazione è innocuo (stanza_inesistente)');
  ok((await call('psc_join', { p_code: code, p_nome: 'T_Luca', p_token: crypto.randomUUID() })).err === 'stanza_inesistente', 'non si può più entrare nella stanza eliminata');
}

for (const c of creati) await call('psc_close', { p_code: c.code, p_token: c.token });
console.log(fail ? `\n${fail} controlli FALLITI su ${n}` : `\nTutti i ${n} controlli backend passati`);
process.exit(fail ? 1 : 0);
