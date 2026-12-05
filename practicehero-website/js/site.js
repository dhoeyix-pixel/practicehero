/* Practice Hero website: inks the site's plates with the app's own brush, runs the real panel's window and the live star
   field behind the page, and drives the Speed Ladder demo from the panel states captured from the real 10.2.1 app (the
   <template id="st-..."> elements). */
{
  'use strict';
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const NS = 'http://www.w3.org/2000/svg';
  const SITE = window.PH_SITE || {}, RIFF = SITE.riff || { loop: 4.11, bars: [], rungs: {} };
  const RUNGS = [80, 85, 90, 95, 100], PASS = r => RIFF.rungs[r] || RIFF.loop / (r / 100);
  const pnow = () => performance.now() / 1000;
  const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- 1. the brush on the site's own plates and keys (the panel inks itself through PHInk.scan) */
  const inkRO = 'ResizeObserver' in window ? new ResizeObserver(es => es.forEach(e => inkDraw(e.target))) : null;
  function inkDraw(el) {
    const s = el._ikSvg; if (!s || !window.PHInk || !PHInk._test) return;
    const W = el.offsetWidth, H = el.offsetHeight; if (!W || !H) return;
    const key = W + 'x' + H; if (el._ikKey === key) return; el._ikKey = key;
    s.setAttribute('viewBox', `0 0 ${W} ${H}`);
    const [fill, ink] = PHInk._test.paths(el.dataset.ik, +el.dataset.ink, W, H, '0,0,0,0', null);
    s.firstChild.setAttribute('d', fill); s.lastChild.setAttribute('d', ink);
  }
  function inkSite() {
    if (!window.PHInk || !PHInk._test) return;
    for (const el of $$('[data-ik]')) {
      if (el._ikSvg) continue;
      const s = document.createElementNS(NS, 'svg');
      s.setAttribute('class', 'ink'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('preserveAspectRatio', 'none');
      const fl = document.createElementNS(NS, 'path'); fl.setAttribute('class', 'fl'); fl.setAttribute('fill-rule', 'evenodd');
      s.append(fl, document.createElementNS(NS, 'path'));
      el.insertBefore(s, el.firstChild); el._ikSvg = s;
      if (inkRO) inkRO.observe(el);
      inkDraw(el);
    }
  }
  try { inkSite(); } catch (e) { console.warn('[site] ink:', e); }

  /* ---------- 2. the panel: inked from its own seeds, its window flying */
  const ph = $('#ph'), dock = $('#dock'), toastEl = $('#toast');
  if (ph && window.PHInk) {
    try { PHInk.setRoots(() => [ph]); PHInk.scan(); new MutationObserver(() => PHInk.scheduleScan()).observe(ph, { childList: true, subtree: true }); }
    catch (e) { console.warn('[site] panel ink:', e); }
  }
  const lockInputs = () => { if (ph) for (const i of $$('input:not([type="range"]), textarea', ph)) i.readOnly = true; };
  lockInputs();
  let sky = null, practicing = false, skyOn = true;
  const zoomNow = () => (dock && parseFloat(getComputedStyle(dock).zoom)) || 1;
  if (ph && window.PHSpace) {
    try { sky = PHSpace.create({ hd: ph.querySelector('.ph-hd'), practicing: () => practicing, zoom: zoomNow }); }
    catch (e) { console.warn('[site] window:', e); }
  }
  const skyDo = (fn, ...a) => { try { if (sky && sky[fn]) sky[fn](...a); } catch (e) { console.warn('[site] window ' + fn + ':', e); } };
  if ('IntersectionObserver' in window && dock) new IntersectionObserver(es => { skyOn = es[0].isIntersecting; }).observe(dock);
  setTimeout(() => skyDo('spawn', 'warp'), 1600);   // the hero ship crosses the window once, the moment you arrive

  /* the live star field behind the page (stars.js): the ladder demo below is its throttle */
  let field = null;
  try { field = window.PHStars ? PHStars.create($('#starfield')) : null; } catch (e) { console.warn('[site] stars:', e); }
  const fly = (m, lv) => { try { if (field) field.mode(m, lv); } catch (e) {} };
  const climb = () => idx / (RUNGS.length - 2);     // 0 at the first rung, 1 at the last rung before the target

  /* ---------- 3. telemetry: the loop, the rungs and the readouts beside the panel */
  const tele = $('#tele'), wave = $('#wave'), rungEls = $$('#rungs li');
  const tSpd = $('#teleSpd'), tRung = $('#teleRung'), tState = $('#teleState'), tRo = $('#teleRo');
  const bars = [];
  if (wave && RIFF.bars.length) {
    const head = $('#head', wave), n = RIFF.bars.length;
    RIFF.bars.forEach((v, i) => {
      const t = i / (n - 1), c = `rgb(${Math.round(30 + t * 225)},${Math.round(144 - t * 6)},${Math.round(255 - t * 194)})`;
      const b = document.createElement('i'); b.className = 'bar'; b.style.setProperty('--h', Math.max(10, v * 100).toFixed(1) + '%'); b.style.setProperty('--c', c);
      wave.insertBefore(b, head); bars.push(b);
    });
  }
  let lastLit = -1;
  function playhead(p) {
    if (!wave) return;
    wave.style.setProperty('--p', p.toFixed(4));
    const lit = Math.floor(p * bars.length);
    if (lit === lastLit) return;
    lastLit = lit; bars.forEach((b, i) => b.classList.toggle('p', i < lit));
  }

  /* ---------- 4. the Speed Ladder demo: the app's own states, swapped in on each lap */
  let state = 'idle', idx = 0, passT0 = 0, reachedPasses = 0, curTpl = 'st-idle', hdOn = false;
  function swapEl(old, src) { const n = src.cloneNode(true); old.replaceWith(n); return n; }
  function heads1(a, cls, ro) {
    // a module keeps its open or closed state: only its live/held/done class and its readout change
    const want = cls.split(/\s+/);
    for (const c of ['live', 'held', 'done']) a.classList.toggle(c, want.includes(c));
    const r = a.querySelector('.mod-hd .mod-ro'); if (r && ro != null) { r.textContent = ro; r.title = ro; }
  }
  function apply(id) {
    const t = document.getElementById(id); if (!t || !ph) return;
    curTpl = id;
    const f = t.content;
    for (const [sel, srcSel] of [['#ann', '#ann'], ['.ph-ft', '.ph-ft']]) { const old = $(sel, ph), src = f.querySelector(srcSel); if (old && src) swapEl(old, src); }
    const live = $('[data-mod="ladder"]', ph), lad = f.querySelector('[data-mod="ladder"]');
    if (live && lad) {
      if (live.dataset.open === lad.dataset.open) swapEl(live, lad);
      else { const ro = lad.querySelector('.mod-hd .mod-ro'); heads1(live, lad.className, ro && ro.textContent); }
    }
    let heads = {}; try { heads = JSON.parse(t.dataset.heads || '{}'); } catch (e) {}
    for (const m in heads) { const a = $(`[data-mod="${m}"]`, ph); if (a) heads1(a, heads[m][0], heads[m][1]); }
    const mods = $('.ph-mods', ph); if (mods && t.dataset.mods) mods.className = t.dataset.mods;
    syncHd(); syncSpeed(); lockInputs();
  }
  function syncSpeed() {
    // an open Playback Speed module follows the ladder, as the app's does ("LADDER DRIVING")
    const m = $('[data-mod="speed"]', ph); if (!m) return;
    const v = state === 'idle' ? 100 : RUNGS[idx], pos = Math.log2(v / 25) / 4;
    const num = $('.sp-dial .num', m); if (num) num.textContent = String(v);
    const tag = $('.sp-top .tag', m); if (tag) tag.hidden = state === 'idle';
    const r = $('input.rng', m); if (r) { r.value = String(Math.round(pos * 1000)); r.style.setProperty('--f', `calc(8px + (100% - 16px) * ${pos.toFixed(4)})`); }
    for (const b of $$('.chips button[data-v]', m)) b.setAttribute('aria-pressed', String(+b.dataset.v === v));
  }
  function syncHd() {
    const k = $('#hdKey', ph), lamp = $('#ann [data-sys="hd"]', ph);
    if (k) k.setAttribute('aria-pressed', String(hdOn));
    if (lamp) lamp.classList.toggle('on', hdOn);
  }
  function teleSet() {
    if (!tele) return;
    const r = RUNGS[idx];
    tele.classList.toggle('run', state === 'running'); tele.classList.toggle('held', state === 'held'); tele.classList.toggle('won', state === 'reached' || state === 'parked');
    rungEls.forEach((li, i) => { li.classList.toggle('done', state !== 'idle' && i < idx); li.classList.toggle('cur', (state === 'running' || state === 'held') && i === idx); });
    tSpd.textContent = String(state === 'idle' ? RUNGS[0] : r);
    tRung.textContent = `${state === 'idle' ? 1 : idx + 1} of ${RUNGS.length}`;
    tState.textContent = { idle: 'Ready', running: `Lap 1 of 1 at ${r}%`, held: `Holding ${r}%`, reached: 'Target reached', parked: 'Target reached' }[state];
    tRo.textContent = { idle: '80→100%', running: `${r}→100%`, held: `HELD ${r}%`, reached: 'REACHED 100%', parked: 'REACHED 100%' }[state];
  }

  /* the riff: one file per rung, each three passes of the loop, stretched with the key kept; the middle pass loops */
  let actx = null, master = null, soundOn = false, buffers = {}, loading = null, cur = null, pending = null;
  function ensureCtx() {
    if (actx) return actx;
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
    try { actx = new AC(); master = actx.createGain(); master.gain.value = .9; master.connect(actx.destination); } catch (e) { actx = null; }
    return actx;
  }
  function loadAll() {
    if (loading || !actx) return loading || Promise.resolve();
    loading = Promise.all(RUNGS.map(r => fetch(`audio/ladder-${r}.mp3`).then(x => { if (!x.ok) throw new Error('HTTP ' + x.status); return x.arrayBuffer(); })
      .then(b => new Promise((res, rej) => actx.decodeAudioData(b, res, rej))).then(buf => { buffers[r] = buf; })))
      .catch(e => { console.warn('[site] riff:', e); say('The demo sound didn’t load. The ladder still runs without it.'); });
    return loading;
  }
  const audioAt = tPerf => actx.currentTime + Math.max(0, tPerf - pnow());
  function startSrc(r, tPerf, into) {
    if (!actx || !buffers[r]) return null;
    const L = PASS(r), s = actx.createBufferSource(), g = actx.createGain();
    s.buffer = buffers[r]; s.loop = true; s.loopStart = L; s.loopEnd = 2 * L;
    s.connect(g); g.connect(master);
    s.start(audioAt(tPerf), L + ((into % L) + L) % L);
    return { s, g, r };
  }
  function stopSrc(x, tPerf) { if (!x) return; try { x.s.stop(tPerf ? audioAt(tPerf) + .03 : 0); } catch (e) {} }
  function stopAudio() { stopSrc(cur); cur = null; if (pending) { stopSrc(pending.next); pending = null; } }
  function soundNow() { if (!soundOn || !actx || cur) return; if (state === 'running' || state === 'held' || state === 'reached') cur = startSrc(RUNGS[idx], pnow(), pnow() - passT0); }
  function scheduleSwitch(r, T) {
    if (!cur || pending) return;
    const next = startSrc(r, T, 0); if (!next) return;
    cur.g.gain.setValueAtTime(0, audioAt(T));
    pending = { next, T };
  }
  function cancelSwitch() {
    if (!pending) return;
    stopSrc(pending.next); pending = null;
    if (cur) { cur.g.gain.cancelScheduledValues(0); cur.g.gain.setValueAtTime(1, actx.currentTime); }
  }
  function commitSwitch(T) { if (!pending) return; stopSrc(cur, T); cur = pending.next; pending = null; }

  function start() {
    ensureCtx(); if (actx && actx.state !== 'running') actx.resume().catch(() => {});
    stopAudio(); if (dock) dock.classList.remove('fresh');
    state = 'running'; idx = 0; passT0 = pnow(); practicing = true;
    apply('st-run-80'); skyDo('throttle', 0); fly('run', 0); teleSet();
    if (soundOn) loadAll().then(soundNow);
  }
  function held(r) {
    // the app's held state, made from the running rung exactly as the app changes it
    const a = $('[data-mod="ladder"]', ph); if (!a) return;
    const q = s => $(s, a);
    a.classList.add('held');
    const ro = q('.mod-hd .mod-ro'); if (ro) { ro.textContent = `HELD ${r}%`; ro.title = ro.textContent; }
    if (a.dataset.open !== 'true') return;
    const ld = q('#ldIn'); if (ld) ld.dataset.run = 'held';
    const hero = q('#ldHero'); if (hero) hero.classList.remove('bump', 'burst');
    const pips = q('.pips'); if (pips) pips.hidden = true;
    const flag = q('.ld-flag'); if (flag) { flag.className = 'ld-flag held'; flag.hidden = false; flag.dataset.run = 'held'; flag.innerHTML = '<svg viewBox="0 0 10 10" aria-hidden="true"><path d="M2 1.5h2.2v7H2zM5.8 1.5H8v7H5.8z"></path></svg>HELD'; }
    const lt = q('.ld-laptxt'); if (lt) lt.textContent = '';
    const nx = q('.ld-next'); if (nx) nx.textContent = `Drilling ${r}%. Resume starts this rung over.`;
    const act = q('#ldAct'); if (act) {
      act.dataset.run = 'held';
      const b = $('[data-ld="hold"]', act);
      if (b) { b.className = 'btn prim'; b.dataset.ld = 'resume'; b.innerHTML = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M3 1.6v8.8L10.2 6z" fill="currentColor"></path></svg>RESUME'; }
    }
  }
  function hold() {
    if (state !== 'running') return;
    cancelSwitch(); state = 'held'; apply(`st-run-${RUNGS[idx]}`); held(RUNGS[idx]);
    const lamp = $('#ann [data-sys="ladder"]', ph); if (lamp) { lamp.classList.remove('on'); lamp.classList.add('hold'); }
    fly('held'); teleSet();
  }
  function resume() {
    if (state !== 'held') return;
    state = 'running'; passT0 = pnow();   // the app: Resume starts this rung over
    apply(`st-run-${RUNGS[idx]}`); stopAudio(); soundNow(); fly('run', climb()); teleSet();
  }
  function stop() {
    state = 'idle'; idx = 0; practicing = false; stopAudio();
    apply('st-idle'); skyDo('throttle', 0); fly('idle'); teleSet(); playhead(0);
  }
  function reached() {
    idx = RUNGS.length - 1; state = 'reached'; reachedPasses = 0;
    apply('st-end-reached'); skyDo('jump'); skyDo('throttle', 0); teleSet();
    try { if (field) field.jump(); } catch (e) {}
    fly('reached');
  }
  function demoTick() {
    if (state === 'idle' || state === 'parked') return;
    const now = pnow();
    let L = PASS(RUNGS[idx]);
    if (state === 'running' && soundOn && cur && !pending && passT0 + L - now < .3) scheduleSwitch(RUNGS[idx + 1], passT0 + L);
    let guard = 0;
    while (now >= passT0 + L && guard++ < 50) {
      const T = passT0 + L; passT0 = T;
      if (state === 'running') {
        commitSwitch(T);
        if (idx < RUNGS.length - 2) { idx++; apply(`st-run-${RUNGS[idx]}`); skyDo('throttle', idx / (RUNGS.length - 1)); fly('run', climb()); teleSet(); }
        else { reached(); }
      } else if (state === 'reached' && ++reachedPasses >= 3) {
        state = 'parked'; practicing = false; fly('idle');
        if (cur && actx) cur.g.gain.setTargetAtTime(0, actx.currentTime, .15);
        setTimeout(() => { if (state === 'parked') stopAudio(); }, 900);
        teleSet(); playhead(1); return;
      }
      L = PASS(RUNGS[idx]);
    }
    playhead(Math.min(1, (now - passT0) / L));
  }

  /* ---------- 5. the panel's keys */
  let toastT = 0;
  function say(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg; toastEl.hidden = false;
    clearTimeout(toastT); toastT = setTimeout(() => { toastEl.hidden = true; }, 3600);
  }
  function setOpen(a, open) {
    const hd = $(':scope > .mod-hd', a), bd = $('.mod-bd', a);
    a.dataset.open = String(open);
    if (hd) hd.setAttribute('aria-expanded', String(open));
    if (bd) { if (open) bd.removeAttribute('inert'); else bd.setAttribute('inert', ''); }
  }
  function toggleMod(a) {
    if (!a) return;
    if (a.dataset.open === 'true') {
      a.classList.add('holo-out');
      setTimeout(() => { a.classList.remove('holo-out'); setOpen(a, false); }, reduce() ? 0 : 230);
    } else {
      setOpen(a, true);
      if (a.dataset.mod === 'ladder') { apply(curTpl); if (state === 'held') held(RUNGS[idx]); }   // catch the ladder up with the demo while it was folded
      if (a.dataset.mod === 'speed') syncSpeed();
      const b = $(`[data-mod="${a.dataset.mod}"]`, ph);
      if (b && !reduce()) { b.classList.add('holo-in'); setTimeout(() => b.classList.remove('holo-in'), 700); }
    }
  }
  function toggleHd() {
    if (state !== 'idle') { say('Stop the loop before changing HD Slow Mode.'); return; }
    hdOn = !hdOn; syncHd();
    const ping = $('#hdPing', ph);
    if (ping && hdOn) { ping.classList.remove('go'); void ping.offsetWidth; ping.classList.add('go'); }
  }
  if (ph) ph.addEventListener('click', e => {
    const b = e.target.closest('button, [role="tab"], input, textarea, output, .lp-wave');
    if (!b || !ph.contains(b)) return;
    const ld = b.dataset.ld;
    if (ld === 'start' || ld === 'again') return start();
    if (ld === 'hold') return hold();
    if (ld === 'resume') return resume();
    if (ld === 'stop') return stop();
    if (b.classList.contains('mod-hd')) return toggleMod(b.closest('article.mod'));
    if (b.id === 'hdKey') return toggleHd();
    if (b.closest('#ldIn')) return say('In this demo the ladder climbs from 80% to 100%, 5% at a time. In the app you set every rung.');
    if (b.closest('.ph-crest, .ph-plan')) return;
    say('This copy of the panel runs the Speed Ladder demo. Every other control works in the real app.');
  });

  /* ---------- 6. sound, the video spot, and the frame loop */
  const snd = $('#snd'), sndTxt = $('#sndTxt');
  if (snd) snd.addEventListener('click', () => {
    soundOn = !soundOn;
    snd.setAttribute('aria-pressed', String(soundOn)); sndTxt.textContent = soundOn ? 'Sound on' : 'Sound off';
    if (!soundOn) { stopAudio(); return; }
    if (!ensureCtx()) { soundOn = false; snd.setAttribute('aria-pressed', 'false'); sndTxt.textContent = 'Sound off'; say('This browser can’t play the demo sound.'); return; }
    if (actx.state !== 'running') actx.resume().catch(() => {});
    loadAll().then(soundNow);
    if (state === 'idle') say('Sound is on. Press START LADDER on the panel.');
  });
  function quietDemo() {
    // the video brings its own sound, so the demo riff steps aside
    if (!soundOn) return;
    soundOn = false; stopAudio();
    if (snd) { snd.setAttribute('aria-pressed', 'false'); sndTxt.textContent = 'Sound off'; }
  }
  const vid = $('#video');
  if (vid) {
    const id = (vid.dataset.yt || '').trim(), TITLE = 'Practice Hero: YouTube Music Looper & Speed Trainer';
    vid.addEventListener('click', () => {
      if ($('iframe, video', vid)) return;
      if (SITE.mock && SITE.video) {
        // the preview can't hold a YouTube player, so it plays its own copy of the video in the same box
        const v = document.createElement('video');
        v.src = SITE.video; v.controls = true; v.playsInline = true; v.preload = 'auto'; v.setAttribute('aria-label', TITLE);
        vid.append(v); quietDemo();
        const p = v.play(); if (p && p.catch) p.catch(() => {});
        return;
      }
      if (!id) { const t = $('.screen-t span', vid); if (t) t.textContent = 'Video on its way'; return; }
      // the real site: the YouTube player loads only when the visitor presses play, and plays right in the box
      const f = document.createElement('iframe');
      f.src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?autoplay=1&rel=0&playsinline=1`;
      f.title = TITLE; f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
      vid.append(f); quietDemo();
    });
  }
  function frame(now) {
    requestAnimationFrame(frame);
    demoTick();
    if (field && !document.hidden) { try { field.tick(now); } catch (e) {} }
    if (sky && skyOn && !document.hidden) { try { sky.tick(now); } catch (e) {} }
  }
  teleSet();
  requestAnimationFrame(frame);
}
