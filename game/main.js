// Top Out view: a granite boulder in a pine wood at the end of the day, drawn from state every frame.
// Holds the climber is willing to try glow and carry a labelled button with the odds and what a send
// or a fall would do to belief; holds within reach that the climber doubts are faded with dashed rings.
// The rules never wait for the view; the view eases toward state.
(async function () {
  const I = await window.GAI18n;
  const t = (key, vars) => I.t(key, vars);
  const R = window.GAME_RULES;
  const K = window.GAKernel(R);
  const params = new URLSearchParams(location.search);
  const FAST = params.has('fast');
  const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const SNAP = FAST || REDUCED;
  let seed = Number(params.get('seed')) || 1;

  const $ = (id) => document.getElementById(id);
  const canvas = $('stage');
  const g = canvas.getContext('2d');
  const hotspots = $('hotspots'), labels = $('labels'), bubbles = $('bubbles');
  const hudActions = $('hud-actions'), cause = $('cause'), coach = $('coach'), prompt = $('prompt');

  // ---------- palette: every canvas colour is mixed from the pack's roles ----------
  const css = getComputedStyle(document.documentElement);
  const role = (name) => css.getPropertyValue(`--ga-${name}`).trim();
  const P = {};
  for (const name of ['sky', 'surface', 'ink', 'accent', 'on-accent', 'danger', 'success', 'mid', 'night', 'ground']) P[name.replace('-a', 'A')] = role(name);
  const parse = (c) => {
    if (c[0] === '#') { const n = parseInt(c.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
    return c.match(/[\d.]+/g).slice(0, 3).map(Number);
  };
  const mix = (a, b, k) => { const A = parse(a), B = parse(b); return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * k)).join(',')})`; };
  const alpha = (c, a) => `rgba(${parse(c).map(Math.round).join(',')},${a})`;
  const C = {
    stoneHi: mix(P.surface, P.mid, 0.55), stoneMid: mix(P.mid, P.ink, 0.2), stoneLo: mix(P.mid, P.ink, 0.5), stoneLine: mix(P.ink, P.night, 0.4),
    ridgeFar: mix(P.mid, P.sky, 0.35), ridgeNear: mix(P.mid, P.night, 0.25), pine: mix(P.success, P.ink, 0.25),
    floorHi: mix(P.ground, P.ink, 0.15), floorLo: mix(P.ground, P.ink, 0.45), grass: mix(P.success, P.ground, 0.35),
    padTop: mix(P.success, P.surface, 0.3), log: mix(P.ground, P.ink, 0.45), logEnd: mix(P.ground, P.surface, 0.15),
    skin: mix(P.ground, P.surface, 0.45), skinDark: mix(P.ground, P.ink, 0.3), skinMo: mix(P.ground, P.surface, 0.6),
    pants: mix(P.night, P.ink, 0.4), hairMo: mix(P.accent, P.ink, 0.45), beanie: mix(P.ground, P.surface, 0.25),
    shirtVera: P.success, shirtMo: P.ground, chalk: P.surface, flash: P.onAccent,
  };
  const grades = [P.success, P.success, mix(P.success, P.ground, 0.55), P.ground, P.accent, P.danger, mix(P.danger, P.night, 0.5), P.night];
  const gradeColor = (gr) => grades[Math.max(0, Math.min(grades.length - 1, gr))];

  // ---------- world geometry (world units; the camera maps them to CSS pixels) ----------
  const GROUND = 792;
  const FG = GROUND + 205;          // portrait foreground line where Mo and Vera stand
  const PAD_X = R.ZONE_X;
  const BOULDER = [[470, 800], [486, 660], [506, 520], [526, 400], [540, 310], [560, 230], [600, 180], [660, 150], [740, 134], [850, 126], [960, 130], [1060, 148], [1130, 186], [1176, 250], [1200, 340], [1212, 460], [1222, 600], [1230, 700], [1238, 800]];
  const MO_ROCK = [[196, 800], [214, 704], [262, 640], [330, 610], [392, 626], [436, 676], [452, 740], [458, 800]];
  const HOLD_LABEL_DROP = 24;       // pill top sits this far below a hold, so the hold itself stays visible
  const PROMPT_LIFT = 26;           // a prompt's bottom sits this far above its hold

  // ---------- camera ----------
  // wide: the whole clearing. tall (portrait): the boulder edge to edge, Mo and Vera in front.
  // short (phone landscape): a follow camera framing the climber's row and the next one.
  let mode = 'wide';
  const people = { mo: { x: 348, y: GROUND }, vera: { x: 1292, y: GROUND } };
  const cam = { s: 1, ox: 0, oy: 0 };
  let goalCam = { s: 1, ox: 0, oy: 0 };
  let W = innerWidth, H = innerHeight, dpr = 1;
  let snapNext = true;
  function resize() {
    W = innerWidth; H = innerHeight;
    dpr = Math.min(3, window.devicePixelRatio || 1);
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    canvas.style.width = `${W}px`; canvas.style.height = `${H}px`;
    grain = null;
    snapNext = true;
  }
  function frameCamera(S) {
    mode = W / H < 0.9 ? 'tall' : H < 520 ? 'short' : 'wide';
    document.body.dataset.mode = mode;
    const top = $('hud').getBoundingClientRect().bottom + 4;
    const bottomBand = H - $('dock').getBoundingClientRect().top;
    if (mode === 'tall') { people.mo = { x: 640, y: FG }; people.vera = { x: 1080, y: FG }; }
    else { people.mo = { x: 348, y: GROUND }; people.vera = { x: 1292, y: GROUND }; }
    const sayPx = parseFloat(getComputedStyle(coach).fontSize) || 16;
    const reserve = mode === 'tall' ? sayPx * 1.25 * 3 + 24 : 4;
    const availH = Math.max(120, H - top - bottomBand - reserve);
    let s, ox, oy;
    if (mode === 'short') {
      s = Math.max(0.6, Math.min(W / 1300, availH / 860));
      ox = (W - 1300 * s) / 2 - 150 * s;
      const h = S && R.here(S);
      const peak = S && S.topped ? S.holds.find((x) => x.id === 'top').y : 0;
      const focus = !S ? 700 : S.topped ? peak - 90 : h ? h.y - 40 : 700;
      oy = top + availH / 2 - focus * s;
      oy = Math.min(top + (S && S.topped ? 160 : -40) * s, Math.max(top + availH - 900 * s, oy));
    } else {
      const rect = mode === 'tall' ? { x: 548, y: 100, w: 630, h: 1000 } : { x: 150, y: 40, w: 1300, h: 860 };
      // A climber standing on the top reaches above the boulder: widen the frame upward to keep them in view.
      if (S && S.topped) { rect.y -= 150; rect.h += 150; }
      s = Math.min(W / rect.w, availH / rect.h);
      ox = (W - rect.w * s) / 2 - rect.x * s;
      oy = top + (availH - rect.h * s) / 2 - rect.y * s;
    }
    goalCam = { s, ox, oy, top, bottom: H - bottomBand - (mode === 'tall' ? 6 : 0) };
    if (snapNext || SNAP) { Object.assign(cam, goalCam); }
  }
  function easeCamera() {
    const k = SNAP || snapNext ? 1 : 0.18;
    for (const key of ['s', 'ox', 'oy']) cam[key] += (goalCam[key] - cam[key]) * k;
  }
  const toScreen = (x, y) => ({ x: cam.ox + x * cam.s, y: cam.oy + y * cam.s });

  // ---------- paint helpers ----------
  let grain = null;
  function paperGrain() {
    const off = document.createElement('canvas');
    off.width = 256; off.height = 256;
    const o = off.getContext('2d');
    let w = 1234567;
    const r = () => { w = (Math.imul(w, 1103515245) + 12345) >>> 0; return w / 4294967296; };
    const light = alpha(P.surface, 0.07), dark = alpha(P.ink, 0.07);
    for (let i = 0; i < 2600; i++) { o.fillStyle = r() < 0.5 ? light : dark; o.fillRect(r() * 256, r() * 256, 1 + r() * 2, 1 + r() * 2); }
    return g.createPattern(off, 'repeat');
  }
  const images = {};
  for (const name of ['tree', 'grove']) { const im = new Image(); im.src = `assets/style-textured-wash/${name}.png`; images[name] = im; }
  function poly(points) { g.beginPath(); points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); }
  function blob(x, y, rx, ry, wobble, seedish) {
    g.beginPath();
    for (let i = 0; i <= 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const k = 1 + Math.sin(a * 3 + seedish) * wobble + Math.cos(a * 5 + seedish * 2) * wobble * 0.6;
      const px = x + Math.cos(a) * rx * k, py = y + Math.sin(a) * ry * k;
      i ? g.lineTo(px, py) : g.moveTo(px, py);
    }
    g.closePath();
  }

  // ---------- view state ----------
  const shown = new Map();
  const ease = (key, target, k = 0.2) => {
    const v = shown.has(key) && !SNAP ? shown.get(key) : target;
    const n = v + (target - v) * k;
    shown.set(key, n); return n;
  };
  let anim = null;           // climber fall or pad push
  let particles = [];
  let shake = 0;
  let moAnim = null;
  let veraCheerAt = -1e9;
  let lastActionId = null;
  const startBelief = () => R.TUNING.tiers[K.S.tier].belief;
  const lightFrac = (S) => Math.max(0, S.light) / S.lightMax;

  function skyColors(S, status) {
    const f = lightFrac(S);
    const day = [mix(P.sky, P.surface, 0.35), P.sky, mix(P.sky, P.ground, 0.3)];
    const dusk = [mix(P.mid, P.sky, 0.35), mix(P.accent, P.sky, 0.55), mix(P.ground, P.accent, 0.35)];
    const night = [mix(P.night, P.ink, 0.55), P.night, mix(P.night, P.mid, 0.35)];
    if (status === 'won') return [mix(P.sky, P.ground, 0.2), mix(P.surface, P.sky, 0.4), mix(P.ground, P.sky, 0.5)];
    if (status === 'lost') return night;
    const k = f > 0.5 ? (1 - f) * 2 : 1 + (0.5 - f) * 2;
    const [a, b, kk] = k <= 1 ? [day, dusk, k] : [dusk, night, k - 1];
    return a.map((c, i) => mix(c, b[i], kk));
  }

  // ---------- world ----------
  function drawBackdrop(S, status, now, dim) {
    const [top, mid, low] = skyColors(S, status);
    const grd = g.createLinearGradient(0, 0, 0, H);
    grd.addColorStop(0, top); grd.addColorStop(0.6, mid); grd.addColorStop(1, low);
    g.fillStyle = grd; g.fillRect(0, 0, W, H);
    g.save(); g.translate(cam.ox, cam.oy); g.scale(cam.s, cam.s);
    const f = status === 'won' ? 0.35 : status === 'lost' ? 0 : lightFrac(S);
    const sunY = 170 + (1 - f) * 560, sunX = 1340 - (1 - f) * 120;
    if (status !== 'lost') {
      const halo = g.createRadialGradient(sunX, sunY, 10, sunX, sunY, 260);
      halo.addColorStop(0, alpha(P.surface, 0.8)); halo.addColorStop(1, alpha(P.sky, 0));
      g.fillStyle = halo; g.fillRect(sunX - 300, sunY - 300, 600, 600);
      g.fillStyle = mix(P.surface, P.accent, (1 - f) * 0.7); g.beginPath(); g.arc(sunX, sunY, 46 + (REDUCED ? 0 : Math.sin(now / 900) * 1.5), 0, Math.PI * 2); g.fill();
    } else {
      g.fillStyle = alpha(P.surface, 0.85);
      for (let i = 0; i < 46; i++) { const x = (i * 337) % 1700 - 50, y = 30 + ((i * 151) % 420); const tw = 1.2 + (REDUCED ? 0.4 : Math.sin(now / 600 + i) * 0.8); g.fillRect(x, y, tw, tw); }
      g.fillStyle = mix(P.surface, P.mid, 0.15); g.beginPath(); g.arc(1270, 150, 34, 0, Math.PI * 2); g.fill();
      g.fillStyle = top; g.beginPath(); g.arc(1284, 142, 30, 0, Math.PI * 2); g.fill();
    }
    const ridge = (y0, amp, col, seedish) => {
      g.fillStyle = col; g.beginPath(); g.moveTo(-600, 1400);
      for (let x = -600; x <= 2200; x += 40) g.lineTo(x, y0 + Math.sin(x / 210 + seedish) * amp + Math.sin(x / 77 + seedish * 3) * amp * 0.3);
      g.lineTo(2200, 1400); g.closePath(); g.fill();
    };
    ridge(560, 40, mix(C.ridgeFar, P.night, dim), 1.3);
    ridge(610, 34, mix(C.ridgeNear, P.night, dim), 2.1);
    g.globalAlpha = 0.9;
    g.fillStyle = mix(C.pine, P.night, dim);
    const sway = REDUCED ? 0 : Math.sin(now / 1400) * 3;
    for (let i = 0; i < 16; i++) {
      const x = -380 + i * 150 + ((i * 53) % 60), h = 220 + ((i * 97) % 140);
      if (x > 470 && x < 1230) continue;
      g.beginPath(); g.moveTo(x + sway, 700 - h); g.lineTo(x - 52, 720); g.lineTo(x + 52, 720); g.closePath(); g.fill();
      g.beginPath(); g.moveTo(x + sway * 0.6, 640 - h * 0.6); g.lineTo(x - 70, 760); g.lineTo(x + 70, 760); g.closePath(); g.fill();
    }
    if (images.grove.complete && images.grove.naturalWidth) {
      g.globalAlpha = 0.55 * (1 - dim);
      g.drawImage(images.grove, -330, 460, 300, 412);
      g.drawImage(images.grove, 1500, 470, 280, 385);
      g.drawImage(images.tree, 1395, 520, 210, 290);
    }
    g.globalAlpha = 1;
    const floor = g.createLinearGradient(0, GROUND - 30, 0, 1100);
    floor.addColorStop(0, mix(C.floorHi, P.night, dim)); floor.addColorStop(1, mix(C.floorLo, P.night, dim));
    g.fillStyle = floor; g.fillRect(-600, GROUND - 6, 2800, 700);
    g.fillStyle = mix(C.grass, P.night, dim);
    for (let i = 0; i < 90; i++) { const x = -400 + i * 41, y = GROUND + 6 + ((i * 29) % 190); g.fillRect(x, y, 10 + (i % 4) * 4, 3); }
    g.restore();
  }

  function drawMoRock(dim) {
    g.save();
    if (mode === 'tall') { g.translate(people.mo.x - 70, FG); g.scale(0.55, 0.55); g.translate(-327, -800); }
    poly(MO_ROCK); g.fillStyle = mix(C.stoneMid, P.night, dim); g.fill();
    g.strokeStyle = mix(C.stoneLine, P.night, dim); g.lineWidth = 4; g.stroke();
    g.fillStyle = alpha(C.chalk, 0.55);
    for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(330 + (i % 2 ? 30 : -24), 760 - i * 30, 7, 0, Math.PI * 2); g.fill(); }
    g.restore();
  }

  function drawBoulder(dim) {
    g.save();
    poly(BOULDER);
    const stone = g.createLinearGradient(500, 140, 1220, 800);
    stone.addColorStop(0, mix(C.stoneHi, P.night, dim)); stone.addColorStop(0.55, mix(C.stoneMid, P.night, dim)); stone.addColorStop(1, mix(C.stoneLo, P.night, dim));
    g.fillStyle = stone; g.fill();
    g.save(); g.clip();
    g.fillStyle = grain || (grain = paperGrain()); g.fillRect(460, 120, 800, 690);
    g.fillStyle = alpha(P.ink, 0.16);
    for (let i = 0; i < 170; i++) g.fillRect(480 + ((i * 197) % 760), 140 + ((i * 113) % 660), 3, 3);
    g.strokeStyle = alpha(P.ink, 0.3); g.lineWidth = 3;
    g.beginPath(); g.moveTo(700, 190); g.quadraticCurveTo(760, 420, 690, 640); g.moveTo(1090, 210); g.quadraticCurveTo(1030, 460, 1110, 700); g.stroke();
    const rim = g.createLinearGradient(1240, 0, 1000, 0);
    rim.addColorStop(0, alpha(P.ground, 0.35 * (1 - dim))); rim.addColorStop(1, alpha(P.ground, 0));
    g.fillStyle = rim; g.fillRect(990, 120, 260, 690);
    g.restore();
    g.strokeStyle = mix(C.stoneLine, P.night, dim); g.lineWidth = 5; poly(BOULDER); g.stroke();
    g.restore();
  }

  function drawHold(h, state, now, dim) {
    const { x, y } = h;
    const col = gradeColor(h.grade);
    g.save();
    if (state === 'willing') {
      const pulse = REDUCED ? 0.6 : 0.6 + Math.sin(now / 320 + x) * 0.25;
      const glow = g.createRadialGradient(x, y, 6, x, y, 60);
      glow.addColorStop(0, alpha(P.surface, 0.8 * pulse)); glow.addColorStop(1, alpha(P.surface, 0));
      g.fillStyle = glow; g.fillRect(x - 64, y - 64, 128, 128);
      g.strokeStyle = P.surface; g.lineWidth = 4; g.beginPath(); g.arc(x, y, 34, 0, Math.PI * 2); g.stroke();
    } else if (state === 'ghost') {
      g.setLineDash([8, 8]); g.strokeStyle = alpha(P.surface, 0.6); g.lineWidth = 3;
      g.beginPath(); g.arc(x, y, 34, 0, Math.PI * 2); g.stroke(); g.setLineDash([]);
      g.globalAlpha = 0.55;
    }
    g.fillStyle = state === 'other' ? mix(col, P.night, 0.25 + dim * 0.5) : col;
    g.strokeStyle = alpha(P.ink, 0.6); g.lineWidth = 3;
    if (h.type === 'jug') { blob(x, y, 24, 17, 0.08, x); g.fill(); g.stroke(); g.fillStyle = alpha(P.ink, 0.35); g.beginPath(); g.ellipse(x, y - 4, 12, 5, 0, 0, Math.PI * 2); g.fill(); }
    else if (h.type === 'edge') { g.beginPath(); g.roundRect(x - 24, y - 7, 48, 14, 5); g.fill(); g.stroke(); }
    else if (h.type === 'crimp') { g.beginPath(); g.roundRect(x - 16, y - 5, 32, 9, 4); g.fill(); g.stroke(); }
    else if (h.type === 'pinch') { g.beginPath(); g.roundRect(x - 7, y - 18, 14, 36, 6); g.fill(); g.stroke(); }
    else if (h.type === 'sloper') { blob(x, y, 26, 13, 0.04, x); g.fill(); g.stroke(); g.fillStyle = alpha(P.surface, 0.25); g.beginPath(); g.ellipse(x - 6, y - 5, 12, 4, 0, 0, Math.PI * 2); g.fill(); }
    else {
      g.beginPath(); g.roundRect(x - 40, y - 8, 80, 16, 7); g.fill(); g.stroke();
      g.fillStyle = mix(P.surface, P.mid, 0.2);
      for (let i = 0; i < 3; i++) { g.beginPath(); g.ellipse(x + 52, y - 20 - i * 12, 12 - i * 3, 6, 0, 0, Math.PI * 2); g.fill(); }
    }
    g.fillStyle = alpha(C.chalk, 0.85);
    for (let i = 0; i < h.tries; i++) { g.beginPath(); g.arc(x - 18 + i * 18, y + 15, 4, 0, Math.PI * 2); g.fill(); }
    g.globalAlpha = 1;
    g.restore();
  }

  const PAD_H = 30;
  function padState(now) {
    const x = ease('pad.x', PAD_X[K.S.pad], 0.25);
    const squash = !SNAP && anim && anim.kind === 'fall' && anim.landed && anim.padded ? Math.max(0, 1 - (now - anim.landAt) / 260) : 0;
    return { x, h: PAD_H - squash * 12 };
  }
  // The surface under a foot: the pad top where the pad is, the forest floor elsewhere.
  const surfaceAt = (x, pad) => (Math.abs(x - pad.x) < 100 ? GROUND - pad.h : GROUND);
  function drawPad(S, pad, dim) {
    const { x, h } = pad;
    g.save();
    g.fillStyle = alpha(P.ink, 0.25); g.beginPath(); g.ellipse(x, GROUND + 8, 120, 14, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = mix(P.success, P.night, dim); g.beginPath(); g.roundRect(x - 105, GROUND - h, 210, h + 4, 8); g.fill();
    g.fillStyle = mix(C.padTop, P.night, dim); g.fillRect(x - 100, GROUND - h + 4, 200, 6);
    g.strokeStyle = alpha(P.ink, 0.35); g.lineWidth = 2; g.beginPath(); g.moveTo(x, GROUND - h + 2); g.lineTo(x, GROUND + 2); g.stroke();
    g.restore();
    if (S.pos === 'ground' && K.api.status() === 'playing' && R.actions(S).some((a) => a.type === 'pad')) {
      for (let z = 0; z < 3; z++) {
        if (z === S.pad) continue;
        g.save(); g.setLineDash([10, 8]); g.strokeStyle = alpha(P.surface, 0.7); g.lineWidth = 3;
        g.beginPath(); g.roundRect(PAD_X[z] - 100, GROUND - 28, 200, 30, 8); g.stroke(); g.restore();
      }
    }
  }

  // A person is a chain of limbs: hips, shoulders, two hands and two feet.
  function person(p, colors) {
    const { hipX, hipY, shX, shY, hands, feet, head } = p;
    g.save();
    g.lineCap = 'round'; g.lineJoin = 'round';
    const limb = (ax, ay, bx, by, w, c, bend = 0) => {
      const mx = (ax + bx) / 2 + bend, my = (ay + by) / 2 + Math.abs(bend) * 0.3;
      g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(ax, ay); g.quadraticCurveTo(mx, my, bx, by); g.stroke();
    };
    for (const [i, f] of feet.entries()) limb(hipX + (i ? 8 : -8), hipY, f.x, f.y - 4, 15, colors.pants, i ? 14 : -14);
    for (const f of feet) { g.fillStyle = colors.shoe; g.beginPath(); g.ellipse(f.x + 4, f.y - 4, 11, 5, 0, 0, Math.PI * 2); g.fill(); }
    g.strokeStyle = colors.shirt; g.lineWidth = 30; g.beginPath(); g.moveTo(hipX, hipY); g.lineTo(shX, shY); g.stroke();
    for (const [i, hnd] of hands.entries()) {
      limb(shX + (i ? 10 : -10), shY, hnd.x, hnd.y, 11, colors.arm, i ? 10 : -10);
      g.fillStyle = colors.skin; g.beginPath(); g.arc(hnd.x, hnd.y, 8, 0, Math.PI * 2); g.fill();
    }
    g.fillStyle = colors.skin; g.beginPath(); g.arc(head.x, head.y, 17, 0, Math.PI * 2); g.fill();
    g.fillStyle = colors.hair; g.beginPath(); g.arc(head.x, head.y - 4, 17, Math.PI * 1.05, Math.PI * 1.95); g.fill();
    if (colors.beanie) { g.fillStyle = colors.beanie; g.beginPath(); g.arc(head.x, head.y - 6, 17, Math.PI, 0); g.fill(); }
    g.restore();
  }

  // Stand in a gap between start holds near the pad, clear of the hold the coach is pointing at.
  function standX(S) {
    const starts = S.holds.filter((h) => h.row === 0).map((h) => h.x).sort((a, b) => a - b);
    const gaps = [starts[0] - 105, (starts[0] + starts[1]) / 2, (starts[1] + starts[2]) / 2, starts[2] + 105];
    const px = PAD_X[S.pad];
    const avoid = ob.step < 2 && ob.target ? S.holds.find((h) => `reach-${h.id}` === ob.target) : null;
    const clear = gaps.filter((x) => !avoid || Math.abs(x - avoid.x) >= 190);
    return (clear.length ? clear : gaps).reduce((best, x) => (Math.abs(x - px) < Math.abs(best - px) ? x : best));
  }

  // Target pose from state; the drawn pose eases toward it so nothing jumps.
  function climberTarget(S, now, pad) {
    const status = K.api.status();
    const h = R.here(S);
    const tremble = REDUCED ? 0 : Math.min(6, Math.max(0, S.pump - 2)) * 0.9 + (S.rattled > 0 ? 2 : 0);
    const tr = () => (tremble ? Math.sin(now / 37) * tremble : 0);
    if (anim && anim.kind === 'fall') {
      const k = Math.min(1, (now - anim.t0) / anim.dur);
      const x = anim.x + (anim.landX - anim.x) * k;
      const ground = surfaceAt(x, pad);
      if (k >= 1 && !anim.landed) {
        anim.landed = true; anim.landAt = now;
        if (!anim.soft) shake = 14;
        puff(anim.landX, GROUND - 6, anim.soft ? 8 : 18, mix(P.ground, P.surface, 0.5));
      }
      if (!anim.landed) {
        const yy = anim.y + (ground - anim.y) * k * k;
        return { pose: { hipX: x, hipY: yy - 70, shX: x, shY: yy - 130, head: { x, y: yy - 156 }, hands: [{ x: x - 40, y: yy - 175 }, { x: x + 40, y: yy - 180 }], feet: [{ x: x - 26, y: yy }, { x: x + 22, y: yy - 8 }] }, contact: 'air' };
      }
      if (now - anim.landAt > 400) anim = null;
    }
    if (S.topped) {
      const top = S.holds.find((x) => x.id === 'top');
      const x = top.x, y = top.y - 8;
      const wave = REDUCED ? 0 : Math.sin(now / 200) * 10;
      return { pose: { hipX: x, hipY: y - 76, shX: x, shY: y - 136, head: { x, y: y - 162 }, hands: [{ x: x - 44, y: y - 206 + wave }, { x: x + 44, y: y - 206 - wave }], feet: [{ x: x - 20, y }, { x: x + 20, y }] }, contact: 'feet', surface: y };
    }
    if (!h) {
      let x = standX(S);
      if (S.slumped || status === 'lost') {
        const y = surfaceAt(x, pad);
        return { pose: { hipX: x, hipY: y - 14, shX: x + 18, shY: y - 66, head: { x: x + 34, y: y - 82 }, hands: [{ x: x + 40, y: y - 24 }, { x: x + 52, y: y - 28 }], feet: [{ x: x + 50, y: surfaceAt(x + 50, pad) }, { x: x + 62, y: surfaceAt(x + 62, pad) }] }, contact: 'feet' };
      }
      const y = surfaceAt(x, pad);
      const breathe = REDUCED ? 0 : Math.sin(now / 700) * 2;
      const lean = anim && anim.kind === 'push' ? (pad.x < x ? -22 : 22) : 0;
      return { pose: { hipX: x, hipY: y - 84, shX: x + lean, shY: y - 144 + breathe, head: { x: x + lean * 1.2, y: y - 170 + breathe },
        hands: lean ? [{ x: x + lean * 2.4, y: y - 96 }, { x: x + lean * 2.6, y: y - 110 }] : [{ x: x - 26, y: y - 86 + tr() }, { x: x + 28, y: y - 88 }],
        feet: [{ x: x - 18, y: surfaceAt(x - 18, pad) }, { x: x + 18, y: surfaceAt(x + 18, pad) }] }, contact: 'feet' };
    }
    const prev = S.lastHold && S.lastHold !== 'ground' ? S.holds.find((x) => x.id === S.lastHold) : null;
    const other = prev && prev.id !== h.id && Math.hypot(prev.x - h.x, prev.y - h.y) < 300 ? prev : { x: h.x + (h.x > 850 ? -42 : 42), y: h.y + 28 };
    const shX = (h.x + other.x) / 2 + 6;
    if (h.row === 0) {
      // A sit start: crouched under the first hold, feet on the floor, head below the next row of holds.
      const shY = h.y + 44, hipX = shX + (h.x > 850 ? 22 : -22), hipY = GROUND - 40;
      return { pose: { hipX, hipY, shX, shY, head: { x: shX + (h.x > 850 ? 10 : -10), y: shY - 28 }, hands: [{ x: h.x + tr(), y: h.y }, { x: other.x, y: other.y + tr() }], feet: [{ x: hipX - 30, y: GROUND }, { x: hipX + 34, y: GROUND }] }, contact: 'hand', hold: h };
    }
    const shY = Math.min(Math.max(h.y, other.y) + 58, GROUND - 150);
    const hipX = shX + (h.x > 850 ? -10 : 10), hipY = Math.min(shY + 74, GROUND - 86);
    const footY = Math.min(GROUND, hipY + 86);
    return { pose: { hipX, hipY, shX, shY, head: { x: shX + 4, y: shY - 28 }, hands: [{ x: h.x + tr(), y: h.y }, { x: other.x, y: other.y + tr() }], feet: [{ x: hipX - 34, y: footY }, { x: hipX + 30, y: footY - 18 }] }, contact: 'hand', hold: h };
  }

  let drawn = null;   // the eased, drawn climber pose
  const points = (p) => [['hipX', 'hipY'], ['shX', 'shY']];
  // The body eases toward its target, but never travels more than a fifth of its height in one frame.
  const MAX_STEP = 40;
  function easePose(target, k) {
    if (!drawn || k >= 1) { drawn = JSON.parse(JSON.stringify(target)); return drawn; }
    const travel = Math.hypot(target.hipX - drawn.hipX, target.hipY - drawn.hipY) * k;
    if (travel > MAX_STEP) k *= MAX_STEP / travel;
    for (const [a, b] of points(target)) { drawn[a] += (target[a] - drawn[a]) * k; drawn[b] += (target[b] - drawn[b]) * k; }
    const pt = (d, s) => { d.x += (s.x - d.x) * k; d.y += (s.y - d.y) * k; };
    pt(drawn.head, target.head);
    target.hands.forEach((hnd, i) => pt(drawn.hands[i], hnd));
    target.feet.forEach((f, i) => pt(drawn.feet[i], f));
    return drawn;
  }

  let climber = null;   // { pose, contact info } for the stage witness
  function drawClimber(S, now, dim, pad) {
    const pumpK = Math.min(1, S.pump / 8);
    const colors = { shirt: P.accent, pants: C.pants, arm: mix(C.skin, P.danger, pumpK * 0.8), skin: C.skin, hair: P.ink, beanie: C.beanie, shoe: P.ink };
    const target = climberTarget(S, now, pad);
    const k = SNAP || snapNext ? 1 : target.contact === 'air' ? 0.55 : 0.24;
    const pose = easePose(target.pose, k);
    // While walking along the floor, feet stay on the surface they are over.
    if (target.contact === 'feet' && !S.topped) for (const f of pose.feet) f.y = surfaceAt(f.x, pad);
    g.save(); g.fillStyle = alpha(P.ink, 0.25); g.beginPath(); g.ellipse(pose.hipX, (S.topped ? target.surface : surfaceAt(pose.hipX, pad)) + 4, 44, 9, 0, 0, Math.PI * 2); g.fill(); g.restore();
    person(pose, colors);
    if (S.rattled > 0) {
      g.save(); g.strokeStyle = P.danger; g.lineWidth = 3;
      for (let i = 0; i < 3; i++) { const a = REDUCED ? i : now / 120 + i * 2; g.beginPath(); g.moveTo(pose.head.x + 26 + i * 8, pose.head.y - 6 + Math.sin(a) * 4); g.lineTo(pose.head.x + 36 + i * 8, pose.head.y - 14 + Math.sin(a) * 4); g.stroke(); }
      g.restore();
    }
    if (S.slumped) {
      g.save(); g.fillStyle = alpha(mix(P.night, P.mid, 0.4), 0.8);
      const cx = pose.head.x, cy = pose.head.y - 64 + (REDUCED ? 0 : Math.sin(now / 500) * 3);
      blob(cx, cy, 42, 18, 0.12, 2); g.fill();
      g.strokeStyle = alpha(mix(P.mid, P.surface, 0.4), 0.85); g.lineWidth = 2;
      for (let i = 0; i < 4; i++) { const yy = cy + 20 + (REDUCED ? i * 7 : (now / 8 + i * 13) % 34); g.beginPath(); g.moveTo(cx - 24 + i * 16, yy); g.lineTo(cx - 27 + i * 16, yy + 8); g.stroke(); }
      g.restore();
    }
    if (S.boost > 0 && !S.slumped) {
      g.save(); g.strokeStyle = alpha(P.surface, 0.9); g.lineWidth = 3; g.setLineDash([5, 6]);
      g.beginPath(); g.arc(pose.head.x, pose.head.y, 30 + (REDUCED ? 0 : Math.sin(now / 200) * 3), 0, Math.PI * 2); g.stroke(); g.restore();
    }
    climber = { pose, target };
  }

  function drawVera(S, now, dim) {
    const { x, y } = people.vera;
    g.save(); g.fillStyle = mix(C.log, P.night, dim); g.beginPath(); g.roundRect(x - 70, y - 34, 140, 34, 14); g.fill();
    g.fillStyle = mix(C.logEnd, P.night, dim); g.beginPath(); g.ellipse(x + 70, y - 17, 10, 17, 0, 0, Math.PI * 2); g.fill(); g.restore();
    const colors = { shirt: C.shirtVera, pants: P.ink, arm: C.skinDark, skin: C.skinDark, hair: P.ink, shoe: P.ink };
    const bob = REDUCED ? 0 : Math.sin(now / 900) * 2;
    let pose;
    if (S.vera.up) {
      const cheerK = REDUCED ? 0 : Math.sin(now / 180) * 8;
      const vx = mode === 'tall' ? x : x - 120;
      pose = { hipX: vx, hipY: y - 110, shX: vx, shY: y - 172, head: { x: vx, y: y - 198 }, hands: [{ x: vx - 40, y: y - 236 + cheerK }, { x: vx + 40, y: y - 236 - cheerK }], feet: [{ x: vx - 16, y }, { x: vx + 16, y }] };
    } else {
      // With motion reduced, a cheer is a still pose that holds until the next move.
      const cheering = SNAP ? veraCheerAt > -1e9 : now - veraCheerAt < 1500;
      const arm = cheering && !REDUCED ? Math.sin(now / 90) * 14 : 0;
      pose = { hipX: x, hipY: y - 40, shX: x - 4, shY: y - 100 + bob, head: { x: x - 2, y: y - 126 + bob }, hands: cheering ? [{ x: x - 36, y: y - 150 + arm }, { x: x + 34, y: y - 150 - arm }] : [{ x: x - 30, y: y - 50 }, { x: x + 28, y: y - 48 }], feet: [{ x: x - 40, y }, { x: x - 10, y }] };
    }
    person(pose, colors);
  }

  function drawMo(S, now) {
    const k = moAnim ? (SNAP ? 1 : Math.min(1, (now - moAnim.t0) / 900)) : 1;
    let lift = 0;
    if (moAnim) lift = moAnim.sent ? Math.sin(k * Math.PI / 2) * (mode === 'tall' ? 60 : 120) : Math.sin(k * Math.PI) * (mode === 'tall' ? 45 : 90);
    if (moAnim && !SNAP && now - moAnim.t0 > 1600) moAnim = null;
    const x = people.mo.x, y = people.mo.y - lift;
    const colors = { shirt: C.shirtMo, pants: C.pants, arm: C.skinMo, skin: C.skinMo, hair: C.hairMo, shoe: P.ink };
    const bob = REDUCED ? 0 : Math.sin(now / 650 + 1) * 2;
    const reaching = moAnim && !moAnim.sent && k < 1;
    const up = moAnim && moAnim.sent;
    person({ hipX: x, hipY: y - 76, shX: x + 6, shY: y - 136 + bob, head: { x: x + 8, y: y - 162 + bob },
      hands: up ? [{ x: x - 30, y: y - 210 }, { x: x + 40, y: y - 212 }] : reaching ? [{ x: x - 20, y: y - 220 }, { x: x + 34, y: y - 180 }] : [{ x: x - 22, y: y - 84 }, { x: x + 30, y: y - 90 }],
      feet: [{ x: x - 16, y }, { x: x + 20, y }] }, colors);
    // Mo's tries on her current grade, as chalk ticks beside her.
    g.save(); g.fillStyle = alpha(C.chalk, 0.9);
    for (let i = 0; i < S.mo.tries; i++) g.fillRect(x - 40 + i * 14, people.mo.y + 10, 8, 8);
    g.restore();
  }

  // Effects draw from their own seeded stream, re-seeded from the run at every move, so two
  // replays of the same moves paint the same frames.
  let fxWord = 1;
  const fx = () => { fxWord = (Math.imul(fxWord, 1664525) + 1013904223) >>> 0; return fxWord / 4294967296; };
  const reseedFx = (S) => { fxWord = (Math.imul(S.seed || 1, 2654435761) ^ Math.imul(S.turn + 1, 40503)) >>> 0; };
  function puff(x, y, n, color) {
    if (SNAP) return;
    for (let i = 0; i < n; i++) particles.push({ x, y, vx: (fx() - 0.5) * 6, vy: -fx() * 4 - 1, life: 1, color, r: 4 + fx() * 6 });
  }
  function confetti() {
    if (SNAP) return;
    const top = K.S.holds.find((h) => h.id === 'top');
    const colors = [P.surface, P.ground, P.accent, P.success];
    for (let i = 0; i < 70; i++) particles.push({ x: top.x, y: top.y - 40, vx: (fx() - 0.5) * 14, vy: -fx() * 10 - 3, life: 1.6, color: colors[i % 4], r: 4 + fx() * 4 });
  }
  // Chalk dust and pollen drifting through the low sun: the clearing is never quite still.
  function drawMotes(now, status) {
    const t = REDUCED ? 0 : now / 1000;
    const col = status === 'lost' ? alpha(P.ground, 0.9) : alpha(P.surface, 0.85);
    g.fillStyle = col;
    for (let i = 0; i < 36; i++) {
      const speed = 24 + (i * 37) % 22, span = 1500;
      const x = 50 + (((i * 211) % span) + t * speed) % span;
      const y = 120 + (i * 97) % 640 + Math.sin(t * 0.9 + i) * 26;
      const r = 2.5 + (i % 3);
      g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    }
  }
  function drawParticles() {
    particles = particles.filter((p) => p.life > 0);
    for (const p of particles) {
      p.x += p.vx; p.y += p.vy; p.vy += 0.25; p.life -= 0.02;
      g.globalAlpha = Math.max(0, Math.min(1, p.life)); g.fillStyle = p.color;
      g.beginPath(); g.arc(p.x, p.y, p.r, 0, Math.PI * 2); g.fill();
    }
    g.globalAlpha = 1;
  }

  // Endings are staged in the world, so a win and a loss differ with every word hidden.
  function drawEnding(status) {
    if (status === 'won') {
      const grd = g.createRadialGradient(W / 2, H * 0.2, 10, W / 2, H * 0.2, W * 0.8);
      grd.addColorStop(0, alpha(P.surface, 0.5)); grd.addColorStop(1, alpha(P.surface, 0));
      g.fillStyle = grd; g.fillRect(0, 0, W, H);
    } else if (status === 'lost') {
      g.fillStyle = alpha(P.ink, 0.35); g.fillRect(0, 0, W, H);
      const p = climber?.pose;
      if (p) {
        const c = toScreen(p.head.x, p.head.y);
        const lamp = g.createRadialGradient(c.x, c.y, 4, c.x, c.y, 160 * cam.s);
        lamp.addColorStop(0, alpha(P.surface, 0.5)); lamp.addColorStop(1, alpha(P.surface, 0));
        g.fillStyle = lamp; g.beginPath(); g.arc(c.x, c.y, 160 * cam.s, 0, Math.PI * 2); g.fill();
      }
    }
  }

  let frameNow = 0;
  let lastDockTop = -1;
  // Some browsers hand requestAnimationFrame a stale timestamp, so read the clock directly.
  function frame() {
    const now = performance.now();
    frameNow = now;
    const S = K.S;
    const status = K.api.status();
    const dim = status === 'lost' ? 0.8 : status === 'won' ? 0 : (1 - lightFrac(S)) * 0.55;
    // The kernel can add its run history to the bottom band after a move: re-frame when the band changes.
    const dockTop = $('dock').getBoundingClientRect().top;
    if (dockTop !== lastDockTop) { lastDockTop = dockTop; frameCamera(S); }
    easeCamera();
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.save();
    if (shake > 0 && !REDUCED) { g.translate(Math.sin(now / 13) * shake * 0.5, Math.cos(now / 17) * shake * 0.5); shake *= 0.85; if (shake < 0.5) shake = 0; }
    drawBackdrop(S, status, now, dim);
    g.save(); g.translate(cam.ox, cam.oy); g.scale(cam.s, cam.s);
    if (mode !== 'tall') drawMoRock(dim);
    drawBoulder(dim);
    const moves = status === 'playing' ? R.moves(S) : [];
    const byId = new Map(moves.map((m) => [m.id, m]));
    for (const h of S.holds) drawHold(h, byId.has(h.id) ? (byId.get(h.id).willing ? 'willing' : 'ghost') : 'other', now, dim);
    const pad = padState(now);
    drawPad(S, pad, dim);
    if (mode !== 'tall') { drawMo(S, now); drawVera(S, now, dim); }
    drawClimber(S, now, dim, pad);
    if (mode === 'tall') {
      g.save(); g.translate(people.mo.x, FG); g.scale(0.72, 0.72); g.translate(-people.mo.x, -FG); drawMoRock(dim); drawMo(S, now); g.restore();
      g.save(); g.translate(people.vera.x, FG); g.scale(0.72, 0.72); g.translate(-people.vera.x, -FG); drawVera(S, now, dim); g.restore();
    }
    drawParticles();
    drawMotes(now, status);
    g.restore();
    g.restore();
    drawEnding(status);
    placeDom();
    publishStage(S, status);
    snapNext = false;
    requestAnimationFrame(frame);
  }

  // ---------- witnesses for the harness: painted cast and acting state, in CSS pixels ----------
  let stage = { scene: 'boulder', subjects: [] };
  const life = { state: 'idle', action: null, revision: 0, until: 0 };
  function publishStage(S, status) {
    if (!climber) return;
    const p = climber.pose, target = climber.target;
    const pts = [p.head, ...p.hands, ...p.feet, { x: p.hipX, y: p.hipY }];
    const xs = pts.map((q) => q.x), ys = pts.map((q) => q.y);
    const tl = toScreen(Math.min(...xs) - 12, Math.min(...ys) - 20), br = toScreen(Math.max(...xs) + 12, Math.max(...ys) + 6);
    const bounds = { x: tl.x, y: tl.y, width: br.x - tl.x, height: br.y - tl.y };
    const face = toScreen(p.head.x - 17, p.head.y - 17);
    const limit = Math.max(2, 0.05 * bounds.height) * 0.8;
    let contact = null;
    if (target.contact === 'hand' && target.hold) {
      const hand = toScreen(p.hands[0].x, p.hands[0].y), hold = toScreen(target.hold.x, target.hold.y);
      if (Math.hypot(hand.x - hold.x, hand.y - hold.y) <= limit) contact = { point: hand, surface: hold };
    } else if (target.contact === 'feet') {
      const foot = p.feet[0];
      const surfaceY = S.topped ? target.surface : surfaceAt(foot.x, padState(frameNow));
      const point = toScreen(foot.x, foot.y), surface = toScreen(foot.x, surfaceY);
      if (Math.abs(point.y - surface.y) <= limit) contact = { point, surface };
    }
    if (frameNow > life.until && life.state !== 'idle') life.state = 'idle';
    const root = toScreen(p.hipX, p.hipY);
    const subjects = [{ id: 'climber', kind: 'actor', layer: canvas, bounds,
      face: { x: face.x, y: face.y, width: 34 * cam.s, height: 34 * cam.s }, root: { x: root.x, y: root.y }, height: 200 * cam.s,
      contact, pose: `${S.pos}|${life.state}`, revision: life.revision, action: life.action }];
    if (status === 'playing') for (const m of R.moves(S)) {
      if (!m.willing) continue;
      const c = toScreen(m.x, m.y);
      subjects.push({ id: m.id, kind: 'target', layer: canvas, bounds: { x: c.x - 26 * cam.s, y: c.y - 20 * cam.s, width: 52 * cam.s, height: 40 * cam.s } });
    }
    stage = { scene: 'boulder', subjects };
    lifeSample = { actors: [{ id: 'climber', role: 'player', state: life.state, revision: life.revision, action: life.action,
      x: toScreen(p.head.x, 0).x, y: bounds.y, height: bounds.height }], depth: null };
  }
  let lifeSample = null;
  window.__GA_ART_STAGE__ = () => stage;
  window.__GA_LIFE__ = () => lifeSample;

  // ---------- consequence previews ----------
  // Run the move on a copy with a sure send and a sure fall; the button shows both ends.
  const probe = (roll) => ({ rand: () => roll, int: (lo) => lo, pick: (arr) => arr[0], chance: () => false, log() {} });
  function outcomes(S, a) {
    return [0, 0.9999999].map((roll) => { const T = JSON.parse(JSON.stringify(S)); R.apply(T, a, probe(roll)); return T; });
  }
  const up = (v) => { for (const f of [10, 100]) { const r = Math.ceil(v * f - 1e-9) / f; if (r >= v) return r; } return Math.ceil(v * 100) / 100; };
  const down = (v) => { for (const f of [10, 100]) { const r = Math.floor(v * f + 1e-9) / f; if (r <= v) return r; } return Math.floor(v * 100) / 100; };
  const signed = (v) => (v > 0 ? `+${v}` : v < 0 ? `−${Math.abs(v)}` : '0');
  function beliefRange(S, a) {
    const deltas = outcomes(S, a).map((T) => T.belief - S.belief);
    const lo = down(Math.min(...deltas)), hi = up(Math.max(...deltas));
    return { lo: Object.is(lo, -0) ? 0 : lo, hi: Object.is(hi, -0) ? 0 : hi };
  }
  function beliefClaim(range) {
    const span = document.createElement('span');
    span.setAttribute('data-ga-delta', 'belief');
    if (range.lo === range.hi) { span.setAttribute('data-ga-value', String(range.lo)); span.textContent = signed(range.lo); }
    else { span.setAttribute('data-ga-value', `${range.lo}..${range.hi}`); span.textContent = `${signed(range.hi)} / ${signed(range.lo)}`; }
    return span;
  }
  const exposed = (S) => { const h = R.here(S); return Boolean(h) && h.row >= R.TUNING.injury.row && h.zone !== S.pad; };

  // ---------- onboarding: one prompt at a time, each after the player acts ----------
  let ob = { step: 0, target: null, confirmKey: null, confirmMsg: null };
  // First prompt: the surest lit hold that still teaches something. Later: the best mix of odds and growth.
  function suggest(S, avoid, first) {
    let best = null, score = -1;
    for (const a of R.actions(S)) {
      if (a.type !== 'reach' || a.id === avoid) continue;
      const m = R.moves(S).find((x) => x.id === a.at);
      const gain = Math.max(0, R.TUNING.sendGain.base + R.TUNING.sendGain.slope * (m.grade - S.belief));
      const value = first ? (gain > 0.05 ? m.odds : m.odds / 10) : m.odds * (gain > 0.05 ? gain : 0.01);
      if (value > score) { score = value; best = a.id; }
    }
    return best;
  }

  // ---------- DOM layer ----------
  const anchors = [];   // elements pinned to world points, repositioned every frame
  function pin(el, wx, wy) { anchors.push({ el, wx, wy }); }
  function pill(lines, preview) {
    const span = document.createElement('span');
    span.className = 'pill';
    if (preview) span.setAttribute('data-ga-preview', '');
    for (const line of lines) { const row = document.createElement('span'); row.append(...line); span.append(row); }
    return span;
  }
  const txt = (s) => document.createTextNode(s);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

  function worldAction(a, S) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'hotspot';
    b.setAttribute('data-ga-action', a.id);
    b.setAttribute('aria-describedby', 'light-cost ankle-warn');
    if (a.type === 'reach') {
      const h = S.holds.find((x) => x.id === a.at);
      const m = R.moves(S).find((x) => x.id === a.at);
      const range = beliefRange(S, a);
      const pct = Math.round(m.odds * 100);
      const first = [txt(`${a.at === 'top' ? `${t('pill.top')} · ` : ''}V${m.grade} · `), el('span', 'odds', `${pct}%`)];
      const gain = el('span', 'gain');
      if (I.lang === 'zh-CN') gain.append(el('span', 'word', `${t('pill.belief')} `));
      gain.append(beliefClaim(range));
      b.append(pill([first, [gain]], true));
      if (range.hi >= 0.45) b.classList.add('edge');
      if (exposed(S) && h.zone !== S.pad && R.here(S).zone !== S.pad) b.classList.add('risky');
      b.setAttribute('data-ga-world-object', h.id);
      b.setAttribute('aria-label', t('aria.reach', { grade: m.grade, pct, up: signed(range.hi), down: signed(range.lo) }));
      pin(b, h.x, h.y + HOLD_LABEL_DROP);
    } else if (a.type === 'watch') {
      const range = beliefRange(S, a);
      const gain = el('span', 'gain');
      if (I.lang === 'zh-CN') gain.append(el('span', 'word', `${t('pill.belief')} `));
      gain.append(beliefClaim(range));
      b.append(pill([[txt(t('pill.watch', { g: S.mo.grade }))], [gain]], true));
      b.classList.add('person');
      b.setAttribute('data-ga-world-object', 'mo');
      pin(b, people.mo.x, people.mo.y + (mode === 'tall' ? 12 : 8));
    } else if (a.type === 'cheer') {
      const lights = !S.slumped && S.boost === 0 && R.gate({ ...S, boost: R.TUNING.persuasion.boost }) > R.gate(S);
      const p = pill([[txt(t('pill.cheer'))], [txt(lights ? t('pill.cheerLights', { n: '+1' }) : t('pill.cheerNothing'))]], true);
      p.setAttribute('data-ga-impact', lights ? 'medium' : 'low');
      b.append(p);
      b.classList.add('person');
      b.setAttribute('data-ga-world-object', 'vera');
      pin(b, people.vera.x, people.vera.y + (mode === 'tall' ? 12 : 8));
    } else if (a.type === 'pad') {
      const z = Number(a.at.slice(-1));
      const topZone = S.holds.find((h) => h.id === 'top').zone;
      const p = pill([[txt(t('pill.pad'))], [txt(z === topZone ? t('pill.padTop') : t('pill.padSoft'))]], true);
      p.setAttribute('data-ga-impact', z === topZone ? 'medium' : 'low');
      b.append(p);
      b.classList.add('pad-zone');
      b.setAttribute('data-ga-world-object', a.at);
      pin(b, PAD_X[z], GROUND + 8);
    }
    return b;
  }

  function hudAction(a, S) {
    const b = el('button', 'ga-button act');
    b.type = 'button';
    b.setAttribute('data-ga-action', a.id);
    b.setAttribute('aria-describedby', 'light-cost ankle-warn');
    const h = R.here(S);
    if (a.type === 'drop') {
      const preview = el('small', 'act-preview', t('preview.drop'));
      preview.setAttribute('data-ga-preview', ''); preview.setAttribute('data-ga-impact', 'low');
      const text = el('span', 'act-text'); text.append(el('span', null, t('action.drop')), preview);
      b.append(el('span', 'drop-mark'), text);
    } else {
      const label = !h ? t('action.rest.ground') : h.type === 'jug' || h.id === 'top' ? t('action.rest.jug') : t('action.rest.hang');
      const after = JSON.parse(JSON.stringify(S)); R.apply(after, a, probe(0));
      const preview = el('small', 'act-preview', t('preview.pump', { n: signed(after.pump - S.pump) }));
      preview.setAttribute('data-ga-preview', '');
      const text = el('span', 'act-text'); text.append(el('span', null, label), preview);
      b.append(text);
    }
    return b;
  }

  function layout() {
    const S = K.S;
    const status = K.api.status();
    updateHud(S, status);
    frameCamera(S);
    anchors.length = 0;
    hotspots.replaceChildren(); labels.replaceChildren(); hudActions.replaceChildren();
    const legal = K.api.legalActions();
    const drop = legal.find((a) => a.type === 'drop'), rest = legal.find((a) => a.type === 'rest');
    if (drop) hudActions.append(hudAction(drop, S));
    if (rest) hudActions.append(hudAction(rest, S));
    for (const a of legal) if (a.type !== 'drop' && a.type !== 'rest') hotspots.append(worldAction(a, S));
    frameCamera(S);   // again, now that the bottom band holds this turn's buttons
    if (status === 'playing') {
      for (const m of R.moves(S)) {
        if (m.willing) continue;
        const ghost = el('span', 'ghost', `V${m.grade} · ${Math.round(m.odds * 100)}%`);
        ghost.append(el('span', 'word', ` · ${t('pill.ghost')}`));
        ghost.setAttribute('title', t('aria.ghost', { grade: m.grade }));
        labels.append(ghost);
        pin(ghost, m.x, m.y + HOLD_LABEL_DROP);
      }
    }
    // Onboarding: the goal and a prompt at a glowing hold, then the confirmation and the next prompt.
    const coaching = status === 'playing' && ob.step < 2;
    coach.hidden = !coaching;
    coach.querySelector('h1').hidden = ob.step > 0;
    coach.querySelector('.sub').hidden = ob.step > 0;
    const confirm = $('confirm');
    confirm.hidden = ob.step !== 1;
    if (ob.step === 1) { confirm.setAttribute('data-ga-confirmed', ob.confirmKey); confirm.textContent = ob.confirmMsg ? t(ob.confirmMsg[0], ob.confirmMsg[1]) : ''; }
    else confirm.removeAttribute('data-ga-confirmed');
    const target = coaching && ob.target && legal.find((a) => a.id === ob.target);
    prompt.hidden = !target;
    if (target) {
      const h = S.holds.find((x) => x.id === target.at);
      prompt.setAttribute('data-ga-prompt', target.id);
      prompt.textContent = ob.step === 0 ? t('prompt.first') : S.pos === 'ground' ? t('prompt.retry') : t('prompt.next');
      pin(prompt, h.x, h.y - PROMPT_LIFT);
    } else prompt.removeAttribute('data-ga-prompt');
    renderBubble(S, status);
    $('next-boulder').hidden = status === 'playing';
    $('next-boulder').textContent = t('action.next');
    placeDom();
  }

  // The drawn climber's whole body in CSS pixels (the same points the stage witness uses):
  // labels keep clear of the face and the body, so the move stays visible.
  function climberBox() {
    if (!climber || K.api.status() !== 'playing') return null;
    const p = climber.pose;
    const pts = [p.head, ...p.hands, ...p.feet, { x: p.hipX, y: p.hipY }];
    const xs = pts.map((q) => q.x), ys = pts.map((q) => q.y);
    const tl = toScreen(Math.min(...xs) - 16, Math.min(...ys) - 24);
    const br = toScreen(Math.max(...xs) + 16, Math.max(...ys) + 8);
    return { x: tl.x, y: tl.y, w: br.x - tl.x, h: br.y - tl.y };
  }

  function placeDom() {
    // Labels sit under their holds; then any two that crowd each other are pushed apart sideways,
    // and every label is kept on screen.
    const boxes = [];
    for (const { el: node, wx, wy } of anchors) {
      const c = toScreen(wx, wy);
      if (node === prompt) {
        const w = prompt.offsetWidth;
        const left = Math.max(w / 2 + 6, Math.min(W - w / 2 - 6, c.x));
        prompt.style.left = `${left}px`; prompt.style.top = `${c.y}px`;
        prompt.style.setProperty('--tail', `${Math.round(c.x - left)}px`);
      } else boxes.push({ node, x: c.x, y: c.y, w: node.offsetWidth, h: node.offsetHeight });
    }
    // Greedy placement, collision-free by construction. Buttons first, then the greyed labels,
    // each top to bottom: a label takes the nearest free spot beside or below what it would hit.
    // The climber's body and the screen edges are hard limits; covering another hold costs extra.
    const GAP = 10;
    const bottom = (lastDockTop > 0 ? lastDockTop : H) - 4;
    const fitX = (b, x) => Math.max(b.w / 2 + 4, Math.min(W - b.w / 2 - 4, x));
    const body = climberBox();
    const placed = body ? [{ x: body.x + body.w / 2, y: body.y, w: body.w, h: body.h, gap: 4 }] : [];
    const holdBoxes = K.api.status() === 'playing' ? R.moves(K.S).map((m) => {
      const c = toScreen(m.x, m.y);
      return { l: c.x - 26 * cam.s, r: c.x + 26 * cam.s, t: c.y - 20 * cam.s, b: c.y + 20 * cam.s };
    }) : [];
    const hits = (b, x, y, o) => Math.abs(x - o.x) < (b.w + o.w) / 2 + o.gap && y < o.y + o.h + o.gap && o.y < y + b.h + o.gap;
    const holdCost = (b, x, y) => {
      let cost = 0;
      for (const h of holdBoxes) {
        const ox = Math.min(x + b.w / 2, h.r) - Math.max(x - b.w / 2, h.l), oy = Math.min(y + b.h, h.b) - Math.max(y, h.t);
        if (ox > 0 && oy > 0) cost += 80 * (ox * oy) / ((h.r - h.l) * (h.b - h.t));
      }
      return cost;
    };
    const order = boxes.map((b, i) => ({ b, i, act: b.node.hasAttribute('data-ga-action') ? 0 : 1 }))
      .sort((a, c) => a.act - c.act || a.b.y - c.b.y || a.b.x - c.b.x || a.i - c.i);
    for (const { b } of order) {
      const px = fitX(b, b.x), py = b.y;
      // A label whose own spot would reach into the bottom band may also rise above it.
      const rise = py + b.h > bottom;
      const xs = new Set([px]), ys = new Set([py]);
      if (rise) ys.add(bottom - b.h - 0.5);
      for (const o of placed) {
        xs.add(fitX(b, o.x - (o.w + b.w) / 2 - o.gap - 0.5));
        xs.add(fitX(b, o.x + (o.w + b.w) / 2 + o.gap + 0.5));
        const below = o.y + o.h + o.gap + 0.5, above = o.y - b.h - o.gap - 0.5;
        if (below > py) ys.add(below);
        if (rise && above < py) ys.add(above);
      }
      let best = null;
      for (const y of ys) for (const x of xs) {
        if (placed.some((o) => hits(b, x, y, o))) continue;
        const score = Math.abs(x - px) + 1.4 * Math.abs(y - py) + holdCost(b, x, y) + (y + b.h > bottom ? 1000 : 0);
        if (!best || score < best.score) best = { x, y, score };
      }
      // Below every placed box is always free, so best is set; the guard is for safety.
      if (best) { b.x = best.x; b.y = best.y; } else b.x = px;
      placed.push({ x: b.x, y: b.y, w: b.w, h: b.h, gap: GAP });
    }
    for (const b of boxes) { b.node.style.left = `${b.x}px`; b.node.style.top = `${b.y}px`; }
    // Side regions of open sky beside the boulder (landscape), or the strip above the buttons (portrait).
    const leftEdge = Math.max(0, toScreen(520, 0).x) - 10, rightEdge = Math.min(W, toScreen(1200, 0).x) + 10;
    const top = goalCam.top + 6;
    if (!coach.hidden) {
      if (mode === 'tall') { coach.style.left = '8px'; coach.style.width = `${W - 16}px`; coach.style.top = `${top}px`; }
      else { coach.style.left = '8px'; coach.style.width = `${Math.max(150, Math.min(leftEdge - 8, 420))}px`; coach.style.top = `${top}px`; }
    }
    const say = bubbles.firstElementChild;
    if (say) {
      if (mode === 'tall') {
        say.style.width = `${W - 16}px`; say.style.left = '8px';
        say.style.top = `${goalCam.bottom - say.offsetHeight - 4}px`;
      } else {
        const right = say.classList.contains('vera');
        const room = right ? W - rightEdge - 8 : leftEdge - 8;
        say.style.width = '';
        if (say.offsetWidth > room) say.style.width = `${Math.max(140, room)}px`;
        say.style.left = `${right ? Math.max(rightEdge, W - say.offsetWidth - 8) : 8}px`;
        say.style.top = `${top}px`;
      }
    }
  }

  function updateHud(S, status) {
    const light = Math.max(0, S.light);
    const lm = $('light-meter');
    lm.setAttribute('data-ga-max', String(S.lightMax));
    lm.setAttribute('aria-valuemin', '0'); lm.setAttribute('aria-valuemax', String(S.lightMax)); lm.setAttribute('aria-valuenow', String(light));
    const level = light <= 10 ? 'danger' : light <= 20 ? 'caution' : 'ok';
    lm.setAttribute('data-ga-level', level);
    $('light-warn').hidden = level !== 'danger' || status !== 'playing';
    $('light-warn').textContent = t('hud.lastLight');
    $('light-fill').style.width = `${(100 * light) / S.lightMax}%`;
    $('light-value').textContent = t('hud.lightLeft', { n: light });
    $('light-cost-text').textContent = t('hud.cost', { n: '−1' });
    $('light-cost').hidden = status !== 'playing';
    const bm = $('belief-meter');
    bm.setAttribute('aria-valuemin', '0'); bm.setAttribute('aria-valuemax', '7'); bm.setAttribute('aria-valuenow', String(S.belief));
    const gateNow = R.gate(S);
    const ladder = $('belief-ladder');
    ladder.replaceChildren();
    const topGrade = S.holds.find((h) => h.id === 'top').grade;
    for (let gr = 0; gr <= 7; gr++) {
      const b = el('b', null, String(gr));
      const fill = Math.max(0, Math.min(1, S.belief - gr));
      if (fill >= 1) b.classList.add('on');
      else if (fill > 0) { b.classList.add('part'); b.style.setProperty('--level', `${Math.round(fill * 100)}%`); }
      if (gr === gateNow) b.classList.add('try');
      if (gr === topGrade) b.classList.add('top');
      ladder.appendChild(b);
    }
    $('belief-value').textContent = `${S.belief.toFixed(1)} · ${t('hud.tries', { g: gateNow })}`;
    const am = $('ankle-meter');
    am.setAttribute('aria-valuemin', '0'); am.setAttribute('aria-valuemax', '1'); am.setAttribute('aria-valuenow', String(S.ankle));
    const risk = status === 'playing' && exposed(S);
    am.setAttribute('data-ga-level', risk ? 'danger' : 'ok');
    $('ankle-value').textContent = S.ankle > 0 ? t('hud.ankleFine') : t('hud.ankleHurt');
    $('ankle-warn').hidden = !risk;
    $('ankle-risk').textContent = t('hud.ankleRisk', { loss: '−1', keep: '0' });
    $('pump-fill').style.width = `${(100 * S.pump) / R.TUNING.pump.max}%`;
    const chips = $('chips');
    chips.replaceChildren();
    if (S.slumped) chips.append(el('span', 'chip bad', t('chip.slumped')));
    if (S.rattled > 0) chips.append(el('span', 'chip bad', t('chip.rattled')));
    if (S.boost > 0) chips.append(el('span', 'chip good', t('chip.boost')));
    const lang = $('lang');
    lang.textContent = I.lang === 'en' ? '中文' : 'EN';
    lang.setAttribute('lang', I.lang === 'en' ? 'zh-CN' : 'en');
    if (status === 'lost') {
      cause.hidden = false;
      cause.textContent = S.ankle <= 0 ? t('cause.injured') : t('cause.dark', { belief: S.belief.toFixed(1), gate: R.gate(S), top: topGrade });
    } else if (status === 'won') {
      cause.hidden = false;
      cause.textContent = `${t('ending.won', { light: S.light })} ${t('ending.summary', { from: startBelief().toFixed(1), to: S.belief.toFixed(1), sends: S.sends, falls: S.falls })}`;
    } else cause.hidden = true;
  }

  let stampKey = null;
  function renderBubble(S, status) {
    bubbles.replaceChildren();
    if (status === 'playing' && ob.step < 2) return;
    // On a portrait phone the end-of-run summary and history fill the bottom band; the bubble steps aside.
    if (status !== 'playing' && mode === 'tall') return;
    const say = el('p', `say ${S.speaker}`);
    if (stampKey) say.append(el('span', 'stamp', t(stampKey)));
    if (S.speaker !== 'you') say.append(el('span', 'who', `${t(`name.${S.speaker}`)}: `));
    say.append(txt(t(S.line)));
    bubbles.append(say);
  }

  function beliefDelta(change) {
    const d = $('belief-delta');
    d.textContent = change ? signed(Math.round(change * 100) / 100) : '';
    d.classList.toggle('down', change < 0);
    clearTimeout(beliefDelta.timer);
    if (change && !SNAP) beliefDelta.timer = setTimeout(() => { d.textContent = ''; }, 1600);
  }

  function react(act, before, now) {
    const S = K.S;
    stampKey = null;
    reseedFx(S);
    if (SNAP) { moAnim = null; veraCheerAt = -1e9; }
    life.revision += 1; life.action = act.id; life.until = now + 900;
    life.state = act.type === 'pad' || act.type === 'drop' ? 'walk' : act.type === 'watch' || act.type === 'cheer' ? 'react' : 'work';
    for (const e of S.events || []) {
      const h = e.at && S.holds.find((x) => x.id === e.at);
      if (e.kind === 'send') {
        puff(h.x, h.y, 10, P.onAccent);
        if (e.edge && e.gain >= 0.45 && e.at !== 'top') stampKey = 'ceremony.edge';
      } else if (e.kind === 'fall') {
        const from = before.pos === 'ground' ? null : before.holds.find((x) => x.id === before.pos);
        const startX = drawn ? drawn.hipX : (from || h).x;
        const startY = drawn ? Math.max(...drawn.feet.map((f) => f.y)) : (from || h).y + 150;
        anim = { kind: 'fall', t0: now, dur: SNAP ? 1 : 520, x: startX, y: startY, landX: e.padded ? PAD_X[S.pad] + (PAD_X[S.pad] < 850 ? 40 : -40) : h.x, soft: e.soft, padded: e.padded, landed: false };
        life.state = 'fail';
        if (e.slumped) stampKey = 'ceremony.slump';
      } else if (e.kind === 'topout') {
        stampKey = 'ceremony.topout'; confetti(); life.state = 'celebrate';
      } else if (e.kind === 'moSend' || e.kind === 'moFall') {
        moAnim = { t0: now, sent: e.kind === 'moSend' };
      } else if (e.kind === 'cheer') {
        veraCheerAt = now;
      } else if (e.kind === 'pad') {
        anim = { kind: 'push', t0: now };
        setTimeout(() => { if (anim && anim.kind === 'push' && anim.t0 === now) anim = null; }, SNAP ? 0 : 900);
      } else if (e.kind === 'shake' || e.kind === 'breathe') {
        if (drawn) puff(drawn.hipX, drawn.hipY - 40, 4, P.onAccent);
      }
    }
    beliefDelta(Math.round((S.belief - before.belief) * 100) / 100);
    // Onboarding advances only on the player's own moves.
    if (ob.step < 2) {
      ob.step += 1;
      if (ob.step === 1) {
        ob.confirmKey = act.id;
        const sent = S.events.find((e) => e.kind === 'send'), fell = S.events.find((e) => e.kind === 'fall');
        // Keep the key, not the text, so a language switch re-renders it.
        ob.confirmMsg = sent ? ['confirm.send', { gain: signed(Math.round((S.belief - before.belief) * 100) / 100) }] : fell ? ['confirm.fall', {}] : ['confirm.other', {}];
        ob.target = suggest(S, act.id);
      } else ob.target = null;
    }
  }

  // Acknowledge a press at once, before the click lands.
  document.body.addEventListener('pointerdown', (e) => e.target.closest('[data-ga-action]')?.setAttribute('aria-pressed', 'true'));
  document.body.addEventListener('click', (e) => {
    if (e.target.closest('#lang')) { I.set(I.lang === 'en' ? 'zh-CN' : 'en'); layout(); return; }
    if (e.target.closest('#next-boulder')) { seed = (seed % 999983) + 1; K.api.reset(seed); return; }
    const id = e.target.closest('[data-ga-action]')?.getAttribute('data-ga-action');
    if (id) K.api.step(id);
  });

  let before = null;
  K.on((ev, arg) => {
    if (ev === 'reset' || ev === 'restore') {
      anim = null; moAnim = null; veraCheerAt = -1e9; particles = []; shown.clear(); drawn = null; snapNext = true; stampKey = null;
      beliefDelta(0);
      if (ev === 'reset') { ob = { step: 0, target: null }; ob.target = suggest(K.S, null, true); }
    }
    if (ev === 'step') react(arg, before, performance.now());
    layout();
    before = K.api.snapshot();
  });

  addEventListener('resize', () => { resize(); layout(); });
  resize();
  K.api.reset(seed);
  window.__GA__ = K.api;
  layout();
  requestAnimationFrame(frame);
})();
