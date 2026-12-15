/* sound.js — every sound is generated live with Web Audio, so there are no audio files. */
(function () {
  let ctx = null, master = null;
  const buf = {};
  const running = {};
  const LIST = [
    { id: 'lofi', name: 'Lofi beat', note: 'Soft keys, a lazy beat and vinyl hiss', v: 0.55 },
    { id: 'rain', name: 'Rain', note: 'Steady rain on the glass', v: 0.6 },
    { id: 'thunder', name: 'Thunder', note: 'A far-off rumble now and then', v: 0.7 },
    { id: 'wind', name: 'Wind', note: 'Slow gusts', v: 0.5 },
    { id: 'chimes', name: 'Wind chimes', note: 'Random notes from a pentatonic chime', v: 0.4 },
    { id: 'vinyl', name: 'Vinyl crackle', note: 'Hiss and pops', v: 0.5 },
    { id: 'brown', name: 'Brown noise', note: 'Deep, even noise for blocking out a room', v: 0.5 },
  ];
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem('lofi.snd') || '{}'); } catch (e) {}
  const vol = {};
  LIST.forEach(s => (vol[s.id] = saved[s.id] ?? s.v));

  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {}
      ctx = new AC();
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -14; comp.ratio.value = 3;
      master = ctx.createGain(); master.gain.value = 0.9;
      master.connect(comp); comp.connect(ctx.destination);
      makeBuffers();
    }
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
    return ctx;
  }
  function makeBuffers() {
    const len = ctx.sampleRate * 3;
    const white = ctx.createBuffer(1, len, ctx.sampleRate), w = white.getChannelData(0);
    for (let i = 0; i < len; i++) w[i] = Math.random() * 2 - 1;
    const brown = ctx.createBuffer(1, len, ctx.sampleRate), b = brown.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; b[i] = last * 3.5; }
    const crack = ctx.createBuffer(1, len, ctx.sampleRate), c = crack.getChannelData(0);
    for (let i = 0; i < len; i++) {
      if (Math.random() < 0.00035) {
        const amp = Math.random() * 0.9 + 0.1, n = 20 + (Math.random() * 80) | 0;
        for (let j = 0; j < n && i + j < len; j++) c[i + j] += (Math.random() * 2 - 1) * amp * Math.exp(-j / 12);
      }
    }
    buf.white = white; buf.brown = brown; buf.crack = crack;
  }
  const loop = name => { const s = ctx.createBufferSource(); s.buffer = buf[name]; s.loop = true; s.loopStart = Math.random(); return s; };
  const filt = (type, f, q = 0.7) => { const n = ctx.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; return n; };
  const gain = v => { const g = ctx.createGain(); g.gain.value = v; return g; };
  const mtof = m => 440 * Math.pow(2, (m - 69) / 12);

  const MAKERS = {
    rain(out) {
      const a = loop('white'), b = loop('brown');
      a.connect(filt('highpass', 600)).connect(filt('lowpass', 6500)).connect(gain(0.22)).connect(out);
      b.connect(filt('lowpass', 900)).connect(gain(0.55)).connect(out);
      const c = loop('crack'); c.playbackRate.value = 1.7;
      c.connect(filt('bandpass', 3200, 0.8)).connect(gain(0.25)).connect(out);
      [a, b, c].forEach(s => s.start());
      return () => [a, b, c].forEach(s => s.stop());
    },
    thunder(out) {
      const src = loop('brown'), lp = filt('lowpass', 160), env = gain(0);
      src.connect(lp).connect(env).connect(out); src.start();
      let tid;
      const rumble = () => {
        const t = ctx.currentTime, peak = 0.9 + Math.random() * 1.1, len = 4 + Math.random() * 4;
        lp.frequency.setValueAtTime(120 + Math.random() * 160, t);
        env.gain.cancelScheduledValues(t);
        env.gain.setValueAtTime(0.0001, t);
        env.gain.linearRampToValueAtTime(peak * 0.6, t + 0.25);
        env.gain.linearRampToValueAtTime(peak * 0.3, t + 0.6);
        env.gain.linearRampToValueAtTime(peak, t + 0.9 + Math.random() * 0.6);
        env.gain.exponentialRampToValueAtTime(0.0001, t + len);
        tid = setTimeout(rumble, 12000 + Math.random() * 22000);
      };
      tid = setTimeout(rumble, 1500);
      return () => { clearTimeout(tid); src.stop(); };
    },
    wind(out) {
      const src = loop('white'), bp = filt('bandpass', 500, 1.2), g = gain(0.35);
      const l1 = ctx.createOscillator(), l1g = gain(260); l1.frequency.value = 0.06;
      const l2 = ctx.createOscillator(), l2g = gain(0.22); l2.frequency.value = 0.11;
      l1.connect(l1g).connect(bp.frequency); l2.connect(l2g).connect(g.gain);
      src.connect(bp).connect(g).connect(out);
      [src, l1, l2].forEach(s => s.start());
      return () => [src, l1, l2].forEach(s => s.stop());
    },
    chimes(out) {
      const notes = [84, 86, 88, 91, 93, 96, 98];
      let tid;
      const ring = () => {
        const n = Math.random() < 0.3 ? 2 + ((Math.random() * 2) | 0) : 1;
        for (let k = 0; k < n; k++) {
          const t = ctx.currentTime + k * (0.08 + Math.random() * 0.15);
          const f = mtof(notes[(Math.random() * notes.length) | 0]);
          const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : gain(1);
          if (pan.pan) pan.pan.value = Math.random() * 1.4 - 0.7;
          const env = gain(0); env.connect(pan).connect(out);
          env.gain.setValueAtTime(0, t); env.gain.linearRampToValueAtTime(0.16, t + 0.004); env.gain.exponentialRampToValueAtTime(0.0001, t + 3.6);
          [[1, 1], [2.76, 0.35], [5.4, 0.15]].forEach(([m, a]) => {
            const o = ctx.createOscillator(); o.frequency.value = f * m;
            const og = gain(a); o.connect(og).connect(env); o.start(t); o.stop(t + 3.7);
          });
        }
        tid = setTimeout(ring, 500 + Math.random() * 2600);
      };
      ring();
      return () => clearTimeout(tid);
    },
    vinyl(out) {
      const h = loop('white'), c = loop('crack');
      h.connect(filt('highpass', 2500)).connect(filt('lowpass', 9000)).connect(gain(0.035)).connect(out);
      c.connect(filt('bandpass', 1800, 0.6)).connect(gain(0.6)).connect(out);
      h.start(); c.start();
      return () => { h.stop(); c.stop(); };
    },
    brown(out) {
      const b = loop('brown');
      b.connect(filt('lowpass', 500)).connect(gain(0.9)).connect(out);
      b.start();
      return () => b.stop();
    },
    lofi(out) {
      const BPM = 72, beat = 60 / BPM, eighth = beat / 2, swing = eighth * 0.16;
      const prog = [
        { ch: [62, 65, 69, 72, 76], bass: 38 },
        { ch: [59, 62, 65, 67, 69], bass: 43 },
        { ch: [60, 64, 67, 71, 74], bass: 36 },
        { ch: [57, 60, 64, 67, 71], bass: 45 },
      ];
      const keysLP = filt('lowpass', 1500), trem = gain(0.8), tl = ctx.createOscillator(), tlg = gain(0.2);
      tl.frequency.value = 4.2; tl.connect(tlg).connect(trem.gain); tl.start();
      keysLP.connect(trem).connect(out);
      const wow = ctx.createOscillator(), wowg = gain(9); wow.frequency.value = 0.45; wow.connect(wowg); wow.start();
      const drums = filt('lowpass', 4200); const dg = gain(0.9); drums.connect(dg).connect(out);
      const crackle = loop('crack'); crackle.connect(filt('bandpass', 2000, 0.6)).connect(gain(0.35)).connect(out); crackle.start();
      const hiss = loop('white'); hiss.connect(filt('highpass', 3000)).connect(gain(0.018)).connect(out); hiss.start();
      function key(m, t, dur, v) {
        const f = mtof(m), env = gain(0);
        env.gain.setValueAtTime(0, t); env.gain.linearRampToValueAtTime(v, t + 0.012);
        env.gain.exponentialRampToValueAtTime(v * 0.35, t + 1.1); env.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        env.connect(keysLP);
        [[1, 1, 'sine'], [2, 0.16, 'sine'], [1, 0.08, 'triangle']].forEach(([mm, a, type]) => {
          const o = ctx.createOscillator(); o.type = type; o.frequency.value = f * mm; wowg.connect(o.detune);
          const og = gain(a); o.connect(og).connect(env); o.start(t); o.stop(t + dur + 0.05);
        });
      }
      function bass(m, t, dur) {
        const o = ctx.createOscillator(), env = gain(0); o.frequency.value = mtof(m);
        env.gain.setValueAtTime(0, t); env.gain.linearRampToValueAtTime(0.32, t + 0.02); env.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(env).connect(out); o.start(t); o.stop(t + dur + 0.05);
      }
      function kick(t) {
        const o = ctx.createOscillator(), env = gain(0);
        o.frequency.setValueAtTime(115, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.14);
        env.gain.setValueAtTime(0.9, t); env.gain.exponentialRampToValueAtTime(0.0001, t + 0.4);
        o.connect(env).connect(drums); o.start(t); o.stop(t + 0.45);
      }
      function snare(t, v = 0.32) {
        const n = loop('white'), env = gain(0);
        env.gain.setValueAtTime(v, t); env.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
        n.connect(filt('bandpass', 1700, 0.7)).connect(env).connect(drums); n.start(t); n.stop(t + 0.25);
        const o = ctx.createOscillator(), og = gain(0); o.type = 'triangle'; o.frequency.value = 185;
        og.gain.setValueAtTime(0.16, t); og.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
        o.connect(og).connect(drums); o.start(t); o.stop(t + 0.12);
      }
      function hat(t, v) {
        const n = loop('white'), env = gain(0);
        env.gain.setValueAtTime(v, t); env.gain.exponentialRampToValueAtTime(0.0001, t + 0.045);
        n.connect(filt('highpass', 7000)).connect(env).connect(drums); n.start(t); n.stop(t + 0.06);
      }
      let step = 0, next = ctx.currentTime + 0.15;
      function sched(i, t) {
        const s8 = i % 8, bar = Math.floor(i / 8), c = prog[bar % prog.length];
        const tt = t + (s8 % 2 ? swing : 0);
        if (s8 === 0) {
          c.ch.forEach((m, k) => key(m, tt + k * 0.018, beat * 4.2, 0.075));
          bass(c.bass, tt, beat * 1.6);
        }
        if (s8 === 5 && Math.random() < 0.5) c.ch.slice(1, 4).forEach((m, k) => key(m + 12, tt + k * 0.02, beat * 1.4, 0.03));
        if (s8 === 3 && Math.random() < 0.35) bass(c.bass + 7, tt, beat * 0.8);
        if (s8 === 0 || (s8 === 5 && Math.random() < 0.7) || (s8 === 7 && Math.random() < 0.15)) kick(tt);
        if (s8 === 2 || s8 === 6) snare(tt);
        hat(tt, (s8 % 2 ? 0.05 : 0.09) * (0.7 + Math.random() * 0.4));
      }
      const iv = setInterval(() => {
        if (ctx.state !== 'running') return;
        if (next < ctx.currentTime - 0.1) next = ctx.currentTime + 0.05; // skip what was missed while iOS paused audio
        while (next < ctx.currentTime + 0.3) { sched(step, next); next += eighth; step++; }
      }, 40);
      return () => { clearInterval(iv); [tl, wow, crackle, hiss].forEach(s => s.stop()); };
    },
  };

  function start(id) {
    if (running[id] || !ensure()) return;
    const out = gain(0); out.connect(master);
    out.gain.linearRampToValueAtTime(vol[id], ctx.currentTime + 1.2);
    const stop = MAKERS[id](out);
    running[id] = { out, stop };
  }
  function stop(id) {
    const r = running[id]; if (!r) return;
    delete running[id];
    const t = ctx.currentTime;
    r.out.gain.cancelScheduledValues(t); r.out.gain.setValueAtTime(r.out.gain.value, t); r.out.gain.linearRampToValueAtTime(0, t + 0.6);
    setTimeout(() => { try { r.stop(); } catch (e) {} r.out.disconnect(); }, 700);
  }
  function setVol(id, v) {
    vol[id] = v;
    if (running[id]) running[id].out.gain.setTargetAtTime(v, ctx.currentTime, 0.1);
    try { localStorage.setItem('lofi.snd', JSON.stringify(vol)); } catch (e) {}
  }

  // the end-of-session bell, scheduled ahead so it can ring even with the screen locked
  let chimeNodes = [], chimeAt = 0;
  function bell(t, gainV = 0.22) {
    const nodes = [];
    [76, 79, 83, 88].forEach((m, i) => {
      const tt = t + i * 0.2, f = mtof(m), env = gain(0);
      env.gain.setValueAtTime(0, tt); env.gain.linearRampToValueAtTime(gainV, tt + 0.01); env.gain.exponentialRampToValueAtTime(0.0001, tt + 2.8);
      env.connect(master);
      [[1, 1], [2, 0.3], [3.01, 0.12]].forEach(([mm, a]) => {
        const o = ctx.createOscillator(); o.frequency.value = f * mm;
        const og = gain(a); o.connect(og).connect(env); o.start(tt); o.stop(tt + 2.9); nodes.push(o);
      });
    });
    return nodes;
  }
  function scheduleChime(msFromNow) {
    cancelChime();
    if (!ctx || ctx.state !== 'running') return;
    chimeAt = ctx.currentTime + Math.max(0.05, msFromNow / 1000);
    chimeNodes = bell(chimeAt);
  }
  function cancelChime() {
    chimeNodes.forEach(o => { try { o.stop(); } catch (e) {} });
    chimeNodes = []; chimeAt = 0;
  }
  function chimeRang() { return ctx && chimeAt && ctx.currentTime >= chimeAt - 0.15; }
  function resume() {
    if (!ctx) return Promise.resolve(false);
    if (ctx.state === 'running') return Promise.resolve(true);
    return ctx.resume().then(() => ctx.state === 'running').catch(() => false);
  }
  const state = () => (ctx ? ctx.state : 'none');
  function chimeNow() { if (ensure()) bell(ctx.currentTime + 0.05); }

  window.Sound = { LIST, vol, ensure, start, stop, setVol, isOn: id => !!running[id], anyOn: () => Object.keys(running).length > 0, stopAll: () => Object.keys(running).forEach(stop), scheduleChime, cancelChime, chimeRang, chimeNow, resume, state, _ctx: () => ctx };
})();
