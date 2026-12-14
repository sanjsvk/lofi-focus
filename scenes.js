/* scenes.js — the four focus scenes, all drawn on one canvas.
   Each scene is a factory so previews and the main view keep separate state. */
(function () {
  const TAU = Math.PI * 2;
  const lerp = (a, b, t) => a + (b - a) * t;
  const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
  const ease = t => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
  const cache = {};
  function rgb(h) {
    if (cache[h]) return cache[h];
    const n = parseInt(h.slice(1), 16);
    return (cache[h] = [(n >> 16) & 255, (n >> 8) & 255, n & 255]);
  }
  function mix(a, b, t, al) {
    a = rgb(a); b = rgb(b); t = clamp(t);
    const r = (a[0] + (b[0] - a[0]) * t) | 0, g = (a[1] + (b[1] - a[1]) * t) | 0, bl = (a[2] + (b[2] - a[2]) * t) | 0;
    return al === undefined ? `rgb(${r},${g},${bl})` : `rgba(${r},${g},${bl},${al})`;
  }
  function mix3(s, t, al) {
    t = clamp(t);
    const i = Math.min(s.length - 2, Math.floor(t * (s.length - 1)));
    return mix(s[i], s[i + 1], t * (s.length - 1) - i, al);
  }
  function rng(seed) {
    return () => {
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function vgrad(ctx, y0, y1, stops) {
    const g = ctx.createLinearGradient(0, y0, 0, y1);
    stops.forEach((c, i) => g.addColorStop(i / (stops.length - 1), c));
    return g;
  }
  function makeCanvas(w, h, dpr) {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.ceil(w * dpr));
    c.height = Math.max(1, Math.ceil(h * dpr));
    const x = c.getContext('2d');
    x.scale(dpr, dpr);
    return [c, x];
  }
  function layout(w, h) {
    const land = w > h * 1.15;
    const bh = land ? h : h * 0.54;
    return { w, h, land, bh };
  }
  function makeStars(n, w, hMax, seed) {
    const r = rng(seed);
    return Array.from({ length: n }, () => ({ x: r() * w, y: r() * hMax, r: 0.4 + r() * 1.1, ph: r() * TAU, sp: 0.6 + r() * 2 }));
  }
  function drawStars(ctx, stars, alpha, t) {
    if (alpha <= 0.01) return;
    ctx.fillStyle = '#fff';
    for (const s of stars) {
      ctx.globalAlpha = alpha * (0.45 + 0.55 * Math.sin(t * s.sp + s.ph) ** 2);
      ctx.fillRect(s.x, s.y, s.r * 1.4, s.r * 1.4);
    }
    ctx.globalAlpha = 1;
  }
  function glow(ctx, x, y, r, color, a) {
    if (!(r > 0.5) || !(a > 0)) return;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, mix(color, color, 0, a));
    g.addColorStop(1, mix(color, color, 0, 0));
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // phase: 0 new, 0.5 full
  function drawMoon(ctx, x, y, r, phase, lit = '#f6eed8') {
    ctx.fillStyle = 'rgba(255,255,255,0.07)';
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
    const k = Math.cos(phase * TAU);
    ctx.fillStyle = lit;
    ctx.beginPath();
    if (phase < 0.5) {
      ctx.arc(x, y, r, -Math.PI / 2, Math.PI / 2, false);
      ctx.ellipse(x, y, Math.abs(k) * r, r, 0, Math.PI / 2, -Math.PI / 2, k > 0);
    } else {
      ctx.arc(x, y, r, -Math.PI / 2, Math.PI / 2, true);
      ctx.ellipse(x, y, Math.abs(k) * r, r, 0, Math.PI / 2, -Math.PI / 2, k < 0);
    }
    ctx.fill();
  }
  function moonPhase(d = new Date()) {
    const ref = Date.UTC(2000, 0, 6, 18, 14);
    const days = (d.getTime() - ref) / 86400000;
    return (((days % 29.530588853) + 29.530588853) % 29.530588853) / 29.530588853;
  }

  /* ---------------- Night window ---------------- */
  function City() {
    const S = {};
    S.setup = function (w, h, dpr) {
      const L = (S.L = layout(w, h));
      const r = rng(11);
      const sill = (S.sill = L.bh * 0.88);
      S.s = Math.min(Math.min(w, L.bh) * (L.land ? 0.15 : 0.13), 92);
      S.stars = makeStars(L.land ? 110 : 70, w, sill * 0.6, 3);
      const back = [], front = [], wins = [];
      let x = -10;
      while (x < w + 10) {
        const bw = 18 + r() * 40, bhh = L.bh * (0.2 + r() * 0.32);
        back.push([x, sill - bhh, bw, bhh]);
        x += bw + r() * 4;
      }
      x = -6;
      while (x < w + 6) {
        const bw = 30 + r() * 52, bhh = L.bh * (0.14 + r() * 0.4);
        front.push([x, sill - bhh, bw, bhh]);
        const cols = Math.floor((bw - 8) / 9), rows = Math.floor((bhh - 14) / 13);
        const ox = x + (bw - cols * 9) / 2 + 2.5;
        for (let i = 0; i < rows; i++)
          for (let j = 0; j < cols; j++) {
            if (r() < 0.14) continue;
            wins.push({ x: ox + j * 9, y: sill - bhh + 10 + i * 13, o: r(), c: r() });
          }
        x += bw + 2 + r() * 6;
      }
      S.wins = wins;
      const [c, cx] = makeCanvas(w, L.bh, dpr);
      cx.fillStyle = 'rgba(44,36,80,0.95)';
      back.forEach(b => cx.fillRect(...b));
      cx.fillStyle = '#17132c';
      front.forEach(b => cx.fillRect(...b));
      // rooftop details: antenna on tallest, water tower on another
      const tall = front.slice().sort((a, b) => a[1] - b[1]);
      const t0 = tall[0];
      S.antenna = [t0[0] + t0[2] * 0.5, t0[1] - L.bh * 0.08];
      cx.fillRect(t0[0] + t0[2] * 0.5 - 1, t0[1] - L.bh * 0.08, 2, L.bh * 0.08);
      const t1 = tall[Math.min(3, tall.length - 1)];
      const wx = t1[0] + t1[2] * 0.3, wy = t1[1];
      cx.fillRect(wx, wy - 18, 16, 12);
      cx.beginPath(); cx.moveTo(wx - 2, wy - 18); cx.lineTo(wx + 8, wy - 25); cx.lineTo(wx + 18, wy - 18); cx.fill();
      cx.fillRect(wx + 2, wy - 6, 2, 6); cx.fillRect(wx + 12, wy - 6, 2, 6);
      cx.fillStyle = 'rgba(255,255,255,0.04)';
      wins.forEach(o => cx.fillRect(o.x, o.y, 4, 6));
      S.city = c;
      S.drops = Array.from({ length: L.land ? 130 : 90 }, () => ({ x: r() * w * 1.2, y: r() * sill, l: 8 + r() * 14, v: 520 + r() * 300 }));
      S.flakes = Array.from({ length: L.land ? 140 : 100 }, () => ({ x: r() * w, y: r() * sill, r: 0.8 + r() * 1.8, v: 18 + r() * 38, ph: r() * TAU }));
      S.catX = w * (L.land ? 0.84 : 0.72);
      S.mugX = w * (L.land ? 0.14 : 0.2);
      S.flick = 0; S.purr = 0;
      S.planeT = 6 + Math.random() * 14; S.plane = null;
      S.beads = Array.from({ length: L.land ? 22 : 16 }, () => ({ x: 12 + r() * (w - 24), y: r() * sill * 0.9, r: 1.4 + r() * 2.4, v: 0 }));
    };
    S.dark = () => true;
    S.moonPos = function (e) {
      const sp = e.mode === 'focus' ? e.p : 1;
      return [S.L.w * 0.76, lerp(S.sill * 0.72, S.sill * 0.17, ease(sp)), Math.min(S.L.w, S.L.bh) * 0.05];
    };
    S.draw = function (ctx, e) {
      const { w, h } = e, L = S.L, sill = S.sill, s = S.s;
      const focus = e.mode === 'focus';
      const sp = focus ? e.p : 1;
      const dt = Math.min(e.dt, 0.1);
      const frac = focus ? 0.06 + 0.94 * e.p : 1 - 0.85 * e.bp;
      // sky
      ctx.fillStyle = vgrad(ctx, 0, sill, [mix('#3d2d62', '#0d0f2b', sp), mix('#5c3f6e', '#1a1a42', sp), mix('#9a637a', '#2a2356', sp)]);
      ctx.fillRect(0, 0, w, sill);
      drawStars(ctx, S.stars, 0.25 + 0.75 * sp, e.t);
      const [mx, my, mr] = S.moonPos(e);
      glow(ctx, mx, my, mr * 5, '#cdd6ff', 0.18);
      drawMoon(ctx, mx, my, mr, e.moon);
      // a plane blinking across now and then
      S.planeT -= dt;
      if (!S.plane && S.planeT <= 0) S.plane = { x: w + 20, y: sill * (0.1 + Math.random() * 0.22) };
      if (S.plane) {
        const pl = S.plane; pl.x -= 20 * dt;
        ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.fillRect(pl.x, pl.y, 2, 1.2);
        const ph = e.t % 1.4;
        if (ph < 0.1) glow(ctx, pl.x, pl.y, 7, '#ff6b78', 0.9);
        else if (ph > 0.7 && ph < 0.78) glow(ctx, pl.x + 3, pl.y, 6, '#ffffff', 0.8);
        if (pl.x < -20) { S.plane = null; S.planeT = 35 + Math.random() * 45; }
      }
      ctx.drawImage(S.city, 0, 0, w, L.bh);
      // lit windows
      const cols = ['#ffc978', '#ffe2a8', '#8fc4ff'];
      for (let pass = 0; pass < 2; pass++) {
        for (let ci = 0; ci < 3; ci++) {
          ctx.fillStyle = cols[ci];
          for (const o of S.wins) {
            if (o.o >= frac) continue;
            const kind = o.c < 0.72 ? 0 : o.c < 0.93 ? 1 : 2;
            if (kind !== ci) continue;
            let a = clamp((frac - o.o) * 40);
            if (kind === 2) a *= 0.55 + 0.45 * Math.sin(e.t * 7 + o.o * 90);
            if (pass === 0) { ctx.globalAlpha = a * 0.13; ctx.fillRect(o.x - 2.5, o.y - 2.5, 9, 11); }
            else { ctx.globalAlpha = a; ctx.fillRect(o.x, o.y, 4, 6); }
          }
        }
      }
      ctx.globalAlpha = 1;
      // antenna light
      const blink = (e.t % 2.2) < 0.25;
      if (blink) { glow(ctx, S.antenna[0], S.antenna[1], 10, '#ff5a6a', 0.7); }
      ctx.fillStyle = blink ? '#ff6b78' : '#5a2430';
      ctx.fillRect(S.antenna[0] - 1.5, S.antenna[1] - 1.5, 3, 3);
      // weather
      if (e.december) {
        ctx.fillStyle = 'rgba(255,255,255,0.75)';
        ctx.beginPath();
        for (const f of S.flakes) {
          f.y += f.v * dt; f.x += Math.sin(e.t * 0.8 + f.ph) * 14 * dt;
          if (f.y > sill) { f.y = -4; f.x = Math.random() * w; }
          ctx.moveTo(f.x + f.r, f.y); ctx.arc(f.x, f.y, f.r, 0, TAU);
        }
        ctx.fill();
      } else {
        ctx.strokeStyle = 'rgba(196,206,255,0.26)'; ctx.lineWidth = 1;
        ctx.beginPath();
        for (const d of S.drops) {
          d.y += d.v * dt; d.x -= d.v * dt * 0.16;
          if (d.y > sill) { d.y = -20; d.x = Math.random() * w * 1.2; }
          ctx.moveTo(d.x, d.y); ctx.lineTo(d.x + d.l * 0.16, d.y - d.l);
        }
        ctx.stroke();
        // drops on the glass that slide down now and then
        for (const b of S.beads) {
          if (b.v < 1 && Math.random() < dt * 0.12) b.v = 25 + Math.random() * 45;
          b.y += b.v * dt; b.v *= Math.pow(0.35, dt);
          if (b.y > sill - 4) { b.y = Math.random() * sill * 0.5; b.v = 0; }
          ctx.fillStyle = 'rgba(190,200,255,0.16)';
          ctx.beginPath(); ctx.ellipse(b.x, b.y, b.r, b.r * 1.15, 0, 0, TAU); ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.4)'; ctx.fillRect(b.x - b.r * 0.4, b.y - b.r * 0.5, 1, 1);
          if (b.v > 5) { ctx.fillStyle = 'rgba(190,200,255,0.08)'; ctx.fillRect(b.x - 0.5, b.y - b.r * 6, 1, b.r * 5); }
        }
      }
      // fogged glass near sill
      ctx.fillStyle = vgrad(ctx, sill * 0.7, sill, ['rgba(220,210,255,0)', 'rgba(220,210,255,0.08)']);
      ctx.fillRect(0, sill * 0.7, w, sill * 0.3);
      // frame
      ctx.fillStyle = '#0b0917';
      ctx.fillRect(0, 0, 9, sill); ctx.fillRect(w - 9, 0, 9, sill);
      if (!L.land) { ctx.fillRect(w / 2 - 3, 0, 6, sill); ctx.fillRect(0, sill * 0.42, w, 6); }
      // string lights in December
      if (e.december) {
        const y0 = L.land ? 14 : Math.max(58, sill * 0.13);
        const bulbs = ['#ff7a7a', '#ffd36e', '#8fe3a0', '#8fc4ff', '#ffa3d1'];
        ctx.strokeStyle = 'rgba(20,16,30,0.9)'; ctx.lineWidth = 1.2;
        ctx.beginPath();
        const segs = L.land ? 4 : 2, sw = w / segs;
        for (let k = 0; k < segs; k++) { ctx.moveTo(k * sw, y0); ctx.quadraticCurveTo(k * sw + sw / 2, y0 + 26, (k + 1) * sw, y0); }
        ctx.stroke();
        let n = 0;
        for (let k = 0; k < segs; k++)
          for (let i = 1; i < 8; i++, n++) {
            const u = i / 8, bx = k * sw + sw * u;
            const by = y0 + 2 * (1 - u) * u * 26 + 4;
            const on = 0.55 + 0.45 * Math.sin(e.t * 2 + n * 1.7);
            glow(ctx, bx, by, 9, bulbs[n % 5], 0.45 * on);
            ctx.fillStyle = bulbs[n % 5]; ctx.globalAlpha = 0.6 + 0.4 * on;
            ctx.beginPath(); ctx.ellipse(bx, by, 2.2, 3, 0, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
          }
      }
      // room wall + sill
      ctx.fillStyle = vgrad(ctx, sill, h, ['#1b1631', '#0c0a18']);
      ctx.fillRect(0, sill, w, h - sill);
      ctx.fillStyle = '#2c2442'; ctx.fillRect(0, sill - 2, w, 14);
      ctx.fillStyle = 'rgba(255,201,120,0.18)'; ctx.fillRect(0, sill - 2, w, 1.5);
      // mug
      const steam = e.status === 'idle' && focus ? 0.9 : focus ? 1 - e.p * 0.9 : 1;
      drawMug(ctx, S.mugX, sill - 2, s, steam, e.t);
      // cat
      S.flick = Math.max(0, S.flick - dt); S.purr = Math.max(0, S.purr - dt);
      if (Math.random() < dt / 7) S.flick = 0.45;
      drawCat(ctx, S.catX, sill - 2, s, e, S);
    };
    S.hit = function (x, y, e) {
      const s = S.s;
      if (Math.hypot(x - S.catX, y - (S.sill - s * 0.6)) < s * 0.8) return 'cat';
      const [mx, my, mr] = S.moonPos(e);
      if (Math.hypot(x - mx, y - my) < mr * 2.2) return 'sky';
      return null;
    };
    S.anchor = name => (name === 'cat' ? [S.catX, S.sill - S.s * 1.3] : [S.L.w / 2, S.sill * 0.3]);
    return S;
  }
  function drawMug(ctx, mx, base, s, steam, t) {
    const mw = s * 0.38, mh = s * 0.42;
    ctx.strokeStyle = '#b98962'; ctx.lineWidth = s * 0.055;
    ctx.beginPath(); ctx.arc(mx + mw / 2, base - mh * 0.55, mh * 0.22, -Math.PI / 2, Math.PI / 2); ctx.stroke();
    ctx.fillStyle = '#d8a678';
    ctx.beginPath(); ctx.roundRect(mx - mw / 2, base - mh, mw, mh, [2, 2, 5, 5]); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.fillRect(mx + mw * 0.15, base - mh, mw * 0.35, mh);
    ctx.fillStyle = '#3b2418';
    ctx.beginPath(); ctx.ellipse(mx, base - mh, mw / 2, mh * 0.08, 0, 0, TAU); ctx.fill();
    if (steam < 0.05) return;
    const g = ctx.createLinearGradient(0, base - mh, 0, base - mh - s * 0.9);
    g.addColorStop(0, `rgba(255,255,255,${0.3 * steam})`); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.strokeStyle = g; ctx.lineWidth = 1.6;
    for (let k = 0; k < 3; k++) {
      ctx.beginPath();
      for (let j = 0; j <= 18; j++) {
        const yy = base - mh - 3 - (j / 18) * s * 0.9 * (0.5 + 0.5 * steam);
        const xx = mx - mw * 0.22 + k * mw * 0.22 + Math.sin(t * 1.5 + j * 0.38 + k * 2) * s * 0.06 * (j / 18);
        j ? ctx.lineTo(xx, yy) : ctx.moveTo(xx, yy);
      }
      ctx.stroke();
    }
  }
  function drawCat(ctx, x, y, s, e, S) {
    const sleep = e.mode !== 'focus' && e.status === 'running';
    const bob = Math.sin(e.t * 1.3) * s * 0.012;
    const purr = S.purr > 0 ? Math.sin(e.t * 34) * s * 0.012 : 0;
    const col = '#0a0814';
    const sw = Math.sin(e.t * 1.05) * s * 0.16 + (S.flick > 0 ? Math.sin(S.flick * 22) * s * 0.18 : 0);
    ctx.strokeStyle = col; ctx.lineWidth = s * 0.12; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x + s * 0.28, y - s * 0.1);
    ctx.bezierCurveTo(x + s * 0.56, y, x + s * 0.5 + sw * 0.5, y + s * 0.35, x + s * 0.42 + sw, y + s * 0.66);
    ctx.stroke();
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.ellipse(x, y - s * 0.42, s * 0.38, s * 0.46, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(x, y - s * 0.17, s * 0.46, s * 0.19, 0, 0, TAU); ctx.fill();
    const hy = y - s * 0.98 + (sleep ? s * 0.13 : 0) + bob + purr, hx = x + (sleep ? -s * 0.05 : 0);
    ctx.beginPath(); ctx.ellipse(hx, hy, s * 0.29, s * 0.26, 0, 0, TAU); ctx.fill();
    for (const d of [-1, 1]) {
      const tw = S.flick > 0 && d === 1 ? Math.sin(S.flick * 30) * s * 0.04 : 0;
      ctx.beginPath();
      ctx.moveTo(hx + d * s * 0.27, hy - s * 0.02);
      ctx.lineTo(hx + d * s * 0.23 + tw, hy - s * 0.43);
      ctx.lineTo(hx + d * s * 0.04, hy - s * 0.22);
      ctx.fill();
    }
    // rim light from the window
    ctx.strokeStyle = 'rgba(255,201,120,0.35)'; ctx.lineWidth = 1.3;
    ctx.beginPath(); ctx.ellipse(hx, hy, s * 0.29, s * 0.26, 0, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(x, y - s * 0.42, s * 0.38, s * 0.46, 0, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
    if (e.december) {
      ctx.fillStyle = '#c8463d';
      ctx.beginPath(); ctx.ellipse(x, y - s * 0.76 + (sleep ? s * 0.06 : 0), s * 0.29, s * 0.075, 0, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.moveTo(x - s * 0.16, y - s * 0.74); ctx.quadraticCurveTo(x - s * 0.28, y - s * 0.55, x - s * 0.22, y - s * 0.36);
      ctx.lineTo(x - s * 0.12, y - s * 0.38); ctx.quadraticCurveTo(x - s * 0.15, y - s * 0.55, x - s * 0.06, y - s * 0.72); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.fillRect(x - s * 0.24, y - s * 0.4, s * 0.1, s * 0.02);
    }
    if (sleep) {
      ctx.fillStyle = 'rgba(244,236,223,0.7)';
      for (let i = 0; i < 3; i++) {
        const ph = ((e.t * 0.5 + i / 3) % 1);
        ctx.globalAlpha = Math.sin(ph * Math.PI) * 0.8;
        ctx.font = `${s * (0.16 + ph * 0.12)}px "Young Serif", serif`;
        ctx.fillText('z', hx + s * 0.3 + ph * s * 0.35, hy - s * 0.3 - ph * s * 0.7);
      }
      ctx.globalAlpha = 1;
    }
  }

  /* ---------------- Sprout ---------------- */
  function Garden() {
    const S = {};
    S.setup = function (w, h, dpr) {
      const L = (S.L = layout(w, h));
      const r = rng(5);
      S.sill = L.bh * 0.88;
      S.s = Math.min(w, L.bh) * (L.land ? 0.17 : 0.19);
      S.cx = L.land ? w * 0.15 : w * 0.5;
      const hill = (amp, base, f, seed) => {
        const rr = rng(seed), pts = [], a = rr() * 9, b = rr() * 9;
        for (let x = 0; x <= w + 10; x += 10) pts.push([x, base - amp * (0.55 * Math.sin(x * f + a) + 0.45 * Math.sin(x * f * 2.3 + b))]);
        return pts;
      };
      S.h1 = hill(L.bh * 0.06, S.sill * 0.66, 0.006, 2);
      S.h2 = hill(L.bh * 0.05, S.sill * 0.8, 0.01, 9);
      S.motes = Array.from({ length: 40 }, () => ({ x: r(), y: r(), ph: r() * TAU, r: 0.6 + r() * 1.4 }));
      S.wiggle = 0; S.smile = 0;
    };
    S.sunPos = function (light) {
      return [S.L.w * (S.L.land ? 0.86 : 0.72), lerp(S.sill * 0.95, S.sill * 0.28, ease(light)), S.s * 0.42];
    };
    S.draw = function (ctx, e) {
      const { w, h } = e, L = S.L, sill = S.sill, s = S.s, cx = S.cx;
      const focus = e.mode === 'focus';
      const light = focus ? e.p : 1 - 0.25 * e.bp;
      const g = e.grow;
      ctx.fillStyle = vgrad(ctx, 0, sill, [mix('#18243a', '#3c7477', light), mix('#2a3a55', '#89b8a5', light), mix('#40506b', '#f3c690', light)]);
      ctx.fillRect(0, 0, w, sill);
      const [sx, sy, sr] = S.sunPos(light);
      glow(ctx, sx, sy, sr * 6, '#ffe2a8', 0.35 * light + 0.05);
      ctx.fillStyle = mix('#f6b48a', '#fff1c9', light);
      ctx.beginPath(); ctx.arc(sx, sy, sr, 0, TAU); ctx.fill();
      const fillHill = (pts, col) => {
        ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(0, sill);
        pts.forEach(p => ctx.lineTo(p[0], p[1])); ctx.lineTo(w, sill); ctx.fill();
      };
      fillHill(S.h1, mix('#2a3a55', '#78a58e', light));
      fillHill(S.h2, mix('#1c2a3b', '#4b7a61', light));
      // light beam
      const potTop = sill - s * 0.75;
      ctx.save();
      const bg = ctx.createLinearGradient(w, 0, cx, sill);
      bg.addColorStop(0, `rgba(255,238,196,${0.05 + 0.2 * light})`); bg.addColorStop(1, 'rgba(255,238,196,0)');
      ctx.fillStyle = bg;
      ctx.beginPath(); ctx.moveTo(w * 1.05, -10); ctx.lineTo(w * 0.62, -10); ctx.lineTo(cx - s * 1.4, sill); ctx.lineTo(cx + s * 1.6, sill); ctx.fill();
      ctx.restore();
      ctx.fillStyle = '#fff5dc';
      for (const m of S.motes) {
        const yy = (m.y * sill + e.t * 6 * (0.5 + m.r * 0.3)) % sill;
        const u = yy / sill;
        const xx = lerp(w * 0.85, cx, u) + Math.sin(e.t * 0.5 + m.ph) * 18 + (m.x - 0.5) * lerp(w * 0.3, s * 2.4, u);
        ctx.globalAlpha = (0.15 + 0.5 * light) * (0.5 + 0.5 * Math.sin(e.t + m.ph));
        ctx.fillRect(xx, yy, m.r, m.r);
      }
      ctx.globalAlpha = 1;
      // frame + wall + sill
      ctx.fillStyle = '#101a18'; ctx.fillRect(0, 0, 9, sill); ctx.fillRect(w - 9, 0, 9, sill);
      ctx.fillStyle = vgrad(ctx, sill, h, ['#18241f', '#0b1210']);
      ctx.fillRect(0, sill, w, h - sill);
      ctx.fillStyle = '#2f3f38'; ctx.fillRect(0, sill - 2, w, 14);
      ctx.fillStyle = `rgba(255,226,168,${0.1 + 0.2 * light})`; ctx.fillRect(0, sill - 2, w, 1.5);
      // plant
      const dt = Math.min(e.dt, 0.1);
      S.wiggle = Math.max(0, S.wiggle - dt * 0.6);
      const Hmax = potTop - (L.land ? L.bh * 0.1 : L.bh * 0.12);
      const gg = 0.05 + 0.95 * g;
      const H = Hmax * gg;
      const sway = Math.sin(e.t * 0.9) * H * 0.04 + Math.sin(e.t * 13) * s * 0.12 * S.wiggle;
      const P0 = [cx, potTop], P1 = [cx + s * 0.22 + sway * 0.4, potTop - H * 0.5], P2 = [cx + sway, potTop - H];
      const pt = u => [(1 - u) * (1 - u) * P0[0] + 2 * (1 - u) * u * P1[0] + u * u * P2[0], (1 - u) * (1 - u) * P0[1] + 2 * (1 - u) * u * P1[1] + u * u * P2[1]];
      const tan = u => Math.atan2(2 * (1 - u) * (P1[1] - P0[1]) + 2 * u * (P2[1] - P1[1]), 2 * (1 - u) * (P1[0] - P0[0]) + 2 * u * (P2[0] - P1[0]));
      ctx.strokeStyle = '#5f9a5e'; ctx.lineWidth = Math.max(2, s * 0.06 * (0.4 + 0.6 * g)); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(...P0); ctx.quadraticCurveTo(...P1, ...P2); ctx.stroke();
      const n = 8;
      for (let i = 0; i < n; i++) {
        const thr = (i + 0.6) / (n + 1.6);
        const k = clamp((g - thr) * 7);
        if (k <= 0) continue;
        const u = clamp((0.05 + 0.95 * thr) / gg, 0, 0.97);
        const [lx, ly] = pt(u);
        const d = i % 2 ? 1 : -1;
        const a = tan(u) + d * (1.05 + Math.sin(e.t * 1.1 + i) * 0.05);
        const len = s * (0.66 - i * 0.035) * ease(k), wid = len * 0.36;
        ctx.save(); ctx.translate(lx, ly); ctx.rotate(a);
        const lg = ctx.createLinearGradient(0, 0, len, 0);
        lg.addColorStop(0, '#4c8a55'); lg.addColorStop(1, '#a3dc93');
        ctx.fillStyle = lg;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(len * 0.5, -wid, len, 0); ctx.quadraticCurveTo(len * 0.5, wid, 0, 0); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(len * 0.08, 0); ctx.lineTo(len * 0.85, 0); ctx.stroke();
        ctx.restore();
      }
      // bud / flower
      const bloom = clamp((g - 0.93) / 0.07);
      if (g > 0.55) {
        ctx.save(); ctx.translate(...P2);
        if (bloom > 0) {
          const pr = s * 0.24 * ease(bloom);
          ctx.rotate(e.t * 0.08);
          ctx.fillStyle = '#f5a9c4';
          for (let i = 0; i < 6; i++) {
            const a = (i / 6) * TAU;
            ctx.beginPath(); ctx.ellipse(Math.cos(a) * pr * 0.6, Math.sin(a) * pr * 0.6, pr * 0.55, pr * 0.3, a, 0, TAU); ctx.fill();
          }
          ctx.fillStyle = '#ffd36e'; ctx.beginPath(); ctx.arc(0, 0, pr * 0.3, 0, TAU); ctx.fill();
        } else {
          ctx.fillStyle = '#7fbf6f'; ctx.beginPath(); ctx.ellipse(0, -2, s * 0.05, s * 0.08, 0, 0, TAU); ctx.fill();
        }
        ctx.restore();
      }
      // a butterfly visits once the plant is big enough, and lands on the flower
      if (g > 0.35) {
        const perch = bloom > 0.6;
        S.bf = S.bf || { x: w * 0.9, y: P2[1] - s };
        const tx = perch ? P2[0] + 2 : P2[0] + Math.sin(e.t * 0.7) * s * 1.3;
        const ty = perch ? P2[1] - s * 0.14 : P2[1] - s * 0.3 + Math.sin(e.t * 1.3) * s * 0.45;
        S.bf.x += (tx - S.bf.x) * Math.min(1, dt * 1.6); S.bf.y += (ty - S.bf.y) * Math.min(1, dt * 1.6);
        drawButterfly(ctx, S.bf.x, S.bf.y + Math.sin(e.t * 6) * (perch ? 0 : 2), s * 0.14, perch ? 0.35 + 0.25 * Math.abs(Math.sin(e.t * 1.6)) : Math.abs(Math.sin(e.t * 13)));
      } else S.bf = null;
      // a ladybug patrols the sill
      {
        const u = Math.sin(e.t * 0.09) * 0.5 + 0.5, dir = Math.cos(e.t * 0.09) > 0 ? 1 : -1;
        const lx = lerp(cx + s * 0.75, w - 26, u), ly = sill - 2;
        ctx.fillStyle = '#1a1412'; ctx.beginPath(); ctx.arc(lx + dir * 4.6, ly - 2.2, 2.2, 0, TAU); ctx.fill();
        ctx.fillStyle = '#d8453b'; ctx.beginPath(); ctx.ellipse(lx, ly, 5, 4.4, 0, Math.PI, TAU); ctx.fill();
        ctx.fillStyle = '#1a1412'; ctx.fillRect(lx - 0.4, ly - 4.4, 0.8, 4.4);
        ctx.beginPath(); ctx.arc(lx - 2.3, ly - 2, 0.9, 0, TAU); ctx.arc(lx + 2.3, ly - 2.4, 0.9, 0, TAU); ctx.arc(lx + 1, ly - 0.8, 0.7, 0, TAU); ctx.fill();
      }
      // pot
      const tw = s * 0.95, bw = s * 0.7, ph = s * 0.75;
      ctx.fillStyle = '#b5603e';
      ctx.beginPath(); ctx.moveTo(cx - tw / 2, potTop); ctx.lineTo(cx + tw / 2, potTop); ctx.lineTo(cx + bw / 2, sill - 2); ctx.lineTo(cx - bw / 2, sill - 2); ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,0.2)';
      ctx.beginPath(); ctx.moveTo(cx + tw * 0.12, potTop); ctx.lineTo(cx + tw / 2, potTop); ctx.lineTo(cx + bw / 2, sill - 2); ctx.lineTo(cx + bw * 0.1, sill - 2); ctx.fill();
      ctx.fillStyle = '#cf7b56'; ctx.beginPath(); ctx.roundRect(cx - tw * 0.54, potTop - s * 0.02, tw * 1.08, s * 0.17, 3); ctx.fill();
      ctx.fillStyle = '#3a2a20'; ctx.beginPath(); ctx.ellipse(cx, potTop, tw * 0.46, s * 0.05, 0, Math.PI, TAU); ctx.fill();
      // a face appears when it blooms or gets watered
      S.smile = lerp(S.smile, bloom > 0.9 || S.wiggle > 0 ? 1 : 0, 0.08);
      if (S.smile > 0.05) {
        ctx.globalAlpha = S.smile; ctx.fillStyle = '#6e2f1c'; ctx.strokeStyle = '#6e2f1c'; ctx.lineWidth = 1.6;
        const fy = potTop + ph * 0.5;
        ctx.beginPath(); ctx.arc(cx - s * 0.13, fy, 1.8, 0, TAU); ctx.arc(cx + s * 0.13, fy, 1.8, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.arc(cx, fy + 2, s * 0.07, 0.2, Math.PI - 0.2); ctx.stroke();
        ctx.globalAlpha = 1;
      }
    };
    S.hit = function (x, y, e) {
      const s = S.s, potTop = S.sill - s * 0.75;
      if (Math.abs(x - S.cx) < s * 0.6 && y > potTop - s * 0.2 && y < S.sill + 6) return 'pot';
      const light = e.mode === 'focus' ? e.p : 1;
      const [sx, sy, sr] = S.sunPos(light);
      if (Math.hypot(x - sx, y - sy) < sr * 2) return 'sky';
      return null;
    };
    S.anchor = name => (name === 'pot' ? [S.cx, S.L.bh * 0.15] : [S.L.w / 2, S.sill * 0.3]);
    S.tapFx = (x, y) => FX.motes(x, y);
    return S;
  }

  function drawButterfly(ctx, x, y, sz, open) {
    ctx.save(); ctx.translate(x, y);
    for (const d of [-1, 1]) {
      ctx.save(); ctx.scale(d * (0.2 + 0.8 * open), 1);
      ctx.fillStyle = '#ffd36e'; ctx.beginPath(); ctx.ellipse(sz * 0.55, -sz * 0.3, sz * 0.6, sz * 0.45, -0.5, 0, TAU); ctx.fill();
      ctx.fillStyle = '#f5a9c4'; ctx.beginPath(); ctx.ellipse(sz * 0.42, sz * 0.32, sz * 0.38, sz * 0.28, 0.5, 0, TAU); ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = '#2a1f1a'; ctx.fillRect(-0.9, -sz * 0.55, 1.8, sz * 1.05);
    ctx.strokeStyle = '#2a1f1a'; ctx.lineWidth = 0.8;
    ctx.beginPath(); ctx.moveTo(0, -sz * 0.5); ctx.lineTo(-sz * 0.25, -sz * 0.9); ctx.moveTo(0, -sz * 0.5); ctx.lineTo(sz * 0.25, -sz * 0.9); ctx.stroke();
    ctx.restore();
  }

  /* ---------------- Dusk ---------------- */
  function Dusk() {
    const S = {};
    S.setup = function (w, h) {
      const L = (S.L = layout(w, h));
      const r = rng(21);
      S.hor = L.bh * (L.land ? 0.62 : 0.64);
      S.stars = makeStars(L.land ? 120 : 80, w, S.hor * 0.85, 8);
      S.clouds = Array.from({ length: 6 }, () => ({ x: r() * w, y: S.hor * (0.15 + r() * 0.55), w: w * (0.18 + r() * 0.3), h: 4 + r() * 7, v: 3 + r() * 6 }));
      S.dash = Array.from({ length: 40 }, () => ({ x: r() * w, y: r(), w: 6 + r() * 24, ph: r() * TAU }));
      S.s = Math.min(w, L.bh) * 0.075;
      S.gulls = [0, 1, 2].map(i => ({ x: r() * w, y: S.hor * (0.25 + r() * 0.3), v: 10 + r() * 8, ph: r() * TAU }));
      S.jumpT = 6 + r() * 10; S.jump = null;
    };
    S.dark = e => (e.mode === 'focus' ? e.p : 1 - e.bp) > 0.6;
    S.sun = function (sp) {
      const r = Math.min(S.L.w, S.L.bh) * 0.085;
      return [S.L.w * (S.L.land ? 0.82 : 0.5), lerp(S.hor - S.L.bh * 0.36, S.hor + r * 1.15, ease(sp)), r];
    };
    S.moonP = () => [S.L.w * 0.22, S.hor * 0.28, Math.min(S.L.w, S.L.bh) * 0.045];
    S.draw = function (ctx, e) {
      const { w, h } = e, L = S.L, hor = S.hor;
      const sp = e.mode === 'focus' ? e.p : 1 - e.bp;
      const dt = Math.min(e.dt, 0.1);
      ctx.fillStyle = vgrad(ctx, 0, hor, [mix3(['#3f63a8', '#3a2a66', '#0a0e2c'], sp), mix3(['#9ab0d8', '#b85b86', '#1d1e48'], sp), mix3(['#ffc98a', '#ff7f6b', '#2d2b5c'], sp)]);
      ctx.fillRect(0, 0, w, hor);
      drawStars(ctx, S.stars, clamp((sp - 0.5) * 2.4), e.t);
      const ma = clamp((sp - 0.7) * 4);
      const [mx, my, mr] = S.moonP();
      if (ma > 0) { ctx.globalAlpha = ma; glow(ctx, mx, my, mr * 5, '#cdd6ff', 0.2); drawMoon(ctx, mx, my, mr, e.moon); ctx.globalAlpha = 1; }
      const [sx, sy, sr] = S.sun(sp);
      const sc = mix3(['#fff0c2', '#ffb070', '#ff5f5a'], sp);
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, w, hor); ctx.clip();
      const gg = ctx.createRadialGradient(sx, sy, 0, sx, sy, sr * 7);
      gg.addColorStop(0, mix3(['#fff0c2', '#ffb070', '#ff5f5a'], sp, 0.45)); gg.addColorStop(1, mix('#ff9a6a', '#ff9a6a', 0, 0));
      ctx.fillStyle = gg; ctx.fillRect(sx - sr * 7, sy - sr * 7, sr * 14, sr * 14);
      ctx.fillStyle = sc; ctx.beginPath(); ctx.arc(sx, sy, sr, 0, TAU); ctx.fill();
      ctx.restore();
      for (const c of S.clouds) {
        c.x += c.v * dt; if (c.x - c.w > w) c.x = -c.w;
        ctx.fillStyle = mix3(['#ffe6c4', '#ff9d8e', '#2b2a58'], sp, 0.55);
        ctx.beginPath(); ctx.ellipse(c.x, c.y, c.w / 2, c.h / 2, 0, 0, TAU); ctx.fill();
      }
      // sea
      ctx.fillStyle = vgrad(ctx, hor, h, [mix3(['#3a5f98', '#40305f', '#0c1230'], sp), mix3(['#1d2f57', '#1c1534', '#060819'], sp)]);
      ctx.fillRect(0, hor, w, h - hor);
      const sunVis = clamp((hor - sy) / (sr * 2) + 0.5);
      const seaH = (L.land ? h : L.bh * 1.05) - hor;
      ctx.fillStyle = sc;
      for (let i = 0; i < 30; i++) {
        const yy = hor + 3 + Math.pow(i / 30, 1.6) * seaH;
        const ww = sr * 1.8 * (1 - i / 42) * (0.55 + 0.45 * Math.sin(e.t * 1.3 + i * 1.7));
        ctx.globalAlpha = sunVis * (1 - i / 32) * 0.7;
        ctx.fillRect(sx - ww / 2 + Math.sin(e.t * 0.7 + i) * 4, yy, ww, 1.6);
      }
      if (ma > 0) {
        ctx.fillStyle = '#e8ecff';
        for (let i = 0; i < 18; i++) {
          const yy = hor + 3 + Math.pow(i / 18, 1.6) * seaH * 0.6;
          const ww = mr * 1.6 * (1 - i / 24) * (0.5 + 0.5 * Math.sin(e.t * 1.1 + i * 2.1));
          ctx.globalAlpha = ma * (1 - i / 20) * 0.45;
          ctx.fillRect(mx - ww / 2, yy, ww, 1.2);
        }
      }
      ctx.fillStyle = '#ffffff';
      for (const d of S.dash) {
        ctx.globalAlpha = 0.06 + 0.05 * Math.sin(e.t * 0.8 + d.ph);
        ctx.fillRect((d.x + e.t * 4) % (w + 30) - 30, hor + 4 + d.y * seaH, d.w, 1);
      }
      ctx.globalAlpha = 1;
      // horizon line
      ctx.fillStyle = mix3(['#ffe1b0', '#ffae8a', '#3d3a72'], sp, 0.5); ctx.fillRect(0, hor - 0.5, w, 1);
      // gulls while it's still light out
      const ga = 1 - clamp((sp - 0.55) * 4);
      if (ga > 0) {
        ctx.strokeStyle = `rgba(40,30,62,${0.8 * ga})`; ctx.lineWidth = 1.4; ctx.lineCap = 'round';
        for (const gl of S.gulls) {
          gl.x += gl.v * dt; if (gl.x > w + 20) { gl.x = -20; gl.y = S.hor * (0.25 + Math.random() * 0.3); }
          const f = Math.sin(e.t * 4 + gl.ph) * 0.8, yy = gl.y + Math.sin(e.t * 0.8 + gl.ph) * 3;
          ctx.beginPath(); ctx.moveTo(gl.x - 7, yy - 2 * f); ctx.quadraticCurveTo(gl.x - 3.5, yy - 4 - 2 * f, gl.x, yy);
          ctx.quadraticCurveTo(gl.x + 3.5, yy - 4 - 2 * f, gl.x + 7, yy - 2 * f); ctx.stroke();
        }
      }
      // a fish jumps every so often
      S.jumpT -= dt;
      if (!S.jump && S.jumpT <= 0) S.jump = { x: w * (0.15 + Math.random() * 0.7), u: 0 };
      if (S.jump) {
        const j = S.jump; j.u += dt / 1.1;
        const yb = hor + seaH * 0.16, fx = j.x + j.u * 26, fy = yb - Math.sin(Math.PI * clamp(j.u)) * 24;
        if (j.u < 1) {
          ctx.save(); ctx.translate(fx, fy); ctx.rotate(-Math.cos(Math.PI * j.u) * 0.9);
          ctx.fillStyle = mix3(['#3a2f55', '#2a1f40', '#141028'], sp);
          ctx.beginPath(); ctx.ellipse(0, 0, 6, 2.4, 0, 0, TAU); ctx.fill();
          ctx.beginPath(); ctx.moveTo(-5, 0); ctx.lineTo(-9, -3); ctx.lineTo(-9, 3); ctx.fill();
          ctx.restore();
        }
        ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1;
        for (const [cx0, u0] of [[j.x, 0], [j.x + 26, 1]]) {
          const k = j.u - u0;
          if (k > 0 && k < 1.2) { ctx.globalAlpha = 1 - k / 1.2; ctx.beginPath(); ctx.ellipse(cx0, yb, 4 + k * 16, 1 + k * 3, 0, 0, TAU); ctx.stroke(); }
        }
        ctx.globalAlpha = 1;
        if (j.u > 2.3) { S.jump = null; S.jumpT = 12 + Math.random() * 18; }
      }
      // boat crossing = progress
      const s = S.s, bx = lerp(w * 0.08, w * 0.92, sp), by = hor + 1 + Math.sin(e.t * 1.6) * 1.2;
      ctx.fillStyle = '#120d22';
      ctx.beginPath(); ctx.moveTo(bx - s * 0.62, by - s * 0.12); ctx.lineTo(bx + s * 0.62, by - s * 0.12); ctx.lineTo(bx + s * 0.42, by + s * 0.1); ctx.lineTo(bx - s * 0.45, by + s * 0.1); ctx.fill();
      ctx.beginPath(); ctx.moveTo(bx + s * 0.02, by - s * 0.16); ctx.lineTo(bx + s * 0.02, by - s * 1.12); ctx.lineTo(bx + s * 0.55, by - s * 0.16); ctx.fill();
      ctx.beginPath(); ctx.moveTo(bx - s * 0.04, by - s * 0.16); ctx.lineTo(bx - s * 0.04, by - s * 0.95); ctx.lineTo(bx - s * 0.48, by - s * 0.16); ctx.fill();
      ctx.globalAlpha = 0.25; ctx.fillRect(bx - s * 0.5, by + s * 0.14, s, 1); ctx.globalAlpha = 1;
    };
    S.hit = function (x, y, e) {
      const sp = e.mode === 'focus' ? e.p : 1 - e.bp;
      const [sx, sy, sr] = S.sun(sp);
      if (sy < S.hor && Math.hypot(x - sx, y - sy) < sr * 1.8) return 'sky';
      const [mx, my, mr] = S.moonP();
      if (sp > 0.7 && Math.hypot(x - mx, y - my) < mr * 2.5) return 'sky';
      return null;
    };
    S.anchor = () => [S.L.w / 2, S.hor * 0.4];
    S.tapFx = (x, y) => (y > S.hor ? FX.ripple(x, y) : FX.twinkle(x, y));
    return S;
  }

  /* ---------------- Orbit ---------------- */
  function Orbit() {
    const S = {};
    S.setup = function (w, h) {
      const L = (S.L = layout(w, h));
      S.stars = makeStars(L.land ? 140 : 110, w, h, 4);
      S.cy = L.land ? h * 0.5 : L.bh * 0.5;
      S.R = Math.min(w, L.bh) * (L.land ? 0.4 : 0.34);
      S.cometT = 8 + Math.random() * 12; S.comet = null;
    };
    S.dark = () => true;
    S.draw = function (ctx, e) {
      const { w, h } = e, cx = w / 2, cy = S.cy, R = S.R;
      const focus = e.mode === 'focus';
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(w, h) * 0.8);
      g.addColorStop(0, '#2a1f4f'); g.addColorStop(0.5, '#150f2c'); g.addColorStop(1, '#09071a');
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      drawStars(ctx, S.stars, 0.7, e.t);
      const dt = Math.min(e.dt, 0.1);
      S.cometT -= dt;
      if (!S.comet && S.cometT <= 0) S.comet = { x: w * (0.6 + Math.random() * 0.5), y: -20, vx: -38 - Math.random() * 20, vy: 26 + Math.random() * 14 };
      if (S.comet) {
        const c = S.comet; c.x += c.vx * dt; c.y += c.vy * dt;
        const n = Math.hypot(c.vx, c.vy), tx = c.x - (c.vx / n) * 70, ty = c.y - (c.vy / n) * 70;
        const cg = ctx.createLinearGradient(c.x, c.y, tx, ty);
        cg.addColorStop(0, 'rgba(200,230,255,0.7)'); cg.addColorStop(1, 'rgba(200,230,255,0)');
        ctx.strokeStyle = cg; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(c.x, c.y); ctx.lineTo(tx, ty); ctx.stroke();
        glow(ctx, c.x, c.y, 9, '#dff1ff', 0.8);
        if (c.y > h * 0.8 || c.x < -80) { S.comet = null; S.cometT = 25 + Math.random() * 30; }
      }
      // a little satellite
      {
        const a = e.t * 0.16, sr = R * 0.62, sx = cx + Math.cos(a) * sr, sy = cy + Math.sin(a) * sr * 0.45;
        ctx.save(); ctx.translate(sx, sy); ctx.rotate(a * 2);
        ctx.fillStyle = 'rgba(200,190,230,0.55)'; ctx.fillRect(-7, -1, 5, 2); ctx.fillRect(2, -1, 5, 2);
        ctx.fillStyle = 'rgba(240,235,255,0.8)'; ctx.fillRect(-1.8, -1.8, 3.6, 3.6);
        ctx.restore();
        if ((e.t % 2) < 0.15) glow(ctx, sx, sy, 6, '#9fffd6', 0.9);
      }
      const prog = focus ? e.p : 1 - e.bp;
      const col = focus ? '#cbb8ff' : '#8fe3d0';
      ctx.strokeStyle = 'rgba(255,255,255,0.08)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.stroke();
      const N = Math.max(5, Math.min(60, e.durMin || 25));
      for (let i = 0; i < N; i++) {
        const a = -Math.PI / 2 + (i / N) * TAU;
        const on = i / N < prog;
        ctx.fillStyle = on ? col : 'rgba(255,255,255,0.18)';
        ctx.globalAlpha = on ? 0.9 : 1;
        ctx.beginPath(); ctx.arc(cx + Math.cos(a) * (R + 12), cy + Math.sin(a) * (R + 12), on ? 1.6 : 1.1, 0, TAU); ctx.fill();
      }
      ctx.globalAlpha = 1;
      const a1 = -Math.PI / 2 + prog * TAU;
      if (prog > 0.001) {
        ctx.lineCap = 'round';
        ctx.strokeStyle = mix(col, col, 0, 0.18); ctx.lineWidth = 9;
        ctx.beginPath(); ctx.arc(cx, cy, R, -Math.PI / 2, a1); ctx.stroke();
        ctx.strokeStyle = col; ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.arc(cx, cy, R, -Math.PI / 2, a1); ctx.stroke();
      }
      const px = cx + Math.cos(a1) * R, py = cy + Math.sin(a1) * R;
      glow(ctx, px, py, 34, focus ? '#ffe2c4' : '#bff5e8', 0.5);
      ctx.fillStyle = focus ? '#ffe9c9' : '#d9fff5';
      ctx.beginPath(); ctx.arc(px, py, 7, 0, TAU); ctx.fill();
      const ma = e.t * 1.6;
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      ctx.beginPath(); ctx.arc(px + Math.cos(ma) * 16, py + Math.sin(ma) * 16 * 0.5, 2, 0, TAU); ctx.fill();
      // breathing core during breaks
      if (!focus && e.status === 'running') {
        const br = 0.5 + 0.5 * Math.sin((e.t / 8) * TAU - Math.PI / 2);
        glow(ctx, cx, cy, R * (0.35 + 0.3 * br), '#8fe3d0', 0.25);
      }
    };
    S.hit = (x, y) => (Math.hypot(x - S.L.w / 2, y - S.cy) < S.R * 0.6 ? 'sky' : null);
    S.anchor = () => [S.L.w / 2, S.cy];
    return S;
  }

  /* ---------------- shared effects ---------------- */
  const FX = {
    items: [],
    star(w, top) {
      const sx = w * (0.35 + Math.random() * 0.6), sy = top * (0.08 + Math.random() * 0.35);
      this.items.push({ k: 'star', x: sx, y: sy, life: 0, dur: 1.1 + Math.random() * 0.4, sp: 520 + Math.random() * 200 });
    },
    hearts(x, y, n = 1) {
      for (let i = 0; i < n; i++) this.items.push({ k: 'heart', x: x + (Math.random() - 0.5) * 30, y, life: -i * 0.12, dur: 1.8, ph: Math.random() * TAU, sz: 6 + Math.random() * 5 });
    },
    drops(x, y0, y1) {
      for (let i = 0; i < 18; i++) this.items.push({ k: 'drop', x: x + (Math.random() - 0.5) * 40, y: y0, y1, life: -i * 0.06, dur: 1.6, v: 0 });
    },
    twinkle(x, y) {
      this.items.push({ k: 'tw', x, y, life: 0, dur: 0.9, rot: Math.random() * TAU, sz: 9 + Math.random() * 4 });
      for (let i = 0; i < 3; i++) this.items.push({ k: 'tw', x: x + (Math.random() - 0.5) * 40, y: y + (Math.random() - 0.5) * 40, life: -0.12 - i * 0.1, dur: 0.7, rot: Math.random() * TAU, sz: 3 + Math.random() * 3 });
    },
    ripple(x, y) { this.items.push({ k: 'rip', x, y, life: 0, dur: 1.8 }); },
    firefly(x, y) {
      for (let i = 0; i < 3; i++) this.items.push({ k: 'ff', x, y, life: -i * 0.18, dur: 2.6, vx: (Math.random() - 0.5) * 36, vy: -18 - Math.random() * 22, ph: Math.random() * TAU });
    },
    motes(x, y) {
      for (let i = 0; i < 7; i++) this.items.push({ k: 'mote', x: x + (Math.random() - 0.5) * 16, y, life: -i * 0.05, dur: 2.2, vx: (Math.random() - 0.5) * 14, vy: -14 - Math.random() * 26, ph: Math.random() * TAU });
    },
    fog(x, y) { this.items.push({ k: 'fog', x, y, life: 0, dur: 2.6, smile: Math.random() < 0.3 }); },
    globe(w, h) {
      for (let i = 0; i < 170; i++) {
        const a = Math.random() * TAU, sp = 80 + Math.random() * 260;
        this.items.push({ k: 'flake', x: Math.random() * w, y: Math.random() * h, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 60, life: 0, dur: 6 + Math.random() * 3, r: 1 + Math.random() * 2.2 });
      }
    },
    draw(ctx, dt) {
      dt = Math.min(dt, 0.1);
      this.items = this.items.filter(o => o.life < o.dur);
      for (const o of this.items) {
        o.life += dt;
        if (o.life < 0) continue;
        const u = Math.min(1, o.life / o.dur);
        if (o.k === 'star') {
          const dx = -0.88, dy = 0.47, d = o.life * o.sp;
          const hx = o.x + dx * d, hy = o.y + dy * d, tl = 120;
          const a = Math.sin(Math.PI * u);
          const g = ctx.createLinearGradient(hx, hy, hx - dx * tl, hy - dy * tl);
          g.addColorStop(0, `rgba(255,255,255,${a})`); g.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.strokeStyle = g; ctx.lineWidth = 1.8; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx - dx * tl, hy - dy * tl); ctx.stroke();
          glow(ctx, hx, hy, 8, '#ffffff', a * 0.8);
        } else if (o.k === 'heart') {
          const x = o.x + Math.sin(o.life * 3 + o.ph) * 8, y = o.y - o.life * 46, s = o.sz;
          ctx.globalAlpha = Math.sin(Math.PI * u);
          ctx.fillStyle = '#ff94b6';
          ctx.beginPath();
          ctx.moveTo(x, y + s * 0.3);
          ctx.bezierCurveTo(x, y, x - s * 0.5, y - s * 0.1, x - s * 0.5, y + s * 0.25);
          ctx.bezierCurveTo(x - s * 0.5, y + s * 0.55, x, y + s * 0.7, x, y + s * 0.9);
          ctx.bezierCurveTo(x, y + s * 0.7, x + s * 0.5, y + s * 0.55, x + s * 0.5, y + s * 0.25);
          ctx.bezierCurveTo(x + s * 0.5, y - s * 0.1, x, y, x, y + s * 0.3);
          ctx.fill(); ctx.globalAlpha = 1;
        } else if (o.k === 'drop') {
          o.v += 900 * dt; o.y = Math.min(o.y + o.v * dt, o.y1);
          ctx.fillStyle = 'rgba(160,214,255,0.85)';
          ctx.globalAlpha = o.y >= o.y1 ? 0 : 1;
          ctx.beginPath(); ctx.ellipse(o.x, o.y, 1.6, 3.6, 0, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
        } else if (o.k === 'tw') {
          const s = Math.sin(Math.PI * u) * o.sz;
          glow(ctx, o.x, o.y, s * 2.2, '#ffffff', 0.35 * Math.sin(Math.PI * u));
          ctx.save(); ctx.translate(o.x, o.y); ctx.rotate(o.rot + u * 0.8);
          ctx.fillStyle = `rgba(255,255,255,${Math.sin(Math.PI * u)})`;
          ctx.beginPath();
          for (let i = 0; i < 8; i++) { const r = i % 2 ? s * 0.22 : s, a = (i / 8) * TAU; i ? ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r) : ctx.moveTo(r, 0); }
          ctx.closePath(); ctx.fill(); ctx.restore();
        } else if (o.k === 'rip') {
          ctx.strokeStyle = '#e6fffa'; ctx.lineWidth = 1.2;
          for (const k of [0, 0.3, 0.6]) { const q = o.life - k; if (q <= 0) continue; ctx.globalAlpha = Math.max(0, 0.45 * (1 - q / (o.dur - k))); ctx.beginPath(); ctx.ellipse(o.x, o.y, q * 30, q * 24, 0, 0, TAU); ctx.stroke(); }
          ctx.globalAlpha = 1;
        } else if (o.k === 'ff') {
          o.x += (o.vx + Math.sin(o.life * 3 + o.ph) * 22) * dt; o.y += o.vy * dt;
          const a = Math.sin(Math.PI * u) * (0.6 + 0.4 * Math.sin(o.life * 9 + o.ph));
          glow(ctx, o.x, o.y, 10, '#d8ff7a', 0.6 * a);
          ctx.fillStyle = `rgba(235,255,170,${a})`; ctx.fillRect(o.x - 1.2, o.y - 1.2, 2.4, 2.4);
        } else if (o.k === 'mote') {
          o.x += (o.vx + Math.sin(o.life * 2 + o.ph) * 8) * dt; o.y += o.vy * dt;
          ctx.fillStyle = `rgba(255,245,220,${0.8 * Math.sin(Math.PI * u)})`; ctx.fillRect(o.x, o.y, 1.8, 1.8);
        } else if (o.k === 'fog') {
          const a = u < 0.15 ? u / 0.15 : 1 - (u - 0.15) / 0.85, r = 28 + u * 18;
          const g = ctx.createRadialGradient(o.x, o.y, 0, o.x, o.y, r);
          g.addColorStop(0, `rgba(235,240,255,${0.28 * a})`); g.addColorStop(1, 'rgba(235,240,255,0)');
          ctx.fillStyle = g; ctx.fillRect(o.x - r, o.y - r, r * 2, r * 2);
          if (o.smile && u > 0.2) {
            ctx.strokeStyle = `rgba(20,16,30,${0.35 * a})`; ctx.lineWidth = 1.6; ctx.lineCap = 'round';
            ctx.beginPath(); ctx.arc(o.x, o.y + 1, 8, 0.25, Math.PI - 0.25); ctx.stroke();
            ctx.beginPath(); ctx.arc(o.x - 4, o.y - 5, 0.8, 0, TAU); ctx.arc(o.x + 4, o.y - 5, 0.8, 0, TAU); ctx.stroke();
          }
        } else if (o.k === 'flake') {
          const damp = Math.pow(0.12, dt);
          o.vx *= damp; o.vy = o.vy * damp + 26 * dt;
          o.x += o.vx * dt + Math.sin(o.life * 2 + o.r) * 10 * dt; o.y += o.vy * dt + 14 * dt;
          ctx.globalAlpha = Math.min(1, (1 - u) * 3) * 0.85;
          ctx.fillStyle = '#fff';
          ctx.beginPath(); ctx.arc(o.x, o.y, o.r, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
        }
      }
    },
  };

  window.Scenes = {
    list: [
      { id: 'city', name: 'Night window', blurb: 'Windows light up as you focus', make: City, ui: { ink: '#f4ecdf', accent: '#ffc978', sheet: '#1d1934', base: '#0c0a18' } },
      { id: 'garden', name: 'Sprout', blurb: 'A plant grows with every minute', make: Garden, ui: { ink: '#f8f1e3', accent: '#a3dc93', sheet: '#16241f', base: '#0b1210' } },
      { id: 'dusk', name: 'Dusk', blurb: 'The sun sets as a boat crosses the bay', make: Dusk, ui: { ink: '#fff1e8', accent: '#ffa585', sheet: '#1c1a3a', base: '#060819' } },
      { id: 'orbit', name: 'Orbit', blurb: 'A planet traces one full orbit', make: Orbit, ui: { ink: '#efe9ff', accent: '#cbb8ff', sheet: '#171230', base: '#09071a' } },
    ],
    FX,
    moonPhase,
    h: { TAU, lerp, clamp, ease, mix, mix3, rng, vgrad, makeCanvas, layout, makeStars, drawStars, glow, drawMoon },
  };
})();
