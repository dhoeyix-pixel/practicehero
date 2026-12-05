// Practice Hero — hand-inked layer (redesign: Hull direction, Inked finish)
//
// Ported from the approved mockup v107 ("hand-inked layer", mockup L4569–4798). The brush
// (rng, poly, stroke, outline, crack, hatch, chip, dash, scratch, scuffs, build) is byte-for-byte
// the mockup's, so a part with the same kind, seed, size, borders and bay gets the same `d`.
// App changes (handoff §4, Phase 0):
//   - Seeds are explicit: data-ink="<seed>" on the part, or a module plate's data-sec-key (10.1.0's section attribute)
//     (MODULE_SEEDS). No running counters: draw() rebuilds lists, so a counter would redraw new
//     marks every render. A part with no seed is skipped and logged, never given a random one.
//   - A path cache keyed kind|seed|W|H|borders|bay, so redrawing a rebuilt part is a lookup.
//   - Roots are set by the app (setRoots); parts that leave the DOM are unobserved.
//   - Anything inside .lock or [data-no-ink] (e.g. a drag clone) is never inked.
// Every inked part carries an <svg class="ink"> as its first child; CSS (hull.css) shows it.
(function () {
  'use strict';
  if (globalThis.PHInk) return;

  const NS = 'http://www.w3.org/2000/svg', K2 = Math.SQRT2 - 1, SL = Math.SQRT1_2;
  const PARTS = [['.mod', 'plate'], ['.ph-hd', 'canopy'], ['.ph-ann', 'lip'], ['.ph-ft', 'foot'], ['.btn', 'key'], ['.sq', 'key'],
    ['.ico', 'key'], ['.chips button', 'chip'], ['.opt-pill', 'chip'], ['.hdk-cap', 'hd'], ['.set-plate', 'splate'],
    ['.phk', 'frame'], ['.phk-hd', 'canopy'], ['.phk-key', 'chip'], ['.phk-clr', 'chip'], ['.ph-tab', 'key'], ['.tx-act', 'splate'], ['.ph-base', 'base']];
  // cut corners, base line weight, chance of a pen lift on a lit edge, number of scuffs, and the zones
  // scuffs may sit in: [edge, from, to, max depth], from/to in px along the edge (negative = from the far end)
  const KIND = {
    plate:  { cut: { tr: 10, bl: 10 }, w: 3, lift: .55, n: 9, zones: [['t', 14, -22, 8], ['t', 14, -22, 8], ['b', 14, -12, 7], ['b', 14, -12, 7], ['l', 4, 12, 6], ['l', 28, 35, 6], ['r', 13, 30, 6]] },
    canopy: { cut: { tl: 14, tr: 14 }, w: 3.2, lift: .3, n: 3, frame: 4.5, zones: [['b', 22, -22, 4], ['t', 20, -20, 4]] },
    lip:    { cut: { bl: 9, br: 9 }, w: 2.9, lift: .3, n: 4, skip: 'top', zones: [['b', 20, -20, 8], ['b', 20, -20, 8], ['t', 24, -24, 6]] },
    foot:   { cut: { bl: 8, br: 8 }, w: 3, lift: .45, n: 8, zones: [['t', 16, -16, 8], ['b', 16, -16, 8], ['f', 84, -110, 16, -16], ['f', 84, -110, 16, -16]] },
    key:    { cut: { tl: 1.5, tr: 1.5, br: 1.5, bl: 1.5 }, w: 1.8, lift: .2, n: 1, p: .4, bevel: true, zones: [['t', 4, -4, 3.5], ['b', 4, -4, 3.5]] },
    chip:   { cut: { tl: 1.2, tr: 1.2, br: 1.2, bl: 1.2 }, w: 1.55, lift: 0, n: 0 },
    hd:     { cut: { tl: 2, tr: 2, br: 2, bl: 2 }, w: 2.2, lift: .2, n: 3, zones: [['t', 7, -7, 4.5], ['b', 7, -7, 4.5]] },
    frame:  { cut: { tr: 16, bl: 16 }, w: 3.4, lift: .45, n: 10, zones: [['t', 22, -30, 9], ['t', 22, -30, 9], ['b', 22, -22, 9], ['b', 22, -22, 9], ['l', 12, 60, 7], ['r', 24, 80, 7]] },
    splate: { cut: { tr: 10, bl: 10 }, w: 3, lift: .55, n: 8, zones: [['t', 14, -22, 8], ['t', 14, -22, 8], ['b', 14, -12, 7], ['b', 14, -12, 7], ['l', 4, 12, 6], ['l', 28, 35, 6], ['r', 13, 30, 6]] },
    // the panel's inked base edge (Angled cut): the popup frame's weight and band, only along the bottom and the cut
    base:   { cut: { bl: 16 }, w: 3.4, lift: .3, n: 2, frame: 4.5, only: 'bottom', zones: [['b', 30, -30, 6], ['b', 30, -30, 6]] }
  };
  // Module plate seeds (handoff Appendix A), by the app's section keys. The mockup derived these
  // from its own module names (loop, ladder, speed, pitch, met, session).
  const MODULE_SEEDS = { loop: 855873, speedLadder: 856135, speed: 911437, transpose: 887680, metronome: 863661, session: 911699 };

  const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const sub = r => rng((r() * 4294967296) >>> 0);   // one draw from the parent, so a part's sequence never depends on its size
  const f = v => Math.round(v * 10) / 10;

  // the part's outline as a clockwise polygon, inset by d, with 45° cuts at the given corners
  function poly(W, H, c, d) {
    const k = d * K2, v = [];
    if (c.tl) v.push([d, c.tl + k], [c.tl + k, d]); else v.push([d, d]);
    if (c.tr) v.push([W - c.tr - k, d], [W - d, c.tr + k]); else v.push([W - d, d]);
    if (c.br) v.push([W - d, H - c.br - k], [W - c.br - k, H - d]); else v.push([W - d, H - d]);
    if (c.bl) v.push([c.bl + k, H - d], [d, H - c.bl - k]); else v.push([d, H - d]);
    return v;
  }

  // one brush stroke along a polyline: the pen comes down on a fine tip, presses and wavers, and lifts off
  function stroke(pts, w, r, tin, tout, wob) {
    const f1 = .5 + r() * 1.3, f2 = 2 + r() * 3, p1 = r() * 6.3, p2 = r() * 6.3, p3 = r() * 6.3;
    const seg = []; let len = 0;
    for (let i = 1; i < pts.length; i++) { const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); seg.push(l); len += l; }
    if (len < .6) return '';
    const steps = Math.max(4, Math.ceil(len / 1.5)), ti = Math.min(.48, tin / len), to = Math.min(.48, tout / len);
    const A = [], B = [];
    let i = 0, acc = 0;
    for (let j = 0; j <= steps; j++) {
      const s = j / steps, at = s * len;
      while (i < seg.length - 1 && acc + seg[i] < at) acc += seg[i++];
      const a = pts[i], b = pts[i + 1], sl = seg[i] || 1, t = Math.min(1, (at - acc) / sl);
      const tx = (b[0] - a[0]) / sl, ty = (b[1] - a[1]) / sl, off = wob * Math.sin(s * f1 * 6.28 + p3);
      const x = a[0] + (b[0] - a[0]) * t - ty * off, y = a[1] + (b[1] - a[1]) * t + tx * off;
      const e = Math.max(0, Math.min(1, s / ti, (1 - s) / to)), ease = Math.sin(e * 1.5708);
      const hw = Math.max(.1, w * ease * (1 + .2 * Math.sin(s * f1 * 6.28 + p1) + .09 * Math.sin(s * f2 * 6.28 + p2)) / 2);
      A.push(f(x - ty * hw) + ',' + f(y + tx * hw)); B.push(f(x + ty * hw) + ',' + f(y - tx * hw));
    }
    return 'M' + A.join('L') + 'L' + B.reverse().join('L') + 'Z';
  }

  // a part's outline: one stroke per edge, heavier on the shadow side, a pen lift on some long lit edges,
  // ends that run a hair past the corners. Recessed edges (a hole, a window) are weighted the other way.
  function outline(v, w, r, o) {
    let d = '';
    for (let i = 0; i < v.length; i++) {
      const a = v[i], b = v[(i + 1) % v.length], dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy);
      const g = r(), gp = r(), gs = r(), j1 = r(), j2 = r(), e0 = r(), e1 = r(), t0 = r(), t1 = r(), rA = sub(r), rB = sub(r);
      const ux = dx / (len || 1), uy = dy / (len || 1), nx = uy, ny = -ux;
      if (len < 1 || (o.skip === 'top' && ny < -.9) || (o.only === 'bottom' && ny < .5)) continue;   // only: 'bottom' keeps just the edges that face down
      const lit = -(nx + ny) * SL, ww = w * (1 - .42 * lit * (o.recess ? -1 : 1));
      const runs = (!o.recess && lit > .3 && len > 46 && g < (o.lift || 0))
        ? (() => { const at = (.3 + gp * .4) * len, gap = 2.5 + gs * 4; return [[0, at - gap / 2, 0, 1, rA], [at + gap / 2, len, 1, 0, rB]]; })()
        : [[0, len, 0, 0, rA]];
      for (const [s0, s1, liftIn, liftOut, rr] of runs) {
        const x0 = s0 - (liftIn ? 0 : e0 * 1.1), x1 = s1 + (liftOut ? 0 : e1 * 1.1);
        const P = (s, j) => [a[0] + ux * s + nx * j, a[1] + uy * s + ny * j];
        const pts = [P(x0, 0), P(x0 + (x1 - x0) * .35, (j1 - .5) * .7), P(x0 + (x1 - x0) * .68, (j2 - .5) * .7), P(x1, 0)];
        d += stroke(pts, ww, rr, liftIn ? 2.5 + t0 * 3 : .7 + t0 * 1.1, liftOut ? 2.5 + t1 * 3 : .7 + t1 * 1.1, .18);
      }
    }
    return d;
  }

  // a crack: starts on the outline, runs inward in a couple of jagged steps, sometimes forks
  function crack(x, y, ang, len, w, r, jag = 1.3) {
    const n = 2 + (r() * 2 | 0), fork = r(), fj = r(), fs = r(), fl = r(), pts = [[x, y]];
    let a = ang;
    for (let i = 0; i < n; i++) { const l = len / n * (.7 + r() * .6); x += Math.cos(a) * l; y += Math.sin(a) * l; pts.push([x, y]); a += (r() - .5) * jag; }
    let d = stroke(pts, w, r, .5, len * .55, 0);
    if (fork < .5) {
      const j = 1 + (fj * (pts.length - 2) | 0), b = ang + (fs < .5 ? -1 : 1) * (.6 + fl * .6), bl = len * (.3 + fl * .3);
      d += stroke([pts[j], [pts[j][0] + Math.cos(b) * bl, pts[j][1] + Math.sin(b) * bl]], w * .7, r, .3, bl * .6, 0);
    }
    return d;
  }
  // hatching: a few short parallel strokes set in from an edge
  function hatch(x, y, ang, n, len, gap, w, r) {
    const ux = Math.cos(ang), uy = Math.sin(ang); let d = '';
    for (let i = 0; i < n; i++) {
      const o = (i - (n - 1) / 2) * gap, l = len * (.7 + r() * .45), s = (r() - .5) * 1.2;
      const cx = x - uy * o + ux * s, cy = y + ux * o + uy * s;
      d += stroke([[cx - ux * l / 2, cy - uy * l / 2], [cx + ux * l / 2, cy + uy * l / 2]], w, r, l * .35, l * .45, 0);
    }
    return d;
  }
  // a chip: a little wedge of ink where the paint has worn through at the edge
  function chip(px, py, ux, uy, ix, iy, size, r) {
    const b = size * (.8 + r() * .5), h = size * (.45 + r() * .35), sk = (r() - .5) * size * .6;
    return 'M' + f(px - ux * b / 2) + ',' + f(py - uy * b / 2) + 'L' + f(px + ux * sk + ix * h) + ',' + f(py + uy * sk + iy * h) + 'L' + f(px + ux * b / 2) + ',' + f(py + uy * b / 2) + 'Z';
  }
  // an inner contour: a short line running parallel to an edge, like a bevel drawn in
  function dash(ax, ay, bx, by, w, r) {
    const mx = (ax + bx) / 2 + (r() - .5) * .5, my = (ay + by) / 2 + (r() - .5) * .5;
    return stroke([[ax, ay], [mx, my], [bx, by]], w, r, 2 + r() * 3, 2.5 + r() * 4, .12);
  }

  // a scratch: two thin strokes running side by side, like something dragged across the paint
  function scratch(x, y, ang, len, w, r) {
    const ux = Math.cos(ang), uy = Math.sin(ang), gap = 1.6 + r() * .8, l2 = len * (.6 + r() * .3), sh = (r() - .5) * 4;
    return stroke([[x - ux * len / 2, y - uy * len / 2], [x + ux * len / 2, y + uy * len / 2]], w, r, len * .3, len * .45, .1)
      + stroke([[x - uy * gap - ux * (l2 / 2 - sh), y + ux * gap - uy * (l2 / 2 - sh)], [x - uy * gap + ux * (l2 / 2 + sh), y + ux * gap + uy * (l2 / 2 + sh)]], w * .8, r, l2 * .3, l2 * .45, .1);
  }

  function scuffs(k, W, H, r, ins) {
    let d = '';
    const at = (v, span) => v < 0 ? span + v : v;
    for (let i = 0; i < (k.n || 0); i++) {
      const zi = r(), u = r(), v = r(), type = r(), q1 = r(), q2 = r(), q3 = r(), q4 = r(), keep = r(), rr = sub(r);
      if (k.p != null && keep > k.p) continue;
      const z = k.zones[(zi * k.zones.length) | 0];
      if (z[0] === 'f') {
        // a free mark out in an open field of the plate
        const x0 = at(z[1], W), x1 = Math.max(x0, at(z[2], W)), y0 = at(z[3], H), y1 = Math.max(y0, at(z[4], H));
        const x = x0 + u * (x1 - x0), y = y0 + v * (y1 - y0), ang = (q1 - .5) * 1.2 + (q4 < .5 ? 0 : Math.PI);
        d += type < .55 ? crack(x, y, ang, 8 + q2 * 8, 1.2 + q3 * .45, rr, .7) : scratch(x, y, ang * .5, 6 + q2 * 7, .85 + q3 * .3, rr);
        continue;
      }
      const side = z[0], span = side === 't' || side === 'b' ? W : H;
      const a0 = at(z[1], span), a1 = Math.max(a0, at(z[2], span)), pos = a0 + u * (a1 - a0);
      const room = Math.max(1.5, z[3] - ins), small = z[3] < 5;
      // a point on the outline, the direction along the edge, and the direction into the part
      const [px, py, ux, uy, ix, iy] = { t: [pos, ins, 1, 0, 0, 1], b: [pos, H - ins, 1, 0, 0, -1], l: [ins, pos, 0, 1, 1, 0], r: [W - ins, pos, 0, 1, -1, 0] }[side];
      const t = small ? (type < .5 ? 0 : type < .7 ? .6 : .95) : type;
      if (t < .34) {
        // contour crack: leaves the outline at a slant and follows the edge in, sometimes forking
        const dir = q1 < .5 ? 1 : -1, len = small ? 5 + q2 * 5 : 8 + q2 * 8;
        const tilt = Math.min(.62, Math.asin(Math.min(1, room / len))) * (.78 + q3 * .22);
        const ax = ux * dir, ay = uy * dir, turn = (ax * iy - ay * ix) > 0 ? 1 : -1;
        d += crack(px, py, Math.atan2(ay, ax) + turn * tilt, len, small ? 1 + q4 * .3 : 1.25 + q4 * .5, rr, .5);
      } else if (t < .52) {
        const inset = Math.min(room, 3.6 + q1 * 2.4), dir = q2 < .5 ? 1 : -1;
        d += scratch(px + ix * (inset - ins + 1), py + iy * (inset - ins + 1), Math.atan2(uy, ux) + dir * (.08 + q3 * .26), 6 + q4 * 8, .85 + q3 * .3, rr);
      } else if (t < .64) {
        d += crack(px, py, Math.atan2(iy, ix) + (q1 - .5) * 1.1, Math.min(room + .5, 3.5 + q2 * 4), 1.1 + q3 * .45, rr);
      } else if (t < .74) {
        const inset = 3.4 + q1 * 1.4, ang = Math.atan2(uy, ux) + (q2 < .5 ? 1 : -1) * (.95 + q3 * .3);
        const sl = Math.min(6.5, Math.max(2.5, (z[3] - inset) * 1.7));
        d += hatch(px + ix * (inset - ins), py + iy * (inset - ins), ang, 2 + (q4 * 3 | 0), sl, 1.7 + q2 * .6, .9 + q3 * .35, rr);
      } else if (t < .88) {
        const inset = 3.6 + q1, l = 10 + q2 * 16, ox = ix * (inset - ins), oy = iy * (inset - ins);
        d += dash(px - ux * l / 2 + ox, py - uy * l / 2 + oy, px + ux * l / 2 + ox, py + uy * l / 2 + oy, 1 + q3 * .35, rr);
      } else {
        d += chip(px, py, ux, uy, ix, iy, small ? 2.6 : 3.4 + q2 * 1.6, rr);
      }
    }
    return d;
  }

  function build(kind, W, H, r, bay) {
    const k = KIND[kind], ins = k.w * .6;
    let fill = '', d = outline(poly(W, H, k.cut, ins), k.w, r, k);
    if (k.frame) {
      const ring = p => 'M' + p.map(q => f(q[0]) + ',' + f(q[1])).join('L') + 'Z';
      // a bottom-only frame draws its band along the bottom and the cut, stopping 5px short of the right edge for the line's tapered end
      fill = k.only === 'bottom' ? ring([[0, H - k.cut.bl], [k.cut.bl, H], [W - 5, H], [W - 5, H - k.frame], [k.cut.bl + k.frame * K2, H - k.frame], [k.frame, H - k.cut.bl - k.frame * K2]]) : ring(poly(W, H, k.cut, 0)) + ring(poly(W, H, k.cut, k.frame));
      d += outline(poly(W, H, k.cut, k.frame), 1.5, r, { recess: true, only: k.only });
    }
    if (bay) d += outline(poly(bay[2], bay[3], { bl: 7 }, -1.1).map(([x, y]) => [x + bay[0], y + bay[1]]), 1.9, r, { recess: true });
    d += scuffs(k, W, H, r, ins);
    if (k.bevel) {
      const g = r(), x = r(), l = r(), rr = sub(r);
      if (W >= 60 && g < .55) { const len = 8 + l * 14, x0 = 6 + x * Math.max(0, W - 12 - len), y = H - 3.3; d += dash(x0, y, x0 + len, y, .8, rr); }
    }
    return [fill, d];
  }

  // ── path cache (handoff §4): kind|seed|W|H|borders|bay → [fill, d] ──
  const CACHE_MAX = 600;
  const cache = new Map();
  function paths(kind, seed, W, H, borders, bay) {
    const key = kind + '|' + seed + '|' + W + '|' + H + '|' + borders + '|' + (bay ? bay.join(',') : '');
    let p = cache.get(key);
    if (p) { cache.delete(key); cache.set(key, p); return p; }   // keep recently used at the end
    p = build(kind, W, H, rng(seed), bay);
    cache.set(key, p);
    if (cache.size > CACHE_MAX) cache.delete(cache.keys().next().value);
    return p;
  }

  function draw(el) {
    const svg = el._ink; if (!svg || !svg.isConnected) return;
    const W = el.offsetWidth, H = el.offsetHeight; if (!W || !H) return;
    const cs = getComputedStyle(el), bl = parseFloat(cs.borderLeftWidth) || 0, bt = parseFloat(cs.borderTopWidth) || 0,
      br = parseFloat(cs.borderRightWidth) || 0, bb = parseFloat(cs.borderBottomWidth) || 0;
    let bay = null;
    if (el._inkKind === 'plate') {
      const b = el.querySelector('.mod-in'), bd = el.querySelector('.mod-bd');
      if (b && bd) bay = [bd.offsetLeft + b.offsetLeft, bd.offsetTop + b.offsetTop, b.offsetWidth, b.offsetHeight];
    } else if (el._inkKind === 'splate') {
      const b = el.querySelector(':scope > .set-bay');
      if (b && b.offsetWidth && b.offsetHeight) bay = [b.offsetLeft, b.offsetTop, b.offsetWidth, b.offsetHeight];
    }
    const key = [W, H, bl, bt, br, bb, bay].join();
    if (key === el._inkKey) return;
    el._inkKey = key;
    svg.style.cssText = `left:${-bl}px;top:${-bt}px;width:calc(100% + ${bl + br}px);height:calc(100% + ${bt + bb}px)`;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    const [fill, ink] = paths(el._inkKind, el._inkSeed, W, H, [bl, bt, br, bb].join(','), bay);
    svg.firstChild.setAttribute('d', fill);
    svg.lastChild.setAttribute('d', ink);
  }

  function seedFor(el) {
    if (el.dataset.ink) return +el.dataset.ink;
    if (el.dataset.secKey && MODULE_SEEDS[el.dataset.secKey] != null) return MODULE_SEEDS[el.dataset.secKey];
    return null;
  }

  const observed = new Set();
  const ro = new ResizeObserver(es => es.forEach(e => draw(e.target)));
  let rootsFn = () => [];
  const unseeded = new WeakSet();

  // give every inkable part its layer; re-adds it if a re-render wiped the part's contents
  function scan() {
    const roots = rootsFn().filter(Boolean);
    for (const [sel, kind] of PARTS) roots.forEach(r => r.querySelectorAll(sel).forEach(el => {
      if (el.closest('.lock') || el.closest('[data-no-ink]')) return;
      if (!el._inkKind) {
        const seed = seedFor(el);
        if (seed == null) {
          if (!unseeded.has(el)) { unseeded.add(el); console.warn('[PH ink] part has no seed, left uninked:', kind, el); }
          return;
        }
        el._inkKind = kind; el._inkSeed = seed;
      }
      if (!observed.has(el)) { observed.add(el); ro.observe(el); }
      if (!el._ink || !el._ink.isConnected) {
        const s = document.createElementNS(NS, 'svg');
        s.setAttribute('class', 'ink'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('preserveAspectRatio', 'none');
        const fl = document.createElementNS(NS, 'path'); fl.setAttribute('class', 'fl'); fl.setAttribute('fill-rule', 'evenodd');
        s.append(fl, document.createElementNS(NS, 'path'));
        el.insertBefore(s, el.firstChild); el._ink = s; el._inkKey = '';
        draw(el);
      }
    }));
    // parts that left the DOM stop being observed
    for (const el of observed) if (!el.isConnected) { ro.unobserve(el); observed.delete(el); }
  }

  // one scan per frame, however many syncs ask for it
  let scanQueued = false;
  function scheduleScan() {
    if (scanQueued) return;
    scanQueued = true;
    requestAnimationFrame(() => { scanQueued = false; scan(); });
  }

  globalThis.PHInk = {
    scan, scheduleScan,
    setRoots(fn) { rootsFn = fn; },
    redraw: () => { for (const el of observed) { el._inkKey = ''; draw(el); } },
    seeds: MODULE_SEEDS,
    // the brush, for anything that draws its own marks (the onboarding's blast shield, the docking bay)
    kit: { rng, sub, stroke, scuffs, poly, outline },
    // for tests: the same build the mockup runs, and the cache
    _test: { build, paths, cache, KIND, PARTS }
  };
})();
