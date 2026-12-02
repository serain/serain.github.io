// Winter snow, 1 December to 15 January: pixel flakes falling behind the
// page, in the style of the easter egg. On the home page the index panel is
// a roof: it opens with some snow on it, and every flake that lands on it
// stays where it lands, so the bank slowly builds. On posts the snow keeps
// to the margins, clear of the text, and a thin drift gathers along the
// bottom of the window. Add ?snow to the URL to see it in any month.
(function () {
  'use strict';
  var now = new Date(), month = now.getMonth();
  var inSeason = month === 11 || (month === 0 && now.getDate() <= 15);
  if (!inSeason && !/[?&]snow\b/.test(location.search)) return;
  // other effects stand down while a seasonal one runs (js/egg.js stops rattling)
  document.documentElement.setAttribute('data-season', 'winter');

  var P = 2; // one snow pixel, in CSS px
  // far, mid and near flakes; near ones are little + crosses (3x3 pixels)
  var LAYERS = [
    { alpha: 0.35, vy: [12, 20], sway: 6, h: 1 },
    { alpha: 0.65, vy: [24, 36], sway: 12, h: 1 },
    { alpha: 0.65, vy: [40, 58], sway: 18, h: 3, plus: true }
  ];
  var FLAKE_AREA = 7000; // one flake per this many CSS px² of window
  var SETTLE = 3; // a landing grain finds the lowest spot within this many columns

  var cv = document.createElement('canvas');
  cv.setAttribute('aria-hidden', 'true');
  cv.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:-1;pointer-events:none';
  document.body.appendChild(cv);
  var ctx = cv.getContext('2d');
  var finder = document.querySelector('.finder');
  var post = document.querySelector('.post');
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  var W = 0, H = 0, dpr = 1, ink = '#fff', flakes = [], cap = null, floor = null;

  function rnd(a, b) { return a + Math.random() * (b - a); }

  /* ------------------------------------------------------------------ */
  /* piles: whole snow pixels stacked per column                         */
  /* ------------------------------------------------------------------ */
  // A pile is drawn into its own small canvas, and only the columns that
  // change are repainted. The floor's canvas is copied onto the window layer
  // each frame; the index's canvas sits in the page just above the panel's
  // top border, so the browser scrolls the two together.
  function Pile(n, maxH, alpha) {
    this.h = new Array(n).fill(0);
    this.total = 0;
    this.maxH = maxH;
    this.alpha = alpha;
    this.melted = 0;
    this.dirty = [];
    this.cv = document.createElement('canvas');
    this.c = this.cv.getContext('2d');
    this.resize();
  }
  Pile.prototype.resize = function () {
    this.cv.width = Math.ceil(this.h.length * P * dpr);
    this.cv.height = Math.ceil(this.maxH * P * dpr);
    this.c.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.repaint();
  };
  Pile.prototype.repaint = function () {
    for (var i = 0; i < this.h.length; i++) this.dirty.push(i);
  };
  // One grain lands near column i. Loose snow settles into the lowest spot
  // close by (the nearest one, if there's a tie), then rolls on downhill
  // while it is more than a pixel above a neighbour; past either end of the
  // pile it is lost. Filling hollows is what keeps a bank smooth as it grows.
  Pile.prototype.add = function (i) {
    var h = this.h, n = h.length;
    if (i < 0 || i >= n) return;
    var best = i;
    for (var d = 1; d <= SETTLE; d++) {
      if (i - d >= 0 && h[i - d] < h[best]) best = i - d;
      if (i + d < n && h[i + d] < h[best]) best = i + d;
    }
    i = best;
    for (var steps = 0; steps < 64; steps++) {
      var l = i > 0 ? h[i - 1] : -1, r = i < n - 1 ? h[i + 1] : -1;
      var downL = h[i] - l > 1, downR = h[i] - r > 1;
      if (!downL && !downR) break;
      i += downL && downR ? (Math.random() < 0.5 ? -1 : 1) : downL ? -1 : 1;
      if (i < 0 || i >= n) return;
    }
    if (h[i] >= this.maxH) return;
    h[i]++; this.total++;
    this.dirty.push(i);
  };
  // Snow settles and sublimates in proportion to how much is lying, so a pile
  // levels off instead of growing forever. Only local peaks melt, which keeps
  // the surface smooth rather than pitted.
  Pile.prototype.melt = function (dt, rate) {
    var h = this.h, n = h.length;
    this.melted += this.total * rate * dt;
    for (; this.melted >= 1; this.melted--) {
      var i = Math.floor(Math.random() * n);
      if (h[i] > 0 && h[i] >= (i > 0 ? h[i - 1] : 0) && h[i] >= (i < n - 1 ? h[i + 1] : 0)) {
        h[i]--; this.total--;
        this.dirty.push(i);
      }
    }
  };
  // repaint changed columns: a bright top edge over a dithered body, like
  // the ground in the easter egg
  Pile.prototype.paint = function () {
    if (!this.dirty.length) return;
    var c = this.c, top = this.maxH * P;
    c.fillStyle = ink;
    for (var k = 0; k < this.dirty.length; k++) {
      var i = this.dirty[k], hi = this.h[i], x = i * P;
      c.clearRect(x, 0, P, top);
      for (var r = 0; r < hi; r++) {
        var depth = hi - 1 - r;
        c.globalAlpha = depth === 0 ? 1 : depth === 1 ? 0.8 : (i + r) % 2 ? 0.62 : 0.38;
        c.fillRect(x, top - (r + 1) * P, P, P);
      }
    }
    this.dirty.length = 0;
  };
  // copy onto the window layer with the pile's base on y0
  Pile.prototype.blit = function (x0, y0) {
    this.paint();
    ctx.globalAlpha = this.alpha;
    ctx.drawImage(this.cv, x0, y0 - this.maxH * P, this.h.length * P, this.maxH * P);
  };
  // put the pile's canvas in the page, standing on the top border of el
  Pile.prototype.mount = function (el) {
    var cs = getComputedStyle(el), s = this.cv.style;
    if (cs.position === 'static') el.style.position = 'relative';
    this.cv.setAttribute('aria-hidden', 'true');
    s.cssText = 'position:absolute;pointer-events:none;image-rendering:pixelated';
    s.left = -parseFloat(cs.borderLeftWidth) + 'px';
    s.bottom = 'calc(100% + ' + cs.borderTopWidth + ')';
    s.width = this.h.length * P + 'px';
    s.height = this.maxH * P + 'px';
    s.opacity = this.alpha;
    el.appendChild(this.cv);
  };

  // The snow already lying on the index when the page opens: a continuous
  // layer a few pixels deep with a few low, wind-shaped drifts and the odd
  // clump, thinning out at the ends. Different on every load.
  function seedCap(n) {
    var want = new Array(n), i, k;
    var p1 = rnd(0, 6), p2 = rnd(0, 6), p3 = rnd(0, 6);
    for (i = 0; i < n; i++) {
      want[i] = 3.3 + 0.9 * Math.sin(i * 0.021 + p1) + 0.5 * Math.sin(i * 0.067 + p2) +
        0.25 * Math.sin(i * 0.19 + p3) + rnd(-0.4, 0.4);
    }
    // drifts: broad, steeper on the side away from the wind
    var drifts = Math.round(rnd(3, 5.99) * n / 520);
    for (k = 0; k < drifts; k++) {
      var at = rnd(0.04, 0.96) * n, peak = rnd(2, 5), wl = rnd(20, 70), wr = wl * rnd(0.5, 1.6);
      for (i = Math.max(0, Math.floor(at - wl)); i < Math.min(n, at + wr); i++) {
        var u = i < at ? (at - i) / wl : (i - at) / wr;
        if (u < 1) want[i] += peak * Math.pow(Math.cos(u * Math.PI / 2), 1.3);
      }
    }
    var clumps = Math.round(rnd(3, 7) * n / 520);
    for (k = 0; k < clumps; k++) {
      var c0 = Math.floor(rnd(0, n)), cw = Math.floor(rnd(3, 7));
      for (i = c0; i < Math.min(n, c0 + cw); i++) want[i] += 1;
    }
    // snow doesn't hold right at the edges
    for (i = 0; i < Math.min(8, n); i++) {
      want[i] = Math.min(want[i], i >> 1);
      want[n - 1 - i] = Math.min(want[n - 1 - i], i >> 1);
    }
    // pour it on a grain at a time so it settles exactly as falling snow would
    var pile = new Pile(n, 24, 0.8);
    for (i = 0; i < n; i++) for (k = Math.round(Math.max(0, want[i])); k > 0; k--) pile.add(i);
    return pile;
  }

  /* ------------------------------------------------------------------ */
  /* flakes                                                              */
  /* ------------------------------------------------------------------ */
  function spawn(f, fromTop) {
    f.z = Math.random() < 0.5 ? 0 : Math.random() < 0.75 ? 1 : 2; // 50/37/13%
    var l = LAYERS[f.z];
    f.x = rnd(0, W);
    f.y = fromTop ? rnd(-60, -4) : rnd(0, H);
    f.vy = rnd(l.vy[0], l.vy[1]);
    f.phase = rnd(0, 2 * Math.PI);
    f.freq = rnd(0.5, 1.1);
    f.sx = f.sy = undefined; // not on screen until its next move
    return f;
  }
  function snap(v) { return Math.round(v / P) * P; }
  // a landed flake's pixels join the pile: one for a dot, four for a cross
  function settle(pile, col, plus) {
    pile.add(col);
    if (plus) { pile.add(col); pile.add(col - 1); pile.add(col + 1); }
  }

  /* ------------------------------------------------------------------ */
  /* frame                                                               */
  /* ------------------------------------------------------------------ */
  var t = 0;
  function frame(dt, still) {
    t += dt;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = ink;
    var fr = finder && finder.getBoundingClientRect();
    var capX = fr && Math.round(fr.left), capY = fr && Math.round(fr.top);
    ctx.save();
    // keep the snow out of the index panel and off a post's text column
    ctx.beginPath();
    ctx.rect(0, 0, W, H);
    if (fr) ctx.rect(fr.left, fr.top, fr.width, fr.height);
    if (post) { var pr = post.getBoundingClientRect(); ctx.rect(pr.left - 16, 0, pr.width + 32, H); }
    ctx.clip('evenodd');

    // move every flake first, landing any that reach snow, then draw: so no
    // flake is drawn and then has the bank rise into it later in the frame.
    // A still frame (reduced motion) only redraws: nothing falls or lands.
    var i, f, l, col;
    for (i = 0; i < flakes.length && !still; i++) {
      f = flakes[i]; l = LAYERS[f.z];
      f.sx = snap(f.x + Math.sin(t * f.freq + f.phase) * l.sway);
      var before = snap(f.y) + l.h * P; // the flake's bottom edge
      f.y += f.vy * dt;
      f.sy = snap(f.y);
      var after = f.sy + l.h * P;
      // on the index: it stops on the snow in its column and stays there
      // (only flakes coming from above; the panel hides any that start inside)
      if (cap && before <= capY) {
        col = Math.floor((f.sx - capX) / P);
        if (col >= 0 && col < cap.h.length && after >= capY - cap.h[col] * P) {
          settle(cap, col, l.plus);
          spawn(f, true);
          continue;
        }
      }
      col = Math.floor(f.sx / P);
      if (floor && col >= 0 && col < floor.h.length && after >= H - floor.h[col] * P) {
        settle(floor, col, l.plus);
        spawn(f, true);
      } else if (f.sy > H) spawn(f, true);
    }
    // landings raise the bank, which can catch flakes that were just above
    // it: keep landing those until none are left inside the snow
    for (var landed = cap && !still; landed;) {
      landed = false;
      for (i = 0; i < flakes.length; i++) {
        f = flakes[i]; l = LAYERS[f.z];
        if (f.sx === undefined || f.sy >= capY) continue;
        col = Math.floor((f.sx - capX) / P);
        if (col >= 0 && col < cap.h.length && f.sy + l.h * P > capY - cap.h[col] * P) {
          settle(cap, col, l.plus);
          spawn(f, true);
          landed = true;
        }
      }
    }
    for (i = 0; i < flakes.length; i++) {
      f = flakes[i]; l = LAYERS[f.z];
      if (still) { f.sx = snap(f.x + Math.sin(t * f.freq + f.phase) * l.sway); f.sy = snap(f.y); }
      if (f.sx === undefined) continue; // respawned this frame
      ctx.globalAlpha = l.alpha;
      if (l.plus) { ctx.fillRect(f.sx - P, f.sy + P, 3 * P, P); ctx.fillRect(f.sx, f.sy, P, 3 * P); }
      else ctx.fillRect(f.sx, f.sy, P, P);
    }
    if (cap) cap.paint();
    if (floor) floor.blit(0, H);
    ctx.restore();

    if (cap) cap.melt(dt, 0.0036);
    if (floor) floor.melt(dt, 0.01);
  }

  /* ------------------------------------------------------------------ */
  /* setup                                                               */
  /* ------------------------------------------------------------------ */
  function colors() {
    var root = document.documentElement;
    // on paper, ink-coloured flakes read as dust: use the softer faint tone
    var token = root.getAttribute('data-theme') === 'light' ? '--faint' : '--ink';
    ink = getComputedStyle(root).getPropertyValue(token).trim() || ink;
    if (cap) cap.repaint();
    if (floor) floor.repaint();
  }
  function resize() {
    dpr = Math.min(2, devicePixelRatio || 1);
    W = innerWidth; H = innerHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var n = Math.round(W * H / FLAKE_AREA);
    while (flakes.length < n) flakes.push(spawn({}, false));
    flakes.length = n;
    // the floor drift is for posts; the home page has its bank on the index.
    // Only a change of width rebuilds it (mobile browsers resize the height
    // whenever their address bar slides in or out).
    if (finder) floor = null;
    else if (!floor || floor.h.length !== Math.ceil(W / P)) floor = new Pile(Math.ceil(W / P), 16, 0.6);
    else floor.resize();
    if (finder) {
      var cols = Math.floor(finder.offsetWidth / P);
      if (!cap || cap.h.length !== cols) {
        if (cap) cap.cv.remove();
        cap = seedCap(cols);
        cap.mount(finder);
      } else cap.resize();
    }
  }

  colors();
  resize();
  new MutationObserver(function () { colors(); if (reduce) frame(0, true); })
    .observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  if (reduce) {
    // no motion: a still scene, redrawn as the page scrolls
    var redraw = function () { frame(0, true); };
    addEventListener('resize', function () { resize(); redraw(); });
    addEventListener('scroll', redraw, { passive: true });
    redraw();
  } else {
    addEventListener('resize', resize);
    var last = 0;
    requestAnimationFrame(function loop(ts) {
      requestAnimationFrame(loop);
      frame(Math.min(0.05, (ts - (last || ts)) / 1000));
      last = ts;
    });
  }
})();
