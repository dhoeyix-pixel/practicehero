// Practice Hero — window art loader (redesign, Phase 0)
//
// Rowan's window art, unpacked from the approved mockup by tools/extract-art.cjs into art/ (webp files
// plus art/art-meta.js, which sets PH_ART_META: each image's settings and file name).
// Nothing is inlined: each image is fetched from the package the first time it's asked for.
//
// The window reads pixels back (getImageData) from planets and sightings, so an image must never taint
// the canvas. First choice: a plain load of the web-accessible file, checked once by reading a pixel back. If that fails, the background
// service worker fetches the bytes (as it does for the metronome samples) and the image is loaded
// from a same-origin blob: URL. Either way the caller gets the same <img> straight away.
(function () {
  'use strict';
  if (globalThis.PHArt) return;
  const META = globalThis.PH_ART_META || { ART: {}, PLANETS: {}, SIGHTS: {} };
  const imgs = new Map();
  let relayOnly = false;   // set once a direct load fails or taints; later images go straight to the relay

  function viaRelay(im, file) {
    if (!globalThis.chrome || !chrome.runtime || !chrome.runtime.sendMessage) return;   // site: no extension to ask
    try {
      chrome.runtime.sendMessage({ type: 'ph_fetch_art', file }, resp => {
        if (chrome.runtime.lastError || !resp || !resp.ok) {
          console.warn('[PH] art load failed (' + file + '):', (chrome.runtime.lastError && chrome.runtime.lastError.message) || (resp && resp.error) || 'no response');
          return;
        }
        const bin = atob(resp.b64), bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        im.removeAttribute('crossorigin');
        im.src = URL.createObjectURL(new Blob([bytes], { type: 'image/webp' }));
      });
    } catch (e) { console.warn('[PH] art relay threw (' + file + '):', e.message); }
  }

  // Can a canvas read this image back? Checked once, on the first image that loads.
  let probed = false;
  function probe(im) {
    if (probed) return;
    probed = true;
    try {
      const c = document.createElement('canvas'); c.width = c.height = 1;
      const x = c.getContext('2d'); x.drawImage(im, 0, 0, 1, 1); x.getImageData(0, 0, 1, 1);
    } catch (e) {
      console.warn('[PH] art taints the canvas; loading it through the background instead');
      relayOnly = true;
      for (const [f, other] of imgs) if (!other.src.startsWith('blob:')) viaRelay(other, f);
    }
  }

  // An <img> for an art file, created on first use and shared after that.
  // A plain load of the web-accessible file reads back fine on YouTube (checked Oct 14 in Chrome stable);
  // the relay is the fallback if a load fails or the probe ever finds the canvas tainted.
  function img(file) {
    let im = imgs.get(file);
    if (im) return im;
    im = new Image();
    im.decoding = 'async';
    imgs.set(file, im);
    if (relayOnly) { viaRelay(im, file); return im; }
    im.addEventListener('load', () => { if (!im.src.startsWith('blob:')) probe(im); });
    im.addEventListener('error', () => { if (im.src.startsWith('blob:')) return; relayOnly = true; viaRelay(im, file); }, { once: true });
    im.src = (globalThis.PH_ART_BASE || 'art/') + file;   // site: beside the page
    return im;
  }

  // Resolves once the image can be drawn (and read back) on a canvas.
  function ready(file) {
    const im = img(file);
    return new Promise(res => {
      const ok = () => im.complete && im.naturalWidth > 0;
      if (ok()) return res(im);
      const on = () => { if (ok()) { im.removeEventListener('load', on); res(im); } };
      im.addEventListener('load', on);
    });
  }

  globalThis.PHArt = {
    meta: META,
    img, ready,
    ship: kind => img(META.ART[kind].file),
    planet: key => img(META.PLANETS[key]),
    sight: key => img(META.SIGHTS[key]),
    crest: () => img(META.crest),
    get mode() { return relayOnly ? 'relay' : 'direct'; }
  };
})();
