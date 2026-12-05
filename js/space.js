// Practice Hero — the window (redesign, Phase 3)
//
// Generated from the approved mockup (practice-hero-redesign.html, v112) by the Phase 3 port: the Space module
// ("the window: the ship in flight", L4800–5373) and the suns, wormhole, black hole and supernova (L8392–8731), line for
// line. The only changes are the handoff's: it draws on the canopy the app hands it, live() is always true, S.zoom is
// the Panel size (host.zoom), "practicing" is host.practicing(), Rowan's art loads from the package through art.js, the
// mockup's test bar (its Star caption and keys row) is left out, and (Dylan, Oct 19) every sun passes behind the
// planets, holes, ships and comets whatever its size. Re-generate rather than hand-edit the ported parts.
(function () {
  'use strict';
  if (globalThis.PHSpace) return;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- the window: the ship in flight ----------
     A canvas behind the viewport glass. Three layers of stars drift past at different
     speeds, a little faster while you're practicing. The Speed Ladder is the throttle: each rung it climbs opens
     it a notch and holds it there, and reaching the target jumps the ship to light speed and out somewhere new.
     Every so often something else slides by, each kind on its own countdown, so now and then two or three cross
     together: shooting stars are the common ones, then ships and planets (ships either way, nose first, anywhere in
     the sky), a freighter, a comet or the hero ship jumping to hyperspace a few times an hour, and a nebula, a galaxy
     and a black hole, each 40 to 60 minutes after the last of its kind left, now and then two of them together. Every 27 minutes there's a short meteor shower. It draws about 30 frames a second,
     stops when the panel is hidden, and holds still for anyone who has turned motion off. */
  function create(host) {
    let hd = host.hd; const cv = document.createElement('canvas');
    cv.className = 'space'; cv.setAttribute('aria-hidden', 'true'); hd.insertBefore(cv, hd.firstChild);
    const g = cv.getContext('2d');
    // each kind's wait in seconds (Dylan, Nov 4: 75 s, 6, 9, 18, 16 and 6 min); the timing rules are at TIMERS below.
    // Each kind has its own lane (SLOT): different kinds cross the window together whenever their turns line up, and
    // two in the same lane never do; the nebula, galaxy and black hole each have their own (Dylan, Dec 2), so now and then
    // two of them cross paths when their turns line up
    const RATES = { meteor: 75, fighter: 360, freighter: 540, comet: 1080, warp: 960, planet: 360 };
    const SLOT = { meteor: ['meteor'], nebula: ['nebula'], galaxy: ['galaxy'], comet: ['comet'], fighter: ['fighter'], warp: ['warp'], freighter: ['freighter'], shower: ['shower'], planet: ['planet'], far: ['planet'], near: ['planet'] }, SHIPS = ['fighter', 'warp', 'freighter'];
    // far, middle and near stars: count, drift speed (px/s at cruise) and how much it varies, radius and brightness ranges. Depth (Dylan, Oct 13): the nearer a thing is, the bigger it looks and the faster it slides by. Everything that sits still out there moves at the speed a planet of its size would: a thing that looks px wide is as close as NEAR(px) says (0 the farthest, 1 right against the glass), slides by at DRIFT(c) px/s and is GROW(c) times its size at c = 0, so whatever its size it crosses about a fifth of its own width a second at cruise. The stars are the farthest thing out there (only a galaxy is farther, and a nebula sits among the far stars), and none of them ever crosses in front of anything else. Ships, the comet and shooting stars fly under their own power.
    const LAYERS = [{ n: 34, v: 1.4, j: .15, r: [.3, .7], a: [.2, .5] }, { n: 18, v: 2.8, j: .15, r: [.5, .9], a: [.38, .75] }, { n: 8, v: 5.6, j: .15, r: [.75, 1.25], a: [.6, .95] }], DRIFT = c => 1.4 + 10 * c * c, GROW = c => Math.pow(36 / 5, c / .7), NEAR = px => Math.max(0, .7 * Math.log(px / 5) / Math.log(36 / 5));
    // the throttle: every rung multiplies the speed by the same step, so each one feels faster than the last, up to
    // TOP times cruise on the top rung; light speed is LIGHT times cruise. The jump's beats are in seconds from the
    // moment the target is reached.
    const TOP = 24, LIGHT = 220, JT = { charge: .8, jump: 1.25, out: 3.9, end: 4.6 };
    const R = (a, b) => a + Math.random() * (b - a), pick = a => a[(Math.random() * a.length) | 0];
    // TIMERS (Dylan, Nov 27): every kind is on a real countdown, not a roll of the dice. It waits its RATES time give or
    // take a quarter (WOBBLE), or the range WAIT gives it (Dylan, Dec 2): the big slow things that fill the window (BIG:
    // the nebula, galaxy and black hole) 40 to 60 minutes each, and, set with the sightings below, the wormhole 60 to 90
    // and the supernova 90 to 120, the rarest thing in the window. A kind's clock runs only while none of its kind is in
    // the window and starts again the
    // moment the last one leaves (or is swept away by a jump), so the same kind never comes back sooner than its shortest
    // wait, and a turn is never saved up to come in right behind the last one. A turn that comes while its lane is taken
    // waits until the lane has stood empty for QUIET seconds. The clocks count only while the window is showing; on a
    // fresh start each kind's first comes any time up to its longest wait, so they don't start in step. The clocks are
    // saved (snapshot, restore) so a reload or another tab carries on where the last one left off.
    // WARM-UP (Dylan, Dec 2): nothing RARE comes in the first WARM seconds of window time after any start (a page load, a
    // reload, a new tab). On a fresh start each rare kind's first turn comes between WARM and its longest wait; a kept
    // clock that's 0 or due inside the warm-up gets a turn after it, WARM to LATE in, staggered so two don't land together.
    // A turn the warm-up has moved (moved) keeps its time across the next start, a reload, a new tab or another tab
    // picking the clocks up, and can come during that start's warm-up; it's moved once only, and the mark clears when its
    // kind arrives (Dylan, Dec 3). Nothing rare ever comes in the first FIRST seconds after a start: a moved turn due
    // then comes FIRST to 2 * FIRST in instead, spread out the same way.
    const WOBBLE = .25, QUIET = 60, WARM = 10 * 60, LATE = 15 * 60, FIRST = 60, BIG = ['nebula', 'galaxy', 'blackhole'], RARE = BIG.concat(['star', 'nova', 'wormhole']);
    const WAIT = { nebula: [40 * 60, 60 * 60], galaxy: [40 * 60, 60 * 60], blackhole: [40 * 60, 60 * 60] };
    const span = type => WAIT[type] || [RATES[type] * (1 - WOBBLE), RATES[type] * (1 + WOBBLE)];
    const first = type => R(RARE.includes(type) ? WARM : 0, span(type)[1]);
    const kinds = () => Object.keys(RATES).concat(BIG).filter(type => type in MAKE);
    // next: seconds left for each kind, null while one of its kind is out there; waited: seconds its clock has run since
    // the last of its kind left (a jump's nebula or galaxy needs its shortest wait passed); freeAt: when each lane
    // emptied, and who left it
    const next = {}, waited = {}, moved = {}, freeAt = {}, log = [];
    let warm = true;
    let lanesBefore = new Map();
    let W = 0, H = 0, sc = 0, stars = [], objs = [], speed = .5, still = false, last = 0, drawn = 0, clock = 0, dirty = true;
    let throttle = 0, kNow = .5, streakF = .075, hyper = 0, flash = 0, jumpT = -1, jumpK0 = 1, arrived = false;
    let measure = true, showerIn = 27 * 60, sightings = true;
    const pending = [];
    next.meteor = R(12, 26);   // a first shooting star soon after the window opens
    const ro = new ResizeObserver(() => { measure = true; }); ro.observe(hd);
    // the panel was rebuilt (language switch): the same sky moves into the new header, mid-flight, nothing restarts
    const rehome = to => { if (!to || to === hd) return; const j = hd.classList.contains('jumping'); ro.unobserve(hd); hd = to; hd.insertBefore(cv, hd.firstChild); hd.classList.toggle('jumping', j); ro.observe(hd); measure = true; };
    const live = () => true;   // the app ships Hull, Inked only

    function mkStar(l, x) {
      const L = LAYERS[l], p = Math.random();
      return { l, x: x ?? R(0, W), y: R(0, H * .86), r: R(...L.r), a: R(...L.a), v: L.v * R(1 - L.j, 1 + L.j),
        c: p < .7 ? '255,255,255' : p < .87 ? '205,228,255' : '255,226,196', tw: Math.random() < .3 ? R(.6, 1.8) : 0, ph: R(0, 6.3) };
    }
    function fit() {
      const s = (window.devicePixelRatio || 1) * (host.zoom() || 1);
      if (!measure && s === sc && W) return true;
      const w = hd.offsetWidth, h = hd.offsetHeight; if (!w || !h) return false;
      measure = false;
      if (w !== W || h !== H || s !== sc) {
        W = w; H = h; sc = s; cv.width = Math.round(w * s); cv.height = Math.round(h * s);
        if (!stars.length) LAYERS.forEach((L, l) => { for (let i = 0; i < L.n; i++) stars.push(mkStar(l)); });
        dirty = true;
      }
      return true;
    }
    function glowAt(x, y, r, rgb, a) {
      if (r <= 0 || a <= 0) return;
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, `rgba(${rgb},${a})`); gr.addColorStop(.35, `rgba(${rgb},${a * .45})`); gr.addColorStop(1, `rgba(${rgb},0)`);
      const op = g.globalCompositeOperation; g.globalCompositeOperation = 'lighter';
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 6.283); g.fill();
      g.globalCompositeOperation = op;
    }
    // Rowan's art: three ships facing right, a galaxy, a nebula, and a comet in layers (head, two tails, a mask per
    // tail, and twin flow strips for each).
    // Anchors are in each ship's own pixels.
    const ART = PHArt.meta.ART;   // each entry's settings, with "file" in place of the mockup's data URI
    const IMG = {};
    for (const k in ART) IMG[k] = PHArt.img(ART[k].file);
    const loaded = im => im && im.complete && im.naturalWidth > 0;
    const ready = k => Array.isArray(IMG[k]) ? IMG[k].every(loaded) : loaded(IMG[k]);
    // a ship scaled to its on-screen size once, then reused
    function shipSprite(kind, L) {
      const im = IMG[kind], s = sc;
      const w = Math.max(2, Math.round(L * s)), h = Math.max(2, Math.round(L * im.naturalHeight / im.naturalWidth * s));
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, w, h);
      return { c, key: String(sc), w: w / s, h: h / s, L, k: L / ART[kind].w, hh: L * ART[kind].h / ART[kind].w };
    }
    // engine exhaust: a hot white core fading to the ship's flame colour, flickering, pointing out the back
    function flame(ex, ey, len, w, rgb, t, ph, power) {
      const l = len * (.78 + .16 * Math.sin(t * 47 + ph) + .08 * Math.sin(t * 23 + ph * 2)) * power;
      glowAt(ex - l * .15, ey, l * .8, rgb, .5 * Math.min(1, power));
      const gr = g.createLinearGradient(ex, ey, ex - l, ey);
      gr.addColorStop(0, 'rgba(255,255,255,.95)'); gr.addColorStop(.35, `rgba(${rgb},.85)`); gr.addColorStop(1, `rgba(${rgb},0)`);
      const op = g.globalCompositeOperation; g.globalCompositeOperation = 'lighter';
      g.fillStyle = gr; g.beginPath(); g.moveTo(ex + .3, ey - w / 2); g.lineTo(ex - l, ey); g.lineTo(ex + .3, ey + w / 2); g.closePath(); g.fill();
      g.globalCompositeOperation = op;
    }
    // everything attached to a ship is drawn inside its own mirrored frame, so flames and lights flip with it
    function drawShip(kind, o, x, y, dir, age, power = 1, stretch = 1) {
      if (!o.sp || o.sp.key !== String(sc)) o.sp = shipSprite(kind, o.L);
      const sp = o.sp, A = ART[kind].anchors, k = sp.k, ox = -sp.L / 2, oy = -sp.hh / 2, at = id => [ox + A[id].x * k, oy + A[id].y * k];
      g.save(); g.translate(x, y); g.scale(dir * stretch, 1);
      for (const id in A) if (id.startsWith('engine')) { const [ex, ey] = at(id); flame(ex, ey, o.flameLen, o.flameW, o.eng, age, A[id].y, power); }
      g.drawImage(sp.c, -sp.w / 2, -sp.h / 2, sp.w, sp.h);
      const on = (per, len, off = 0) => (age + off) % per < len;
      if (A['light-red'] && on(1.3, .5)) glowAt(...at('light-red'), 1.7, '255,70,70', .9);
      if (A['light-green'] && on(1.3, .5, .65)) glowAt(...at('light-green'), 1.7, '80,255,150', .85);
      if (A['light-white'] && on(1.7, .07, .3)) glowAt(...at('light-white'), 2.6, '255,255,255', 1);
      g.restore();
    }

    // ---- things that can go by ----
    function meteor(demo, o = {}) {
      const dir = Math.random() < .75 ? -1 : 1, sp = R(120, 190);
      const vx = o.vx ?? dir * sp, vy = o.vy ?? R(.3, .55) * sp, m = Math.hypot(vx, vy);
      let x = o.x ?? (dir < 0 ? R(W * .35, W * 1.02) : R(-W * .02, W * .6)), y = o.y ?? R(-3, H * .3), age = 0;
      const life = o.life ?? R(.55, .9), tail = o.tail ?? R(22, 40), col = o.col ?? '240,248,255', lw = o.w ?? 1.1, bright = o.bright ?? 1;
      return { z: 2, d: 2,
        update(dt) { age += dt; x += vx * dt; y += vy * dt; if (age > life) this.done = true; },
        draw() {
          const p = age / life, a = bright * Math.min(1, p / .15) * (p > .6 ? Math.max(0, 1 - (p - .6) / .4) : 1);
          const tx = x - vx / m * tail, ty = y - vy / m * tail, gr = g.createLinearGradient(x, y, tx, ty);
          gr.addColorStop(0, `rgba(${col},${a})`); gr.addColorStop(.25, `rgba(150,205,255,${a * .55})`); gr.addColorStop(1, 'rgba(90,176,255,0)');
          g.strokeStyle = gr; g.lineWidth = lw; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y); g.lineTo(tx, ty); g.stroke();
          glowAt(x, y, 2.2 + lw, col, a);
        } };
    }
    function shower() {
      // a short meteor shower: a burst of shooting stars streaming from one point beyond the top of the window,
      // bunched in the middle, with the odd bright fireball
      const rx = R(-W * .05, W * 1.05), ry = -H * R(.7, 1.2), n = 32 + (Math.random() * 12 | 0), dur = R(8, 10);
      const times = Array.from({ length: n }, () => dur * (Math.random() + Math.random() + Math.random()) / 3).sort((a, b) => a - b);
      let age = 0, i = 0;
      return { z: 2, draw() {},
        update(dt) {
          age += dt;
          for (; i < times.length && times[i] <= age; i++) {
            const sx = R(-W * .1, W * 1.1), sy = R(-4, H * .35), dx = sx - rx, dy = sy - ry, m = Math.hypot(dx, dy), sp = R(150, 240), fire = Math.random() < .12;
            const mt = meteor(false, { x: sx, y: sy, vx: dx / m * sp, vy: dy / m * sp, life: fire ? R(.8, 1.1) : R(.45, .85), tail: fire ? R(40, 60) : R(20, 38),
              w: fire ? 1.6 : R(.8, 1.1), col: fire ? pick(['205,255,225', '255,228,195']) : '240,248,255', bright: fire ? 1 : R(.6, 1) });
            mt.slots = []; pending.push(mt);
          }
          if (i >= times.length && age > dur + 1.2) this.done = true;
        } };
    }
    function nebula(demo) {
      // the art's black background was turned into transparency when it was prepared, so it sits softly on the sky, among the far stars: in front of them, behind the rest, and faster than the far ones, slower than the middle ones
      const w = R(150, 185), h = w / 2, flip = Math.random() < .5 ? -1 : 1, a = R(.55, .72), y = R(H * .3, H * .42), v = R(1.7, 2.3);
      let x = demo ? W * .55 : W + w / 2;
      return { z: .5, pv: v,
        update(dt, k) { x -= v * k * dt; if (x < -w / 2) this.done = true; },
        draw() {
          if (!ready('nebula')) return;
          g.save(); g.globalAlpha = a; g.translate(x, y); g.scale(flip, 1);
          g.drawImage(IMG.nebula, -w / 2, -h / 2, w, h); g.restore();
        } };
    }
    function galaxy(demo) {
      // turns slowly in its own tilted plane (un-tilt, rotate, re-tilt), about one turn every four minutes; the farthest thing in the window, behind every star, so the slowest
      const s = R(42, 52), y = R(H * .27, H * .33), v = R(1, 1.15), a = R(.85, 1), G = ART.galaxy;
      let x = demo ? W * .62 : W + s / 2, spin = R(0, 6.28);
      return { z: 0, pv: v,
        update(dt, k) { x -= v * k * dt; spin -= dt * 6.283 / 240; if (x < -s / 2) this.done = true; },
        draw() {
          if (!ready('galaxy')) return;
          g.save(); g.globalAlpha = a; g.translate(x, y);
          g.rotate(G.angle); g.scale(1, G.ratio); g.rotate(spin); g.scale(1, 1 / G.ratio); g.rotate(-G.angle);
          g.drawImage(IMG.galaxy, -s * G.cx, -s * G.cy, s, s); g.restore();
        } };
    }
    function fighter() {
      const dir = Math.random() < .5 ? 1 : -1, d = R(.75, 1.15), L = R(17, 21) * d, y0 = R(H * .12, H * .7), vx = dir * R(30, 46) * d, ph = R(0, 6.3);
      const o = { z: 2, d: 1, L, eng: '110,190,255', flameLen: L * .3, flameW: L * .075 };
      let x = dir > 0 ? -L : W + L, age = 0;
      o.update = function (dt, k) { age += dt; x += (vx - 3 * k) * dt; if (x < -L * 2 || x > W + L * 2) this.done = true; };
      o.draw = function () {
        if (!ready('fighter')) return;
        const y = y0 + Math.sin(age * 1.4 + ph) * .8, tx = x - dir * L * .5, gr = g.createLinearGradient(tx, y, tx - dir * L * 1.4, y);
        gr.addColorStop(0, `rgba(${o.eng},.5)`); gr.addColorStop(1, `rgba(${o.eng},0)`);
        g.strokeStyle = gr; g.lineWidth = 1.1; g.lineCap = 'round'; g.beginPath(); g.moveTo(tx, y); g.lineTo(tx - dir * L * 1.4, y); g.stroke();
        drawShip('fighter', o, x, y, dir, age);
      };
      return o;
    }
    function freighter(demo) {
      // a slow, heavy crossing, nose first, engines lit
      const dir = Math.random() < .5 ? 1 : -1, d = R(.8, 1.1), L = R(44, 52) * d, y = R(H * .16, H * .62), v = R(7, 10) * d;
      const o = { z: 1, d: 2, L, eng: '255,150,60', flameLen: L * .14, flameW: L * .045 };
      let x = demo ? (dir < 0 ? W * .78 : W * .22) : (dir < 0 ? W + L * .6 : -L * .6), age = 0;
      o.update = function (dt, k) { age += dt; x += dir * v * (.6 + .4 * k) * dt; if (x < -L * .7 || x > W + L * .7) this.done = true; };
      o.draw = function () { if (ready('freighter')) drawShip('freighter', o, x, y, dir, age); };
      return o;
    }
    // draw a seamless strip along a curve in thin vertical slices, scrolled by `off`, so the texture streams
    // along a tail and bends with it; it fades in over the first `fade` px so the tail's tip stays soft
    function stripAlong(c, img, tileW, tileH, off, curveY, xa, xb, a = 1, fade = 0) {
      const sw = img.naturalWidth / tileW, sh = img.naturalHeight, step = 3;
      for (let x = xa; x < xb; x += step) {
        c.globalAlpha = fade ? a * Math.min(1, (x - xa) / fade) : a;
        const w = Math.min(step, xb - x), cy = curveY(x + w / 2), u = ((x + off) % tileW + tileW) % tileW, w1 = Math.min(w, tileW - u);
        c.drawImage(img, u * sw, 0, w1 * sw, sh, x, cy - tileH / 2, w1, tileH);
        if (w1 < w) c.drawImage(img, 0, 0, (w - w1) * sw, sh, x + w1, cy - tileH / 2, w - w1, tileH);
      }
    }
    const COMET_PARTS = ['comet-head', 'comet-ion', 'comet-dust', 'comet-ionMask', 'comet-dustMask', 'ion-flow', 'ion-flow-2', 'orange-flow', 'orange-flow-2'];
    const DUST_TURN = -.12;   // radians: swings the orange tail in toward the blue one, about the nucleus
    function comet(demo) {
      // Rowan's comet comes in layers: a white-hot head, a blue ion tail and an orange dust tail, plus a pair of
      // flowing filament strips for each tail (the orange pair is a twin of the blue). Both tails are drawn the
      // same way: the tail itself, with its two strips streaming back along its centreline on top, bending with
      // it and cut to its shape, at the same speeds, so the orange pours off the head exactly like the blue. The
      // orange tail is swung in toward the blue one so the two read as one comet. It dives corner to corner, top
      // left to bottom right, past the sunrise and behind the planet, tails streaming straight back along its path.
      const s = R(.052, .06), v = R(9, 11), sx = -6, sy = R(-3, H * .08), ey = R(H * .92, H * 1.02);
      const len = Math.hypot(W + 16, ey - sy), ux = (W + 16) / len, uy = (ey - sy) / len, ang = Math.atan2(uy, ux);
      let dist = demo ? 45 : 0, age = 0, x = sx, y = sy;   // a preview starts already clear of the window's corner
      // each layer is placed by the nucleus, which every layer shares
      const place = (k, turn = 0) => { const A = ART[k]; return { k, turn, w: A.w * s, h: A.h * s, nx: A.nx * s, ny: A.ny * s }; };
      const tail = (k, turn, strips) => {
        const T = place(k, turn), A = ART[k], n = A.cl.length - 1;
        // the tail's centreline, from evenly spaced samples
        T.y = px => { const t = Math.max(0, Math.min(n, px / T.w * n)), i = Math.min(n - 1, t | 0); return (A.cl[i] + (A.cl[i + 1] - A.cl[i]) * (t - i)) * T.h; };
        T.xa = A.x0 * s; T.th = A.sd * s * 3.2; T.strips = strips;
        return T;
      };
      const tails = [tail('comet-dust', DUST_TURN, [['orange-flow', 1, 38, .95], ['orange-flow-2', 1.35, 24, .6]]),
                     tail('comet-ion', 0, [['ion-flow', 1, 38, .95], ['ion-flow-2', 1.35, 24, .6]])];
      const parts = [...tails, place('comet-head')];
      function paint(T) {
        const pw = Math.ceil(T.w * sc), ph = Math.ceil(T.h * sc);
        if (!T.cv || T.cv.width !== pw || T.cv.height !== ph) { T.cv = document.createElement('canvas'); T.cv.width = pw; T.cv.height = ph; }
        const c = T.cv.getContext('2d');
        c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; c.clearRect(0, 0, pw, ph);
        c.setTransform(sc, 0, 0, sc, 0, 0); c.globalCompositeOperation = 'lighter';
        for (const [k, f, speed, a] of T.strips) { const th = T.th * f; stripAlong(c, IMG[k], th * ART[k].aspect, th, age * speed, T.y, T.xa, T.nx + 4, a, (T.nx - T.xa) * .25); }
        c.globalAlpha = 1; c.globalCompositeOperation = 'destination-in'; c.drawImage(IMG[T.k + 'Mask'], 0, 0, T.w, T.h);
        return T.cv;
      }
      // finished once every layer is past the right or bottom edge
      const gone = () => parts.every(P => {
        const c = Math.cos(ang + P.turn), sn = Math.sin(ang + P.turn); let mx = 1e9, my = 1e9;
        for (const [px, py] of [[-P.nx, -P.ny], [P.w - P.nx, -P.ny], [-P.nx, P.h - P.ny], [P.w - P.nx, P.h - P.ny]]) { mx = Math.min(mx, x + px * c - py * sn); my = Math.min(my, y + px * sn + py * c); }
        return mx > W || my > H;
      });
      return { z: 1, d: 1,
        update(dt, k) {
          age += dt; dist += v * (.7 + .3 * k) * dt; x = sx + ux * dist; y = sy + uy * dist;
          if (gone()) this.done = true;
        },
        draw() {
          if (!COMET_PARTS.every(ready)) return;
          g.save(); g.translate(x, y); g.rotate(ang); g.globalCompositeOperation = 'lighter';
          for (const T of tails) {
            const L = paint(T);
            g.save(); g.rotate(T.turn);
            g.globalAlpha = .7; g.drawImage(IMG[T.k], -T.nx, -T.ny, T.w, T.h);
            g.globalAlpha = 1; g.drawImage(L, -T.nx, -T.ny, T.w, T.h);
            g.restore();
          }
          const P = parts[2]; g.globalAlpha = 1; g.drawImage(IMG[P.k], -P.nx, -P.ny, P.w, P.h);
          g.restore();
          glowAt(x, y, 4 + Math.sin(age * 2.2) * .8, '190,235,255', .25);
        } };
    }
    function warp(P) {
      // the Practice Hero ship flies in like any other ship, then powers up partway across and jumps to hyperspace:
      // engines flare, it stretches forward and is gone, leaving a streak, a flash and a shockwave ring.
      // P sets its course instead of leaving it to chance (the onboarding's finale): dir; y and xJump as shares of the
      // window; x0 where it starts (in pixels; off the edge it comes in from, otherwise); L, v; onJump is called the
      // moment it jumps
      P = P && typeof P === 'object' ? P : {};
      const dir = P.dir ?? (Math.random() < .5 ? 1 : -1), L = P.L ?? R(24, 28), y = P.y != null ? H * P.y : R(H * .14, H * .62), v = P.v ?? R(28, 38), CHARGE = .75;
      const xJump = P.xJump != null ? W * P.xJump : dir > 0 ? R(W * .45, W * .72) : R(W * .28, W * .55), to = dir > 0 ? W + 10 : -10;
      const o = { z: 2, d: 1, L, eng: '255,160,70', flameLen: L * .3, flameW: L * .07 };
      let x = P.x0 ?? (dir > 0 ? -L : W + L), age = 0, t = -1, jumped = false;   // t counts from when it starts powering up
      o.update = function (dt) {
        age += dt;
        if (t < 0) { x += dir * v * dt; if (dir > 0 ? x >= xJump : x <= xJump) t = 0; }
        else {
          t += dt; if (t < CHARGE) x += dir * v * .5 * (1 - t / CHARGE) * dt;
          if (t >= CHARGE && !jumped) { jumped = true; if (P.onJump) P.onJump(); }
          if (t > CHARGE + 1.1) this.done = true;
        }
      };
      o.draw = function () {
        if (t >= CHARGE) {
          const p = Math.min(1, (t - CHARGE) / .8), q = Math.min(1, (t - CHARGE) / .45);
          g.save(); g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
          const gr = g.createLinearGradient(x, y, to, y);
          gr.addColorStop(0, `rgba(225,242,255,${1 - p})`); gr.addColorStop(1, `rgba(90,176,255,${(1 - p) * .45})`);
          g.strokeStyle = gr; g.lineWidth = 1.8 * (1 - p) + .3; g.beginPath(); g.moveTo(x, y); g.lineTo(to, y); g.stroke();
          g.strokeStyle = `rgba(190,230,255,${(1 - q) * .7})`; g.lineWidth = 1; g.beginPath(); g.ellipse(x, y, 4 + q * 18, 2 + q * 7, 0, 0, 6.283); g.stroke();
          g.restore();
          if (t < CHARGE + .3) glowAt(x, y, 11, '200,235,255', 1 - (t - CHARGE) / .3);
          return;
        }
        if (!ready('hero')) return;
        const c = t < 0 ? 0 : t / CHARGE, stretch = c > .8 ? 1 + (c - .8) / .2 * 6 : 1;
        if (c > 0) glowAt(x, y, L * .55 * c, '120,200,255', .35 * c);
        drawShip('hero', o, x + dir * (stretch - 1) * L * .5, y, dir, age, 1 + c * 2.2, stretch);
      };
      return o;
    }
    // ---- planets ----
    // depth: stars never cross in front of a planet; ships always pass in front of planets; the comet crosses in front
    // of distant and regular planets but behind a close one (the big freighter is far out too, so a close planet can
    // hide it)
    // Rowan's flat-lit surface maps, wrapped onto spheres here and lit from the right, at three distances: far
    // (small discs off in the distance), mid (a whole world floating by, the gas giants often ringed) and near (a huge
    // world passing along the bottom of the window with only its top in view). Each one is painted once into its
    // own canvas when it appears (and again only if the zoom changes), then slid across like everything else.
    const PLANETS = PHArt.meta.PLANETS;
    const PIMG = {}, PTEX = {};
    for (const k in PLANETS) PIMG[k] = PHArt.planet(k);
    // the texture's pixels at a given width (smaller copies for smaller planets, so they don't shimmer)
    function texData(k, w) {
      const id = k + '@' + w; if (PTEX[id]) return PTEX[id];
      const im = PIMG[k]; if (!loaded(im)) return null;
      const h = Math.max(1, Math.round(w * im.naturalHeight / im.naturalWidth)), c = document.createElement('canvas');
      c.width = w; c.height = h;
      const x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, w, h);
      return (PTEX[id] = { w, h, d: x.getImageData(0, 0, w, h).data });
    }
    const S4 = [0, 0, 0, 0];
    function samp(t, u, v) {
      const x = u * t.w - .5, y = Math.min(t.h - 1.001, Math.max(0, v * t.h - .5)), x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
      const xa = ((x0 % t.w) + t.w) % t.w, xb = (xa + 1) % t.w, ya = y0 * t.w, yb = Math.min(t.h - 1, y0 + 1) * t.w, d = t.d;
      for (let c = 0; c < 4; c++) {
        const a = d[(ya + xa) * 4 + c], b = d[(ya + xb) * 4 + c], e = d[(yb + xa) * 4 + c], f = d[(yb + xb) * 4 + c];
        S4[c] = (a + (b - a) * fx) * (1 - fy) + (e + (f - e) * fx) * fy;
      }
      return S4;
    }
    // what each world wears: its surface, the colour of its air (none on the airless ones), how likely a ring is
    const PTYPES = {
      rocky:    { atmo: null,          ring: .15 },
      gasOchre: { atmo: '255,206,150', ring: .6,  gas: true },
      gasSea:   { atmo: '165,236,226', ring: .5,  gas: true },
      ice:      { atmo: '226,238,255', ring: .2 },
      ocean:    { atmo: '115,182,255', ring: 0,   clouds: true, city: true },
      lava:     { atmo: '255,128,64',  ring: 0,   glow: true },
      desert:   { atmo: '255,178,142', ring: .1 },
      sulfur:   { atmo: '236,226,150', ring: .1 }
    };
    const LGT = (() => { const v = [.74, -.3, .6], m = Math.hypot(...v); return v.map(x => x / m); })();
    const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    // works out a world's fixed geometry for a cw x ch canvas (device pixels), sphere centre (cx, cy), radius r: per
    // pixel its map position at no turn, its light and its air; plus everything that doesn't turn (the haze past the
    // limb and the rings, with which parts of the ring cross in front of the disc)
    function prepPlanet(P, cw, ch, cx, cy, r) {
      const T = PTYPES[P.type], tw = Math.min(1024, Math.max(128, 2 ** Math.ceil(Math.log2(r * 4))));
      const tex = texData(P.type, tw), cl = T.clouds ? texData('clouds', tw) : 0, ct = T.city ? texData('city', tw) : 0, rg = P.ring ? texData(P.ring.k, 1024) : 0;
      if (!tex || cl === null || ct === null || rg === null) return null;
      const n = cw * ch, U = new Float32Array(n), V = new Float32Array(n), SH = new Float32Array(n), DAY = new Float32Array(n), RIM = new Float32Array(n);
      const A = new Uint8ClampedArray(n), base = new Uint8ClampedArray(n * 4), RP = [], RU = [], RV = [], RS = [];
      const cr = Math.cos(P.roll), sr = Math.sin(P.roll), ctp = Math.cos(P.tip), stp = Math.sin(P.tip), [lx, ly, lz] = LGT;
      const atmo = T.atmo && T.atmo.split(',').map(Number), haze = P.haze, hz = 1 + haze;
      const ring = P.ring, rin = ring && ring.rin, rout = ring && ring.rout, ratio = ring && Math.max(.12, stp);
      for (let py = 0; py < ch; py++) for (let px = 0; px < cw; px++) {
        const sx = (px + .5 - cx) / r, sy = (py + .5 - cy) / r, dx = sx * cr + sy * sr, dy = -sx * sr + sy * cr, d2 = dx * dx + dy * dy, i = py * cw + px, o = i * 4;
        let bR = 0, bG = 0, bB = 0, bA = 0;
        if (d2 < 1) {
          const nz = Math.sqrt(1 - d2), lit = sx * lx + sy * ly + nz * lz;
          // latitude from the tipped pole, longitude round the equator
          const lat = Math.asin(Math.max(-1, Math.min(1, -dy * ctp - nz * stp))), lon = Math.atan2(dx, -dy * stp + nz * ctp);
          U[i] = lon / 6.2832 + .5 + P.lon; V[i] = .5 - lat / Math.PI;
          const day = smooth(-.12, .3, lit);
          let shade = .045 + .955 * day * (.4 + .6 * Math.max(0, lit));
          if (T.gas) shade *= .8 + .2 * nz;   // limb darkening on the gas giants
          SH[i] = shade; DAY[i] = day; RIM[i] = atmo ? Math.pow(1 - nz, 2.2) * smooth(-.25, .55, lit) * .9 : 0;
          A[i] = Math.max(1, 255 * Math.min(1, Math.max(0, (1 - Math.sqrt(d2)) * r + .5)));
        } else if (atmo && d2 < hz * hz) {
          // a thin haze just past the limb, on the lit side
          const dd = Math.sqrt(d2), f = 1 - (dd - 1) / haze;
          bR = atmo[0]; bG = atmo[1]; bB = atmo[2]; bA = f * f * smooth(-.3, .7, (sx * lx + sy * ly) / dd) * .55;
        }
        if (ring) {
          // the ring sits in the equator's plane: unsquash it, then read the band by distance from the centre. The half
          // nearer us crosses in front of the world; the far half hides behind it. It turns, so it's painted with the
          // surface (turnPlanet): here each ring pixel keeps its place on the ring texture (round the ring, across the
          // band) and whether the world's shadow falls on it (across the far side, away from the sun)
          const X = dx, Y = dy / ratio, rho = Math.sqrt(X * X + Y * Y);
          if (rho > rin && rho < rout && (dy > 0 || d2 >= 1)) {
            RP.push(i); RU.push(Math.atan2(Y, X) / 6.2832 * 3 + .5); RV.push((rho - rin) / (rout - rin)); RS.push(dy < 0 && dx < 0 ? .4 : 1);
          }
        }
        base[o] = bR; base[o + 1] = bG; base[o + 2] = bB; base[o + 3] = bA * 255;
      }
      const c = document.createElement('canvas'); c.width = cw; c.height = ch;
      const x = c.getContext('2d');
      return { c, x, img: x.createImageData(cw, ch), n, U, V, SH, DAY, RIM, A, base, rp: RP, ru: RU, rv: RV, rs: RS, rg, k: ring ? Math.max(1, ring.rate * rout) : 1, tex, cl, ct, T, atmo, r, at: NaN };
    }
    // paints the world turned by `turn` (in whole turns); the surface slides right to left across the face, the
    // same way everything slides past the window
    function turnPlanet(Gm, P, turn) {
      const { n, U, V, SH, DAY, RIM, A, base, tex, cl, ct, T, atmo } = Gm, out = Gm.img.data, tint = P.tint;
      const cOff = P.cloudLon - P.lon + turn * .15;   // clouds run a little ahead of the ground
      for (let i = 0; i < n; i++) {
        const o = i * 4, a = A[i];
        if (!a) { out[o] = base[o]; out[o + 1] = base[o + 1]; out[o + 2] = base[o + 2]; out[o + 3] = base[o + 3]; continue; }
        const u = U[i] + turn, v = V[i];
        let t = samp(tex, u, v), tr = t[0], tg = t[1], tb = t[2];
        if (cl) { t = samp(cl, u + cOff, v); const ca = t[3] / 255 * .9; tr += (t[0] - tr) * ca; tg += (t[1] - tg) * ca; tb += (t[2] - tb) * ca; }
        tr *= tint[0]; tg *= tint[1]; tb *= tint[2];
        const sh = SH[i], day = DAY[i];
        let R = tr * sh, G = tg * sh, B = tb * sh;
        if (T.glow) { const e = Math.max(0, (tr - 150) / 105) * (1 - day * .7); R += 255 * e * .6; G += 110 * e * .5; B += 30 * e * .3; }
        if (ct) { t = samp(ct, u, v); const cn = t[3] / 255 * (1 - day) * .95; R += t[0] * cn; G += t[1] * cn; B += t[2] * cn; }
        if (atmo) { const rim = RIM[i]; R += atmo[0] * rim; G += atmo[1] * rim; B += atmo[2] * rim; }
        out[o] = R; out[o + 1] = G; out[o + 2] = B; out[o + 3] = a;
      }
      // the ring turns with it, the same way (its near side runs right to left, like the face) and a little slower; it's
      // laid over whatever is under it: the face where it crosses in front, the haze or the sky past the limb
      const { rp, ru, rv, rs, rg } = Gm, rt = P.ring ? turn * P.ring.rate * 3 : 0;   // one turn of the ring is three widths of its texture
      for (let j = 0; j < rp.length; j++) {
        const o = rp[j] * 4, t = samp(rg, ru[j] - rt, rv[j]), ra = t[3] / 255 * .92, sh = rs[j] * .9, a0 = out[o + 3] / 255, ao = ra + a0 * (1 - ra);
        if (ao > 0) { out[o] = (t[0] * sh * ra + out[o] * a0 * (1 - ra)) / ao; out[o + 1] = (t[1] * sh * ra + out[o + 1] * a0 * (1 - ra)) / ao; out[o + 2] = (t[2] * sh * ra + out[o + 2] * a0 * (1 - ra)) / ao; out[o + 3] = ao * 255; }
      }
      Gm.x.putImageData(Gm.img, 0, 0); Gm.at = turn;
    }
    // redraws the turning surface once it has moved about a third of a device pixel since the last time
    function spun(Gm, P, turn) { if (!(Math.abs(turn - Gm.at) * 6.2832 * Gm.r * Gm.k < .35)) turnPlanet(Gm, P, turn); return Gm.c; }
    const PKEYS = Object.keys(PTYPES);
    // closeness 0..1: under .7 the whole world shows, from a speck (0) to a good-sized disc; from .7 up it passes
    // so close that only its top clears the bottom of the window, filling more of it the closer it gets
    function mkWorld(c) {
      const type = pick(PKEYS), T = PTYPES[type], near = c >= .7;
      // spin: whole turns per second (gas giants about once a minute, the rest every 1.3 to 2.3 minutes), the same at
      // any distance; the map's join starts just behind the left edge, where turned surface leaves the face
      const P = { type, spin: 1 / (T.gas ? R(50, 70) : R(80, 140)), lon: R(-.24, -.16), cloudLon: R(-.18, .18), roll: R(-.22, .22) + (near ? 0 : R(-.15, .15)),
        tip: near ? R(.8, 1.15) : R(.05, .32), haze: near ? .035 : .09, tint: [R(.9, 1.08), R(.9, 1.08), R(.9, 1.08)] };
      if (!near && c > .3 && Math.random() < T.ring) { P.ring = { k: pick(['ring1', 'ring2', 'ring3']), rin: R(1.25, 1.45), rout: R(1.9, 2.3), rate: R(.7, .9) }; P.tip = Math.max(P.tip, R(.22, .4)); }
      return P;
    }
    function planet(c, demo) {
      const P = mkWorld(c), v = DRIFT(c);    // the closer it is, the faster it slides past (and the bigger it looks: about a fifth of its width a second)
      if (c >= .7) {
        const t = (c - .7) / .3, Rr = 60 * Math.pow(12, t), h = 10 + 26 * t, half = Math.sqrt(Rr * Rr - (Rr - h) * (Rr - h)) + Rr * P.haze;
        let x = demo ? R(W * .3, W * .7) : W + half;
        const o = { z: 2, d: 0, near: true, P, pv: v };
        let turn = 0;
        o.update = function (dt, k) { x -= v * k * dt; turn += dt * P.spin; if (x < -half) this.done = true; };
        o.draw = function () {
          if (!o.gm || o.key !== String(sc)) {
            const top = H - h - Rr * P.haze - 1, cw = Math.ceil(half * 2 * sc), ch = Math.ceil((H - top) * sc);
            const gm = prepPlanet(P, cw, ch, cw / 2, (H + Rr - h - top) * sc, Rr * sc);
            if (!gm) return;
            o.gm = gm; o.key = String(sc); o.top = top;
          }
          g.drawImage(spun(o.gm, P, turn), x - half, o.top, half * 2, H - o.top);
        };
        return o;
      }
      const d = 5 * GROW(c), rr = d / 2, ext = rr * (P.ring ? P.ring.rout + .1 : 1 + P.haze) + 1;
      const y = R(Math.max(H * .12, rr + 3), Math.max(H * .12 + 1, H - rr - 6));
      let x = demo ? W * R(.45, .7) : W + ext;
      // whole worlds: nearer than every star (no star crosses in front of one), behind the comet and every ship, sorted with the suns and holes by closeness, the farthest dimmest
      const o = { z: 1, d: c - 1, P, pv: v };
      let turn = 0;
      o.update = function (dt, k) { x -= v * k * dt; turn += dt * P.spin; if (x < -ext) this.done = true; };
      o.draw = function () {
        if (!o.gm || o.key !== String(sc)) {
          const s2 = Math.ceil(ext * 2 * sc), gm = prepPlanet(P, s2, s2, s2 / 2, s2 / 2, rr * sc);
          if (!gm) return;
          o.gm = gm; o.key = String(sc);
        }
        if (c < .25) g.globalAlpha = .9;
        g.drawImage(spun(o.gm, P, turn), x - ext, y - ext, ext * 2, ext * 2);
        g.globalAlpha = 1;
      };
      return o;
    }
    // on their own, distances lean far: about one in four passes close
    const MAKE = { meteor, nebula, galaxy, fighter, freighter, comet, warp, shower,
      planet: d => planet(d ? R(.35, .65) : Math.pow(Math.random(), 1.25), d), far: d => planet(R(0, .15), d), near: d => planet(R(.8, 1), d) };

    // the onboarding finale's hero pass: any other ship is cleared out of the way and the hero ship sent on a set course
    // (see warp); false when the window can't show it
    function hero(P) {
      if (!sightings || (!W && !fit())) return false;
      objs = objs.filter(o => !(o.slots || []).some(sl => SHIPS.includes(sl)));
      const o = warp(P); o.slots = SLOT.warp; o.kind = 'warp'; objs.push(o); note('warp', 'in (hero pass)'); dirty = true; return true;
    }
    function spawn(type, random) {   // true once it's in the window (or nothing's shown); false while it has to wait its turn
      if (!sightings) return true;
      if (!W && !fit()) return false;
      if (random && SLOT[type].some(sl => objs.some(o => o.slots.includes(sl)))) return false;   // one of its kind is still crossing
      if (!random && SLOT[type][0] === 'planet') objs = objs.filter(o => !o.P);
      const o = MAKE[type](!random); o.slots = SLOT[type]; o.kind = type;
      if (o.near) objs.unshift(o); else objs.push(o);
      dirty = true; return true;
    }
    function drawStars(l) {
      for (const s of stars) {
        if (s.l !== l) continue;
        const a = Math.min(1, (s.tw ? s.a * (.72 + .28 * Math.sin(clock * s.tw + s.ph)) : s.a) * (1 + hyper * .6)), streak = still || reduceMotion() ? 0 : s.v * kNow * streakF;
        g.fillStyle = g.strokeStyle = `rgba(${hyper > .5 ? '205,232,255' : s.c},${a})`;
        if (streak > .8) { g.lineWidth = s.r * 1.4; g.lineCap = 'round'; g.beginPath(); g.moveTo(s.x, s.y); g.lineTo(s.x + streak, s.y); g.stroke(); }
        else if (s.r < .7) g.fillRect(s.x - s.r, s.y - s.r, s.r * 2, s.r * 2);
        else { g.beginPath(); g.arc(s.x, s.y, s.r, 0, 6.283); g.fill(); if (l === 2 && s.a > .85) glowAt(s.x, s.y, s.r * 3, s.c, .25); }
      }
    }
    const drawFailed = new Set();   // kinds already warned about
    function render() {
      g.setTransform(sc, 0, 0, sc, 0, 0); g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, W, H);
      // back to front within each layer (see the depth order above)
      const ord = objs.slice().sort((a, b) => (a.z - b.z) || ((a.d || 0) - (b.d || 0)));
      // one thing that can't draw (say, art the canvas can't read back) is skipped this frame; the rest still draws
      const draw = o => {
        let shifted = false;
        try { if (o.sw) { g.save(); shifted = true; g.translate(-o.sw, 0); o.draw(); g.restore(); shifted = false; } else o.draw(); }
        catch (e) {
          if (shifted) g.restore();
          g.setTransform(sc, 0, 0, sc, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';   // as render() left it
          const k = o.kind || 'object'; if (!drawFailed.has(k)) { drawFailed.add(k); console.warn('[PH] window: a ' + k + ' could not be drawn:', e.message); }
        }
      };
      for (const o of ord) if (o.z === 0) draw(o);
      // the stars are the farthest thing out there: only a galaxy sits behind them all and a nebula among the far ones,
      // and nothing else (no planet, sun, hole, ship or comet) ever has a star crossing in front of it
      drawStars(0); for (const o of ord) if (o.z === .5) draw(o); drawStars(1); drawStars(2);
      for (const o of ord) if (o.z >= 1) draw(o);
      // light speed: the window takes a blue cast in hyperspace and flashes going in and coming out
      if (hyper > 0) { g.fillStyle = `rgba(60,140,255,${hyper * .14})`; g.fillRect(0, 0, W, H); }
      if (flash > 0) { g.globalCompositeOperation = 'lighter'; g.fillStyle = `rgba(205,232,255,${flash})`; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'source-over'; }
      dirty = false;
    }
    function jump() {
      if (!live() || still || reduceMotion() || jumpT >= 0 || (!W && !fit())) return false;
      jumpK0 = Math.max(speed, 1); jumpT = 0; arrived = false; hd.classList.add('jumping'); return true;
    }
    function lightSpeed(base) {
      const t = jumpT;
      if (t < JT.charge) {
        // the engines charge at top speed; the light starts to bend blue and the stars to lengthen
        const u = t / JT.charge; kNow = jumpK0; streakF = .075 + u * .04; hyper = u * .35; flash = 0;
      } else if (t < JT.jump) {
        // the jump: the stars stretch out into lines and the window flashes as the planet whips away
        const u = (t - JT.charge) / (JT.jump - JT.charge);
        kNow = jumpK0 * Math.pow(LIGHT / jumpK0, u * u); streakF = .11 + u * .21; hyper = .35 + u * .65; flash = u > .6 ? (u - .6) / .4 * .55 : 0;
      } else if (t < JT.out) {
        // hyperspace
        kNow = LIGHT * (1 + .04 * Math.sin(t * 9)); streakF = .32; hyper = 1; flash = Math.max(0, .55 * (1 - (t - JT.jump) / .35));
      } else if (t < JT.end) {
        // drop out: a flash, the lines snap back into stars, and there's somewhere new outside
        if (!arrived) arrive();
        const u = (t - JT.out) / (JT.end - JT.out);
        kNow = base + (LIGHT - base) * Math.pow(1 - u, 3); streakF = .075 + .245 * Math.pow(1 - u, 2); hyper = 1 - u; flash = .6 * Math.max(0, 1 - u * 2.2);
        for (const o of objs) if (o.arrival) o.sw = -(W + 240) * Math.pow(1 - u, 4);
      } else { jumpT = -1; speed = kNow = base; streakF = .075; hyper = flash = 0; hd.classList.remove('jumping'); for (const o of objs) o.sw = 0; }
    }
    function arrive() {
      arrived = true;
      stars = []; LAYERS.forEach((L, l) => { for (let i = 0; i < L.n; i++) stars.push(mkStar(l)); });
      objs = []; pending.length = 0;
      // somewhere new, picked at random (Dylan, Nov 27): often a world right there, otherwise a planet, a nebula or a
      // galaxy waiting outside. A nebula or galaxy only once its kind's wait has passed its shortest point, and never in
      // the warm-up (Dylan, Dec 2); otherwise a planet. Everything swept away counts as gone, so its kind's clock starts
      // again; the one waiting outside holds its kind's clock until it has left, like any other.
      if (sightings) {
        const roll = Math.random() < .45 ? 'near' : pick(['planet', 'planet', 'nebula', 'galaxy']);
        let type = roll, why = '';
        if (BIG.includes(roll)) {
          const lo = span(roll)[0], w = Number.isFinite(next[roll]) ? waited[roll] || 0 : 0;
          if (warm) why = 'still in the warm-up';
          else if (next[roll] === null) why = 'one was just out there';
          else if (w < lo) why = 'its wait is at ' + (w / 60).toFixed(1) + ' of ' + (lo / 60).toFixed(0) + ' min';
          if (why) type = 'planet';
        }
        const o = MAKE[type](true);
        o.slots = SLOT[type]; o.kind = type; o.arrival = true; o.sw = -(W + 240); if (o.near) objs.unshift(o); else objs.push(o);
        note(type, why ? 'in (waiting after a jump; rolled a ' + roll + ', but ' + why + ')' : 'in (waiting after a jump)');
      }
    }
    // the dev log (window.__ph.windowTimers() in the console): newest last, t is the window's own clock in seconds
    function note(kind, what) { log.push({ t: Math.round(clock), at: new Date().toLocaleTimeString(), kind, what }); if (log.length > 300) log.shift(); }
    // TIMERS, above: run each kind's clock, and send in each kind whose time has come once its lanes have been quiet
    function schedule(dt) {
      const here = new Set(), lanes = new Map();   // lane: the kinds in it
      for (const o of objs.concat(pending)) { if (o.kind) here.add(o.kind); for (const sl of o.slots || []) { if (!lanes.has(sl)) lanes.set(sl, new Set()); lanes.get(sl).add(o.kind); } }
      for (const [sl, by] of lanesBefore) if (!lanes.has(sl)) freeAt[sl] = { t: clock, by: [...by] };
      lanesBefore = lanes;
      for (const type of kinds()) {
        if (!(type in next)) { next[type] = first(type); waited[type] = 0; }   // a fresh start
        else if (here.has(type)) { next[type] = null; delete moved[type]; }
        else if (next[type] === null) { next[type] = R(...span(type)); waited[type] = 0; delete moved[type]; note(type, 'gone; next in ' + (next[type] / 60).toFixed(1) + ' min'); }
        else { next[type] -= dt; waited[type] = (waited[type] || 0) + dt; }
      }
      if (warm && clock >= WARM) { warm = false; note('all', 'warm-up over: rare ones can come now'); }
      if (jumpT >= 0) return;
      // a lane is open once it's empty and, if another kind just left it, has stood empty for QUIET seconds (a kind's own
      // wait already keeps it apart from the last of its kind)
      const open = (sl, type) => { const f = freeAt[sl]; return !lanes.has(sl) && (!f || f.by.every(k => k === type) || clock - f.t >= QUIET); };
      for (const type of kinds()) {
        if (next[type] === null || next[type] > 0 || (warm && RARE.includes(type) && !(moved[type] && clock >= FIRST)) || !SLOT[type].every(sl => open(sl, type))) continue;
        if (!spawn(type, true)) continue;
        next[type] = null; here.add(type); for (const sl of SLOT[type]) lanes.set(sl, new Set([type]));   // nothing else comes into its lanes this frame
        const cross = BIG.includes(type) ? BIG.filter(k => k !== type && here.has(k)) : [];   // two big ones out there at once
        note(type, !sightings ? 'its turn (Window sightings off)' : cross.length ? 'in (crossing paths with the ' + cross.join(' and the ') + ')' : 'in');
      }
    }
    // the clocks to keep (content.js saves them) and to carry on from: seconds left for each kind, and the shower's
    // at: when they were kept (content.js lets the newest win between tabs); waited: how long each clock has run;
    // moved: the turns a warm-up has already moved
    function snapshot() {
      const k = {}, w = {}, m = {};
      for (const type of kinds()) {
        const out = next[type] === null || next[type] === undefined;
        k[type] = out ? null : Math.round(Math.max(0, next[type])); if (!out) { w[type] = Math.round(waited[type] || 0); if (moved[type]) m[type] = true; }
      }
      return { v: 1, at: Date.now(), next: k, waited: w, moved: m, shower: Math.round(showerIn) };
    }
    // from: 'tab' when a tab coming to the front picks up newer clocks another tab kept
    function restore(s, from) {
      if (!s || s.v !== 1 || !s.next) return;
      note('all', from === 'tab' ? 'clocks picked up from another tab (newer than this one\'s)' : 'clocks carried on from last time');
      const late = [], soon = [];   // rare ones kept as 0 or due inside the warm-up; moved ones due in the first minute
      for (const type of kinds()) {
        if (type === 'meteor' || next[type] === null) continue;   // the first shooting star stays soon; one out there keeps its clock
        const v = s.next[type], [lo, hi] = span(type), w = s.waited && s.waited[type];
        if (v === null) { next[type] = R(lo, hi); waited[type] = 0; delete moved[type]; }   // it was out there when the clocks were kept: it has gone since
        else if (Number.isFinite(v) && v >= 0) {
          next[type] = Math.min(v, hi);
          // clocks kept before Dec 2 have no waited: count the least it can have run
          waited[type] = Number.isFinite(w) && w >= 0 ? Math.min(w, hi) : Math.max(0, lo - next[type]);
          if (RARE.includes(type) && s.moved && s.moved[type] === true) {
            moved[type] = true;   // already moved once: it keeps its time, unless that's in the first minute
            if (clock + next[type] < FIRST) soon.push(type);
            else if (warm && clock + next[type] < WARM) note(type, 'kept due in ' + (next[type] / 60).toFixed(1) + ' min, moved once already: keeps its time');
          } else {
            delete moved[type];
            if (warm && RARE.includes(type) && (v === 0 || clock + next[type] < WARM)) late.push(type);
          }
        }
      }
      // each gets a turn WARM to LATE in, at least gap apart from the others there (and from any kept turn already due in
      // that stretch): a minute for one or two, 50 s for three, down to 25 s if all six land there; so never on the first
      // frame. A moved one due in the first minute comes FIRST to 2 * FIRST in, spread out the same way.
      const spread = (list, a, b, what) => {
        const taken = RARE.filter(k => !list.includes(k) && Number.isFinite(next[k]) && clock + next[k] >= a && clock + next[k] < b).map(k => clock + next[k]);
        const gap = Math.min(60, (b - a) / 2 / (list.length + taken.length));
        for (const type of list) {
          let at = R(a, b), most = -1;
          for (let i = 0; i < 200; i++) {
            const c = R(a, b), d = Math.min(Infinity, ...taken.map(x => Math.abs(x - c)));
            if (d > most) { most = d; at = c; } if (d >= gap) break;
          }
          const was = next[type]; taken.push(at); next[type] = at - clock;
          note(type, 'kept ' + (s.next[type] === 0 ? 'as due' : 'due in ' + (was / 60).toFixed(1) + ' min') + what + (at / 60).toFixed(1) + ' min instead (staggered)');
        }
      };
      spread(late, WARM, LATE, ', inside the warm-up: in at ');
      for (const type of late) moved[type] = true;
      spread(soon, FIRST, 2 * FIRST, ', moved once already but due in the first minute: in at ');
      if (Number.isFinite(s.shower) && s.shower > 0) showerIn = Math.min(s.shower, 27 * 60);
    }
    function timers() {
      const left = {};
      for (const type of kinds()) left[type] = next[type] === null ? 'in the window' : next[type] === undefined ? 'not started' : (Math.max(0, next[type]) / 60).toFixed(1) + ' min';
      left.shower = (showerIn / 60).toFixed(1) + ' min';
      left.warmup = warm ? ((WARM - clock) / 60).toFixed(1) + ' min left' : 'over';
      return { next: left, log: log.slice() };
    }
    function tick(now) {
      const dt = Math.min(.1, Math.max(0, (now - last) / 1000)); last = now;
      if (!live() || !fit()) return;
      if (!still && !reduceMotion()) {
        // cruise while you practice, drift at half speed while nothing's running. The Speed Ladder opens the
        // throttle a notch per rung and it holds there; the ship gets up to each new speed in about a second.
        const base = host.practicing() ? 1 : .5;
        if (jumpT >= 0) { jumpT += dt; lightSpeed(base); }
        else { const want = base * Math.pow(TOP, throttle); speed += (want - speed) * Math.min(1, dt * (want > speed ? 2.2 : .7)); kNow = speed; }
        clock += dt;
        const k = kNow;
        for (const s of stars) { s.x -= s.v * k * dt; if (s.x < -4) Object.assign(s, mkStar(s.l, W + R(2, 14))); }
        // whatever waits at the end of a jump drifts at cruise while the stars slow down around it
        const sweep = jumpT >= 0 ? Math.max(0, k - base) : 0;
        for (const o of objs) {
          o.update(dt, jumpT >= 0 ? base : k);
          if (sweep && !o.arrival) o.sw = (o.sw || 0) + sweep * (o.pv || (o.z < 2 ? 8 : 12)) * dt;   // each at its own speed, the nearer faster
        }
        if (pending.length) { objs.push(...pending); pending.length = 0; }
        objs = objs.filter(o => !o.done);
        schedule(dt);
        if (jumpT < 0 && (showerIn -= dt) <= 0) { showerIn += 27 * 60; spawn('shower', true); }
        if (now - drawn < 32) return;
      } else if (!dirty) return;
      drawn = now; render();
    }
    // the "Window sightings" setting: off clears everything passing by and leaves a clear view of the stars
    function setSightings(on) { sightings = on; if (!on) { objs = []; pending.length = 0; } dirty = true; }
    // holding the window still (or turning motion off) mid-jump lands the ship at once
    function setStill(v) {
      still = v; dirty = true;
      if (v && jumpT >= 0) { jumpT = -1; speed = kNow = .5; streakF = .075; hyper = flash = 0; hd.classList.remove('jumping'); objs = objs.filter(o => !o.sw || o.arrival); for (const o of objs) o.sw = 0; }
    }
    return { tick, spawn, hero, rehome, snapshot, restore, timers, throttle: v => { throttle = clamp(v, 0, 1); }, jump, setStill, setSightings, kit: { g, glowAt, R, pick, MAKE, RATES, WAIT, SLOT, DRIFT, GROW, NEAR, drop: f => { objs = objs.filter(o => !f(o)); }, get stars() { return stars; }, get W() { return W; }, get H() { return H; }, get sc() { return sc; }, get still() { return still || reduceMotion(); } } };   // kit: what the sightings added Oct 13 draw with (end of the script)
  }

  /* ---------- the window: suns, a wormhole, a black hole and a supernova (added Oct 13) ----------
     Rowan's art (SIGHTS, above), animated into the window the way the planets, comet and ships are and plugged in
     through Space.kit: each is one more kind on its own timer and in its own lane. Each comes at a closeness that sets
     its size, and it moves at the speed a planet of that size would (Space's GROW, NEAR, DRIFT; Dylan, Oct 13): big is
     close and quick, small far and slow; sorted with the planets by closeness, and no star crosses one.
     Suns, about every 24 minutes: six kinds of star, coloured and sized by how hot they burn (SUNS). Rowan's grayscale
     surface map is wrapped onto a sphere and turns like a planet's, with a second copy boiling the other way on top,
     drawn as light in its kind's colours: white-hot in the middle, its face colour out to the rim, the surface only
     shading it a little, and a bloom spilling over its edge, so it glows and nothing outlines it (Dylan, Oct 13). A
     corona breathes round it, the hot ones throw glints, the bigger ones loop flames off their edge, and now and then
     one flares.
     Wormhole, 60 to 90 minutes after the last one left: it tears open where it is (Rowan's eight opening frames), hangs there as the ship
     flies past, its tunnel spinning and flowing inward inside a turning rim and the far end deep inside, then closes
     the same way backwards before it leaves the window, and ends in a flash.
     Black hole, 40 to 60 minutes after the last one left: Rowan's side view over a black shadow, the top-down disks swirling inside its band,
     hot clumps orbiting through it, the stars behind it bending round it into arcs as the ship flies by, its left side
     brighter (coming toward us), a photon ring round the shadow, a flicker, and jets firing now and then.
     Supernova, 90 to 120 minutes after the last one left, on its own timer: a blue giant or a white star drifts in like any sun and dies
     near the middle of the window (Dylan, Oct 13): unrest (it throbs faster and harder, swelling and burning whiter),
     collapse to a white-hot point, a flash with spikes, a shockwave, then a remnant growing through Rowan's six
     stages round a blinking pulsar, half a minute in all. Rowan's package: the lensing layer was a copy of opening
     frame 3, so a faint, wider copy of the rim stands in for it; the thin ring filed as disk B is the photon ring, and
     the file named photon ring is a fourth disk; the two corona files are named the other way round. */
  function sightings(Space) {
    const K = Space.kit, IM = {}, TAU = 6.2832, { R } = K;
    for (const k in PHArt.meta.SIGHTS) IM[k] = PHArt.sight(k);
    const img = k => (IM[k] && IM[k].complete && IM[k].naturalWidth > 0 ? IM[k] : null);
    const clamp01 = v => Math.max(0, Math.min(1, v)), ease = v => 1 - Math.pow(1 - clamp01(v), 3);
    // Rowan's light (painted on black, its black made transparent when it was prepared) is added onto the sky: centred
    // at x, y, `size` px wide
    function light(src, x, y, size, a, rot = 0) {
      if (!src || a <= .004 || size <= 0) return;
      const g = K.g, w = size, h = size * (src.naturalHeight || src.height) / (src.naturalWidth || src.width);
      g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = Math.min(1, a); g.translate(x, y);
      if (rot) g.rotate(rot);
      g.drawImage(src, -w / 2, -h / 2, w, h); g.restore();
    }
    // a grayscale layer coloured for a sun's kind (multiplied once per colour, then kept)
    const TINT = {};
    function tint(k, rgb) {
      const id = k + '|' + rgb; if (TINT[id]) return TINT[id];
      const im = img(k); if (!im) return null;
      const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight;
      const x = c.getContext('2d'); x.drawImage(im, 0, 0); x.globalCompositeOperation = 'multiply'; x.fillStyle = `rgb(${rgb})`; x.fillRect(0, 0, c.width, c.height);
      x.globalCompositeOperation = 'destination-in'; x.drawImage(im, 0, 0);   // back to the light's own shape
      return (TINT[id] = c);
    }

    // ---- suns ----
    // each kind: its name, disc size at a middling closeness (c = .45, px) and the closeness it passes at (the bigger
    // kinds farther off), surface map and how much of it shows, the colours of its white-hot core and its face, its glow
    // and bloom, corona (the file named -soft has the streamers, -streamers the round halo), glints, flames, its share
    const SUNS = {
      red:    { name: 'red dwarf', d: 10, c: [.32, .66], map: 'granules', tex: 1, core: [255, 222, 190], face: [255, 112, 64], glow: '255,90,50', bloom: '255,150,110', corona: 'sun-corona-streamers', ca: .55, glint: 0, prom: 0, w: .24 },
      orange: { name: 'orange star', d: 14, c: [.28, .62], map: 'granules', tex: 1, core: [255, 240, 214], face: [255, 162, 80], glow: '255,140,60', bloom: '255,190,130', corona: 'sun-corona-streamers', ca: .6, glint: 0, prom: 1, w: .2 },
      yellow: { name: 'yellow star, like our Sun', d: 17, c: [.26, .58], map: 'granules', tex: 1, core: [255, 252, 236], face: [255, 214, 120], glow: '255,200,110', bloom: '255,235,180', corona: 'sun-corona-soft', ca: .62, glint: .35, prom: 1, w: .2 },
      white:  { name: 'white star', d: 15.5, c: [.26, .58], map: 'granules', tex: .8, core: [255, 255, 255], face: [228, 236, 255], glow: '210,225,255', bloom: '235,242,255', corona: 'sun-corona-soft', ca: .55, glint: .5, prom: 0, w: .14 },
      blue:   { name: 'blue giant', d: 24, c: [.28, .55], map: 'smooth', tex: .8, core: [248, 252, 255], face: [150, 192, 255], glow: '120,170,255', bloom: '190,215,255', corona: 'sun-corona-soft', ca: .62, glint: .7, prom: 0, w: .12 },
      giant:  { name: 'red giant', d: 33, c: [.3, .52], map: 'giant', tex: 1.7, core: [255, 196, 140], face: [236, 96, 48], glow: '230,80,40', bloom: '255,130,90', corona: 'sun-corona-streamers', ca: .45, glint: 0, prom: 1, w: .1 }
    };
    const ORDER = ['red', 'orange', 'yellow', 'white', 'blue', 'giant'];
    // where each corona's light starts (its brightest ring, as a share of its width): set just inside the disc's edge, so
    // the corona's own dark middle and its inner rim stay hidden under the face and nothing outlines the sun
    const RING = { 'sun-corona-soft': .18, 'sun-corona-streamers': .22 };
    const pickKind = () => { let u = Math.random(); for (const k of ORDER) if ((u -= SUNS[k].w) <= 0) return k; return 'red'; };
    // the surface maps as brightness, at a width to suit the disc (smaller copies for smaller suns, so they don't shimmer)
    const MAP = {};
    function mapData(name, w) {
      const k = 'sun-surface-' + name, id = k + '@' + w; if (MAP[id]) return MAP[id];
      const im = img(k); if (!im) return null;
      const h = w / 2, c = document.createElement('canvas'); c.width = w; c.height = h;
      const x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, w, h);
      const d = x.getImageData(0, 0, w, h).data, L = new Float32Array(w * h);
      for (let i = 0; i < w * h; i++) L[i] = (d[i * 4] + d[i * 4 + 1] + d[i * 4 + 2]) / 765;
      return (MAP[id] = { w, h, L });
    }
    function lum(t, u, v) {   // bilinear, wrapping round the sphere, held at the poles
      const x = u * t.w - .5, y = Math.min(t.h - 1.001, Math.max(0, v * t.h - .5)), x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
      const xa = ((x0 % t.w) + t.w) % t.w, xb = (xa + 1) % t.w, ya = y0 * t.w, yb = Math.min(t.h - 1, y0 + 1) * t.w, L = t.L;
      return (L[ya + xa] + (L[ya + xb] - L[ya + xa]) * fx) * (1 - fy) + (L[yb + xa] + (L[yb + xb] - L[yb + xa]) * fx) * fy;
    }
    // a sun's face in device pixels: per pixel, its place on the map before any turn, how squarely it faces us (mu), its edge
    function prepSun(px) {
      const n = px * px, U = new Float32Array(n), V = new Float32Array(n), MU = new Float32Array(n), A = new Uint8ClampedArray(n), r = px / 2;
      for (let y = 0; y < px; y++) for (let x = 0; x < px; x++) {
        const sx = (x + .5 - r) / r, sy = (y + .5 - r) / r, d2 = sx * sx + sy * sy, i = y * px + x, a = Math.max(0, Math.min(1, (1 - Math.sqrt(d2)) * r + .5));
        if (!a) continue;
        const nz = Math.sqrt(Math.max(0, 1 - Math.min(1, d2)));
        U[i] = Math.atan2(sx, nz) / TAU + .5; V[i] = .5 - Math.asin(Math.max(-1, Math.min(1, sy))) / Math.PI; MU[i] = nz; A[i] = 255 * a;
      }
      const c = document.createElement('canvas'); c.width = c.height = px; const x = c.getContext('2d');
      return { c, x, img: x.createImageData(px, px), n, U, V, MU, A, px, at: -9 };
    }
    // paints it at time t: the map turns right to left (once every two or three minutes) and a second copy boils the
    // other way, faster (P.boil runs on in update). A sun is light, so there's no dark edge: its face colour runs all
    // the way out to the rim and toward its white-hot core in the middle, the boiling surface only shading it a little,
    // and the whole face goes whiter as a dying star heats up (P.whiten)
    function paintSun(Gm, P, t) {
      const T = mapData(P.k.map, Math.min(512, Math.max(64, 2 ** Math.ceil(Math.log2(Gm.px * 2))))); if (!T) return;
      const out = Gm.img.data, { n, U, V, MU, A } = Gm, turn = t * P.spin, boil = P.boil, wh = P.whiten;
      const [cr, cg, cb] = P.k.core, [fr, fg, fb] = P.k.face, tx = .22 * P.k.tex;
      for (let i = 0; i < n; i++) {
        const o = i * 4, a = A[i]; if (!a) { out[o + 3] = 0; continue; }
        const mu = MU[i], gr = .62 * lum(T, U[i] + turn, V[i]) + .38 * lum(T, U[i] + boil, V[i] * .96 + .02);
        const c = Math.pow(mu, 1.6) * .85, m = (.86 + .14 * mu) * (.9 + tx * (gr - .5));
        let r = fr + (cr - fr) * c, gg = fg + (cg - fg) * c, b = fb + (cb - fb) * c;
        if (wh) { r += (255 - r) * wh; gg += (255 - gg) * wh; b += (255 - b) * wh; }
        out[o] = r * m; out[o + 1] = gg * m; out[o + 2] = b * m; out[o + 3] = a;
      }
      Gm.x.putImageData(Gm.img, 0, 0); Gm.at = t;
    }
    // a flame looping off the edge: Rowan's three frames crossfaded round and round (1, 2, 3, 2), standing on the disc
    const FL = ['sun-prominence-01', 'sun-prominence-02', 'sun-prominence-03', 'sun-prominence-02'];
    function flame(F, x, y, rr, t, rgb, a) {
      const p = ((t * F.sp + F.ph) % 1) * 4, i = Math.floor(p), m = p - i, fw = rr * 1.15, bx = x + Math.sin(F.ang) * rr * .97, by = y - Math.cos(F.ang) * rr * .97;
      for (const [k, w] of [[FL[i], 1 - m], [FL[(i + 1) % 4], m]]) {
        const src = tint(k, rgb); if (!src || w <= 0) continue;
        const g = K.g; g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = Math.min(1, .85 * w * a);
        g.translate(bx, by); g.rotate(F.ang); g.drawImage(src, -fw / 2, -fw / 2 * .76, fw, fw / 2); g.restore();
      }
    }
    // the supernova after the star blows (u: seconds since): flash and spikes, two shock rings, the remnant growing
    // through its six stages (each stage's light reaches a different share of its picture: REM), the pulsar blinking
    const REM = [.153, .382, .376, .39, .396, .206], BLAST = 2.15;   // BLAST: seconds from a dying star's first throb to the blast
    function nova(x, y, u, ns) {   // ns: its size, by how close its star was
      const W = K.W, H = K.H, g = K.g;
      if (u < .6) {
        const f = clamp01(u / .55);
        g.save(); g.globalCompositeOperation = 'lighter'; g.fillStyle = `rgba(200,225,255,${.16 * (1 - f) * (1 - f)})`; g.fillRect(0, 0, W, H); g.restore();
        light(img('sn-flash'), x, y, (26 + 60 * ease(u / .3)) * ns, 1 - f);
        light(img('sn-spikes'), x, y, (50 + 110 * ease(u / .4)) * ns, (1 - f) * .9, .2);
      }
      for (const [d0, a0, k] of [[.05, .9, 1], [.4, .4, .9]]) {
        const s = (u - d0) / 2.3; if (s < 0 || s > 1) continue;
        light(img('sn-shock'), x, y, (6 + (W * .7 - 6) * ease(s)) * k / .78 * ns, a0 * Math.pow(1 - s, 1.5));
      }
      if (u > .35) {
        const q = clamp01((u - .35) / 27.5), env = Math.min(1, (u - .35) / 2.5) * Math.pow(1 - q, 1.3), dia = (8 + 37 * (1 - Math.pow(1 - q, 2.2))) * ns;
        const s = q * 5, i = Math.min(4, Math.floor(s)), m = s - i;
        light(img(`sn-remnant-0${i + 1}`), x, y, dia / (2 * REM[i]), env * (1 - m) * .9, u * .02);
        light(img(`sn-remnant-0${i + 2}`), x, y, dia / (2 * REM[i + 1]), env * m * .9, u * .02);
        if (u > .85) light(img('sn-pulsar'), x, y, 12 * ns, Math.min(1, (u - .85) / .6) * Math.pow(1 - q, 1.1) * (.25 + .75 * Math.pow(Math.max(0, Math.sin(u * TAU * 3.5)), 3)));
      }
    }
    function sun(demo, kindName, goes, near) {   // near: the test bar's pick, the near or the far end of its kind's distances
      const W = K.W, H = K.H, kind = kindName || pickKind(), k = SUNS[kind], c = goes ? R(.36, .46) : near == null ? R(...k.c) : k.c[near ? 1 : 0], r = k.d * K.GROW(c) / K.GROW(.45) / 2;
      const P = { k, spin: 1 / R(120, 170), boil: R(0, 1), spot: R(0, TAU), whiten: 0 }, ext = r * 2.3 + 2, cs = K.NEAR(2 * r), v = K.DRIFT(cs), ns = K.GROW(c) / K.GROW(.41);
      const y = goes ? R(H * .42, H * .58) : R(Math.max(H * .2, r * .75), Math.min(H * .8, H - r * .75)), mark = goes ? R(W * .42, W * .58) : 0;   // one that will blow sits mid-window and blows on its mark, near the middle
      let x = demo ? (goes ? mark : W * .7) : W + ext, t = R(0, 50), Gm = null, flareIn = R(12, 30), flare = -1;
      const flames = k.prom ? Array.from({ length: kind === 'giant' ? 2 : 1 }, () => ({ ang: R(-1.1, 1.1) + (Math.random() < .5 ? 0 : Math.PI), ph: R(0, 1), sp: R(.11, .16) })) : [];
      // a supernova's star blows on its mark (x0; Dylan, Oct 13): it starts to die just early enough, at the speed the ship is going, to blow there. The Supernova key's is placed so it goes 1.6 s after it shows
      // every sun passes behind the planets, holes, ships and comets, whatever its size (Dylan, Oct 19)
      const o = { z: 1, d: cs - 3, pv: v, sun: true, kind, nova: goes ? { at: demo ? 1.6 : null, t: -1, x0: mark, aim: demo, vk: 0 } : null };
      o.update = function (dt, kk) {
        const N = o.nova; t += dt; if (N && N.aim) { N.aim = false; x = N.x0 + v * kk * (N.at + BLAST); }   // the key's: set where, at this speed, it blows on its mark
        x -= (N && N.t >= 0 && N.t < BLAST ? N.vk : v * kk) * dt;   // dying, it keeps the speed it set off at, so a change of throttle can't push it off its mark
        if (flare < 0 && (flareIn -= dt) <= 0) { flare = 0; flareIn = R(18, 40); }
        if (flare >= 0 && (flare += dt) > 1.4) flare = -1;
        if (N && N.t < 0 && (N.at != null ? (N.at -= dt) <= 0 : x <= N.x0 + v * kk * BLAST)) { N.t = 0; N.vk = v * kk; x = N.x0 + N.vk * BLAST; }   // time to go: BLAST s from its mark (at top speed, before it's even in view)
        else if (N && N.t >= 0 && (N.t += dt) > 30) this.done = true;
        if (x < -ext - (N && N.t >= 0 ? 60 : 0)) this.done = true;
        // a dying star churns faster and burns whiter as it nears the end
        const nt = N && N.t >= 0 ? N.t : -1, u = nt < 0 ? 0 : Math.min(1, nt / 2);
        P.boil -= dt * P.spin * 2.4 * (1 + 5 * u * u);
        P.whiten = nt < 0 ? 0 : nt < 2 ? .6 * u * u : Math.min(1, .6 + .4 * (nt - 2) / .15);
      };
      o.draw = function () {
        const g = K.g, nt = o.nova ? o.nova.t : -1;
        // the supernova's first beats. Unrest: it throbs, the beat quickening from about once a second to four times,
        // each beat a little bigger, swelling more and more toward the end; it burns brighter and whiter, its glints
        // lengthen and a halo of light grows round it (the corona stays hugging the disc, keeping its slow turn).
        // Collapse: it falls in on itself, faster and faster, to a white-hot point. Then it's gone, into the flash.
        let swell = 1, bright = 1, halo = 0, corA = 1, glintK = 1, star = 1, core = 0;
        if (nt >= 0 && nt < 2) {
          const u = nt / 2, beat = Math.sin(TAU * (1.2 * nt + .7 * nt * nt * nt / 3));
          swell = 1 + .12 * u * u * u + .1 * Math.pow(u, 1.5) * beat;
          bright = 1 + .5 * u * u + .25 * u * beat; halo = u * u * (1 + .25 * beat); corA = (1 + .6 * u * u) * (.9 + .1 * Math.sin(nt * 17)); glintK = 1 + .6 * u * u;
        } else if (nt >= 2 && nt < 2.15) {
          const v = (nt - 2) / .15, inn = v * v * v;
          swell = 1.12 * (1 - .85 * inn); bright = 1.5; halo = 1 - inn; corA = 1.6 * (1 - v); glintK = 1.6 * (1 - v); core = v;
        } else if (nt >= 2.15) star = Math.max(0, 1 - (nt - 2.15) / .06);
        if (flare >= 0) bright *= 1 + .35 * Math.sin(flare / 1.4 * Math.PI);
        const rr = r * swell;
        if (star > 0) {
          const b0 = bright * star, cor = tint(k.corona, k.glow), cs = rr * .9 / RING[k.corona] * (1 + .03 * Math.sin(t * 1.05));
          K.glowAt(x, y, rr * (3.2 + 1.6 * halo), k.glow, (.22 + .3 * halo) * b0);   // its light, reaching far out
          light(cor, x, y, cs, k.ca * (.88 + .12 * Math.sin(t * .8 + 1)) * corA * b0, t * .015);
          light(cor, x, y, cs * 1.06, k.ca * .35 * corA * b0, -t * .011 + 1.3);
          const px = Math.max(4, Math.round(r * 2 * K.sc));
          if (!Gm || Gm.px !== px) Gm = prepSun(px);
          if (Gm.at < -1 || t - Gm.at > (nt >= 0 ? .05 : .1) || t < Gm.at) paintSun(Gm, P, t);
          if (Gm.at > -9) { g.save(); g.globalAlpha = star; g.drawImage(Gm.c, x - rr, y - rr, rr * 2, rr * 2); g.restore(); }
          K.glowAt(x, y, rr * 1.7, k.bloom, .55 * b0);   // bloom: the face's light spilling over its edge, so it glows
          K.glowAt(x, y, rr * .9, '255,255,255', (.22 + .3 * halo) * b0);   // white-hot in the middle
          if (k.glint) light(tint('sun-glints', k.glow), x, y, r * 6 * glintK, k.glint * (.78 + .22 * Math.sin(t * 2.3)) * bright * star * Math.min(1, glintK));
          for (const F of flames) flame(F, x, y, rr, t, k.glow, star * bright);
          if (flare >= 0) K.glowAt(x + Math.cos(P.spot) * rr * .55, y + Math.sin(P.spot) * rr * .55, rr * .7, '255,245,230', .5 * Math.sin(flare / 1.4 * Math.PI) * star);
          if (core > 0) K.glowAt(x, y, r * (.5 + .5 * core), '255,255,255', .9 * core);   // the white-hot point it falls into
        }
        if (nt >= 2.15) nova(x, y, nt - 2.15, ns);
      };
      return o;
    }

    // ---- wormhole ----
    // D: the mouth's width; the rim's ring is 56% of its picture wide, the tunnel's light reaches 32%, the far end's ring 48%.
    // The opening frames are scaled so their light reaches as far as the rim's (frame 1 stays small: it's the spark).
    const OPEN = [1, 2, 3, 4, 5, 6, 7, 8].map(i => `wormhole-open-0${i}`), OPEN90 = [.347, .282, .361, .361, .331, .374, .371, .308];
    function wormhole(demo) {
      const W = K.W, H = K.H, c = R(.32, .5), D = 19 * K.GROW(c) / K.GROW(.45), rim = D / .56, tun = D * .45 / .32, cs = K.NEAR(D * 1.2), v = K.DRIFT(cs);   // its rim and glow look about 1.2 D wide
      const OPEN_T = .75, SETTLE = .35, CLOSE_T = .6, FLASH = .35;
      let x = demo ? W * .69 : R(W * .7, W * .9), t = 0, hold = demo ? 9 : R(45, 70);   // open that long, or until it's nearly out of the window
      const y = R(H * .3, H * .7), o = { z: 1, d: cs - 1, pv: v, hole: true };
      o.update = function (dt, k) { t += dt; x -= v * k * dt; if (!demo && t > OPEN_T + SETTLE && t < OPEN_T + hold && x < W * .14) hold = t - OPEN_T; if (t > OPEN_T + hold + CLOSE_T + FLASH || x < -rim) this.done = true; };
      function frames(f, grow) {   // f: 0..7 along the opening, crossfading neighbours
        const i = Math.min(6, Math.floor(f)), m = Math.min(1, f - i);
        light(img(OPEN[i]), x, y, rim * .347 / OPEN90[i] * grow, 1 - m, t * .3);
        light(img(OPEN[i + 1]), x, y, rim * .347 / OPEN90[i + 1] * grow, m, t * .3);
      }
      o.draw = function () {
        const quiet = K.still && t === 0;   // with motion off it never runs, so it shows open
        const tc = t - OPEN_T - hold, sa = quiet ? 1 : t < OPEN_T ? 0 : clamp01((t - OPEN_T) / SETTLE) * (tc < 0 ? 1 : clamp01(1 - tc / .2));
        if (sa > 0) {
          K.glowAt(x, y, D * 1.15, '150,110,255', (.22 + .08 * Math.sin(t * 1.7)) * sa);
          light(img('wormhole-rim'), x, y, rim * 1.8, .1 * sa, t * .05);   // light bent round it, faint
          light(img('wormhole-tunnel'), x, y, tun, .55 * sa, -t * .35);
          for (const j of [0, .5]) { const p = (t / 4.5 + j) % 1; light(img('wormhole-tunnel'), x, y, tun * (1.35 - .9 * p), Math.sin(p * Math.PI) * .6 * sa, -t * .35 - p * 1.4); }
          light(img('wormhole-far-side'), x, y, D * .42 / .48 * (1 + .08 * Math.sin(t * 1.3)), .7 * sa, t * .2);
          light(img('wormhole-rim'), x, y, rim, .95 * sa, t * .25);
        }
        if (quiet) return;
        if (t < OPEN_T) frames(t / OPEN_T * 7, .3 + .7 * ease(t / OPEN_T));
        else if (tc < 0 && t < OPEN_T + SETTLE) light(img(OPEN[7]), x, y, rim * .347 / OPEN90[7], 1 - (t - OPEN_T) / SETTLE, t * .3);
        if (tc >= 0 && tc < CLOSE_T) frames(7 - tc / CLOSE_T * 7, .3 + .7 * (1 - ease(tc / CLOSE_T)));
        if (tc >= CLOSE_T) { const u = clamp01((tc - CLOSE_T) / FLASH); K.glowAt(x, y, D * 1.4, '220,200,255', (1 - u) * (1 - u)); light(img(OPEN[0]), x, y, rim, 1 - u); }
      };
      return o;
    }

    // ---- black hole ----
    // S: the side view's width (its band spans 97% of it); the shadow's radius is 14% of S, its centre 3.4% above the
    // picture's. It's alive (Dylan, Oct 13): the top-down disks swirl in its band (their light reaches 38% of their
    // width), crossfading so the turbulence keeps changing; hot clumps orbit through the band, the inner ones faster,
    // passing in front of the shadow and behind it, brighter on the left, where the disk comes toward us; the stars
    // behind it bend round it into arcs as the ship flies by (a point lens: each star near it shows twice, outside and
    // inside the Einstein ring, stretched round the hole); the inner disk flickers; and every so often the jets fire,
    // knots of light shooting out along them.
    const BHD = ['bh-disk-top', 'bh-disk-top-c', 'bh-disk-top-d', 'bh-photon-ring'];
    function disk(x, y, S, t, near) {   // near: the half in front of the shadow; otherwise the far half, behind it
      const g = K.g, ph = (t / 5) % BHD.length, i = Math.floor(ph), m = ph - i, size = .45 * S / .38;
      g.save(); g.beginPath(); g.rect(x - S, near ? y : y - S, 2 * S, S); g.clip();
      for (const [j, w] of [[i, 1 - m], [(i + 1) % BHD.length, m]]) {
        const im = img(BHD[j]); if (!im || w <= 0) continue;
        g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = .58 * w; g.translate(x, y); g.scale(1, .09); g.rotate(-t * TAU / 8);
        g.drawImage(im, -size / 2, -size / 2, size, size); g.restore();
      }
      g.restore();
    }
    // hot clumps on their orbits, going round clockwise seen from above, so the near side runs left to right like the
    // disks; each trails a short tail along its orbit
    function clumps(C, x, y, t, near) {
      for (const c of C) {
        const phi = c.ph - t * c.w, cs = Math.cos(phi), sn = Math.sin(phi);
        if ((sn > 0) !== near) continue;
        const lit = .55 + .45 * Math.max(0, -cs);
        for (let k = 3; k >= 0; k--) {
          const p2 = phi + k * .09;
          K.glowAt(x + c.a * Math.cos(p2), y + c.a * .09 * Math.sin(p2), c.s * (1 - k * .18), '255,244,222', lit * (k ? .45 / k : 1));
        }
      }
    }
    // the stars behind it, bent round it: two images of each star within reach, stretched along circles round the hole
    function lens(cx, cy, E, reach) {
      const g = K.g; g.save(); g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
      for (const s of K.stars) {
        const dx = s.x - cx, dy = s.y - cy, d = Math.hypot(dx, dy); if (d > reach || d < .3) continue;
        const u = d / E, q = Math.sqrt(u * u + 4), fade = Math.min(1, (reach - d) / (reach * .4)), ang = Math.atan2(dy, dx);
        for (const [r, a, mag] of [[E * (u + q) / 2, ang, (u / q + q / u + 2) / 4], [E * (q - u) / 2, ang + Math.PI, (u / q + q / u - 2) / 4]]) {
          if (r < E * .66) continue;   // that one falls inside the shadow
          const half = Math.min(Math.PI, (s.r + .3) / d);   // stretched round the hole by r / d, as a lens does
          g.strokeStyle = `rgba(${s.c},${Math.min(1, s.a * Math.sqrt(mag) * fade)})`; g.lineWidth = Math.max(.45, s.r * .9);
          g.beginPath(); g.arc(cx, cy, r, a - half, a + half); g.stroke();
        }
      }
      g.restore();
    }
    function blackhole(demo) {
      const W = K.W, H = K.H, c = R(.34, .5), S = 40.2 * K.GROW(c) / K.GROW(.45), cs = K.NEAR(S * .55), v = K.DRIFT(cs), rs = .14 * S, sy = -.034 * S, E = rs * 1.55;
      let x = demo ? W * .69 : W + S / 2, t = R(0, 40);
      const y = R(H * .38, H * .62), o = { z: 1, d: cs - 1, pv: v, bh: true };   // it reads about 0.55 S wide: the ring round the shadow and the bright band
      const C = Array.from({ length: 5 }, () => { const a = S * R(.17, .38); return { a, ph: R(0, TAU), w: TAU / (2.6 * Math.pow(a / (S * .17), 1.5)), s: S * R(.045, .065) }; });
      o.update = function (dt, k) { t += dt; x -= v * k * dt; if (x < -S * .6) this.done = true; };
      o.draw = function () {
        const g = K.g, cy = y + sy;
        const flick = (.9 + .06 * Math.sin(t * 7.3) + .04 * Math.sin(t * 13.1 + 1)) * (1 + .3 * Math.pow(Math.max(0, Math.sin(t * .29)), 40));
        // the stars round it: their light bends away, so where they were goes dark ...
        const gr = g.createRadialGradient(x, cy, rs * .9, x, cy, rs * 3.2);
        gr.addColorStop(0, 'rgba(1,4,9,.94)'); gr.addColorStop(.45, 'rgba(1,4,9,.6)'); gr.addColorStop(1, 'rgba(1,4,9,0)');
        g.fillStyle = gr; g.beginPath(); g.arc(x, cy, rs * 3.2, 0, TAU); g.fill();
        // ... and shows up again, bent round it (only there, where the originals are hidden, so nothing shows twice)
        lens(x, cy, E, rs * 3.2);
        // the jets fire every so often, knots of light shooting out along them (behind the shadow, so they leave its top and bottom)
        const jet = Math.pow(Math.max(0, Math.sin(t * TAU / 18)), 4);
        if (jet > .01) {
          light(img('bh-jets'), x, cy, S * .7, .6 * jet);
          for (let i = 0; i < 3; i++) { const f = (t * .8 + i / 3) % 1, off = rs + f * S * .62, a = jet * (1 - f) * .8; K.glowAt(x, cy - off, S * .045, '190,225,255', a); K.glowAt(x, cy + off, S * .045, '190,225,255', a); }
        }
        disk(x, y, S, t, false); clumps(C, x, y, t, false);
        g.fillStyle = '#000'; g.beginPath(); g.arc(x, cy, rs, 0, TAU); g.fill();
        light(img('bh-lensed-arc'), x, y, S, .95 * flick);
        g.save(); g.beginPath(); g.rect(x - S / 2, y - S / 2, S * .45, S); g.clip(); light(img('bh-lensed-arc'), x, y, S, .22 * flick); g.restore();
        disk(x, y, S, t, true); clumps(C, x, y, t, true);
        light(img('bh-disk-top-b'), x, cy, rs * 1.04 / .29, (.55 + .1 * Math.sin(t * 1.9)) * flick, t * .05);
      };
      return o;
    }

    // ---- into the window ----
    let demoN = -1;   // the mockup's test-bar Star key steps through the kinds, far and near in turn (kept for testing)
    K.MAKE.star = d => {
      if (!d) return sun(false);
      K.drop(o => o.sun); demoN++; const kind = ORDER[demoN % ORDER.length], near = (demoN + Math.floor(demoN / ORDER.length)) % 2 === 1;
      return sun(true, kind, false, near);
    };
    K.MAKE.nova = d => { if (d) K.drop(o => o.sun); return sun(d, Math.random() < .5 ? 'blue' : 'white', true); };
    K.MAKE.wormhole = d => { if (d) K.drop(o => o.hole); return wormhole(d); };
    K.MAKE.blackhole = d => { if (d) K.drop(o => o.bh); return blackhole(d); };
    // Dylan's times: a sun every 24 min give or take a quarter (Oct 19); a wormhole 60 to 90 min and a supernova 90 to
    // 120 (Dec 2; RATES holds their middles). A black hole waits 40 to 60 minutes: TIMERS, above
    Object.assign(K.RATES, { star: 1440, wormhole: 4500, nova: 6300 });
    Object.assign(K.WAIT, { wormhole: [60 * 60, 90 * 60], nova: [90 * 60, 120 * 60] });
    Object.assign(K.SLOT, { star: ['star'], nova: ['star'], wormhole: ['wormhole'], blackhole: ['blackhole'] });
  }

  // the window on a canopy: host = { hd: the .ph-hd element, practicing(): bool, zoom(): Panel size }
  globalThis.PHSpace = {
    create(host) { const Space = create(host); sightings(Space); return Space; }
  };
})();
