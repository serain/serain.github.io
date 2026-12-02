// Easter egg: a locked block with a mushroom inside, top right of the home
// page. It rattles when the cursor comes close; click it and the mushroom
// breaks free and runs an endless side-scrolling level. Click / tap / Space
// to jump (hold for higher), stomp bugs, collect bits, Q or Esc to quit.
//
// All art is authored below as character grids and rendered through a
// palette (one per site theme): two inks with ordered dithering, so the
// scene sits in the page. The runner is the site avatar, pixel for pixel.
(function () {
  'use strict';
  var host = document.querySelector('.egg');
  if (!host) return;
  var canvas = host.querySelector('canvas');
  var ctx = canvas.getContext('2d');
  // The scene is drawn at art resolution into layers, then composited onto
  // the canvas at device resolution, each layer shifted by its own sub-pixel
  // remainder. The art stays on its pixel grid while scrolling and parallax
  // glide in device pixels instead of jumping a whole art pixel (2.7 CSS px).
  function layer() { var cv = document.createElement('canvas'); return { cv: cv, c: cv.getContext('2d') }; }
  var FAR = layer(), MID = layer(), WORLD = layer(), HUD = layer();
  var R = 1; // device pixels per art pixel
  var hint = host.querySelector('.egg-hint');
  var closeBtn = host.querySelector('.egg-close');
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  // touch screens have no Space or Q: speak in taps there
  var touch = window.matchMedia('(hover: none) and (pointer: coarse)').matches;
  var HINT = touch ? { play: 'TAP TO JUMP', dead: 'TAP TO RETRY' }
    : { play: 'CLICK OR SPACE TO JUMP - Q TO QUIT', dead: 'CLICK TO RETRY - Q TO QUIT' };
  if (touch) closeBtn.textContent = 'quit ×';

  var T = 16, VH = 80, GROUND_Y = 64;
  var BLOCK_COL = 4, BLOCK_ROW = 2;
  var SCALE = 2.7;

  /* ------------------------------------------------------------------ */
  /* palettes                                                            */
  /* ------------------------------------------------------------------ */
  // pattern fills: p2 = 50% checker, p4 = 25% grid
  function pat(p, a, b) { return { p: p, a: a, b: b }; }
  var INK = '#26282A', PAPER = '#FBFAF6', GREEN = '#2E7D46';
  var AVATAR_GREEN = '#00A532';
  var LIGHT = {
    k: INK, w: PAPER, o: null, s: pat(2, INK, PAPER), q: pat(4, INK, null),
    d: pat(2, GREEN, PAPER), h: INK, H: GREEN, hud: INK, coin: pat(2, GREEN, PAPER),
    a: AVATAR_GREEN, K: INK, v: PAPER
  };
  // night paper: cream ink on the dark page colour, phosphor green; the
  // canvas is drawn without blending here, so 'w' is exactly the page colour
  var NIGHT = '#161714', CREAM = '#DCD8CD', LEAF = '#6CC487';
  var DARK = {
    k: CREAM, w: NIGHT, o: null, s: pat(2, CREAM, NIGHT), q: pat(4, CREAM, null),
    d: pat(2, LEAF, NIGHT), h: NIGHT, H: '#F2EFE6', hud: '#E4E1D7', coin: pat(2, LEAF, NIGHT),
    a: AVATAR_GREEN, K: '#0A0B09', v: '#F4F2EA'
  };

  /* ------------------------------------------------------------------ */
  /* art                                                                 */
  /* ------------------------------------------------------------------ */
  // k outline, w light fill, s shade, q faint shade, d accent dither,
  // a/K/v avatar green/black/white, o soil, h keyhole (H when glowing),
  // c coin face, . transparent
  var ART = {
    brick: [
      'kkkkkkkkkkkkkkkk',
      'kwwwwwwwkwwwwwwk',
      'kwwwwwwwkwwwwwwk',
      'kwwwwwwwkwwwwwwk',
      'kssssssskssssssk',
      'kkkkkkkkkkkkkkkk',
      'kwwwkwwwwwwwkwwk',
      'kwwwkwwwwwwwkwwk',
      'kwwwkwwwwwwwkwwk',
      'kssskssssssskssk',
      'kkkkkkkkkkkkkkkk',
      'kwwwwwwwkwwwwwwk',
      'kwwwwwwwkwwwwwwk',
      'kwwwwwwwkwwwwwwk',
      'kssssssskssssssk',
      'kkkkkkkkkkkkkkkk'
    ],
    ground: [
      'kkkkkkkkkkkkkkkk',
      'dddddddddddddddd',
      'dsdddsdddddsdddd',
      'oooooooooooooooo',
      'ooosoooooooosooo',
      'ooooooookooooooo',
      'osooooooooooooso',
      'oooooooooosooooo',
      'ooookooooooooooo',
      'ooooooooooooooko',
      'oosooooosooooooo',
      'oooooooooooooooo',
      'oooooookooooosoo',
      'osoooooooooooooo',
      'ooooooooooosoooo',
      'oooooooooooooooo'
    ],
    block: [
      '.kkkkkkkkkkkkkk.',
      'kwwwwwwwwwwwwwwk',
      'kwkddddddddddkdk',
      'kwddddddddddddsk',
      'kwdddddhhddddddk',
      'kwddddhhhhdddddk',
      'kwddddhhhhdddddk',
      'kwdddddhhddddddk',
      'kwdddddhhddddddk',
      'kwddddhhhhdddddk',
      'kwddddhhhhdddddk',
      'kwddddddddddddsk',
      'kwddddddddddddsk',
      'kwkddddddddddksk',
      'kwsssssssssssssk',
      '.kkkkkkkkkkkkkk.'
    ],
    used: [
      '.kkkkkkkkkkkkkk.',
      'kssssssssssssssk',
      'kskssssssssssksk',
      'kssssssssssssssk',
      'kssssssssssssssk',
      'kssssssssssssssk',
      'kssssssssssssssk',
      'kssssssssssssssk',
      'kssssssssssssssk',
      'kssssssssssssssk',
      'kssssssssssssssk',
      'kssssssssssssssk',
      'kssssssssssssssk',
      'kskssssssssssksk',
      'kssssssssssssssk',
      '.kkkkkkkkkkkkkk.'
    ],
    // the site avatar, sampled cell by cell from images/avatar.png
    mush: [
      '.....KKKKKK.....',
      '...KKKvaavKKK...',
      '..KKvvvaavvvKK..',
      '.KKavvaaaavvaKK.',
      '.KvaaaaaaaaaavK.',
      'KKvvaavvvvaavvKK',
      'KvvvavvvvvvavvvK',
      'KvvvavvvvvvavvvK',
      'KvvaavvvvvvaavvK',
      'KaaaaavvvvaaaaaK',
      'KaaKKKKKKKKKKaaK',
      'KKKKvvKvvKvvKKKK',
      '.KKvvvKvvKvvvKK.',
      '..KvvvvvvvvvvK..',
      '..KKvvvvvvvvKK..',
      '...KKKKKKKKKK...'
    ],
    bug: [
      '.....kkkkkk.....',
      '...kksssssskk...',
      '..ksssskssssssk.',
      '.kssssskssssssk.',
      '.ksssssksssssssk',
      'kwkssssksssssssk',
      'kwkkkkkkkkkkkkkk',
      '.kkk.k...k...k..'
    ],
    bugFlat: [
      '.kkkkkkkkkkkkkk.',
      'kssssssssssssssk',
      'kkkkkkkkkkkkkkkk'
    ],
    coin: [
      '..kkkk..',
      '.kccccw.',
      'kcwwcccw',
      'kcwccccw',
      'kccccccw',
      'kcccccck',
      '.kccccw.',
      '..kkkk..'
    ],
    coinEdge: [
      '...kk...',
      '..kcck..',
      '..kcck..',
      '..kcck..',
      '..kcck..',
      '..kcck..',
      '..kcck..',
      '...kk...'
    ],
    cloud: [
      '..........kkkkk',
      '.......kkkwwwwwkk',
      '.....kkwwwwwwwwwwk..kkk',
      '..kkkwwwwwwwwwwwwwkkwwwk',
      '.kwwwwwwwwwwwwwwwwwwwwwwk',
      'kwwwwwwwwwwwwwwwwwwwwwwwwk',
      'kwwssswwwwwwwsswwwwwwsswwk',
      '.kkkkkkkkkkkkkkkkkkkkkkkk'
    ]
  };
  ART.bug2 = ART.bug.slice(0, 7).concat(['..kkk..k...k...k']);

  // generated shapes: a rolling hill and a bush
  ART.hill = (function () {
    var W = 56, H = 22, rows = [];
    for (var y = 0; y < H; y++) {
      var r = '';
      for (var x = 0; x < W; x++) {
        var t = (x - W / 2) / (W / 2);
        var top = Math.round(H - H * (1 - t * t));
        var topL = Math.round(H - H * (1 - Math.pow((x - 1 - W / 2) / (W / 2), 2)));
        var topR = Math.round(H - H * (1 - Math.pow((x + 1 - W / 2) / (W / 2), 2)));
        if (y < top) r += '.';
        else if (y === top || y < Math.min(topL, topR)) r += 'k';
        else r += 'q';
      }
      rows.push(r);
    }
    return rows;
  })();
  ART.bush = (function () {
    // centres sit low enough that every bump's crown fits inside the sprite
    // (the middle one used to start above row 0 and was cut flat)
    var W = 34, H = 14, rows = [];
    var bumps = [[8, 9, 6.5], [17, 8, 7.5], [26, 9, 6.5]];
    function inside(x, y, pad) {
      for (var i = 0; i < bumps.length; i++) {
        var b = bumps[i], dx = x - b[0], dy = y - b[1];
        if (dx * dx + dy * dy <= (b[2] - pad) * (b[2] - pad)) return true;
      }
      return false;
    }
    for (var y = 0; y < H; y++) {
      var r = '';
      for (var x = 0; x < W; x++) {
        if (!inside(x, y, 0)) r += '.';
        else if (!inside(x, y, 1.2)) r += 'k';
        else r += 'd';
      }
      rows.push(r);
    }
    return rows;
  })();

  // 3x5 pixel font
  var FONT = {
    '0': '111101101101111', '1': '010110010010111', '2': '111001111100111', '3': '111001111001111',
    '4': '101101111001001', '5': '111100111001111', '6': '111100111101111', '7': '111001010010010',
    '8': '111101111101111', '9': '111101111001111',
    A: '010101111101101', B: '110101110101110', C: '011100100100011', D: '110101101101110',
    E: '111100110100111', F: '111100110100100', G: '011100101101011', H: '101101111101101',
    I: '111010010010111', J: '001001001101010', K: '101101110101101', L: '100100100100111',
    M: '101111111101101', N: '110101101101101', O: '010101101101010', P: '110101110100100', Q: '010101101110011',
    R: '110101110101101', S: '011100010001110', T: '111010010010010', U: '101101101101111',
    V: '101101101101010', W: '101101111111101', X: '101101010101101', Y: '101101010010010', Z: '111001010100111',
    '!': '010010010000010', '/': '001001010100100', '-': '000000111000000', ':': '000010000010000',
    '.': '000000000000010', '+': '000010111010000', ' ': '000000000000000'
  };

  /* ------------------------------------------------------------------ */
  /* sprite building                                                     */
  /* ------------------------------------------------------------------ */
  var pal, SPR = {};
  function resolve(v, x, y) {
    if (v == null || typeof v === 'string') return v;
    var on = v.p === 2 ? (x + y) % 2 === 0 : (x % 2 === 0 && y % 2 === 0);
    return on ? v.a : v.b;
  }
  function build(rows, over, flipY) {
    var w = 0;
    rows.forEach(function (r) { w = Math.max(w, r.length); });
    var h = rows.length, cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    var c = cv.getContext('2d');
    for (var y = 0; y < h; y++) {
      for (var x = 0; x < w; x++) {
        var ch = rows[y][x] || '.';
        if (ch === '.') continue;
        var key = ch === 'c' ? 'coin' : ch;
        var v = over && over[key] !== undefined ? over[key] : pal[key];
        var col = resolve(v, x, y);
        if (!col) continue;
        c.fillStyle = col;
        c.fillRect(x, flipY ? h - 1 - y : y, 1, 1);
      }
    }
    return cv;
  }
  function buildAll() {
    Object.keys(ART).forEach(function (k) { SPR[k] = build(ART[k]); });
    SPR.blockGlow = build(ART.block, { h: pal.H });
    SPR.mushDead = build(ART.mush, null, true);
  }

  /* ------------------------------------------------------------------ */
  /* world                                                               */
  /* ------------------------------------------------------------------ */
  var cols, genCol, bugs, coins, clouds, hills, bushes, bumps, popups;
  function setTile(c, r, v) { (cols[c] || (cols[c] = [0, 0, 0, 0, 0]))[r] = v; }
  function tile(c, r) { var a = cols[c]; return a ? a[r] : 0; }
  function solidAt(px, py) {
    if (py < 0) return false;
    var r = Math.floor(py / T);
    if (r > 4) return false;
    return tile(Math.floor(px / T), r) > 0;
  }
  function rnd(a, b) { return a + Math.floor(Math.random() * (b - a + 1)); }

  function resetWorld() {
    cols = {}; bugs = []; coins = []; bumps = {}; popups = [];
    for (var c = -60; c < 16; c++) setTile(c, 4, 1);
    setTile(3, BLOCK_ROW, 2); setTile(BLOCK_COL, BLOCK_ROW, 3); setTile(5, BLOCK_ROW, 2);
    clouds = [{ x: -190, y: 3 }, { x: -70, y: 12 }, { x: 22, y: 6 }];
    hills = [{ x: -90 }, { x: 132 }];
    bushes = [{ x: 16 }, { x: -150 }];
    genCol = 16;
  }

  // level generation, a chunk at a time, ahead of the camera
  function flat(n, withCoins) {
    for (var i = 0; i < n; i++) {
      setTile(genCol, 4, 1);
      if (withCoins && i > 0 && i < n - 1) coins.push({ x: genCol * T + 4, y: 34 - (i % 2) * 6 });
      genCol++;
    }
    if (n >= 4 && Math.random() < 0.35) bushes.push({ x: (genCol - n + 1) * T });
  }
  function pit(w) { for (var i = 0; i < w; i++) { setTile(genCol, 4, 0); genCol++; } }
  function stack(h, w) {
    for (var i = 0; i < w; i++) {
      setTile(genCol, 4, 1);
      for (var r = 4 - h; r < 4; r++) setTile(genCol, r, 2);
      genCol++;
    }
  }
  function platform(overPit) {
    var w = rnd(3, 4);
    for (var i = 0; i < w; i++) {
      setTile(genCol, 4, overPit && i > 0 && i < w - 1 ? 0 : 1);
      setTile(genCol, 2, 2);
      coins.push({ x: genCol * T + 4, y: 20 });
      genCol++;
    }
  }
  function chunk() {
    var d = Math.min(1, (genCol - 16) / 220);
    var r = Math.random();
    // the first stretch only uses small hazards; tall walls and wide pits come later
    if (d < 0.12 && r >= 0.58) r = Math.random() * 0.58;
    if (r < 0.22) flat(rnd(4, 6), true);
    else if (r < 0.42) pit(rnd(1, d > 0.45 ? 3 : d > 0.12 ? 2 : 1));
    else if (r < 0.58) stack(d > 0.12 ? rnd(1, 2) : 1, rnd(1, 2));
    else if (r < 0.74) { flat(2); bugs.push({ x: (genCol + 2) * T, y: GROUND_Y - 8, dir: -1, dead: 0 }); flat(rnd(4, 6)); if (d > 0.5 && Math.random() < 0.5) bugs.push({ x: (genCol - 1) * T, y: GROUND_Y - 8, dir: -1, dead: 0 }); }
    else if (r < 0.88) platform(d > 0.3 && Math.random() < 0.6);
    else { stack(1, 1); stack(2, 1); pit(rnd(1, 2)); stack(2, 1); stack(1, 1); }
    flat(rnd(2, 4) - (d > 0.6 ? 1 : 0));
  }

  /* ------------------------------------------------------------------ */
  /* state                                                               */
  /* ------------------------------------------------------------------ */
  var state = 'idle', camX = 0, viewW = 128, idle = { cam: 0, w: 128 };
  var m, score = 0, bonus = 0, startX = 0, hi = 0, frame = 0, deadT = 0, hintT = 0;
  var emergeT = 0, anim = null, camLock = false;
  var shake = { t: 0, next: 120, amp: 1 }, prox = 0, mouse = null, visible = true;
  try { hi = +localStorage.getItem('egg-hi') || 0; } catch (e) {}

  function newMushroom() {
    return { x: BLOCK_COL * T, y: BLOCK_ROW * T - T, vy: 0, onGround: true, coyote: 0, buf: 0, held: false };
  }

  function setView(w) {
    viewW = Math.max(32, Math.round(w));
    R = SCALE * Math.min(3, window.devicePixelRatio || 1);
    canvas.width = Math.round(viewW * R);
    canvas.height = Math.round(VH * R);
    canvas.style.width = viewW * SCALE + 'px';
    canvas.style.height = VH * SCALE + 'px';
    ctx.imageSmoothingEnabled = false;
    // one spare column so a layer shifted left by a fraction still fills the view
    [FAR, MID, WORLD, HUD].forEach(function (l) { l.cv.width = viewW + 1; l.cv.height = VH; });
  }
  function layout() {
    var vw = window.innerWidth;
    // resting scene: 112x80 world pixels at 2.7x on wide screens (302x216),
    // 1.8x below 1240px (202x144), and a tighter 64px crop on phones.
    // The scales are 90% of 3x / 2x: not whole numbers, so an art pixel can
    // land on 5 or 6 device pixels; at retina densities that's invisible.
    SCALE = vw < 1240 ? 1.8 : 2.7;
    idle = vw < 680 ? { cam: 32, w: 64 } : { cam: 8, w: 112 };
    if (state === 'idle') { camX = idle.cam; setView(idle.w); }
    else if (state === 'play' || state === 'dead') setView(targetView());
  }
  // the game strip runs from the page's left text edge to the egg's right edge
  function targetView() {
    var page = document.querySelector('.page');
    var left = page ? page.getBoundingClientRect().left + 20 : 20;
    var right = canvas.getBoundingClientRect().right;
    return Math.floor((right - left) / SCALE);
  }

  function start() {
    if (state !== 'idle') return;
    state = 'emerge';
    emergeT = 0;
    setTile(BLOCK_COL, BLOCK_ROW, 4);
    bumps[BLOCK_COL + ',' + BLOCK_ROW] = 8;
    m = newMushroom();
    m.y = BLOCK_ROW * T;
    hint.style.opacity = 0;
    document.body.classList.add('egg-on');
    host.classList.add('on');
  }
  function beginExpand() {
    state = 'expand';
    var from = viewW, to = targetView(), right = idle.cam + idle.w, t0 = performance.now();
    anim = function (now) {
      var k = Math.min(1, (now - t0) / 420), e = 1 - Math.pow(1 - k, 3);
      setView(from + (to - from) * e);
      camX = right - viewW;
      if (k >= 1) { anim = null; beginPlay(false); }
    };
  }
  function beginPlay(fresh) {
    state = 'play';
    camLock = false;
    score = 0; bonus = 0; hintT = 0; deadT = 0;
    if (fresh) {
      resetWorld();
      setTile(BLOCK_COL, BLOCK_ROW, 4);
      m = newMushroom();
      camX = Math.min(idle.cam + idle.w - viewW, m.x - viewW * 0.3);
    }
    startX = m.x;
    snap();
  }
  function die() {
    if (state !== 'play') return;
    state = 'dead';
    deadT = 0;
    m.vy = -4;
    if (score > hi) { hi = score; try { localStorage.setItem('egg-hi', hi); } catch (e) {} }
  }
  function close() {
    if (state === 'idle' || state === 'collapse') return;
    state = 'collapse';
    var from = viewW, to = idle.w, right = camX + viewW, t0 = performance.now();
    host.classList.remove('on');
    document.body.classList.remove('egg-on');
    anim = function (now) {
      var k = Math.min(1, (now - t0) / 360), e = 1 - Math.pow(1 - k, 3);
      setView(from + (to - from) * e);
      camX = right - viewW;
      if (k >= 1) {
        anim = null;
        resetWorld();
        state = 'idle';
        camX = idle.cam;
        setView(idle.w);
      }
    };
  }

  function press() { if (m) { m.buf = 7; m.held = true; } }
  function release() { if (m) m.held = false; }

  /* ------------------------------------------------------------------ */
  /* update                                                              */
  /* ------------------------------------------------------------------ */
  function updateIdle() {
    if (mouse) {
      var r = canvas.getBoundingClientRect();
      var bx = r.left + (BLOCK_COL * T + 8 - camX) * SCALE, by = r.top + (BLOCK_ROW * T + 8) * SCALE;
      var dist = Math.hypot(mouse.x - bx, mouse.y - by);
      prox = Math.max(0, Math.min(1, 1 - (dist - 40) / 260));
    } else prox = 0;
    if (shake.t > 0) shake.t--;
    else if (--shake.next <= 0) {
      // no rattling while a seasonal effect is running (js/winter.js): one
      // ambient animation at a time; the hover glow and hint still invite a click
      var calm = document.documentElement.hasAttribute('data-season');
      if (!calm && (!reduce || prox > 0.5)) { shake.t = 14 + Math.round(prox * 12); shake.amp = prox > 0.7 ? 2 : 1; }
      shake.next = Math.round((170 - 140 * prox) * (0.7 + Math.random() * 0.6));
    }
    hint.style.opacity = prox > 0.62 ? 1 : 0;
  }

  function updatePlay() {
    var speed = 1.25 + Math.min(1.15, (m.x - startX) / 4200);
    // horizontal: we always run right, a wall in the face ends the run
    var nx = m.x + speed;
    if (solidAt(nx + 13, m.y + 3) || solidAt(nx + 13, m.y + 14)) { die(); return; }
    m.x = nx;
    // jump (buffered, with a little coyote time)
    if (m.buf > 0 && (m.onGround || m.coyote > 0)) { m.vy = -5; m.onGround = false; m.coyote = 0; m.buf = 0; }
    if (!m.held && m.vy < -2) m.vy = -2;
    m.vy = Math.min(m.vy + 0.3, 6);
    var ny = m.y + m.vy, was = m.onGround;
    m.onGround = false;
    if (m.vy > 0) {
      if (solidAt(m.x + 3, ny + 16) || solidAt(m.x + 12, ny + 16)) {
        ny = Math.floor((ny + 16) / T) * T - 16; m.vy = 0; m.onGround = true; m.coyote = 6;
      }
    } else if (m.vy < 0) {
      var hitL = solidAt(m.x + 4, ny + 1), hitR = solidAt(m.x + 11, ny + 1);
      if (hitL || hitR) {
        var row = Math.floor((ny + 1) / T), c = Math.floor((m.x + (hitR ? 11 : 4)) / T);
        bumps[c + ',' + row] = 8;
        ny = (row + 1) * T - 1; m.vy = 0;
      }
    }
    if (!m.onGround && was) m.coyote = 6;
    if (!m.onGround && m.coyote > 0) m.coyote--;
    m.y = ny;
    if (m.buf > 0) m.buf--;
    if (m.y > VH + 8) { die(); return; }

    // bugs
    for (var i = bugs.length - 1; i >= 0; i--) {
      var b = bugs[i];
      if (b.dead) { if (--b.dead === 0) bugs.splice(i, 1); continue; }
      if (b.x > camX + viewW + 24) continue;
      b.x += 0.45 * b.dir;
      if (solidAt(b.dir < 0 ? b.x : b.x + 15, b.y + 4)) b.dir *= -1;
      if (!solidAt(b.x + 8, b.y + 9)) b.y += 2;
      if (b.y > VH || b.x < camX - 40) { bugs.splice(i, 1); continue; }
      if (m.x + 2 < b.x + 15 && m.x + 14 > b.x + 1 && m.y + 2 < b.y + 8 && m.y + 16 > b.y + 1) {
        if (m.vy > 0 && m.y + 16 - m.vy <= b.y + 4) {
          b.dead = 24; m.vy = -3.6; bonus += 100;
          popups.push({ x: b.x + 2, y: b.y - 6, txt: '+100', t: 30 });
        } else { die(); return; }
      }
    }
    // bits
    for (var j = coins.length - 1; j >= 0; j--) {
      var c2 = coins[j];
      if (c2.x < camX - 16) { coins.splice(j, 1); continue; }
      if (m.x + 2 < c2.x + 8 && m.x + 14 > c2.x && m.y + 2 < c2.y + 8 && m.y + 16 > c2.y) {
        coins.splice(j, 1); bonus += 10;
        popups.push({ x: c2.x - 2, y: c2.y - 6, txt: '+10', t: 24 });
      }
    }
    score = Math.floor((m.x - startX) / 8) + bonus;

    // camera: ease towards keeping the mushroom a third of the way in, then
    // lock on so the two move in step (no rounding shimmer); never scroll back
    var target = m.x - viewW * 0.3;
    if (camLock) camX = target;
    else if (target > camX) {
      camX += Math.max((target - camX) * 0.12, Math.min(speed, target - camX));
      if (target - camX < 0.5) { camX = target; camLock = true; }
    }
    while (genCol * T < camX + viewW + 64) chunk();
    hintT++;
  }

  function update() {
    frame++;
    Object.keys(bumps).forEach(function (k) { if (--bumps[k] <= 0) delete bumps[k]; });
    for (var i = popups.length - 1; i >= 0; i--) { popups[i].y -= 0.4; if (--popups[i].t <= 0) popups.splice(i, 1); }
    if (state === 'idle') updateIdle();
    else if (state === 'emerge') {
      emergeT++;
      if (emergeT > 6) m.y = Math.max(BLOCK_ROW * T - T, BLOCK_ROW * T - (emergeT - 6) * 0.45);
      if (emergeT > 48) beginExpand();
    } else if (state === 'play') updatePlay();
    else if (state === 'dead') { deadT++; m.vy = Math.min(m.vy + 0.3, 6); m.y += m.vy; }
  }

  /* ------------------------------------------------------------------ */
  /* draw                                                                */
  /* ------------------------------------------------------------------ */
  function text(c, s, x, y, color, align) {
    s = String(s).toUpperCase();
    var w = s.length * 4 - 1;
    if (align === 'center') x = Math.round((viewW - w) / 2);
    else if (align === 'right') x = x - w;
    c.fillStyle = color;
    for (var i = 0; i < s.length; i++) {
      var g = FONT[s[i]] || FONT[' '];
      for (var p = 0; p < 15; p++) if (g[p] === '1') c.fillRect(x + i * 4 + (p % 3), y + Math.floor(p / 3), 1, 1);
    }
  }
  function pad(n) { return ('000000' + n).slice(-6); }

  // Physics steps at a fixed 60Hz; the screen may refresh faster or unevenly.
  // Positions from the step before are kept, and each frame is drawn part of
  // the way between the two (render interpolation), so motion stays even.
  var prev = { cam: 0, mx: 0, my: 0 };
  function snap() {
    prev.cam = camX;
    if (m) { prev.mx = m.x; prev.my = m.y; }
    bugs.forEach(function (b) { b.px = b.x; });
  }
  function lerp(a, b, t) { return a + (b - a) * t; }

  // composite an art-resolution layer, shifted by a fraction of an art pixel
  function blit(l, dx) {
    ctx.drawImage(l.cv, 0, 0, l.cv.width, VH, Math.round(dx * R), 0, l.cv.width * R, VH * R);
  }

  function draw(t) {
    var cam = lerp(prev.cam, camX, t);
    var cx = Math.floor(cam);
    var w = WORLD.c, f = FAR.c, mid = MID.c, hud = HUD.c;
    [FAR, MID, WORLD, HUD].forEach(function (l) { l.c.clearRect(0, 0, l.cv.width, VH); });

    // backdrop: clouds at a quarter of the camera's speed, hills at half
    var farX = cam * 0.25, fx = Math.floor(farX);
    clouds.forEach(function (c) {
      var sx = c.x - fx;
      if (sx > -40 && sx <= viewW) f.drawImage(SPR.cloud, sx, c.y);
    });
    var midX = cam * 0.5, mx = Math.floor(midX);
    hills.forEach(function (h) {
      var sx = h.x - mx;
      if (sx > -60 && sx <= viewW) mid.drawImage(SPR.hill, sx, GROUND_Y - SPR.hill.height);
    });
    // during a run, add backdrop ahead of the view and drop what's scrolled off
    if (state === 'play') {
      if (clouds[clouds.length - 1].x - farX < viewW) clouds.push({ x: fx + viewW + rnd(20, 140), y: rnd(2, 16) });
      if (hills[hills.length - 1].x - midX < viewW) hills.push({ x: mx + viewW + rnd(60, 260) });
      if (clouds[0].x - farX < -80) clouds.shift();
      if (hills[0].x - midX < -80) hills.shift();
    }

    bushes.forEach(function (b) {
      var sx = b.x - cx;
      if (sx > -40 && sx <= viewW && tile(Math.floor((b.x + 17) / T), 4)) w.drawImage(SPR.bush, sx, GROUND_Y - SPR.bush.height);
    });

    // the mushroom is drawn behind the tiles while it is still inside the block
    var inside = state === 'idle' || state === 'emerge';
    if (inside) {
      var peek = state === 'idle' && shake.t > 0 && shake.t % 8 < 3 ? 3 : 0;
      var my = state === 'idle' ? BLOCK_ROW * T - peek : Math.round(m.y);
      w.drawImage(SPR.mush, BLOCK_COL * T - cx, my);
    }

    var c0 = Math.floor(cx / T) - 1, c1 = c0 + Math.ceil(viewW / T) + 2;
    for (var c = c0; c <= c1; c++) {
      var a = cols[c];
      if (!a) continue;
      for (var r = 0; r < 5; r++) {
        var v = a[r];
        if (!v) continue;
        var x = c * T - cx, y = r * T;
        var bk = bumps[c + ',' + r];
        if (bk) y -= [0, 1, 2, 3, 3, 3, 2, 1, 1][bk] || 0;
        var spr = v === 1 ? SPR.ground : v === 2 ? SPR.brick : v === 4 ? SPR.used : SPR.block;
        if (v === 3) {
          if (shake.t > 0) { x += (shake.t % 4 < 2 ? 1 : -1) * shake.amp; if (shake.t % 8 < 3) y -= 1; }
          if (prox > 0.35 && (frame >> 3) % 2 === 0) spr = SPR.blockGlow;
        }
        w.drawImage(spr, x, y);
      }
    }

    coins.forEach(function (k) {
      var sx = k.x - cx;
      if (sx > -8 && sx <= viewW) w.drawImage((frame >> 4) % 4 === 3 ? SPR.coinEdge : SPR.coin, sx, k.y + (((frame >> 3) % 4) === 0 ? -1 : 0));
    });
    bugs.forEach(function (b) {
      var sx = Math.round(lerp(b.px == null ? b.x : b.px, b.x, t) - cx);
      if (sx < -16 || sx > viewW) return;
      if (b.dead) w.drawImage(SPR.bugFlat, sx, b.y + 5);
      else w.drawImage((frame >> 3) % 2 ? SPR.bug2 : SPR.bug, sx, Math.round(b.y));
    });
    popups.forEach(function (p) { text(hud, p.txt, Math.round(p.x - cam), Math.round(p.y), pal.hud); });

    if (state === 'play' || state === 'dead') {
      text(hud, 'SCORE ' + pad(score), 4, 4, pal.hud);
      var hs = 'HI ' + pad(Math.max(hi, score));
      // right-aligned, leaving the top-right corner to the HTML close button
      text(hud, hs, viewW - Math.ceil(60 / SCALE) - 6, 4, pal.hud, 'right');
      if (state === 'play' && hintT < 240 && (hintT >> 4) % 2 === 0) {
        text(hud, HINT.play, 0, 16, pal.hud, 'center');
      }
      if (state === 'dead' && deadT > 24) {
        text(hud, 'GAME OVER', 0, 26, pal.hud, 'center');
        if ((deadT >> 4) % 2 === 0) { text(hud, HINT.dead, 0, 38, pal.hud, 'center'); }
      }
    }

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    blit(FAR, fx - farX);
    blit(MID, mx - midX);
    blit(WORLD, cx - cam);
    if (!inside && m) {
      // the runner is drawn straight at device resolution: once the camera
      // has locked on it holds a steady screen position while the world
      // glides beneath it, and its jumps rise and fall in device pixels
      var sp = state === 'dead' ? SPR.mushDead : SPR.mush;
      ctx.drawImage(sp, Math.round((lerp(prev.mx, m.x, t) - cam) * R), Math.round(lerp(prev.my, m.y, t) * R), sp.width * R, sp.height * R);
    }
    blit(HUD, 0);
  }

  /* ------------------------------------------------------------------ */
  /* loop                                                                */
  /* ------------------------------------------------------------------ */
  var last = 0, acc = 0, STEP = 1000 / 60;
  function loop(now) {
    requestAnimationFrame(loop);
    if (anim) anim(now);
    if (state === 'idle' && !visible) { last = now; return; }
    acc += Math.min(100, now - (last || now));
    last = now;
    var stepped = false;
    while (acc >= STEP) { snap(); update(); acc -= STEP; stepped = true; }
    if (state === 'idle') {
      // the resting scene moves in small steps: 20fps is plenty and saves power
      if (anim || (stepped && frame % 3 === 0)) draw(1);
    } else draw(anim ? 1 : acc / STEP);
  }
  /* ------------------------------------------------------------------ */
  /* input                                                               */
  /* ------------------------------------------------------------------ */
  document.addEventListener('mousemove', function (e) { mouse = { x: e.clientX, y: e.clientY }; }, { passive: true });
  document.addEventListener('mouseleave', function () { mouse = null; });
  host.addEventListener('pointerdown', function (e) {
    if (e.target === closeBtn) return;
    e.preventDefault();
    if (state === 'idle') start();
    else if (state === 'play') press();
    else if (state === 'dead' && deadT > 24) beginPlay(true);
  });
  window.addEventListener('pointerup', release);
  closeBtn.addEventListener('click', function (e) { e.stopPropagation(); close(); });
  document.addEventListener('keydown', function (e) {
    var jumpKey = e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW';
    if (state === 'idle') {
      if (document.activeElement === host && (e.code === 'Enter' || e.code === 'Space')) { e.preventDefault(); start(); }
      return;
    }
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    // preventDefault: Safari would also leave fullscreen on Esc
    if (e.key === 'Escape' || e.key === 'q' || e.key === 'Q') { e.preventDefault(); close(); return; }
    if (state === 'play' && jumpKey) { e.preventDefault(); if (!e.repeat) press(); }
    else if (state === 'dead' && (jumpKey || e.code === 'Enter') && deadT > 24) { e.preventDefault(); beginPlay(true); }
    else if (jumpKey) e.preventDefault();
  });
  document.addEventListener('keyup', function (e) {
    if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') release();
  });
  window.addEventListener('resize', layout);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (es) { visible = es[0].isIntersecting; }).observe(host);
  }

  resetWorld();
  layout();
  // follow the page theme, including when the toggle flips it
  function applyTheme() {
    pal = document.documentElement.getAttribute('data-theme') === 'light' ? LIGHT : DARK;
    buildAll();
    draw(1);
  }
  new MutationObserver(applyTheme).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  applyTheme();
  requestAnimationFrame(loop);
})();
