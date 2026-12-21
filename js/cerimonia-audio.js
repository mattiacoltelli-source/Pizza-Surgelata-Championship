// Audio: musiche/effetti da file (cartella audio/) + sintesi WebAudio di ripiego se un file manca. Parte solo dopo un tocco; funziona anche senza.
export function creaAudio(base = 'audio/') {
  const AC = window.AudioContext || window.webkitAudioContext;
  let ctx = null, master = null, muto = false, rumore = null;
  const buf = {}, vive = new Set();
  const FILE = Object.fromEntries(['intro', 'applauso', 'rullo', 'fanfara', 'folla', 'sipario', 'timpano', 'flash', 'brindisi'].map((k) => [k, base + k + '.mp3']));
  const A = {
    ok: !!AC,
    avvia() {
      if (!AC || ctx) { try { ctx && ctx.resume && ctx.resume(); } catch (e) {} return; }
      try {
        ctx = new AC(); master = ctx.createGain(); master.gain.value = muto ? 0 : .8;
        const comp = ctx.createDynamicsCompressor(); master.connect(comp); comp.connect(ctx.destination);
        const b = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = b.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; rumore = b;
      } catch (e) { ctx = null; A.ok = false; return; }
      A.pronti = Promise.all(Object.entries(FILE).map(async ([k, u]) => {
        try { const r = await fetch(u); if (!r.ok) throw 0; buf[k] = await ctx.decodeAudioData(await r.arrayBuffer()); } catch (e) { /* ripiego sintetico */ }
      }));
    },
    pronti: Promise.resolve(),
    caricati() { return Object.keys(buf); },
    suona(n, { vol = 1, off = 0, fade = 0 } = {}) {
      if (!ctx || !buf[n]) return null;
      const s = ctx.createBufferSource(); s.buffer = buf[n]; const g = ctx.createGain(), t = ctx.currentTime;
      g.gain.setValueAtTime(fade ? .0001 : vol, t); if (fade) g.gain.linearRampToValueAtTime(vol, t + fade);
      s.connect(g); g.connect(master); s.start(t, off); const h = { s, g }; vive.add(h); s.onended = () => vive.delete(h); return h;
    },
    dissolvi(h, sec = .6) {
      if (!h || !ctx) return; const t = ctx.currentTime;
      try { h.g.gain.cancelScheduledValues(t); h.g.gain.setValueAtTime(Math.max(h.g.gain.value, .0001), t); h.g.gain.linearRampToValueAtTime(.0001, t + sec); h.s.stop(t + sec + .05); } catch (e) {}
    },
    chiudi() { try { ctx && ctx.close(); } catch (e) {} ctx = null; },
    ferma(sec = .4) { vive.forEach((h) => A.dissolvi(h, sec)); A.hIntro = A.hFanf = null; },
    spegniIntro(sec = 2) { A.dissolvi(A.hIntro, sec); A.hIntro = null; },
    rulloVittoria() { if (!ctx) return false; if (buf.rullo) { A.suona('rullo', { vol: .85 }); return true; } A.rullo(4); return false; },
    flash() { A.suona('flash', { vol: .4 }); },
    brindisi() { A.suona('brindisi', { vol: .35 }); },
    folla() { A.suona('folla', { vol: .7 }); },
    fanfaraGiu() { const h = A.hFanf; if (!h || !ctx) return; const t = ctx.currentTime; try { h.g.gain.cancelScheduledValues(t); h.g.gain.setValueAtTime(h.g.gain.value, t); h.g.gain.linearRampToValueAtTime(.2, t + 3); } catch (e) {} },
    muto(m) { muto = m; if (master) master.gain.setTargetAtTime(m ? 0 : .8, ctx.currentTime, .05); },
    sospendi(s) { if (!ctx) return; try { s ? ctx.suspend() : ctx.resume(); } catch (e) {} },
    _t() { return ctx.currentTime; },
    _nota(f, t, dur, vol, tipo = 'sine', fine) {
      const o = ctx.createOscillator(), g = ctx.createGain(); o.type = tipo; o.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
      (fine || master) && o.connect(g); g.connect(fine || master); o.start(t); o.stop(t + dur + .05); return o;
    },
    _soffio(t, dur, f0, f1, vol, q = 1, tipo = 'bandpass') {
      const s = ctx.createBufferSource(); s.buffer = rumore; s.loop = true;
      const f = ctx.createBiquadFilter(); f.type = tipo; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
      const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + dur * .35); g.gain.linearRampToValueAtTime(0, t + dur);
      s.connect(f); f.connect(g); g.connect(master); s.start(t); s.stop(t + dur + .05);
    },
    sipario() { if (!ctx) return; if (buf.sipario) A.suona('sipario', { vol: .5 }); if (buf.intro) return; const t = A._t(); A._soffio(t, 3.2, 180, 900, .22, .8); A._nota(55, t, 3, .12, 'sine'); },
    luce() { if (!ctx || buf.intro) return; const t = A._t(); [523.25, 783.99, 1046.5, 1567.98].forEach((f, i) => A._nota(f, t + i * .09, 2.2, .05)); },
    titolo() {
      if (!ctx) return;
      if (buf.intro) { // musica d'apertura: il colpo a 7 s coincide con l'apertura del sipario; poi resta come sottofondo e sfuma
        const h = A.hIntro = A.suona('intro', { vol: .9, fade: .6 }), t = ctx.currentTime;
        h.g.gain.setValueAtTime(.9, t + 12); h.g.gain.linearRampToValueAtTime(.22, t + 17); h.g.gain.linearRampToValueAtTime(.0001, t + 44); return;
      }
      const t = A._t(); A._nota(65.4, t, 3.2, .14); A._nota(98, t, 3.2, .08); },
    rivela(rank) { // campanello + tonfo morbido
      if (!ctx) return; const t = A._t(), f = 392 * Math.pow(1.122, Math.max(0, 6 - rank));
      [1, 2.76, 5.4].forEach((m, i) => A._nota(f * m, t, 1.8 / (i + 1), .11 / (i + 1)));
      A._nota(82, t, .6, .22); A._soffio(t, .5, 2500, 500, .08);
      A.suona('applauso', { vol: rank <= 3 ? .55 : .35 });
    },
    rullo(dur = 4.5) { // rullo di tamburo che cresce
      if (!ctx) return; const t = A._t(), n = Math.floor(dur * 14);
      for (let i = 0; i < n; i++) { const x = i / n, tt = t + i * (dur / n); A._soffio(tt, .07, 900, 300, .05 + x * .16, 1.2, 'lowpass'); }
      A._nota(49, t, dur, .12, 'sine');
    },
    colpo() { if (!ctx) return; if (buf.timpano) A.suona('timpano', { vol: .7 }); if (buf.rullo) return; const t = A._t(); A._nota(60, t, 1.2, .5); A._soffio(t, 1.4, 6000, 700, .4, .6, 'highpass'); },
    fanfara() {
      if (!ctx) return;
      if (buf.fanfara) { A.hFanf = A.suona('fanfara', { vol: .6, fade: .15 }); return; } const t = A._t();
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2200; lp.connect(master);
      const acc = [[0, [261.6, 329.6, 392]], [.42, [261.6, 329.6, 392]], [.84, [293.7, 392, 493.9]], [1.35, [329.6, 392, 523.25]]];
      acc.forEach(([dt, fs], k) => fs.forEach((f) => { A._nota(f, t + dt, k === 3 ? 3.2 : .7, .05, 'sawtooth', lp); A._nota(f / 2, t + dt, k === 3 ? 3.2 : .7, .05, 'triangle'); }));
      A._soffio(t + 1.35, 3, 7000, 1500, .3, .5, 'highpass');
    },
    scintille() { if (!ctx) return; const t = A._t(); for (let i = 0; i < 26; i++) A._nota(1800 + Math.random() * 3200, t + Math.random() * 2.6, .35, .018); },
    premio() { if (!ctx) return; const t = A._t(); [659.25, 880, 1318.5].forEach((f, i) => A._nota(f, t + i * .11, 1.4, .06)); },
  };
  return A;
}
