/* app.js — timer, gestures, sheets and the render loop */
(function () {
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const body = document.body;
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
  };
  const MIN = 60000;
  const DEF = { focus: 25, short: 5, long: 15, longEvery: 4, autoBreak: true, autoFocus: false, keepAwake: true, chime: true, breath: true, haptics: true, shake: false, shuffle: false, scene: 'city', font: 'soft' };
  const cfg = Object.assign({}, DEF, store.get('lofi.cfg', {}));
  cfg.shake = false; // motion permission has to be granted again each launch
  const MODES = ['focus', 'short', 'long'];
  const LABEL = { focus: 'Focus', short: 'Short break', long: 'Long break' };
  const dur = m => cfg[m] * MIN;
  let st = Object.assign({ mode: 'focus', status: 'idle', dur: dur('focus'), rem: dur('focus'), endAt: 0, cycle: 0, grow: 0, half: false }, store.get('lofi.state', {}));
  let log = store.get('lofi.log', []);
  const saveCfg = () => store.set('lofi.cfg', cfg);
  const saveSt = () => store.set('lofi.state', st);
  const now = () => Date.now();
  const remaining = () => (st.status === 'running' ? Math.max(0, st.endAt - now()) : st.rem);
  const progress = () => (st.dur ? Math.min(1, 1 - remaining() / st.dur) : 0);

  /* ---------- haptics (iOS 18 switch trick, vibrate elsewhere) ---------- */
  const hl = document.createElement('label'), hi = document.createElement('input');
  hi.type = 'checkbox'; hi.setAttribute('switch', ''); hl.appendChild(hi);
  hl.style.cssText = 'position:fixed;left:-99px;top:0;opacity:0;pointer-events:none';
  document.body.appendChild(hl);
  function haptic() {
    if (!cfg.haptics) return;
    if (navigator.vibrate) navigator.vibrate(10); else hl.click();
  }

  /* ---------- toast ---------- */
  let toastT;
  function toast(msg, ms = 2200) {
    const t = $('#toast'); t.textContent = msg; t.classList.add('on');
    clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), ms);
  }

  const KEEP_AWAKE_MP4 = 'data:video/mp4;base64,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';
  /* ---------- keep the screen on ----------
     iOS home-screen apps don't reliably honour the Wake Lock API, so a tiny silent
     video also loops while the timer runs. iOS won't auto-lock while it plays. */
  let wl = null;
  const keepVid = document.createElement('video');
  keepVid.src = KEEP_AWAKE_MP4; keepVid.muted = true; keepVid.loop = true; keepVid.playsInline = true;
  keepVid.setAttribute('muted', ''); keepVid.setAttribute('playsinline', ''); keepVid.setAttribute('aria-hidden', 'true');
  keepVid.preload = 'auto';
  keepVid.style.cssText = 'position:fixed;left:0;bottom:0;width:2px;height:2px;opacity:0.01;pointer-events:none;z-index:-1';
  document.body.appendChild(keepVid);
  async function wake(on) {
    const want = on && cfg.keepAwake && !document.hidden;
    if (want) {
      if (keepVid.paused) keepVid.play().catch(() => {}); // must run inside the tap, before any await
      try { if ('wakeLock' in navigator && !wl) { wl = await navigator.wakeLock.request('screen'); wl.addEventListener('release', () => (wl = null)); } } catch (e) {}
    } else {
      if (!keepVid.paused) keepVid.pause();
      try { if (wl) { const w = wl; wl = null; await w.release(); } } catch (e) {}
    }
  }
  /* ---------- bring audio back after switching apps ---------- */
  function wakeAudio(fromReturn) {
    if (!(Sound.anyOn() || st.status === 'running')) return;
    const was = Sound.state();
    Sound.ensure();
    Sound.resume().then(ok => {
      if (ok && st.status === 'running' && cfg.chime && (fromReturn || was !== 'running')) Sound.scheduleChime(st.endAt - now());
      if (!ok && fromReturn && Sound.anyOn()) toast('Tap anywhere to bring the sound back', 3500);
    });
  }

  /* ---------- scenes ---------- */
  const cvs = $('#scene'), ctx = cvs.getContext('2d');
  let W = 0, H = 0, DPR = 1, scene = null, sceneMeta = null;
  function applyUI(meta) {
    const r = document.documentElement.style;
    r.setProperty('--ink', meta.ui.ink); r.setProperty('--accent', meta.ui.accent);
    r.setProperty('--sheet', meta.ui.sheet); r.setProperty('--base', meta.ui.base);
    $('meta[name=theme-color]').setAttribute('content', meta.ui.base);
  }
  let snap = null, fade = 0;
  function setScene(id, quiet) {
    if (scene && W) {
      snap = snap || document.createElement('canvas');
      snap.width = cvs.width; snap.height = cvs.height;
      snap.getContext('2d').drawImage(cvs, 0, 0); fade = 1;
    }
    sceneMeta = Scenes.list.find(s => s.id === id) || Scenes.list[0];
    cfg.scene = sceneMeta.id; saveCfg();
    body.dataset.scene = sceneMeta.id;
    scene = sceneMeta.make();
    scene.setup(W, H, DPR);
    applyUI(sceneMeta);
    $$('.scene-card').forEach(c => c.classList.toggle('on', c.dataset.id === sceneMeta.id));
    if (!quiet) toast(sceneMeta.name);
  }
  function shuffleScene(quiet) {
    const others = Scenes.list.filter(s => s.id !== cfg.scene);
    setScene(others[(Math.random() * others.length) | 0].id, quiet);
  }
  function resize() {
    DPR = Math.min(2, window.devicePixelRatio || 1);
    W = window.innerWidth; H = window.innerHeight;
    cvs.width = Math.round(W * DPR); cvs.height = Math.round(H * DPR);
    if (scene) scene.setup(W, H, DPR);
  }

  /* ---------- clock ---------- */
  const clockEl = $('#clock');
  let shown = '';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function fmt(ms) {
    const s = Math.ceil(ms / 1000), m = Math.floor(s / 60), r = s % 60;
    return String(m).padStart(2, '0') + ':' + String(r).padStart(2, '0');
  }
  function renderClock(force) {
    const str = fmt(remaining());
    if (str === shown && !force) return;
    const rebuild = str.length !== shown.length || force;
    if (rebuild) {
      clockEl.innerHTML = '';
      for (const ch of str) {
        if (ch === ':') { const c = document.createElement('span'); c.className = 'colon'; c.textContent = ':'; clockEl.appendChild(c); continue; }
        const sl = document.createElement('span'); sl.className = 'slot';
        const b = document.createElement('b'); b.textContent = ch; sl.appendChild(b); clockEl.appendChild(sl);
      }
    } else {
      const slots = clockEl.children;
      for (let i = 0; i < str.length; i++) {
        if (str[i] === shown[i] || str[i] === ':') continue;
        const sl = slots[i];
        [...sl.querySelectorAll('b.out')].forEach(x => x.remove());
        const old = sl.querySelector('b');
        const b = document.createElement('b'); b.textContent = str[i];
        if (!reduce) { b.className = 'in'; if (old) { old.className = 'out'; setTimeout(() => old.remove(), 520); } }
        else if (old) old.remove();
        sl.appendChild(b);
      }
    }
    shown = str;
    clockEl.setAttribute('aria-label', `${Math.ceil(remaining() / MIN)} minutes left`);
    document.title = st.status === 'running' ? `${str} left` : 'lofi focus';
  }

  /* ---------- beans (today's sessions) ---------- */
  const dayKey = d => { d = new Date(d); return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`; };
  const todayLog = () => log.filter(x => dayKey(x.t) === dayKey(now()));
  const BEAN = '<svg viewBox="0 0 11 14"><path d="M5.5 0C2.4 0 0 3.1 0 7s2.4 7 5.5 7S11 10.9 11 7 8.6 0 5.5 0zm.9 12.3c-.2-1.4-1.6-2.6-1.6-5.3S6.2 3 6.4 1.7c1.7.6 2.9 2.8 2.9 5.3s-1.2 4.7-2.9 5.3z"/></svg>';
  function renderBeans(fresh) {
    const n = todayLog().length, el = $('#beans');
    if (!n) { el.innerHTML = ''; return; }
    const show = Math.min(n, 10);
    el.innerHTML = BEAN.repeat(show) + (n > show ? `<span>+${n - show}</span>` : '');
    if (fresh) { const all = el.querySelectorAll('svg'); all[all.length - 1]?.classList.add('new'); }
    el.setAttribute('aria-label', `${n} session${n === 1 ? '' : 's'} today`);
  }

  /* ---------- timer ---------- */
  function syncUI() {
    body.dataset.mode = st.mode; body.dataset.status = st.status;
    $$('#modes button').forEach(b => b.classList.toggle('on', b.dataset.mode === st.mode));
    $('#btn-play').setAttribute('aria-label', st.status === 'running' ? 'Pause' : 'Start');
    body.classList.toggle('breathing', cfg.breath && st.mode !== 'focus' && st.status === 'running');
    renderClock(true);
  }
  function start() {
    if (st.status === 'running') return;
    Sound.ensure();
    st.endAt = now() + st.rem; st.status = 'running';
    saveSt(); syncUI(); wake(true);
    if (cfg.chime) setTimeout(() => st.status === 'running' && Sound.scheduleChime(st.endAt - now()), 120);
  }
  function pause() {
    if (st.status !== 'running') return;
    st.rem = remaining(); st.status = 'paused';
    Sound.cancelChime(); saveSt(); syncUI(); wake(false);
  }
  function toggle() { haptic(); st.status === 'running' ? pause() : start(); }
  function leaveFocus() { if (st.mode === 'focus') st.grow = progress(); }
  function setMode(m) {
    leaveFocus();
    Sound.cancelChime();
    st.mode = m; st.status = 'idle'; st.dur = dur(m); st.rem = st.dur; st.half = false;
    body.classList.remove('final');
    saveSt(); syncUI(); wake(false);
  }
  function reset() {
    Sound.cancelChime();
    st.status = 'idle'; st.dur = dur(st.mode); st.rem = st.dur; st.half = false;
    body.classList.remove('final');
    saveSt(); syncUI(); wake(false); haptic(); toast('Reset');
  }
  function skip() {
    haptic();
    const nm = nextMode(false);
    setMode(nm); toast(`Skipped to ${LABEL[nm].toLowerCase()}`);
    if (nm === 'focus' && cfg.shuffle) setTimeout(() => shuffleScene(), 900);
  }
  function nextMode(counted) {
    if (st.mode !== 'focus') return 'focus';
    const c = st.cycle + (counted ? 0 : 1);
    return c % cfg.longEvery === 0 ? 'long' : 'short';
  }
  function adjust(delta) {
    const nd = st.dur + delta * MIN;
    if (nd < MIN || nd > 180 * MIN) return;
    if (st.status === 'running') {
      if (st.endAt + delta * MIN - now() < 5000) return;
      st.endAt += delta * MIN; st.dur = nd;
      if (cfg.chime) Sound.scheduleChime(st.endAt - now());
    } else {
      if (st.rem + delta * MIN < 5000) return;
      st.rem += delta * MIN; st.dur = nd;
    }
    haptic(); saveSt(); renderClock();
    const mins = Math.round(st.dur / MIN);
    if (st.mode === 'focus' && mins === 42) toast("42 minutes. Don't panic.", 3000);
    else toast(`${delta > 0 ? '+1' : '−1'} min, ${mins} total`);
  }
  function switchMode(dir) {
    if (st.status === 'running') { toast('Pause first to switch'); return; }
    const i = MODES.indexOf(st.mode);
    setMode(MODES[(i + dir + 3) % 3]); haptic(); toast(LABEL[st.mode]);
  }
  function complete(late) {
    const was = st.mode;
    if (was === 'focus') {
      log.push({ t: now(), m: Math.round(st.dur / MIN) });
      if (log.length > 2000) log = log.slice(-2000);
      store.set('lofi.log', log);
      st.cycle++; st.grow = 1;
    }
    const nm = nextMode(true);
    const rang = Sound.chimeRang();
    st.mode = nm; st.status = 'idle'; st.dur = dur(nm); st.rem = st.dur; st.half = false;
    body.classList.remove('final');
    if (cfg.chime && !rang && !late) Sound.chimeNow();
    celebrate(was, late);
    if (nm === 'focus' && cfg.shuffle) shuffleScene(true);
    const auto = !late && (was === 'focus' ? cfg.autoBreak : cfg.autoFocus);
    saveSt(); syncUI();
    if (auto) start(); else wake(false);
  }
  function celebrate(was, late) {
    body.classList.add('done'); setTimeout(() => body.classList.remove('done'), 1700);
    if (was === 'focus') {
      const n = todayLog().length;
      renderBeans(true);
      const top = H * (W > H ? 1 : 0.54);
      Scenes.FX.star(W, top);
      if (n % 4 === 0) { setTimeout(() => Scenes.FX.star(W, top), 500); setTimeout(() => Scenes.FX.star(W, top), 1100); toast(`${n} sessions today. Make a wish.`, 3500); }
      else toast(late ? 'Focus session finished while you were away' : n === 1 ? 'First one done. Nice.' : `Done. That's ${n} today.`, 3000);
    } else {
      toast(late ? 'Your break ended while you were away' : 'Break is over. Ready when you are.', 3000);
    }
  }
  function check() {
    if (st.status !== 'running') return;
    const r = st.endAt - now();
    if (r <= 0) { complete(-r > 8000); return; }
    const p = progress();
    if (st.mode === 'focus' && !st.half && p >= 0.5 && st.dur >= 4 * MIN) { st.half = true; saveSt(); toast('Halfway there'); }
    body.classList.toggle('final', r <= 60000);
  }

  /* ---------- gestures ---------- */
  const holdEl = $('#hold');
  let G = null, lastTouch = now(), uiT;
  const blocked = el => el.closest('button, input, .sheet, #dock, #scrim, .no-gesture, label');
  function showUI() { body.classList.add('ui'); clearTimeout(uiT); uiT = setTimeout(() => body.classList.remove('ui'), 4000); }
  addEventListener('pointerdown', e => {
    if (Sound.state() !== 'running') wakeAudio(false);
    if (st.status === 'running' && keepVid.paused) wake(true);
    lastTouch = now();
    const wasDim = body.classList.contains('dim');
    body.classList.remove('dim');
    if (blocked(e.target)) return;
    if (document.activeElement === $('#intention')) { $('#intention').blur(); return; }
    G = { x: e.clientX, y: e.clientY, t: performance.now(), swallow: wasDim };
  }, { passive: true });
  addEventListener('pointercancel', () => { G = null; });
  addEventListener('pointerup', e => {
    if (!G) return;
    const g = G; G = null;
    if (g.swallow) { showUI(); return; }
    const dx = e.clientX - g.x, dy = e.clientY - g.y, dist = Math.hypot(dx, dy), dt = performance.now() - g.t;
    if (dist < 14 && dt < 450) return tap(e.clientX, e.clientY);
    if (dt > 900) return;
    if (Math.abs(dy) > Math.abs(dx) && Math.abs(dy) > 40) adjust(dy < 0 ? 1 : -1);
    else if (Math.abs(dx) > 50) switchMode(dx < 0 ? 1 : -1);
  });
  // mouse and keyboard, for laptops
  addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    lastTouch = now(); body.classList.remove('dim'); showUI();
  }, { passive: true });
  document.addEventListener('mousedown', e => { if (e.target.closest('button')) e.preventDefault(); });
  let rArm = 0;
  addEventListener('keydown', e => {
    if (e.target.closest && e.target.closest('input')) return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    lastTouch = now(); body.classList.remove('dim');
    if (e.key === 'Escape') { close(); return; }
    if (openSheet) return;
    const k = e.key.toLowerCase();
    if (e.code === 'Space') { e.preventDefault(); showUI(); toggle(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); adjust(1); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); adjust(-1); }
    else if (e.key === 'ArrowLeft') switchMode(-1);
    else if (e.key === 'ArrowRight') switchMode(1);
    else if (k === 'r') { if (now() - rArm < 2000) { rArm = 0; reset(); } else { rArm = now(); toast('Press R again to reset'); } }
    else if (k === 'f') { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen?.().catch(() => {}); }
    else if (k === 's') open('scenes');
    else if (k === 'm') open('sounds');
  });
  const taps = {};
  function tap(x, y) {
    showUI();
    const hit = scene.hit && scene.hit(x, y, env);
    if (hit) return easter(hit, x, y);
    if (scene.tapFx) scene.tapFx(x, y, env); else Scenes.FX.twinkle(x, y);
  }
  function easter(kind, x, y) {
    haptic();
    const t = now(), rec = (taps[kind] = taps[kind] && t - taps[kind].t < 1600 ? { n: taps[kind].n + 1, t } : { n: 1, t });
    if (scene.poke) {
      const msg = scene.poke(kind, x, y, rec.n, env);
      if (msg !== undefined) { if (msg) toast(msg); if (rec.n >= 5) rec.n = 0; return; }
    }
    if (kind === 'cat') {
      scene.flick = 0.6; Scenes.FX.hearts(x, y - 20, 1);
      if (rec.n === 5) { scene.purr = 3; Scenes.FX.hearts(x, y - 30, 9); toast('prrrrrrr', 2500); rec.n = 0; }
    } else if (kind === 'pot') {
      const [ax, ay] = scene.anchor('pot');
      Scenes.FX.drops(ax, ay, scene.sill - scene.s * 0.8); scene.wiggle = 1;
      if (rec.n === 3) { toast('Watered. It says thanks.'); rec.n = 0; }
    } else if (kind === 'sky') {
      Scenes.FX.star(W, H * (W > H ? 1 : 0.54));
      if (rec.n === 3) { toast('Make a wish'); rec.n = 0; }
    }
  }
  // tapping the beans 7 times flips on a VHS look
  $('#beans').addEventListener('click', () => {
    const t = now(), r = (taps.beans = taps.beans && t - taps.beans.t < 1500 ? { n: taps.beans.n + 1, t } : { n: 1, t });
    if (r.n >= 7) { r.n = 0; body.classList.toggle('vhs'); store.set('lofi.vhs', body.classList.contains('vhs')); toast(body.classList.contains('vhs') ? 'Tracking adjusted' : 'Back to normal'); haptic(); }
  });
  if (store.get('lofi.vhs', false)) body.classList.add('vhs');

  $('#btn-play').addEventListener('click', toggle);
  // reset needs a short hold so it can't happen by accident
  const rb = $('#btn-reset');
  let rh = null;
  function endHold(fired) { clearTimeout(rh); rh = null; holdEl.classList.remove('on'); return fired; }
  rb.addEventListener('pointerdown', e => {
    const r = rb.getBoundingClientRect();
    holdEl.style.left = r.left + r.width / 2 + 'px'; holdEl.style.top = r.top + r.height / 2 + 'px';
    void holdEl.offsetWidth; holdEl.classList.add('on');
    rh = setTimeout(() => { rh = 'done'; holdEl.classList.remove('on'); reset(); }, 650);
  });
  const cancelReset = () => { if (rh && rh !== 'done') { endHold(); toast('Hold to reset'); } else endHold(); };
  rb.addEventListener('pointerup', cancelReset);
  rb.addEventListener('pointerleave', () => { if (rh && rh !== 'done') endHold(); });
  rb.addEventListener('pointercancel', () => endHold());
  rb.addEventListener('contextmenu', e => e.preventDefault());
  rb.addEventListener('click', e => { if (e.detail === 0) reset(); }); // keyboard
  $('#btn-skip').addEventListener('click', skip);
  $$('#modes button').forEach(b => b.addEventListener('click', () => {
    if (b.dataset.mode === st.mode) return;
    if (st.status === 'running') { toast('Pause first to switch'); return; }
    haptic(); setMode(b.dataset.mode);
  }));
  const intent = $('#intention');
  intent.value = store.get('lofi.intent', '');
  intent.addEventListener('input', () => store.set('lofi.intent', intent.value));
  intent.addEventListener('keydown', e => { if (e.key === 'Enter') intent.blur(); });

  /* ---------- shake ---------- */
  let lastShake = 0;
  function onMotion(e) {
    const a = e.acceleration || {};
    const m = Math.hypot(a.x || 0, a.y || 0, a.z || 0);
    if (m > 17 && now() - lastShake > 4000) { lastShake = now(); Scenes.FX.globe(W, H); haptic(); }
  }
  async function enableShake(on) {
    if (!on) { removeEventListener('devicemotion', onMotion); return true; }
    try {
      if (window.DeviceMotionEvent && DeviceMotionEvent.requestPermission) {
        const r = await DeviceMotionEvent.requestPermission();
        if (r !== 'granted') { toast('Motion access was declined'); return false; }
      }
      addEventListener('devicemotion', onMotion);
      toast('Shake your phone');
      return true;
    } catch (e) { toast('Shake is not available here'); return false; }
  }

  /* ---------- sheets ---------- */
  let openSheet = null;
  function open(id) {
    close();
    const el = $('#sheet-' + id); if (!el) return;
    if (id === 'stats') renderStats();
    if (id === 'sounds') renderSounds();
    if (id === 'settings') renderSettings();
    if (id === 'scenes') { renderPreviews(); renderSettings(); }
    el.classList.add('on'); body.classList.add('sheet-open'); openSheet = el; el.scrollTop = 0;
  }
  function close() {
    if (!openSheet) return;
    openSheet.classList.remove('on'); body.classList.remove('sheet-open');
    if (openSheet.id === 'sheet-help') store.set('lofi.helped', true);
    openSheet = null;
  }
  $$('#dock button').forEach(b => b.addEventListener('click', () => { haptic(); open(b.dataset.sheet); }));
  $$('.sheet .close').forEach(b => b.addEventListener('click', close));
  $('#scrim').addEventListener('click', close);

  // scenes
  const grid = $('.scene-grid');
  Scenes.list.forEach(m => {
    const c = document.createElement('button'); c.className = 'scene-card'; c.dataset.id = m.id;
    c.innerHTML = `<canvas width="320" height="240"></canvas><b>${m.name}</b><small>${m.blurb}</small>`;
    c.addEventListener('click', () => { haptic(); setScene(m.id, true); });
    grid.appendChild(c);
  });
  let previewed = false;
  function renderPreviews() {
    $$('.scene-card').forEach(c => c.classList.toggle('on', c.dataset.id === cfg.scene));
    if (previewed) return; previewed = true;
    $$('.scene-card').forEach(c => {
      const m = Scenes.list.find(s => s.id === c.dataset.id);
      const cv = c.querySelector('canvas'), x = cv.getContext('2d');
      x.setTransform(2, 0, 0, 2, 0, 0);
      const inst = m.make(); inst.setup(160, 120, 2);
      inst.draw(x, Object.assign({}, env, { w: 160, h: 120, t: 3, dt: 0, p: 0.62, bp: 0, grow: 0.7, mode: 'focus', status: 'running' }));
    });
  }

  // sounds
  function renderSounds() {
    const list = $('.sound-list');
    if (!list.children.length) {
      Sound.LIST.forEach(s => {
        const row = document.createElement('div'); row.className = 'sound'; row.dataset.id = s.id;
        row.innerHTML = `<span class="name">${s.name}</span><small>${s.note}</small><button class="switch" role="switch" aria-label="${s.name}"></button><input type="range" min="0" max="1" step="0.01" aria-label="${s.name} volume">`;
        const sw = row.querySelector('.switch'), rg = row.querySelector('input');
        rg.value = Sound.vol[s.id];
        sw.addEventListener('click', () => { haptic(); Sound.isOn(s.id) ? Sound.stop(s.id) : Sound.start(s.id); renderSounds(); });
        rg.addEventListener('input', () => Sound.setVol(s.id, +rg.value));
        list.appendChild(row);
      });
    }
    $$('.sound').forEach(r => { const on = Sound.isOn(r.dataset.id); r.classList.toggle('playing', on); r.querySelector('.switch').setAttribute('aria-checked', on); });
  }
  $('#stop-all').addEventListener('click', () => { Sound.stopAll(); setTimeout(renderSounds, 50); });

  // settings
  function renderSettings() {
    $$('#sheet-settings .switch, #sheet-scenes .switch').forEach(s => s.setAttribute('aria-checked', !!cfg[s.dataset.key]));
    $$('.stepper').forEach(s => (s.querySelector('input').value = cfg[s.dataset.key]));
  }
  $$('#sheet-settings .switch, #sheet-scenes .switch').forEach(s => s.addEventListener('click', async () => {
    const k = s.dataset.key; let v = !cfg[k];
    if (k === 'shake') v = (await enableShake(v)) && v;
    cfg[k] = v; saveCfg(); haptic(); renderSettings();
    if (k === 'keepAwake') wake(v && st.status === 'running');
    if (k === 'breath') syncUI();
    if (k === 'chime') v && st.status === 'running' ? Sound.scheduleChime(st.endAt - now()) : Sound.cancelChime();
  }));
  $$('.stepper').forEach(s => {
    const k = s.dataset.key, min = +s.dataset.min, max = +s.dataset.max, inp = s.querySelector('input');
    const setV = v => {
      v = Math.max(min, Math.min(max, Math.round(v) || min));
      cfg[k] = v; saveCfg(); inp.value = v;
      if (k === st.mode && st.status === 'idle') { st.dur = dur(k); st.rem = st.dur; saveSt(); renderClock(true); }
      if (k === 'focus' && v === 42) toast("42 minutes. Don't panic.", 3000);
    };
    const [minus, plus] = s.querySelectorAll('button');
    const step = k === 'longEvery' || k === 'short' ? 1 : 5;
    minus.addEventListener('click', () => { haptic(); setV(cfg[k] - step); });
    plus.addEventListener('click', () => { haptic(); setV(cfg[k] + step); });
    inp.addEventListener('change', () => setV(+inp.value));
  });
  function applyFont() {
    body.dataset.font = cfg.font;
    $$('.fonts button').forEach(b => b.setAttribute('aria-pressed', b.dataset.font === cfg.font));
    shown = ''; requestAnimationFrame(() => renderClock(true));
  }
  $$('.fonts button').forEach(b => b.addEventListener('click', () => { haptic(); cfg.font = b.dataset.font; saveCfg(); applyFont(); }));
  $('#show-help').addEventListener('click', () => open('help'));
  $('#clear-stats').addEventListener('click', () => {
    if (!confirm('Clear every logged session? This cannot be undone.')) return;
    log = []; store.set('lofi.log', log); renderBeans(); toast('Stats cleared');
  });

  // stats
  function renderStats() {
    const today = todayLog();
    const tmin = today.reduce((a, x) => a + x.m, 0);
    const days = new Set(log.map(x => dayKey(x.t)));
    let streak = 0; const d = new Date();
    if (!days.has(dayKey(d))) d.setDate(d.getDate() - 1);
    while (days.has(dayKey(d))) { streak++; d.setDate(d.getDate() - 1); }
    const total = log.reduce((a, x) => a + x.m, 0);
    const fmtM = m => (m >= 60 ? `${(m / 60).toFixed(m % 60 ? 1 : 0)}h` : `${m}m`);
    $('.stat-tiles').innerHTML =
      `<div class="tile"><b>${today.length}</b><span>${today.length === 1 ? 'session' : 'sessions'} today</span></div>` +
      `<div class="tile"><b>${fmtM(tmin)}</b><span>focused today</span></div>` +
      `<div class="tile"><b>${streak}</b><span>day streak</span></div>`;
    const week = [];
    for (let i = 6; i >= 0; i--) {
      const dd = new Date(); dd.setDate(dd.getDate() - i);
      const k = dayKey(dd), m = log.filter(x => dayKey(x.t) === k).reduce((a, x) => a + x.m, 0);
      week.push({ m, label: dd.toLocaleDateString(undefined, { weekday: 'narrow' }), today: i === 0 });
    }
    const max = Math.max(60, ...week.map(x => x.m));
    $('.week').innerHTML = week.map((x, i) => `<div class="day${x.today ? ' today' : ''}"><em>${x.m ? fmtM(x.m) : ''}</em><i style="height:${Math.max(2, (x.m / max) * 82)}%;animation-delay:${i * 40}ms"></i><span>${x.label}</span></div>`).join('');
    $('#stat-note').textContent = log.length ? `${fmtM(total)} of focus logged since ${new Date(log[0].t).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}.` : 'Finish a focus session and it shows up here.';
  }

  /* ---------- render loop ---------- */
  const env = { t: 0, dt: 0, p: 0, bp: 0, grow: st.grow, mode: st.mode, status: st.status, december: new Date().getMonth() === 11, moon: Scenes.moonPhase(), durMin: 25, w: 0, h: 0 };
  let last = performance.now(), acc = 0;
  function frame(ts) {
    requestAnimationFrame(frame);
    const dt = (ts - last) / 1000; last = ts;
    acc += dt;
    const dim = body.classList.contains('dim');
    if (acc < (dim ? 1 / 12 : 1 / 32)) return;
    const fdt = acc; acc = 0;
    check();
    renderClock();
    const p = progress();
    $('#bar i').style.width = (p * 100).toFixed(2) + '%';
    const k = Math.min(1, fdt * 2.5);
    const tf = st.mode === 'focus' ? p : 1, tb = st.mode === 'focus' ? 0 : p;
    env.p += (tf - env.p) * k; env.bp += (tb - env.bp) * k;
    env.grow += ((st.mode === 'focus' ? p : st.grow) - env.grow) * k;
    if (st.mode !== 'focus' && st.status === 'idle' && env.p < 0.999) env.p = 1;
    env.t += fdt; env.dt = fdt; env.mode = st.mode; env.status = st.status;
    env.durMin = Math.round(st.dur / MIN); env.w = W; env.h = H;
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    scene.draw(ctx, env);
    if (st.mode === 'focus' && st.status === 'running' && scene.dark && scene.dark(env) && Math.random() < fdt / 80) Scenes.FX.star(W, H * (W > H ? 0.7 : 0.4));
    Scenes.FX.draw(ctx, fdt);
    if (fade > 0 && snap) {
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = Math.min(1, fade);
      ctx.drawImage(snap, 0, 0, cvs.width, cvs.height); ctx.globalAlpha = 1;
      fade -= fdt * 1.1;
    }
    // landscape desk clock dims after 10s of no touches
    if (W > H && st.status === 'running' && now() - lastTouch > 10000 && !openSheet) body.classList.add('dim');
  }

  /* ---------- grain texture ---------- */
  (function grain() {
    const c = document.createElement('canvas'); c.width = c.height = 160;
    const x = c.getContext('2d'), d = x.createImageData(160, 160);
    for (let i = 0; i < d.data.length; i += 4) { const v = Math.random() * 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; }
    x.putImageData(d, 0, 0);
    $('#grain').style.backgroundImage = `url(${c.toDataURL()})`;
  })();

  /* ---------- boot ---------- */
  addEventListener('resize', () => { resize(); renderClock(true); });
  function onReturn() {
    if (document.hidden) return;
    check();
    if (st.status === 'running') wake(true);
    wakeAudio(true);
  }
  document.addEventListener('visibilitychange', onReturn);
  addEventListener('pageshow', onReturn);
  addEventListener('focus', onReturn);
  resize();
  setScene(cfg.scene, true);
  fade = 0;
  applyFont(); renderSettings();
  if (st.status === 'running' && st.endAt - now() <= 0) complete(true);
  if (st.status !== 'running' && st.status !== 'paused') { st.dur = dur(st.mode); st.rem = st.dur; }
  if (cfg.shuffle && st.mode === 'focus' && st.status === 'idle') { shuffleScene(true); fade = 0; }
  env.p = st.mode === 'focus' ? progress() : 1; env.bp = st.mode === 'focus' ? 0 : progress(); env.grow = st.mode === 'focus' ? progress() : st.grow;
  syncUI(); renderBeans();
  if (st.status === 'running') wake(true);
  requestAnimationFrame(frame);
  if (!store.get('lofi.helped', false)) setTimeout(() => open('help'), 700);
  const ph = env.moon;
  if (Math.abs(ph - 0.5) < 0.034 && store.get('lofi.moonToast') !== dayKey(now())) { store.set('lofi.moonToast', dayKey(now())); setTimeout(() => toast('Full moon tonight'), 1500); }
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});

  window.__lofi = { st, cfg, setScene, complete, start, pause, env, open, close };
})();
