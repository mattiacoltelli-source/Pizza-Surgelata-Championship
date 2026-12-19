// Scena finale a schermo intero: suspense, rivelazione dal 5° al 2° posto, vincitore.
// Audio sintetizzato con WebAudio (nessun file). Animazioni solo transform/opacity.
import { pizzaSVG, trofeoSVG } from './pizza.js';
import { fmt, MAX_TOTALE, PAROLE, fraseVittoria } from './logic.js';

const STOP = Symbol('stop');
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const vibra = (p) => { try { if (navigator.vibrate) navigator.vibrate(p); } catch { /* non supportato */ } };

const ICONA_AUDIO = '<svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/></svg>';
const ICONA_MUTO = '<svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M17 9l5 6M22 9l-5 6"/></svg>';

/* ---------- Audio ---------- */
function creaAudio(muto) {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  let ctx;
  try { ctx = new AC(); } catch { return null; }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  const master = ctx.createGain();
  master.gain.value = muto ? 0 : 0.85;
  master.connect(ctx.destination);
  const nb = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
  const d = nb.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;

  const noise = (t, dur, { type = 'bandpass', freq = 2000, q = 0.7, g = 0.3, att = 0.003, sweepTo = 0 } = {}) => {
    const src = ctx.createBufferSource(); src.buffer = nb;
    const flt = ctx.createBiquadFilter(); flt.type = type; flt.frequency.setValueAtTime(freq, t); flt.Q.value = q;
    if (sweepTo) flt.frequency.exponentialRampToValueAtTime(sweepTo, t + dur);
    const gn = ctx.createGain();
    gn.gain.setValueAtTime(0.0001, t);
    gn.gain.exponentialRampToValueAtTime(g, t + att);
    gn.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(flt); flt.connect(gn); gn.connect(master);
    src.start(t, Math.random() * 0.5); src.stop(t + dur + 0.05);
  };
  const tom = (t, f, g, dur = 0.35) => {
    const o = ctx.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 0.5, t + dur);
    const gn = ctx.createGain();
    gn.gain.setValueAtTime(g, t); gn.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(gn); gn.connect(master); o.start(t); o.stop(t + dur + 0.05);
  };
  const nota = (t, f, dur, g) => {
    const gn = ctx.createGain(); const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2600;
    gn.gain.setValueAtTime(0.0001, t); gn.gain.exponentialRampToValueAtTime(g, t + 0.03);
    gn.gain.setValueAtTime(g, t + dur * 0.6); gn.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    lp.connect(gn); gn.connect(master);
    [-6, 6].forEach((det) => { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = det; o.connect(lp); o.start(t); o.stop(t + dur + 0.05); });
  };

  return {
    now: () => ctx.currentTime + 0.05,
    // Rullo di tamburo con crescendo di velocità e volume
    rullo(dur, r0, r1, g0, g1) {
      const t0 = ctx.currentTime + 0.05;
      let t = t0;
      while (t < t0 + dur) {
        const p = (t - t0) / dur;
        noise(t, 0.09, { freq: 2200, q: 0.6, g: (g0 + (g1 - g0) * p) * (0.8 + Math.random() * 0.4) });
        t += 1 / (r0 + (r1 - r0) * p);
      }
      const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = 58;
      const gn = ctx.createGain(); gn.gain.setValueAtTime(0.0001, t0); gn.gain.exponentialRampToValueAtTime(Math.max(g1, 0.05), t0 + dur);
      gn.gain.linearRampToValueAtTime(0, t0 + dur + 0.1);
      o.connect(gn); gn.connect(master); o.start(t0); o.stop(t0 + dur + 0.15);
    },
    colpo(g = 0.7) { const t = ctx.currentTime + 0.02; tom(t, 130, g, 0.45); noise(t, 0.25, { type: 'lowpass', freq: 900, g: g * 0.5 }); },
    whoosh(dur = 0.7) { noise(ctx.currentTime + 0.02, dur, { freq: 300, q: 1.2, g: 0.22, att: dur * 0.6, sweepTo: 3200 }); },
    cinbalo() { noise(ctx.currentTime + 0.02, 2.4, { type: 'highpass', freq: 6000, g: 0.35, att: 0.01 }); },
    fanfara() {
      const t = ctx.currentTime + 0.05;
      [[523.25, 0], [659.25, 0.15], [783.99, 0.3], [1046.5, 0.45]].forEach(([f, o]) => nota(t + o, f, 0.3, 0.12));
      [261.63, 523.25, 659.25, 783.99, 1046.5].forEach((f) => nota(t + 0.7, f, 2.4, 0.09));
      for (let i = 0; i < 7; i++) { const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = 1800 + Math.random() * 2400;
        const gn = ctx.createGain(); const tt = t + 0.8 + i * 0.13; gn.gain.setValueAtTime(0.06, tt); gn.gain.exponentialRampToValueAtTime(0.0001, tt + 0.3);
        o.connect(gn); gn.connect(master); o.start(tt); o.stop(tt + 0.35); }
    },
    setMuto(m) { master.gain.setTargetAtTime(m ? 0 : 0.85, ctx.currentTime, 0.02); },
    chiudi() { try { master.gain.setTargetAtTime(0, ctx.currentTime, 0.03); setTimeout(() => ctx.close().catch(() => {}), 250); } catch { /* ok */ } },
  };
}

/* ---------- Scena ---------- */
let corrente = null;

export function avviaFinale({ el, cl, muto, tipo, gusto = '', giudici, pizze, onFine, onMuto }) {
  if (corrente) corrente.stop = true;
  const run = { stop: false, audio: creaAudio(muto), muto };
  corrente = run;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  el.hidden = false; el.classList.remove('vinto');
  el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Rivelazione del vincitore');
  el.innerHTML = `
    <div class="controlli">
      <button type="button" data-f="salta">Salta</button>
      <span class="f-legenda" aria-hidden="true">punteggi = media dei ${giudici} giudici, su ${MAX_TOTALE}</span>
      <button type="button" data-f="muto" aria-label="${muto ? 'Attiva audio' : 'Silenzia audio'}">${muto ? ICONA_MUTO : ICONA_AUDIO}</button>
    </div>
    <div class="f-luce"><div class="f-alone"></div><div class="f-pool"></div><div class="f-fascio a"></div><div class="f-fascio b"></div></div>
    <div class="f-bagliore"></div>
    <div class="f-scena" aria-live="polite"></div>
    <div class="f-coriandoli"></div>
    <div class="f-flash"></div>
    <div class="f-fine"><button type="button" class="btn oro" data-f="fine">Vedi la classifica completa</button></div>`;
  const $ = (s) => el.querySelector(s);
  const legenda = $('.f-legenda'), scena = $('.f-scena'), luce = $('.f-luce'), flash = $('.f-flash'), fine = $('.f-fine'), btnMuto = $('[data-f="muto"]');

  const chiudi = () => { run.stop = true; run.audio?.chiudi(); vibra(0); el.hidden = true; el.innerHTML = ''; if (corrente === run) corrente = null; };
  const click = (e) => {
    const b = e.target.closest('[data-f]'); if (!b) return;
    if (b.dataset.f === 'muto') {
      run.muto = !run.muto; run.audio?.setMuto(run.muto); onMuto(run.muto);
      btnMuto.innerHTML = run.muto ? ICONA_MUTO : ICONA_AUDIO; btnMuto.setAttribute('aria-label', run.muto ? 'Attiva audio' : 'Silenzia audio');
    } else { el.removeEventListener('click', click); chiudi(); onFine(); }
  };
  el.addEventListener('click', click);

  const wait = async (ms) => { await new Promise((r) => setTimeout(r, reduced ? Math.min(ms, ms * 0.6) : ms)); if (run.stop) throw STOP; };
  const A = run.audio;
  const mostra = (html, cls = '') => { scena.innerHTML = html; const n = scena.firstElementChild; if (n && cls) n.classList.add(cls); return n; };
  const esci = async (n, ms = 600) => { n.classList.remove('f-in', 'f-pulsa'); n.classList.add('f-out'); await wait(ms); };

  const coriandoli = () => {
    if (reduced) return;
    const cols = ['#c92f1b', '#e8b24c', '#f4e6c3', '#5f9a43', '#ff6a4d'];
    const box = $('.f-coriandoli'); let h = '';
    for (let i = 0; i < 40; i++) {
      const d = 4.5 + Math.random() * 3.5;
      h += `<i style="left:${Math.random() * 100}%;background:${cols[i % cols.length]};--x:${Math.round(-70 + Math.random() * 140)}px;--rot:${Math.round(360 + Math.random() * 720)}deg;--d:${d.toFixed(1)}s;--r:-${(Math.random() * d).toFixed(1)}s"></i>`;
    }
    box.innerHTML = h;
  };

  const posto = (r) => `${r.pos}<small>°</small>`;
  const carta = (r) => { legenda.classList.add('on'); return mostra(`<div class="f-carta">
      <div class="posto" aria-label="${r.pos}° posto">${posto(r)}</div>
      ${pizzaSVG(r.i + 1, { size: 190, label: `Pizza ${r.i + 1}`, tipo })}
      ${r.nome === `Pizza ${r.i + 1}` ? '' : `<div class="quale">Pizza ${r.i + 1}</div>`}
      <div class="marca">${esc(r.nome)}</div>
      <div class="punteggio">${fmt(r.media)} <small>/ ${MAX_TOTALE}</small></div>
      ${r.parita ? '<div class="ex">ex aequo</div>' : ''}</div>`, 'f-in'); };

  (async () => {
    try {
      await wait(800);
      // 1. Suspense
      vibra(30);
      let n = mostra(`<p class="f-testo">${PAROLE[pizze] || pizze} pizze.<br>${PAROLE[giudici] || giudici} palati.<br>Nessuna pietà.</p>`, 'f-in');
      A?.rullo(3.2, 3, 7, 0.02, 0.06);
      await wait(3400); await esci(n);
      luce.classList.add('on');
      n = mostra('<p class="f-testo">Si comincia dall’ultima.</p>', 'f-in');
      await wait(2200); await esci(n);

      // 2. Rivelazione 5° → 2°
      const top = cl.spareggio ? cl.pariTesta : [cl.righe[0].i];
      const dietro = cl.righe.filter((r) => !top.includes(r.i)).reverse();
      for (const r of dietro) {
        A?.rullo(1.5, 8, 16, 0.05, 0.22);
        await wait(1550);
        A?.colpo(0.8); A?.whoosh(0.5); vibra(45);
        n = carta(r);
        await wait(2900); await esci(n, 500);
      }

      // 3. Il vincitore
      const alto = cl.righe[0];
      n = mostra(`<p class="f-testo grande">${cl.spareggio ? 'In testa c’è un pareggio…' : 'E la vincitrice è…'}</p>`, 'f-pulsa');
      A?.rullo(5.2, 9, 26, 0.06, 0.34);
      vibra([60, 120, 60, 120, 60, 120, 60, 120, 60, 120, 60, 120, 120, 90, 160]);
      await wait(5000);
      n.classList.remove('f-pulsa'); n.style.opacity = 0; luce.classList.remove('on');
      scena.innerHTML = '';
      await wait(1300); // pausa di suspense: buio e silenzio

      if (cl.spareggio) {
        A?.colpo(0.9); A?.whoosh(0.9); vibra([120, 80, 220]);
        luce.classList.add('on');
        mostra(`<div class="f-pari"><h2>Pareggio perfetto</h2>
          <div class="duo">${cl.pariTesta.map((i) => { const r = cl.righe.find((x) => x.i === i); return `<div>${pizzaSVG(i + 1, { size: 92, label: `Pizza ${i + 1}`, tipo })}<span>${esc(r.nome)}</span><span class="punteggio" style="font-size:1.3rem;color:var(--oro)">${fmt(r.media)}</span></div>`; }).join('')}</div>
          <p>Stessa media e stesso gusto complessivo. Spareggio: ${giudici === 2 ? 'un quartino' : 'una fetta'} dal freezer.</p></div>`, 'f-in');
        fine.querySelector('button').textContent = 'Vai allo spareggio';
        await wait(1200);
        fine.classList.add('on');
        return;
      }

      // Esplosione
      flash.classList.add('on'); luce.classList.add('on'); el.classList.add('vinto');
      A?.colpo(1); A?.cinbalo(); A?.fanfara();
      vibra([200, 60, 80, 60, 80, 60, 300]);
      coriandoli();
      mostra(`<div class="f-vittoria">
        ${trofeoSVG(150, { lampi: true, tipo })}
        ${alto.nome === `Pizza ${alto.i + 1}` ? '' : `<div class="n">Pizza ${alto.i + 1}</div>`}
        <div class="marca">${esc(alto.nome)}</div>
        <div class="punteggio">${fmt(alto.media)} <small>/ ${MAX_TOTALE}</small></div>
        <p class="frase">${fraseVittoria(tipo, gusto)}</p></div>`, 'f-in');
      await wait(2400);
      const fr = scena.querySelector('.frase'); if (fr) fr.classList.add('on');
      vibra([90, 70, 90]);
      await wait(1600);
      fine.classList.add('on');
    } catch (e) { if (e !== STOP) { console.error(e); chiudi(); onFine(); } }
  })();

  return { chiudi };
}

export const finaleAttivo = () => !!corrente;
