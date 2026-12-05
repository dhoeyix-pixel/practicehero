/* Practice Hero website: the live star field behind the whole page.
   Three depths of stars drift left, as if the panel's ship were flying right. Each star twinkles at its own pace, each
   depth slides at its own rate as the page scrolls (the near stars move most), and a shooting star crosses now and then.
   The Speed Ladder demo is the throttle: the stars pick up speed rung by rung, almost stop on HOLD, and streak into a
   short jump when the target is reached, together with the panel's window. Reduced motion: one still sky, drawn once.
   PHStars.create(canvas) gives { tick(ms), mode('idle' | 'run' | 'held' | 'reached', level 0 to 1), jump(), state() } */
(function () {
  'use strict';
  // stars per 100,000 px² of screen; radius (px) and brightness ranges; drift (px/s at idle); scroll parallax; twinkle depth
  const DEPTHS = [
    { per: 36, r: [.35, .8], a: [.25, .65], v: 3, par: .035, tw: .6 },
    { per: 10, r: [.6, 1.1], a: [.45, .9], v: 7, par: .09, tw: .4 },
    { per: 2.6, r: [.9, 1.7], a: [.75, 1], v: 16, par: .2, tw: .25, glow: true },
  ];
  const TINTS = [['#FFFFFF', .45], ['#DCEBFF', .33], ['#9CC8FF', .14], ['#FFDDBA', .08]];
  const THROTTLE = { idle: 1, held: .3, reached: 1.9, run0: 1.3, run1: 2.9 };   // multiples of the idle drift
  const JUMP = { peak: 60, up: .22, hold: .55, down: 1.6 };                       // seconds; peak is a multiple of idle
  const STREAK = .07;              // a fast star leaves a streak as long as the distance it covers in this many seconds
  const MAX_PX = 5e6, AREA_CAP = 2.4e6;

  function rng(a) {
    return () => {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const rgba = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };
  function sprite(tint, spikes) {
    const S = 64, h = S / 2, c = document.createElement('canvas');
    c.width = c.height = S;
    const g = c.getContext('2d'), rg = g.createRadialGradient(h, h, 0, h, h, h);
    rg.addColorStop(0, '#FFFFFF'); rg.addColorStop(.1, tint); rg.addColorStop(.3, rgba(tint, .22)); rg.addColorStop(1, rgba(tint, 0));
    g.fillStyle = rg; g.fillRect(0, 0, S, S);
    if (spikes) {
      for (const across of [true, false]) {
        const lg = across ? g.createLinearGradient(0, h, S, h) : g.createLinearGradient(h, 0, h, S);
        lg.addColorStop(0, rgba(tint, 0)); lg.addColorStop(.5, 'rgba(255,255,255,.85)'); lg.addColorStop(1, rgba(tint, 0));
        g.fillStyle = lg;
        if (across) g.fillRect(0, h - .6, S, 1.2); else g.fillRect(h - .6, 0, 1.2, S);
      }
    }
    return c;
  }

  function create(cv) {
    const ctx = cv && cv.getContext ? cv.getContext('2d') : null;
    if (!ctx) return null;
    const mq = matchMedia('(prefers-reduced-motion: reduce)');
    const glow = {}, flare = {};
    for (const [t] of TINTS) { glow[t] = sprite(t, false); flare[t] = sprite(t, true); }
    const offs = DEPTHS.map(() => 0);
    let W = 0, H = 0, dpr = 1, area = 0, stars = [];
    let mode = 'idle', level = 0, m = 1, jumpAt = -1, jumpFrom = 1, last = 0;
    let meteor = null, meteorIn = 5 + Math.random() * 6;

    function seed() {
      const R = rng(52013), k = Math.min(area, AREA_CAP) / 1e5;
      stars = DEPTHS.map(d => {
        const list = [];
        for (let i = Math.round(d.per * k); i > 0; i--) {
          let p = R(), tint = TINTS[0][0];
          for (const [t, w] of TINTS) { if ((p -= w) < 0) { tint = t; break; } }
          const r = d.r[0] + (d.r[1] - d.r[0]) * R() ** 1.8;
          list.push({ u: R(), v: R(), r, a: d.a[0] + (d.a[1] - d.a[0]) * R(), tw: R() * d.tw, w: .5 + R() * 1.6, ph: R() * 6.2832, tint, sp: !!d.glow && r > 1.5 });
        }
        return list.sort((x, y) => (x.tint > y.tint) - (x.tint < y.tint));   // grouped by tint, so fillStyle changes rarely
      });
    }
    function size() {
      const w = cv.clientWidth, h = cv.clientHeight;
      if (!w || !h) return false;
      let d = Math.min(window.devicePixelRatio || 1, 2);
      if (w * h * d * d > MAX_PX) d = Math.sqrt(MAX_PX / (w * h));
      // a phone's toolbar sliding away changes the height a little: keep the same stars then, and reseed only on real resizes
      const reseed = !area || Math.abs(w - W) > W * .15 || Math.abs(w * h - area) > area * .3;
      W = w; H = h; dpr = d;
      cv.width = Math.round(w * d); cv.height = Math.round(h * d);
      ctx.setTransform(d, 0, 0, d, 0, 0);
      if (reseed) { area = w * h; seed(); }
      return true;
    }

    function draw(t) {
      const still = mq.matches, sy = still ? 0 : (window.scrollY || 0);
      ctx.clearRect(0, 0, W, H);
      ctx.lineCap = 'round';
      DEPTHS.forEach((d, i) => {
        const pad = d.glow ? 14 : 2, WW = W + pad * 2, HH = H + pad * 2, ox = offs[i], oy = sy * d.par;
        const len = still ? 0 : Math.min(d.v * m * STREAK, W * .4);
        let fill = '';
        for (const s of stars[i]) {
          const x = ((s.u * WW - ox) % WW + WW) % WW - pad, y = ((s.v * HH - oy) % HH + HH) % HH - pad;
          let a = s.a;
          if (!still && s.tw) a *= 1 - s.tw * (.5 + .5 * Math.sin(t * s.w + s.ph));
          if (len > 1.5) {
            // a streak: a bright head where the star is, then a faint tail behind it, so it reads as light, not a rule
            const head = Math.min(len, 5 + s.r * 4);
            ctx.strokeStyle = s.tint; ctx.lineWidth = Math.max(s.r * (d.glow ? 1.2 : 1), 1 / dpr);
            ctx.globalAlpha = Math.min(1, a * 1.2);
            ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + head, y); ctx.stroke();
            if (len > head) { ctx.globalAlpha = a * .3; ctx.beginPath(); ctx.moveTo(x + head, y); ctx.lineTo(x + len, y); ctx.stroke(); }
          } else if (d.glow) {
            const z = s.r * (s.sp ? 15 : 8);
            ctx.globalAlpha = a;
            ctx.drawImage((s.sp ? flare : glow)[s.tint], x - z / 2, y - z / 2, z, z);
          } else {
            const z = Math.max(s.r * 2, 1 / dpr);
            ctx.globalAlpha = a;
            if (fill !== s.tint) ctx.fillStyle = fill = s.tint;
            ctx.fillRect(x - z / 2, y - z / 2, z, z);
          }
        }
      });
      ctx.globalAlpha = 1;
      if (meteor && !still) drawMeteor();
    }

    function stepMeteor(dt) {
      if (meteor) {
        meteor.age += dt; meteor.x += meteor.vx * dt; meteor.y += meteor.vy * dt;
        if (meteor.age >= meteor.life) meteor = null;
      } else if ((meteorIn -= dt) <= 0) {
        meteorIn = 10 + Math.random() * 16;
        if (jumpAt >= 0 || m > 3) return;
        const th = (14 + Math.random() * 16) * Math.PI / 180, sp = 650 + Math.random() * 400;   // leftward, dipping 14 to 30 degrees
        meteor = { x: W * (.3 + Math.random() * .75), y: H * Math.random() * .5, vx: -Math.cos(th) * sp, vy: Math.sin(th) * sp, sp,
          age: 0, life: .7 + Math.random() * .45, tail: 110 + Math.random() * 70 };
      }
    }
    function drawMeteor() {
      const M = meteor, k = Math.sin(Math.PI * Math.min(1, M.age / M.life));
      const tx = M.x - M.vx / M.sp * M.tail, ty = M.y - M.vy / M.sp * M.tail;
      const g = ctx.createLinearGradient(M.x, M.y, tx, ty);
      g.addColorStop(0, `rgba(255,255,255,${(.95 * k).toFixed(3)})`); g.addColorStop(.25, `rgba(190,220,255,${(.45 * k).toFixed(3)})`); g.addColorStop(1, 'rgba(120,180,255,0)');
      ctx.strokeStyle = g; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(M.x, M.y); ctx.lineTo(tx, ty); ctx.stroke();
      ctx.globalAlpha = k; ctx.drawImage(glow['#DCEBFF'], M.x - 4.5, M.y - 4.5, 9, 9); ctx.globalAlpha = 1;
    }

    function tick(ms) {
      if (!W && !size()) return;
      if (mq.matches) return;                     // the still sky is drawn when the page opens and on each resize
      const t = ms / 1000, dt = last ? Math.min(.05, Math.max(0, t - last)) : 0;
      last = t;
      const goal = mode === 'run' ? THROTTLE.run0 + (THROTTLE.run1 - THROTTLE.run0) * level : (THROTTLE[mode] || 1);
      if (jumpAt >= 0) {
        const j = Math.max(0, t - jumpAt), up = JUMP.up, top = up + JUMP.hold;
        if (j < up) m = jumpFrom + (JUMP.peak - jumpFrom) * (j / up) ** 2;
        else if (j < top) m = JUMP.peak;
        else if (j < top + JUMP.down) m = JUMP.peak + (goal - JUMP.peak) * (1 - (1 - (j - top) / JUMP.down) ** 3);
        else { jumpAt = -1; m = goal; }
      } else m += (goal - m) * (1 - Math.exp(-dt * 2.4));
      DEPTHS.forEach((d, i) => { offs[i] = (offs[i] + d.v * m * dt) % (W + (d.glow ? 28 : 4)); });
      stepMeteor(dt);
      draw(t);
    }

    if ('ResizeObserver' in window) new ResizeObserver(() => { if (size() && mq.matches) draw(0); }).observe(cv);
    else addEventListener('resize', () => { if (size() && mq.matches) draw(0); });
    const onMotion = () => { last = 0; if (mq.matches && W) draw(0); };
    if (mq.addEventListener) mq.addEventListener('change', onMotion); else if (mq.addListener) mq.addListener(onMotion);
    if (size()) draw(0);

    const api = {
      tick,
      mode(name, lv) { mode = name; if (lv != null) level = Math.max(0, Math.min(1, lv)); },
      jump() { if (mq.matches) return; jumpFrom = m; jumpAt = performance.now() / 1000; meteor = null; },
      state: () => ({ mode, level, speed: +m.toFixed(2), stars: stars.map(l => l.length), W, H, dpr: +dpr.toFixed(2) }),
    };
    window.PHStars.last = api;
    return api;
  }
  window.PHStars = { create };
})();
