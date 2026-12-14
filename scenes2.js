/* scenes2.js — Night train, Campfire, Koi pond, Moonshot */
(function () {
  const { TAU, lerp, clamp, ease, mix, rng, vgrad, layout, makeStars, drawStars, glow, drawMoon } = Scenes.h;
  const hash = (i, seed) => { const x = Math.sin(i * 127.1 + seed * 311.7) * 43758.5453; return x - Math.floor(x); };
  const pick = arr => arr[(Math.random() * arr.length) | 0];

  /* ---------------- Night train ----------------
     The train only moves while you focus. Pause or take a break and it rolls into a station. */
  function Train() {
    const S = { speed: 0, off: [0, 0, 0, 0] };
    S.setup = function (w, h) {
      const L = (S.L = layout(w, h));
      S.win = L.land ? { x: w * 0.05, y: h * 0.12, w: w * 0.9, h: h * 0.66 } : { x: w * 0.07, y: L.bh * 0.2, w: w * 0.86, h: L.bh * 0.58 };
      S.table = S.win.y + S.win.h + (L.land ? h * 0.07 : L.bh * 0.07);
      S.stars = makeStars(L.land ? 90 : 60, w, S.win.y + S.win.h * 0.6, 12);
      S.s = Math.min(w, L.bh) * 0.1;
    };
    S.dark = e => (e.mode === 'focus' ? e.p : 1) > 0.4;
    S.draw = function (ctx, e) {
      const { w, h } = e, W = S.win, focus = e.mode === 'focus', dt = Math.min(e.dt, 0.1);
      const target = focus && e.status === 'running' ? 1 : 0;
      S.speed += (target - S.speed) * Math.min(1, dt * 0.45);
      const v = S.speed;
      S.off[0] += 6 * v * dt; S.off[1] += 34 * v * dt; S.off[2] += 150 * v * dt; S.off[3] += 330 * v * dt;
      const sp = focus ? e.p : 1;
      // carriage wall
      ctx.fillStyle = vgrad(ctx, 0, h, ['#2c1e2a', '#1a1219']);
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(255,220,190,0.03)';
      for (let y = 0; y < h; y += 22) ctx.fillRect(0, y, w, 1);
      // outside, clipped to the window
      ctx.save();
      ctx.beginPath(); ctx.roundRect(W.x, W.y, W.w, W.h, 26); ctx.clip();
      const bot = W.y + W.h;
      ctx.fillStyle = vgrad(ctx, W.y, bot, [mix('#33457a', '#0b1029', sp), mix('#7a5a8c', '#1d2550', sp), mix('#f0a07e', '#2b3462', sp)]);
      ctx.fillRect(W.x, W.y, W.w, W.h);
      drawStars(ctx, S.stars, clamp(sp * 1.4 - 0.2), e.t);
      const mx = W.x + W.w * 0.78, my = W.y + W.h * lerp(0.6, 0.2, ease(sp)), mr = Math.min(W.w, W.h) * 0.06;
      glow(ctx, mx, my, mr * 5, '#cdd6ff', 0.18 * sp + 0.04); drawMoon(ctx, mx, my, mr, e.moon);
      // far mountains
      ctx.fillStyle = mix('#6d6496', '#2b3566', sp);
      ctx.beginPath(); ctx.moveTo(W.x, bot);
      for (let x = W.x; x <= W.x + W.w + 6; x += 6) {
        const q = x + S.off[0];
        ctx.lineTo(x, W.y + W.h * 0.55 - (Math.sin(q * 0.006) * 0.5 + Math.sin(q * 0.017 + 2) * 0.3 + 0.9) * W.h * 0.14);
      }
      ctx.lineTo(W.x + W.w, bot); ctx.fill();
      // hills with houses and trees
      const hillY = x => W.y + W.h * 0.74 - (Math.sin((x + S.off[1]) * 0.01) * 0.5 + 0.6) * W.h * 0.06;
      ctx.fillStyle = mix('#4a4573', '#1b2447', sp);
      ctx.beginPath(); ctx.moveTo(W.x, bot);
      for (let x = W.x; x <= W.x + W.w + 6; x += 6) ctx.lineTo(x, hillY(x));
      ctx.lineTo(W.x + W.w, bot); ctx.fill();
      const sp1 = 30;
      for (let i = Math.floor((W.x + S.off[1]) / sp1) - 1; i * sp1 - S.off[1] < W.x + W.w + 40; i++) {
        const k = hash(i, 3), x = i * sp1 - S.off[1] + k * 20, y = hillY(x) + 2;
        if (k > 0.74) {
          ctx.fillStyle = mix('#4a4573', '#1b2447', sp);
          ctx.fillRect(x - 8, y - 12, 16, 12);
          ctx.beginPath(); ctx.moveTo(x - 10, y - 12); ctx.lineTo(x, y - 20); ctx.lineTo(x + 10, y - 12); ctx.fill();
          const on = hash(i, 9) > 0.25;
          if (on) { glow(ctx, x - 2, y - 6, 10, '#ffc978', 0.35 * sp + 0.1); ctx.fillStyle = '#ffd28a'; ctx.fillRect(x - 4, y - 8, 4, 4); }
        } else if (k > 0.35) {
          ctx.fillStyle = mix('#352f5a', '#121a36', sp);
          const th = 14 + k * 22;
          ctx.beginPath(); ctx.moveTo(x - th * 0.32, y); ctx.lineTo(x, y - th); ctx.lineTo(x + th * 0.32, y); ctx.fill();
        }
      }
      // station, faded in as the train stops
      const st = clamp(1 - v / 0.3);
      if (st > 0) {
        ctx.globalAlpha = st;
        const py = W.y + W.h * 0.8;
        ctx.fillStyle = '#2a2638'; ctx.fillRect(W.x, py, W.w, W.h * 0.2);
        ctx.fillStyle = '#e9c46a'; ctx.fillRect(W.x, py, W.w, 2);
        const lx = W.x + W.w * 0.28;
        glow(ctx, lx, py - W.h * 0.38, 60, '#ffd28a', 0.4);
        ctx.fillStyle = '#100c16'; ctx.fillRect(lx - 1.5, py - W.h * 0.38, 3, W.h * 0.38);
        ctx.fillStyle = '#ffe2a8'; ctx.beginPath(); ctx.arc(lx, py - W.h * 0.39, 4, 0, TAU); ctx.fill();
        const sx = W.x + W.w * 0.62, sy = py - W.h * 0.3;
        ctx.fillStyle = '#100c16'; ctx.fillRect(sx - 1, sy + 14, 2, W.h * 0.3 - 14); ctx.fillRect(sx + 69, sy + 14, 2, W.h * 0.3 - 14);
        ctx.fillStyle = '#ece0c4'; ctx.beginPath(); ctx.roundRect(sx - 6, sy - 2, 82, 18, 3); ctx.fill();
        ctx.fillStyle = '#2c1e2a'; ctx.font = '500 11px Figtree, sans-serif'; ctx.textAlign = 'center';
        ctx.fillText('Lofi Junction', sx + 35, sy + 11); ctx.textAlign = 'start';
        // station cat
        const cx = W.x + W.w * 0.46, cy = py;
        ctx.fillStyle = '#100c16';
        ctx.beginPath(); ctx.ellipse(cx, cy - 7, 6, 7.5, 0, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.arc(cx + 1, cy - 16, 4.6, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.moveTo(cx - 3, cy - 19); ctx.lineTo(cx - 2, cy - 24); ctx.lineTo(cx + 0.5, cy - 20); ctx.moveTo(cx + 2, cy - 20); ctx.lineTo(cx + 4.5, cy - 24); ctx.lineTo(cx + 5.4, cy - 18.5); ctx.fill();
        ctx.strokeStyle = '#100c16'; ctx.lineWidth = 2; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(cx - 5, cy - 2); ctx.quadraticCurveTo(cx - 13, cy - 3 + Math.sin(e.t * 2) * 2, cx - 11, cy - 11); ctx.stroke();
        ctx.globalAlpha = 1;
      }
      // telegraph poles and wires rushing past
      const pSp = 240, wireY = W.y + W.h * 0.3;
      ctx.strokeStyle = 'rgba(10,8,16,0.8)'; ctx.lineWidth = 1;
      const poles = [];
      for (let i = Math.floor((W.x + S.off[2]) / pSp) - 1; i * pSp - S.off[2] < W.x + W.w + pSp; i++) poles.push(i * pSp - S.off[2]);
      ctx.globalAlpha = 1 - st * 0.8;
      for (let i = 0; i < poles.length - 1; i++) {
        ctx.beginPath(); ctx.moveTo(poles[i], wireY); ctx.quadraticCurveTo((poles[i] + poles[i + 1]) / 2, wireY + 18, poles[i + 1], wireY); ctx.stroke();
      }
      ctx.fillStyle = '#0c0a12';
      for (const x of poles) { ctx.fillRect(x - 2, wireY - 6, 4, bot - wireY + 6); ctx.fillRect(x - 9, wireY - 2, 18, 3); }
      ctx.globalAlpha = 1;
      // trackside grass
      ctx.fillStyle = '#0c0a12';
      ctx.fillRect(W.x, bot - W.h * 0.06, W.w, W.h * 0.06);
      for (let i = Math.floor(S.off[3] / 9) - 1; i * 9 - S.off[3] < W.x + W.w + 9; i++) {
        const x = i * 9 - S.off[3], k = hash(i, 5);
        ctx.beginPath(); ctx.moveTo(x, bot - W.h * 0.06); ctx.lineTo(x + 2, bot - W.h * 0.06 - 4 - k * 9); ctx.lineTo(x + 4, bot - W.h * 0.06); ctx.fill();
      }
      // glass reflection
      const rg = ctx.createLinearGradient(W.x, W.y, W.x + W.w, bot);
      rg.addColorStop(0.2, 'rgba(255,255,255,0)'); rg.addColorStop(0.35, 'rgba(255,255,255,0.05)'); rg.addColorStop(0.5, 'rgba(255,255,255,0)');
      ctx.fillStyle = rg; ctx.fillRect(W.x, W.y, W.w, W.h);
      ctx.restore();
      // frame + curtains
      ctx.strokeStyle = '#140d15'; ctx.lineWidth = 10;
      ctx.beginPath(); ctx.roundRect(W.x, W.y, W.w, W.h, 26); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,214,170,0.14)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.roundRect(W.x - 5, W.y - 5, W.w + 10, W.h + 10, 30); ctx.stroke();
      for (const d of [-1, 1]) {
        const x0 = d < 0 ? W.x - 8 : W.x + W.w + 8, sway = Math.sin(e.t * 1.7) * 1.5 * v;
        ctx.fillStyle = '#7b3646';
        ctx.beginPath(); ctx.moveTo(x0, W.y - 10);
        ctx.quadraticCurveTo(x0 - d * W.w * 0.1, W.y + W.h * 0.3, x0 - d * (W.w * 0.035 + sway), W.y + W.h * 0.55);
        ctx.quadraticCurveTo(x0 - d * W.w * 0.02, W.y + W.h * 0.8, x0 - d * W.w * 0.05, bot + 6);
        ctx.lineTo(x0 + d * 14, bot + 6); ctx.lineTo(x0 + d * 14, W.y - 10); ctx.fill();
        ctx.fillStyle = '#e9c46a'; ctx.fillRect(x0 - d * (W.w * 0.035 + sway) - 4, W.y + W.h * 0.54, 8, 3);
      }
      // route map: the little train is your progress
      const ry = W.y - (S.L.land ? 18 : 22), rx0 = W.x + W.w * 0.18, rx1 = W.x + W.w * 0.82;
      const rp = focus ? e.p : 1;
      ctx.fillStyle = 'rgba(255,230,200,0.18)'; ctx.fillRect(rx0, ry - 1, rx1 - rx0, 2);
      ctx.fillStyle = '#ffb86b'; ctx.fillRect(rx0, ry - 1, (rx1 - rx0) * rp, 2);
      for (let i = 0; i <= 4; i++) { const x = lerp(rx0, rx1, i / 4); ctx.fillStyle = i / 4 <= rp + 0.001 ? '#ffb86b' : 'rgba(255,230,200,0.35)'; ctx.beginPath(); ctx.arc(x, ry, i % 4 ? 2.2 : 3.4, 0, TAU); ctx.fill(); }
      const tx = lerp(rx0, rx1, rp); S.rt = [tx, ry];
      ctx.fillStyle = '#ffe9cf'; ctx.beginPath(); ctx.roundRect(tx - 8, ry - 5 - Math.abs(Math.sin(e.t * 9)) * v, 16, 8, 3); ctx.fill();
      ctx.fillStyle = '#2c1e2a'; ctx.fillRect(tx - 5, ry - 3 - Math.abs(Math.sin(e.t * 9)) * v, 3, 2.5); ctx.fillRect(tx + 1, ry - 3 - Math.abs(Math.sin(e.t * 9)) * v, 3, 2.5);
      // table, tea and a book
      ctx.fillStyle = '#3d2a33'; ctx.fillRect(0, S.table, w, h - S.table);
      ctx.fillStyle = '#4f3743'; ctx.fillRect(0, S.table, w, 4);
      const s = S.s, cx = W.x + W.w * 0.2, cy = S.table;
      ctx.fillStyle = '#e8dccb'; ctx.beginPath(); ctx.ellipse(cx, cy, s * 0.45, s * 0.08, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#f2e8da'; ctx.beginPath(); ctx.roundRect(cx - s * 0.25, cy - s * 0.38, s * 0.5, s * 0.36, [2, 2, 8, 8]); ctx.fill();
      ctx.strokeStyle = '#f2e8da'; ctx.lineWidth = s * 0.05; ctx.beginPath(); ctx.arc(cx + s * 0.27, cy - s * 0.22, s * 0.09, -Math.PI / 2, Math.PI / 2); ctx.stroke();
      const wob = Math.sin(e.t * 11) * 1.4 * v;
      ctx.fillStyle = '#b5713e'; ctx.beginPath(); ctx.ellipse(cx, cy - s * 0.36 + wob * 0.3, s * 0.22, s * 0.045 + Math.abs(wob) * 0.3, wob * 0.04, 0, TAU); ctx.fill();
      const g = ctx.createLinearGradient(0, cy - s * 0.4, 0, cy - s * 1.1);
      g.addColorStop(0, 'rgba(255,255,255,0.22)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.strokeStyle = g; ctx.lineWidth = 1.5;
      for (let k = 0; k < 2; k++) { ctx.beginPath(); for (let j = 0; j <= 14; j++) { const yy = cy - s * 0.42 - (j / 14) * s * 0.65, xx = cx - s * 0.06 + k * s * 0.12 + Math.sin(e.t * 1.6 + j * 0.4 + k * 2) * s * 0.05 * (j / 14) - v * (j / 14) * s * 0.15; j ? ctx.lineTo(xx, yy) : ctx.moveTo(xx, yy); } ctx.stroke(); }
      const bx = W.x + W.w * 0.72;
      [['#5d7a8c', 0.9], ['#c8875a', 0.8], ['#e9dcc0', 0.86]].forEach(([c, ww], i) => { ctx.fillStyle = c; ctx.beginPath(); ctx.roundRect(bx - s * 0.5 * ww, cy - (i + 1) * s * 0.13, s * ww, s * 0.12, 2); ctx.fill(); });
    };
    S.hit = (x, y) => {
      const W = S.win;
      if (Math.hypot(x - (W.x + W.w * 0.2), y - (S.table - S.s * 0.2)) < S.s * 0.6) return 'tea';
      if (S.rt && Math.hypot(x - S.rt[0], y - S.rt[1]) < 22) return 'train';
      return null;
    };
    S.tapFx = (x, y) => {
      const W = S.win;
      if (x > W.x && x < W.x + W.w && y > W.y && y < W.y + W.h) Scenes.FX.fog(x, y); else Scenes.FX.twinkle(x, y);
    };
    S.poke = (kind, x, y, n) => {
      if (kind === 'tea') return n === 1 ? 'Chai, still warm' : n === 4 ? 'You are very hydrated' : null;
      if (kind === 'train') return S.speed > 0.2 ? pick(['Toot toot', 'Next stop: done', 'Choo choo']) : 'The train leaves when you press start';
    };
    return S;
  }

  /* ---------------- Campfire ----------------
     Fireflies gather and a marshmallow toasts as you focus. On breaks the fire settles and an owl shows up. */
  function Camp() {
    const S = { int: 0.8, sparks: [], lantern: true, owl: 0 };
    S.setup = function (w, h) {
      const L = (S.L = layout(w, h));
      const r = rng(31);
      S.G = L.bh * 0.8;
      S.s = Math.min(w, L.bh) * (L.land ? 0.15 : 0.13);
      S.fx = w * 0.5; S.fy = S.G + L.bh * 0.07;
      S.stars = makeStars(L.land ? 110 : 80, w, S.G * 0.7, 17);
      S.pines = [];
      for (let x = -10; x < w + 20; x += 14 + r() * 22) S.pines.push([x, L.bh * (0.08 + r() * 0.16)]);
      S.flies = Array.from({ length: 32 }, () => ({ a: 0.1 + r() * 0.25, b: 0.15 + r() * 0.3, p1: r() * TAU, p2: r() * TAU, bl: r() * TAU }));
      S.tentX = w * (L.land ? 0.27 : 0.33);
      S.bigPine = L.land ? w * 0.05 : w * 0.01;
    };
    S.dark = () => true;
    function pine(ctx, x, base, hh, col) {
      ctx.fillStyle = col;
      for (let k = 0; k < 3; k++) {
        const y0 = base - hh * k * 0.28, ww = hh * (0.42 - k * 0.1);
        ctx.beginPath(); ctx.moveTo(x - ww, y0); ctx.lineTo(x, y0 - hh * 0.5); ctx.lineTo(x + ww, y0); ctx.fill();
      }
      ctx.fillRect(x - hh * 0.03, base, hh * 0.06, hh * 0.08);
    }
    function flame(ctx, x, y, fw, fh, col, t, k) {
      const w1 = Math.sin(t * k) * fw * 0.18, w2 = Math.sin(t * k * 1.7 + 1) * fw * 0.22;
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.moveTo(x - fw / 2, y);
      ctx.bezierCurveTo(x - fw / 2, y - fh * 0.45, x - fw * 0.2 + w1, y - fh * 0.7, x + w2, y - fh);
      ctx.bezierCurveTo(x + fw * 0.25 + w1, y - fh * 0.62, x + fw / 2, y - fh * 0.42, x + fw / 2, y);
      ctx.closePath(); ctx.fill();
    }
    S.draw = function (ctx, e) {
      const { w, h } = e, L = S.L, G = S.G, s = S.s, focus = e.mode === 'focus', dt = Math.min(e.dt, 0.1);
      const target = focus ? (e.status === 'running' ? 1 : 0.75) : 0.4;
      S.int += (target - S.int) * Math.min(1, dt * 0.8);
      const I = S.int;
      ctx.fillStyle = vgrad(ctx, 0, G, ['#0a0e24', '#151634', '#2b2346']);
      ctx.fillRect(0, 0, w, G);
      drawStars(ctx, S.stars, 0.9, e.t);
      const mx = w * 0.76, my = G * 0.22, mr = Math.min(w, L.bh) * 0.045;
      glow(ctx, mx, my, mr * 5, '#cdd6ff', 0.16); drawMoon(ctx, mx, my, mr, e.moon);
      for (const [x, hh] of S.pines) pine(ctx, x, G + 2, hh, '#121730');
      ctx.fillStyle = vgrad(ctx, G, h, ['#181a2e', '#0c0d18']);
      ctx.fillRect(0, G, w, h - G);
      glow(ctx, S.fx, S.fy - s * 0.3, s * 5.5, '#ff9d5c', 0.22 * I + 0.05);
      // tent with a lantern inside
      const tx = S.tentX, ty = G + L.bh * 0.06, tw = s * 1.15, th = s * 1.5;
      ctx.fillStyle = '#3a4670'; ctx.beginPath(); ctx.moveTo(tx - tw, ty); ctx.lineTo(tx, ty - th); ctx.lineTo(tx + tw, ty); ctx.fill();
      ctx.fillStyle = '#2b3558'; ctx.beginPath(); ctx.moveTo(tx, ty - th); ctx.lineTo(tx + tw, ty); ctx.lineTo(tx + tw * 0.35, ty); ctx.fill();
      const lan = S.lantern ? 0.85 + Math.sin(e.t * 7) * 0.05 : 0.08;
      ctx.fillStyle = mix('#3b2f3a', '#ffcf7a', lan);
      ctx.beginPath(); ctx.moveTo(tx - tw * 0.32, ty); ctx.lineTo(tx, ty - th * 0.62); ctx.lineTo(tx + tw * 0.32, ty); ctx.fill();
      if (S.lantern) glow(ctx, tx, ty - th * 0.2, s * 1.4, '#ffcf7a', 0.25);
      // big pine with the owl
      const bp = S.bigPine, bh = L.bh * (L.land ? 0.62 : 0.5);
      pine(ctx, bp, G + L.bh * 0.12, bh, '#080b16');
      S.owl += ((focus ? 0 : 1) - S.owl) * Math.min(1, dt * 1.2);
      if (S.owl > 0.02) {
        const ox = bp + bh * 0.2, oy = G + L.bh * 0.12 - bh * 0.3 - 2;
        S.owlP = [ox, oy - 10];
        ctx.globalAlpha = S.owl;
        ctx.fillStyle = '#5b4a3d'; ctx.beginPath(); ctx.ellipse(ox, oy - 9, 7, 9, 0, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.moveTo(ox - 6, oy - 15); ctx.lineTo(ox - 5, oy - 21); ctx.lineTo(ox - 1, oy - 16); ctx.moveTo(ox + 6, oy - 15); ctx.lineTo(ox + 5, oy - 21); ctx.lineTo(ox + 1, oy - 16); ctx.fill();
        const blink = (e.t % 4.3) < 0.15;
        ctx.fillStyle = '#ffd36e';
        if (!blink) { ctx.beginPath(); ctx.arc(ox - 3, oy - 13, 2.4, 0, TAU); ctx.arc(ox + 3, oy - 13, 2.4, 0, TAU); ctx.fill(); ctx.fillStyle = '#1a120c'; ctx.fillRect(ox - 3.5, oy - 14, 1.4, 2); ctx.fillRect(ox + 2.5, oy - 14, 1.4, 2); }
        else { ctx.fillRect(ox - 5, oy - 13, 4, 1); ctx.fillRect(ox + 1, oy - 13, 4, 1); }
        ctx.fillStyle = '#e8a63a'; ctx.beginPath(); ctx.moveTo(ox - 1, oy - 11); ctx.lineTo(ox + 1, oy - 11); ctx.lineTo(ox, oy - 8.5); ctx.fill();
        ctx.globalAlpha = 1;
      }
      // log seat
      const lx = w * 0.78, ly = G + L.bh * 0.1;
      ctx.fillStyle = '#4a3326'; ctx.beginPath(); ctx.roundRect(lx - s * 0.8, ly - s * 0.22, s * 1.6, s * 0.3, s * 0.15); ctx.fill();
      ctx.fillStyle = '#7a5a44'; ctx.beginPath(); ctx.ellipse(lx + s * 0.8, ly - s * 0.07, s * 0.08, s * 0.15, 0, 0, TAU); ctx.fill();
      // fire
      const fx = S.fx, fy = S.fy;
      ctx.fillStyle = '#5a4636';
      ctx.save(); ctx.translate(fx, fy);
      ctx.rotate(0.35); ctx.beginPath(); ctx.roundRect(-s * 0.55, -s * 0.07, s * 1.1, s * 0.14, s * 0.07); ctx.fill();
      ctx.rotate(-0.7); ctx.beginPath(); ctx.roundRect(-s * 0.55, -s * 0.07, s * 1.1, s * 0.14, s * 0.07); ctx.fill();
      ctx.restore();
      ctx.fillStyle = '#3c3a48';
      for (let i = 0; i < 9; i++) { const a = Math.PI * (i / 8); ctx.beginPath(); ctx.ellipse(fx + Math.cos(a) * s * 0.7, fy + s * 0.08 - Math.sin(a) * 0 + (i % 2) * 1.5, s * 0.13, s * 0.08, 0, 0, TAU); ctx.fill(); }
      const fh = s * (0.5 + 0.9 * I);
      glow(ctx, fx, fy - fh * 0.3, fh * 1.4, '#ffb347', 0.35 * I);
      flame(ctx, fx, fy, s * 0.8, fh, '#ff6a3d', e.t, 6.1);
      flame(ctx, fx - s * 0.12, fy, s * 0.5, fh * 0.75, '#ff8a3d', e.t + 1, 7.3);
      flame(ctx, fx + s * 0.06, fy, s * 0.52, fh * 0.7, '#ffb347', e.t + 2, 8.2);
      flame(ctx, fx, fy, s * 0.3, fh * 0.45, '#ffe7a3', e.t + 3, 9.1);
      // sparks
      if (Math.random() < dt * 7 * I) S.sparks.push({ x: fx + (Math.random() - 0.5) * s * 0.4, y: fy - fh * 0.6, vx: (Math.random() - 0.5) * 18, vy: -40 - Math.random() * 50, l: 0 });
      ctx.fillStyle = '#ffcf7a';
      S.sparks = S.sparks.filter(p => p.l < 1.6);
      for (const p of S.sparks) { p.l += dt; p.x += (p.vx + Math.sin(e.t * 3 + p.y * 0.05) * 10) * dt; p.y += p.vy * dt; ctx.globalAlpha = Math.max(0, 1 - p.l / 1.6); ctx.fillRect(p.x, p.y, 1.6, 1.6); }
      ctx.globalAlpha = 1;
      // marshmallow toasting while you focus
      if (focus) {
        const p = e.p, tipX = fx + s * 0.5, tipY = fy - fh * 0.95 - s * 0.1;
        ctx.strokeStyle = '#6b4a32'; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(w + 10, G - L.bh * 0.02); ctx.lineTo(tipX, tipY); ctx.stroke();
        const col = p < 0.75 ? mix('#fbf6ec', '#f3cf8a', p / 0.75) : mix('#f3cf8a', '#c98b4f', (p - 0.75) / 0.25);
        ctx.save(); ctx.translate(tipX, tipY); ctx.rotate(Math.atan2(G - L.bh * 0.02 - tipY, w + 10 - tipX));
        ctx.fillStyle = col; ctx.beginPath(); ctx.roundRect(-s * 0.2, -s * 0.15, s * 0.32, s * 0.3, s * 0.08); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(-s * 0.15, -s * 0.12, s * 0.2, s * 0.05);
        ctx.restore();
        S.mallow = [tipX, tipY];
      } else S.mallow = null;
      // fireflies: one more for every few minutes of focus
      const nF = focus ? Math.floor(3 + 27 * e.p) : 30;
      for (let i = 0; i < nF; i++) {
        const f = S.flies[i];
        const x = w * 0.5 + Math.sin(e.t * f.a + f.p1) * w * 0.44, y = G - L.bh * 0.02 - (Math.sin(e.t * f.b + f.p2) * 0.5 + 0.5) * L.bh * 0.42;
        const a = 0.5 + 0.5 * Math.sin(e.t * 2.4 + f.bl);
        glow(ctx, x, y, 8, '#d8ff7a', 0.5 * a); ctx.fillStyle = `rgba(230,255,160,${0.4 + 0.6 * a})`; ctx.fillRect(x - 1, y - 1, 2, 2);
      }
    };
    S.hit = (x, y) => {
      if (S.mallow && Math.hypot(x - S.mallow[0], y - S.mallow[1]) < S.s * 0.45) return 'mallow';
      if (Math.abs(x - S.fx) < S.s * 0.7 && y < S.fy + 10 && y > S.fy - S.s * 1.6) return 'fire';
      if (Math.abs(x - S.tentX) < S.s * 1.1 && y < S.G + S.L.bh * 0.06 && y > S.G + S.L.bh * 0.06 - S.s * 1.5) return 'tent';
      if (S.owl > 0.5 && S.owlP && Math.hypot(x - S.owlP[0], y - S.owlP[1]) < 24) return 'owl';
      return null;
    };
    S.tapFx = (x, y) => Scenes.FX.firefly(x, y);
    S.poke = (kind, x, y, n, e) => {
      if (kind === 'fire') {
        for (let i = 0; i < 26; i++) S.sparks.push({ x: S.fx + (Math.random() - 0.5) * S.s * 0.5, y: S.fy - S.s * 0.6, vx: (Math.random() - 0.5) * 90, vy: -60 - Math.random() * 110, l: 0 });
        return n === 3 ? 'Crackle' : null;
      }
      if (kind === 'tent') { S.lantern = !S.lantern; return null; }
      if (kind === 'owl') return pick(['Hoo', 'Hoo hoo', 'The owl approves of your break']);
      if (kind === 'mallow') return e.p < 0.4 ? 'Still gooey' : e.p < 0.9 ? 'Getting toasty' : 'Perfectly golden';
    };
    return S;
  }

  /* ---------------- Koi pond ----------------
     Seen from above. Lotus flowers open one by one as you focus; on breaks the koi gather. */
  function Koi() {
    const S = { gather: 0, ripples: [], food: null, rainT: 1 };
    S.setup = function (w, h) {
      const L = (S.L = layout(w, h));
      const r = rng(41);
      S.cx = w / 2; S.cy = L.land ? h * 0.5 : L.bh * 0.52;
      S.rx = w * 0.42; S.ry = L.land ? h * 0.4 : L.bh * 0.44;
      S.u = Math.min(w, L.bh) / 400;
      S.fish = [
        { a: 0.23, b: 0.31, p1: 0, p2: 1.3, base: '#ff8a4c', patch: '#fff4e6', spots: false, sz: 1 },
        { a: 0.19, b: 0.27, p1: 2.1, p2: 4.2, base: '#fff1e3', patch: '#ff6a3d', spots: false, sz: 0.9 },
        { a: 0.27, b: 0.17, p1: 4.4, p2: 0.6, base: '#f4b24c', patch: '#2a2420', spots: true, sz: 0.8 },
      ];
      S.pads = [];
      let tries = 0;
      while (S.pads.length < 7 && tries++ < 400) {
        const x = S.cx + (r() * 2 - 1) * S.rx * 0.95, y = S.cy + (r() * 2 - 1) * S.ry * 0.95, rad = (20 + r() * 14) * S.u;
        if (S.pads.every(p => Math.hypot(p.x - x, p.y - y) > p.r + rad + 14)) S.pads.push({ x, y, r: rad, a: r() * TAU, ph: r() * TAU });
      }
      S.stones = Array.from({ length: 26 }, () => ({ x: r() * w, y: r() * h, rx: 6 + r() * 14, ry: 4 + r() * 9 }));
      S.df = { x: w * 0.7, y: S.cy - S.ry * 0.5, tx: w * 0.6, ty: S.cy, t: 0 };
      S.leaf = { x: -30, y: S.cy, a: 0 };
    };
    S.dark = () => false;
    function fishPos(f, t, gather) {
      const rx = S.rx * lerp(0.82, 0.3, gather), ry = S.ry * lerp(0.82, 0.3, gather);
      let x = S.cx + Math.sin(t * f.a + f.p1) * rx, y = S.cy + Math.sin(t * f.b + f.p2) * ry;
      if (S.food) { const k = clamp(S.food.l) * 0.75; x = lerp(x, S.food.x, k); y = lerp(y, S.food.y, k); }
      return [x, y];
    }
    S.draw = function (ctx, e) {
      const { w, h } = e, focus = e.mode === 'focus', dt = Math.min(e.dt, 0.1), u = S.u;
      S.gather += ((focus ? 0 : 1) - S.gather) * Math.min(1, dt * 0.4);
      const g = ctx.createRadialGradient(S.cx, S.cy, 0, S.cx, S.cy, Math.max(w, h) * 0.75);
      g.addColorStop(0, '#1f5d61'); g.addColorStop(0.55, '#0f3940'); g.addColorStop(1, '#06191e');
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(8,40,44,0.6)';
      for (const st of S.stones) { ctx.beginPath(); ctx.ellipse(st.x, st.y, st.rx, st.ry, 0, 0, TAU); ctx.fill(); }
      // caustic light
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 5; i++) {
        const x = S.cx + Math.sin(e.t * 0.1 + i * 2) * S.rx, y = S.cy + Math.cos(e.t * 0.13 + i * 1.3) * S.ry;
        glow(ctx, x, y, 120 * u + 40, '#7fe0d0', 0.05);
      }
      ctx.restore();
      // koi: shadow first, then fish
      if (S.food) { S.food.l -= dt * 0.35; if (S.food.l <= 0) S.food = null; }
      const speed = lerp(1, 0.6, S.gather);
      S.ft = (S.ft || 0) + dt * speed;
      for (const pass of [0, 1]) {
        for (const f of S.fish) {
          const pts = [];
          for (let k = 0; k < 12; k++) pts.push(fishPos(f, S.ft - k * 0.075 / f.a * 0.25, S.gather));
          const sz = 9 * u * f.sz + 3;
          ctx.save();
          if (!pass) { ctx.translate(5, 7); ctx.globalAlpha = 0.25; }
          const head = pts[0], nx = pts[1], ang = Math.atan2(head[1] - nx[1], head[0] - nx[0]);
          // fins
          ctx.fillStyle = pass ? f.base : '#000';
          const fin = pts[3], fa = Math.atan2(pts[2][1] - pts[4][1], pts[2][0] - pts[4][0]), flap = Math.sin(e.t * 5 + f.p1) * 0.35;
          for (const d of [-1, 1]) { ctx.save(); ctx.translate(fin[0], fin[1]); ctx.rotate(fa + d * (2.2 + flap)); ctx.globalAlpha = pass ? 0.75 : 0.25; ctx.beginPath(); ctx.ellipse(sz * 0.7, 0, sz * 0.7, sz * 0.28, 0, 0, TAU); ctx.fill(); ctx.restore(); }
          const tail = pts[11], ta = Math.atan2(pts[10][1] - tail[1], pts[10][0] - tail[0]) + Math.sin(e.t * 7 + f.p2) * 0.4;
          ctx.save(); ctx.translate(tail[0], tail[1]); ctx.rotate(ta + Math.PI);
          ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(sz * 1.2, -sz * 1.0, sz * 1.6, -sz * 0.7); ctx.quadraticCurveTo(sz * 1.0, 0, sz * 1.6, sz * 0.7); ctx.quadraticCurveTo(sz * 1.2, sz * 1.0, 0, 0); ctx.fill();
          ctx.restore();
          for (let k = 11; k >= 0; k--) {
            const t = k / 11, rad = sz * (k < 3 ? 0.75 + k * 0.1 : 1.0 - (t - 0.2) * 0.95);
            ctx.fillStyle = !pass ? '#000' : (k >= 2 && k <= 5) || (k === 8) ? f.patch : f.base;
            ctx.beginPath(); ctx.arc(pts[k][0], pts[k][1], Math.max(1.2, rad), 0, TAU); ctx.fill();
          }
          if (pass && f.spots) { ctx.fillStyle = '#2a2420'; [3, 7].forEach(k => { ctx.beginPath(); ctx.arc(pts[k][0] + 2, pts[k][1], sz * 0.3, 0, TAU); ctx.fill(); }); }
          if (pass) { ctx.fillStyle = '#1a1a1a'; for (const d of [-1, 1]) { ctx.beginPath(); ctx.arc(head[0] + Math.cos(ang + d * 1.1) * sz * 0.5, head[1] + Math.sin(ang + d * 1.1) * sz * 0.5, 1.1, 0, TAU); ctx.fill(); } }
          f.head = head;
          ctx.restore();
        }
      }
      // ripples
      S.rainT -= dt;
      if (S.rainT <= 0) { S.ripples.push({ x: Math.random() * w, y: Math.random() * (S.cy + S.ry), l: 0 }); S.rainT = 0.8 + Math.random() * 1.8; }
      S.ripples = S.ripples.filter(r => r.l < 2.2);
      ctx.strokeStyle = '#d6fff4'; ctx.lineWidth = 1;
      for (const r of S.ripples) {
        r.l += dt;
        for (const k of [0, 0.35]) { const q = r.l - k; if (q <= 0) continue; ctx.globalAlpha = Math.max(0, 0.35 * (1 - q / 1.9)); ctx.beginPath(); ctx.ellipse(r.x, r.y, q * 26, q * 22, 0, 0, TAU); ctx.stroke(); }
      }
      ctx.globalAlpha = 1;
      // a leaf drifting across
      const lf = S.leaf; lf.x += 9 * dt; lf.y += Math.sin(e.t * 0.4) * 4 * dt; lf.a += 0.2 * dt;
      if (lf.x > w + 30) { lf.x = -30; lf.y = S.cy + (Math.random() - 0.5) * S.ry * 1.6; }
      ctx.save(); ctx.translate(lf.x, lf.y); ctx.rotate(lf.a);
      ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.beginPath(); ctx.ellipse(4, 6, 11 * u + 3, 5 * u + 1.5, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#d98c4a'; ctx.beginPath(); ctx.ellipse(0, 0, 11 * u + 3, 5 * u + 1.5, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(120,60,20,0.6)'; ctx.beginPath(); ctx.moveTo(-10 * u - 3, 0); ctx.lineTo(10 * u + 3, 0); ctx.stroke();
      ctx.restore();
      // lily pads with lotus flowers that open as you focus
      const prog = focus ? e.p : e.grow;
      S.pads.forEach((p, i) => {
        const a = p.a + Math.sin(e.t * 0.3 + p.ph) * 0.06, bob = Math.sin(e.t * 0.8 + p.ph) * 0.8;
        ctx.fillStyle = 'rgba(0,0,0,0.25)';
        ctx.beginPath(); ctx.arc(p.x + 4, p.y + 6, p.r, 0, TAU); ctx.fill();
        ctx.fillStyle = '#3f7d4c';
        ctx.beginPath(); ctx.moveTo(p.x, p.y + bob); ctx.arc(p.x, p.y + bob, p.r, a + 0.28, a + TAU - 0.28); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'rgba(160,220,150,0.25)'; ctx.lineWidth = 1;
        for (let k = 1; k < 6; k++) { const aa = a + 0.28 + (k / 6) * (TAU - 0.56); ctx.beginPath(); ctx.moveTo(p.x, p.y + bob); ctx.lineTo(p.x + Math.cos(aa) * p.r * 0.85, p.y + bob + Math.sin(aa) * p.r * 0.85); ctx.stroke(); }
        const thr = (i + 0.7) / (S.pads.length + 0.7);
        const k = ease(clamp((prog - thr) * 6));
        const fx = p.x + Math.cos(a + Math.PI) * p.r * 0.25, fy = p.y + bob + Math.sin(a + Math.PI) * p.r * 0.25;
        const pr = p.r * 0.55;
        if (k <= 0.01) {
          ctx.fillStyle = '#e89bb8'; ctx.beginPath(); ctx.ellipse(fx, fy, pr * 0.22, pr * 0.35, a, 0, TAU); ctx.fill();
        } else {
          for (const [n, rr, col, off] of [[8, 1, '#f5b8cf', 0], [6, 0.7, '#fde3ee', 0.4]]) {
            ctx.fillStyle = col;
            for (let j = 0; j < n; j++) { const aa = (j / n) * TAU + off + e.t * 0.03; ctx.beginPath(); ctx.ellipse(fx + Math.cos(aa) * pr * 0.45 * rr * k, fy + Math.sin(aa) * pr * 0.45 * rr * k, pr * 0.45 * rr * (0.5 + 0.5 * k), pr * 0.2 * rr, aa, 0, TAU); ctx.fill(); }
          }
          ctx.fillStyle = '#ffd36e'; ctx.beginPath(); ctx.arc(fx, fy, pr * 0.18 * k + 1, 0, TAU); ctx.fill();
        }
      });
      // a dragonfly that hops between spots
      const df = S.df; df.t -= dt;
      if (df.t <= 0) { const pd = S.pads[(Math.random() * S.pads.length) | 0]; const onPad = Math.random() < 0.5 && pd; df.tx = onPad ? pd.x : w * (0.15 + Math.random() * 0.7); df.ty = onPad ? pd.y - pd.r * 0.3 : S.cy + (Math.random() - 0.5) * S.ry * 1.6; df.t = 2.5 + Math.random() * 4; }
      df.x += (df.tx - df.x) * Math.min(1, dt * 3); df.y += (df.ty - df.y) * Math.min(1, dt * 3);
      const moving = Math.hypot(df.tx - df.x, df.ty - df.y) > 2, hx = df.x + Math.sin(e.t * 2) * (moving ? 0 : 1.5);
      ctx.save(); ctx.translate(hx, df.y); ctx.rotate(Math.atan2(df.ty - df.y, df.tx - df.x) * (moving ? 1 : 0) + (moving ? Math.PI / 2 : 0));
      ctx.fillStyle = 'rgba(220,245,255,0.45)';
      const fl = moving ? Math.sin(e.t * 60) * 0.3 : 0;
      for (const [yy, d] of [[-3, -1], [-3, 1], [0, -1], [0, 1]]) { ctx.beginPath(); ctx.ellipse(d * 7, yy, 7, 2.2, d * (0.15 + fl), 0, TAU); ctx.fill(); }
      ctx.fillStyle = '#2c8ea0'; ctx.fillRect(-1.2, -6, 2.4, 16); ctx.beginPath(); ctx.arc(0, -6, 2.2, 0, TAU); ctx.fill();
      ctx.restore();
    };
    S.hit = (x, y) => {
      for (const f of S.fish) if (f.head && Math.hypot(x - f.head[0], y - f.head[1]) < 34) return 'koi';
      if (y < S.cy + S.ry * 0.9 && !S.L.land) return null;
      return null;
    };
    S.tapFx = (x, y) => { S.food = { x, y, l: 1.6 }; Scenes.FX.ripple(x, y); };
    S.poke = (kind, x, y, n) => {
      if (kind === 'koi') {
        S.food = { x, y, l: 1.6 };
        S.ripples.push({ x, y, l: 0 });
        return n === 5 ? 'The koi are very happy' : null;
      }
    };
    return S;
  }

  /* ---------------- Moonshot ----------------
     The rocket launches when you start and lands on the moon when the session ends. */
  function Rocket() {
    const S = { puffs: [], ufoT: 40 };
    S.setup = function (w, h) {
      const L = (S.L = layout(w, h));
      S.er = Math.min(w, L.bh) * (L.land ? 0.24 : 0.2);
      S.ex = w * (L.land ? 0.14 : 0.2); S.ey = L.land ? h * 0.72 : L.bh * 0.78;
      S.mr = Math.min(w, L.bh) * (L.land ? 0.1 : 0.095);
      S.mx = w * (L.land ? 0.84 : 0.78); S.my = L.land ? h * 0.24 : L.bh * 0.2;
      const a0 = -1.05;
      S.P0 = [S.ex + Math.cos(a0) * S.er, S.ey + Math.sin(a0) * S.er];
      const am = Math.atan2(S.ey - S.my, S.ex - S.mx) + 0.35;
      S.P2 = [S.mx + Math.cos(am) * S.mr, S.my + Math.sin(am) * S.mr];
      S.P1 = [lerp(S.P0[0], S.P2[0], 0.25), Math.min(S.P0[1], S.P2[1]) - L.bh * 0.12];
      S.a0 = a0; S.am = am;
      S.stars1 = makeStars(L.land ? 120 : 90, w, h, 51); S.stars2 = makeStars(40, w, h, 52);
      S.s = Math.min(w, L.bh) * 0.06;
      const r = rng(9);
      S.craters = Array.from({ length: 6 }, () => ({ a: r() * TAU, d: r() * 0.65, r: 0.08 + r() * 0.14 }));
      S.land = Array.from({ length: 6 }, () => ({ a: r() * TAU, rx: 0.15 + r() * 0.25, ry: 0.08 + r() * 0.12, d: 0.3 + r() * 0.6 }));
    };
    S.dark = () => true;
    const bez = (t, A, B, C) => [(1 - t) * (1 - t) * A[0] + 2 * (1 - t) * t * B[0] + t * t * C[0], (1 - t) * (1 - t) * A[1] + 2 * (1 - t) * t * B[1] + t * t * C[1]];
    S.rocketAt = function (q) {
      const [x, y] = bez(q, S.P0, S.P1, S.P2);
      const d = 0.002, [x2, y2] = bez(Math.min(1, q + d), S.P0, S.P1, S.P2), [x1, y1] = bez(Math.max(0, q - d), S.P0, S.P1, S.P2);
      let ang = Math.atan2(y2 - y1, x2 - x1);
      if (q < 0.03) ang = lerp(S.a0, ang, q / 0.03);
      if (q > 0.97) ang = lerp(ang, S.am + Math.PI, (q - 0.97) / 0.03);
      return [x, y, ang];
    };
    S.draw = function (ctx, e) {
      const { w, h } = e, focus = e.mode === 'focus', dt = Math.min(e.dt, 0.1);
      ctx.fillStyle = vgrad(ctx, 0, h, ['#0b0a22', '#17123a', '#1d1540']);
      ctx.fillRect(0, 0, w, h);
      drawStars(ctx, S.stars1, 0.75, e.t);
      ctx.save(); ctx.translate(-(e.t * 3) % w, 0); drawStars(ctx, S.stars2, 0.9, e.t); ctx.translate(w, 0); drawStars(ctx, S.stars2, 0.9, e.t); ctx.restore();
      // ufo, rarely
      S.ufoT -= dt;
      if (!S.ufo && S.ufoT <= 0) S.ufo = { x: -30, y: h * (S.L.land ? 0.15 : 0.08) + Math.random() * 40 };
      if (S.ufo) {
        const u = S.ufo; u.x += 50 * dt; const yy = u.y + Math.sin(e.t * 3) * 4;
        ctx.fillStyle = 'rgba(180,255,220,0.5)'; ctx.beginPath(); ctx.ellipse(u.x, yy - 3, 5, 4, 0, Math.PI, TAU); ctx.fill();
        ctx.fillStyle = '#b8b2d6'; ctx.beginPath(); ctx.ellipse(u.x, yy, 11, 3.5, 0, 0, TAU); ctx.fill();
        for (let i = -1; i <= 1; i++) { ctx.fillStyle = ((e.t * 6 + i) | 0) % 2 ? '#ffd36e' : '#ff7a9a'; ctx.fillRect(u.x + i * 5 - 1, yy - 0.5, 2, 1.5); }
        if (u.x > w + 30) { S.ufo = null; S.ufoT = 120 + Math.random() * 120; }
      }
      // moon
      glow(ctx, S.mx, S.my, S.mr * 3.2, '#d9d3ff', 0.18);
      ctx.fillStyle = '#e4ded1'; ctx.beginPath(); ctx.arc(S.mx, S.my, S.mr, 0, TAU); ctx.fill();
      ctx.fillStyle = '#cbc3b4';
      for (const c of S.craters) { ctx.beginPath(); ctx.arc(S.mx + Math.cos(c.a) * c.d * S.mr, S.my + Math.sin(c.a) * c.d * S.mr, c.r * S.mr, 0, TAU); ctx.fill(); }
      ctx.fillStyle = 'rgba(30,20,60,0.22)'; ctx.beginPath(); ctx.arc(S.mx, S.my, S.mr, -Math.PI / 2, Math.PI / 2); ctx.ellipse(S.mx, S.my, S.mr * 0.55, S.mr, 0, Math.PI / 2, -Math.PI / 2, true); ctx.fill();
      // trajectory
      const q = focus ? e.p : 1;
      ctx.setLineDash([3, 7]); ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.beginPath(); ctx.moveTo(...S.P0); ctx.quadraticCurveTo(...S.P1, ...S.P2); ctx.stroke(); ctx.setLineDash([]);
      if (q > 0.005) {
        ctx.strokeStyle = 'rgba(255,138,122,0.55)'; ctx.lineWidth = 2;
        ctx.beginPath(); for (let i = 0; i <= 40; i++) { const [x, y] = bez((i / 40) * q, S.P0, S.P1, S.P2); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.stroke();
      }
      // earth
      ctx.save();
      glow(ctx, S.ex, S.ey, S.er * 1.25, '#7fb6ff', 0.22);
      ctx.beginPath(); ctx.arc(S.ex, S.ey, S.er, 0, TAU); ctx.clip();
      const eg = ctx.createRadialGradient(S.ex - S.er * 0.3, S.ey - S.er * 0.4, S.er * 0.1, S.ex, S.ey, S.er);
      eg.addColorStop(0, '#4f8ef0'); eg.addColorStop(1, '#1b3a86');
      ctx.fillStyle = eg; ctx.fillRect(S.ex - S.er, S.ey - S.er, S.er * 2, S.er * 2);
      const rot = e.t * 0.02;
      for (const c of S.land) {
        const a = c.a + rot, x = S.ex + Math.cos(a) * c.d * S.er, y = S.ey + Math.sin(a) * c.d * S.er * 0.9;
        ctx.fillStyle = '#4fae6a'; ctx.beginPath(); ctx.ellipse(x, y, c.rx * S.er, c.ry * S.er, a, 0, TAU); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.beginPath(); ctx.ellipse(x + Math.cos(a * 1.7) * S.er * 0.2, y - S.er * 0.08, c.rx * S.er * 0.7, c.ry * S.er * 0.25, a * 1.3, 0, TAU); ctx.fill();
      }
      ctx.restore();
      ctx.strokeStyle = 'rgba(160,200,255,0.5)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(S.ex, S.ey, S.er, 0, TAU); ctx.stroke();
      // rocket
      const [rx, ry, ang] = S.rocketAt(q), s = S.s;
      const flying = focus && e.status === 'running' && q < 0.995;
      if (flying && Math.random() < dt * 14) S.puffs.push({ x: rx - Math.cos(ang) * s, y: ry - Math.sin(ang) * s, l: 0, r: 2 + Math.random() * 3 });
      S.puffs = S.puffs.filter(p => p.l < 1.4);
      for (const p of S.puffs) { p.l += dt; ctx.fillStyle = `rgba(220,215,240,${0.35 * (1 - p.l / 1.4)})`; ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (1 + p.l * 2), 0, TAU); ctx.fill(); }
      ctx.save(); ctx.translate(rx, ry); ctx.rotate(ang + Math.PI / 2);
      ctx.translate(0, -s * 0.5);
      if (flying) {
        const fl = s * (0.55 + 0.25 * Math.sin(e.t * 34));
        const fg = ctx.createLinearGradient(0, s * 0.5, 0, s * 0.5 + fl);
        fg.addColorStop(0, '#fff1b8'); fg.addColorStop(0.5, '#ffb347'); fg.addColorStop(1, 'rgba(255,90,60,0)');
        ctx.fillStyle = fg; ctx.beginPath(); ctx.moveTo(-s * 0.2, s * 0.5); ctx.quadraticCurveTo(0, s * 0.5 + fl * 1.3, s * 0.2, s * 0.5); ctx.fill();
      }
      ctx.fillStyle = '#e4574a';
      for (const d of [-1, 1]) { ctx.beginPath(); ctx.moveTo(d * s * 0.3, s * 0.05); ctx.lineTo(d * s * 0.55, s * 0.55); ctx.lineTo(d * s * 0.28, s * 0.45); ctx.fill(); }
      ctx.fillStyle = '#f4efe6';
      ctx.beginPath(); ctx.moveTo(0, -s); ctx.quadraticCurveTo(s * 0.42, -s * 0.5, s * 0.3, s * 0.5); ctx.lineTo(-s * 0.3, s * 0.5); ctx.quadraticCurveTo(-s * 0.42, -s * 0.5, 0, -s); ctx.fill();
      ctx.save(); ctx.clip();
      ctx.fillStyle = '#e4574a'; ctx.fillRect(-s, -s, s * 2, s * 0.42);
      ctx.fillStyle = 'rgba(0,0,0,0.12)'; ctx.fillRect(s * 0.08, -s, s, s * 2);
      ctx.restore();
      ctx.fillStyle = '#7fc3ff'; ctx.beginPath(); ctx.arc(0, -s * 0.15, s * 0.14, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#c9c1b4'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.restore();
      // flag once landed
      if (q > 0.995) {
        const fa = S.am, fx = S.mx + Math.cos(fa - 0.5) * S.mr, fy = S.my + Math.sin(fa - 0.5) * S.mr;
        ctx.save(); ctx.translate(fx, fy); ctx.rotate(fa + Math.PI / 2);
        ctx.fillStyle = '#efe9ff'; ctx.fillRect(-0.6, -16, 1.2, 16);
        ctx.fillStyle = '#ff8a7a'; ctx.beginPath(); ctx.moveTo(0.6, -16); ctx.quadraticCurveTo(5, -15 + Math.sin(e.t * 3) * 1.2, 10, -14); ctx.lineTo(10, -9); ctx.quadraticCurveTo(5, -9 + Math.sin(e.t * 3 + 1) * 1.2, 0.6, -10); ctx.fill();
        ctx.restore();
      }
      S.rk = [rx, ry];
    };
    S.hit = (x, y) => {
      if (S.rk && Math.hypot(x - S.rk[0], y - S.rk[1]) < S.s * 1.3) return 'rocket';
      if (Math.hypot(x - S.mx, y - S.my) < S.mr * 1.3) return 'sky';
      return null;
    };
    S.poke = (kind, x, y, n) => {
      if (kind === 'rocket') return pick(['Houston, we have focus', 'All systems go', 'Ground control to you']);
      if (kind === 'earth') return n === 3 ? 'Hi from up here' : null;
    };
    return S;
  }

  Scenes.list.push(
    { id: 'train', name: 'Night train', blurb: 'The train only moves while you focus', make: Train, ui: { ink: '#f6ece4', accent: '#ffb86b', sheet: '#241a26', base: '#140e16' } },
    { id: 'camp', name: 'Campfire', blurb: 'Fireflies gather and a marshmallow toasts', make: Camp, ui: { ink: '#f5ede0', accent: '#ff9d5c', sheet: '#171a2e', base: '#0b0c16' } },
    { id: 'koi', name: 'Koi pond', blurb: 'Lotus flowers open one by one', make: Koi, ui: { ink: '#eefaf6', accent: '#ffab7a', sheet: '#0e2a2e', base: '#06191e' } },
    { id: 'rocket', name: 'Moonshot', blurb: 'Launch at start, land when you finish', make: Rocket, ui: { ink: '#f1eefc', accent: '#ff8a7a', sheet: '#17143a', base: '#0b0a20' } },
  );
})();
