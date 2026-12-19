// Canvas: polvere dorata d'ambiente + coriandoli. Un solo rAF; si ferma in pausa o con pagina nascosta.
export function creaFx(canvas, { ridotto = false } = {}) {
  const c = canvas.getContext('2d', { alpha: true });
  let W = 0, H = 0, dpr = 1, ps = [], polvere = [], intensita = 0, vivo = true, ultimo = 0, attivo = false;
  const OROS = ['#ffe7a6', '#f1c75c', '#e6b84d', '#c08a24', '#fff6d8', '#d9a73a'];
  const mobile = Math.min(innerWidth, innerHeight) < 600;
  function ridim() {
    dpr = Math.min(devicePixelRatio || 1, 1.5); W = canvas.clientWidth; H = canvas.clientHeight;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); c.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  function nuovaPolvere() { return { x: Math.random() * W, y: Math.random() * H, r: .6 + Math.random() * 1.8, vy: -(4 + Math.random() * 10), vx: (Math.random() - .5) * 6, a: Math.random() * 6.28, f: .4 + Math.random() }; }
  function riempiPolvere() { const n = ridotto ? 0 : mobile ? 26 : 50; polvere = Array.from({ length: n }, nuovaPolvere); }
  const F = {
    ridim() { ridim(); riempiPolvere(); },
    luce(v) { intensita = v; },
    attiva(a) { attivo = a; if (a && !ultimo) { ultimo = performance.now(); } },
    sposta() { if (attivo) return; },
    coriandoli(n = mobile ? 130 : 240, x = .5, y = .42) {
      if (ridotto) n = Math.round(n / 4);
      for (let i = 0; i < n; i++) {
        const ang = -Math.PI / 2 + (Math.random() - .5) * 2.6, v = 260 + Math.random() * 620;
        ps.push({ x: W * x, y: H * y, vx: Math.cos(ang) * v, vy: Math.sin(ang) * v, w: 4 + Math.random() * 6, h: 7 + Math.random() * 10, rot: Math.random() * 6.28, vr: (Math.random() - .5) * 14, fl: Math.random() * 6.28, vf: 4 + Math.random() * 8, col: OROS[(Math.random() * OROS.length) | 0], vita: 0, max: 3.6 + Math.random() * 2.6, sc: Math.random() < .25 });
      }
    },
    pioggia(n = 40) { // coriandoli che cadono piano dall'alto
      if (ridotto) return;
      for (let i = 0; i < n; i++) ps.push({ x: Math.random() * W, y: -20 - Math.random() * H * .4, vx: (Math.random() - .5) * 40, vy: 60 + Math.random() * 90, w: 4 + Math.random() * 5, h: 7 + Math.random() * 8, rot: Math.random() * 6.28, vr: (Math.random() - .5) * 8, fl: Math.random() * 6.28, vf: 3 + Math.random() * 5, col: OROS[(Math.random() * OROS.length) | 0], vita: 0, max: 5 + Math.random() * 3, sc: false, lento: true });
    },
    ferma() { ps = []; },
    frame(t, pausa) {
      if (!vivo) return; const dt = Math.min(.05, (t - ultimo) / 1000 || 0); ultimo = t;
      if (pausa) return;
      c.clearRect(0, 0, W, H);
      if (attivo && polvere.length) {
        c.globalCompositeOperation = 'lighter';
        for (const p of polvere) {
          p.y += p.vy * dt; p.x += p.vx * dt + Math.sin(p.a += dt * p.f) * .15; if (p.y < -10) { p.y = H + 10; p.x = Math.random() * W; }
          const al = (.18 + .5 * Math.abs(Math.sin(p.a))) * (.35 + intensita * .65);
          c.fillStyle = `rgba(255,222,140,${al})`; c.beginPath(); c.arc(p.x, p.y, p.r, 0, 6.283); c.fill();
        }
        c.globalCompositeOperation = 'source-over';
      }
      if (ps.length) {
        for (let i = ps.length - 1; i >= 0; i--) {
          const p = ps[i]; p.vita += dt; if (p.vita > p.max || p.y > H + 30) { ps.splice(i, 1); continue; }
          const g = p.lento ? 40 : 520, drag = p.lento ? 1 : Math.pow(.18, dt);
          p.vx *= drag; p.vy = p.vy * drag + g * dt; if (!p.lento && p.vy > 170) p.vy = 170 + (p.vy - 170) * .9; // velocità limite: cadono lente e luccicano
          p.x += p.vx * dt + Math.sin(p.vita * 3 + p.fl) * (p.lento ? 12 : 18) * dt; p.y += p.vy * dt; p.rot += p.vr * dt; p.fl += p.vf * dt;
          const a = Math.min(1, (p.max - p.vita) / 1.2), sx = Math.cos(p.fl);
          c.save(); c.globalAlpha = Math.max(0, a); c.translate(p.x, p.y); c.rotate(p.rot); c.scale(1, sx);
          c.fillStyle = p.col; if (p.sc) { c.beginPath(); c.arc(0, 0, p.w * .55, 0, 6.283); c.fill(); } else c.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
          if (Math.abs(sx) > .9) { c.fillStyle = 'rgba(255,255,255,.55)'; c.fillRect(-p.w / 2, -p.h / 2, p.w, 1.5); }
          c.restore();
        }
      }
    },
    conta() { return ps.length; },
  };
  const onResize = () => ridim();
  addEventListener('resize', onResize);
  F.distruggi = () => { vivo = false; removeEventListener('resize', onResize); };
  return F;
}
