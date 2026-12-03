/* Skogsstigen — en liten skogsvärld där Kotten går och hoppar.
   Barnet trycker var som helst (eller på den stora HOPPA-knappen) för att hoppa.
   Pinnar och stenar samlas längs stigen och blir en koja i slutet.
   Inget kan gå förlorat: missar man en pinne kommer den igen längre fram. */
'use strict';

const cv = document.getElementById('c');
const ctx = cv.getContext('2d');
const live = document.getElementById('sr');

const MAAL = { pinne: 4, sten: 3 };

const COL = {
  sky1: '#a9dcd8', sky2: '#dff0e4', sky3: '#fdf6e6',
  hill1: '#add6b8', hill2: '#86c19b', hill3: '#63a87e',
  pine: '#4f9d64', pineD: '#3b7a4d', pineL: '#6cb87e',
  trunk: '#8a5a33', trunkD: '#6b3f1c',
  grass: '#7cbe92', grassD: '#5da173', dirt: '#d3ab76', dirtD: '#b08a56',
  pebble: '#c6cfd2', pebbleD: '#a3adb2',
  wood: '#c1813f', woodD: '#8f5a24', woodL: '#e2b46f',
  stone: '#b7bec3', stoneD: '#8a9196', stoneL: '#e2e7ea',
  ink: '#4a3f39', dim: '#8a7a6d', cream: '#fffaf3',
  star: '#f7c948', starD: '#dfa616',
  mint: '#7bcbb6', mintD: '#4fae94', moss: '#6fa86a', mossD: '#4f7f4c'
};

let W = 0, H = 0, DPR = 1, U = 1;
let GRAV = 2000, V0 = 780, JMAX = 150, SPEED = 158;
const L = {
  gy: 0, kW: 120, item: 46, btnR: 62, btnX: 0, btnY: 0,
  playR: 56, playX: 0, playY: 0, againX: 0, againY: 0, hudY: 14
};

const G = {
  screen: 'intro',          // 'intro' | 'spel' | 'bygge' | 'klar'
  t: 0, last: 0,
  x: 0, jy: 0, vy: 0, onGround: true, jumpHeld: false,
  front: 620, items: [], koja: { x: 0 },
  inv: { pinne: 0, sten: 0 },
  sparks: [], fly: [], confetti: [],
  stars: 0, total: 0,
  byggeT: 0, klarT: 0,
  hint: 5, hintSaid: false, idle: 0, idleSaid: 0,
  wave: 0
};

/* Skolappars kodsnutt: rapportera omgångar */
function skolStart() { try { window.skolappar?.event('round_start'); } catch (e) {} }
function skolKlar(pct) { try { window.skolappar?.event('round_done', Math.max(0, Math.min(100, Math.round(pct)))); } catch (e) {} }
function skolNiva(n) { try { window.skolappar?.event('level', Math.max(1, Math.min(50, Math.round(n)))); } catch (e) {} }

/* ---------------- små hjälpmedel ---------------- */
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
function hash(n) { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
function rr(x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function el(cx, cy, rx, ry, col, rot) {
  ctx.beginPath(); ctx.ellipse(cx, cy, Math.abs(rx), Math.abs(ry), rot || 0, 0, Math.PI * 2);
  ctx.fillStyle = col; ctx.fill();
}
function ci(cx, cy, r, col) { ctx.beginPath(); ctx.arc(cx, cy, Math.abs(r), 0, Math.PI * 2); ctx.fillStyle = col; ctx.fill(); }
function tri(a, b, c, col) {
  ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(c[0], c[1]);
  ctx.closePath(); ctx.fillStyle = col; ctx.fill();
}
function star(cx, cy, r, col, col2) {
  ctx.save(); ctx.translate(cx, cy); ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + i * Math.PI / 5, rad = i % 2 ? r * 0.46 : r;
    i ? ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad) : ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
  }
  ctx.closePath(); ctx.fillStyle = col; ctx.fill();
  ctx.lineWidth = Math.max(1.5, r * 0.14); ctx.strokeStyle = col2 || col; ctx.stroke();
  ctx.restore();
}
function text(str, x, y, size, col, align, weight) {
  ctx.font = (weight || 'bold') + ' ' + Math.round(size) + 'px "Trebuchet MS", "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = align || 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = col;
  ctx.fillText(str, x, y);
}
function mmss(str, x, y, size) {
  ctx.font = 'bold ' + Math.round(size) + 'px "Trebuchet MS", "Segoe UI", system-ui, sans-serif';
  return ctx.measureText(str).width;
}

/* ---------------- ljud ---------------- */
let actx = null;
function audio() {
  if (!actx) { try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { actx = null; } }
  if (actx && actx.state === 'suspended') actx.resume();
  return actx;
}
function tone(freq, dur, type, vol, delay, slideTo) {
  const a = audio(); if (!a) return;
  const t0 = a.currentTime + (delay || 0);
  const o = a.createOscillator(), g = a.createGain();
  o.type = type || 'sine';
  o.frequency.setValueAtTime(freq, t0);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(vol || 0.05, t0 + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g); g.connect(a.destination);
  o.start(t0); o.stop(t0 + dur + 0.03);
}
const sfx = {
  jump: () => tone(300, 0.16, 'sine', 0.05, 0, 620),
  land: () => tone(150, 0.09, 'sine', 0.035, 0, 110),
  pinne: () => { tone(540, 0.10, 'triangle', 0.05, 0, 700); tone(820, 0.09, 'sine', 0.03, 0.05); },
  sten: () => { tone(200, 0.13, 'sine', 0.05, 0, 150); tone(320, 0.09, 'triangle', 0.03, 0.05); },
  star: () => { [784, 988, 1175, 1568].forEach((f, i) => tone(f, 0.2, 'sine', 0.05, i * 0.09)); },
  win: () => { [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.3, 'triangle', 0.05, i * 0.12)); }
};

/* ---------------- röst ---------------- */
let röst = null, tala = true;
function say(str) {
  /* rösten är en inspelad mp3-fil (Shipholm TTS) – saknas den är appen tyst */
  if (!str) return;
  if (window.__rost && window.__rost(str)) return;
}

/* ---------------- layout ---------------- */
function layout() {
  DPR = Math.min(2, window.devicePixelRatio || 1);
  W = Math.max(300, window.innerWidth);
  H = Math.max(300, window.innerHeight);
  cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
  cv.style.width = W + 'px'; cv.style.height = H + 'px';
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  U = clamp(Math.min(W, H) / 760, 0.62, 1.2);
  L.gy = Math.round(H * (H > W ? 0.74 : 0.76));
  L.kW = Math.round(clamp(H * 0.19, 62, 150));
  L.item = Math.max(26, L.kW * 0.33);

  JMAX = clamp(H * 0.20, 110, 215);
  const T = 0.95;
  GRAV = 8 * JMAX / (T * T);
  V0 = GRAV * T / 2;

  L.btnR = clamp(Math.min(W, H) * 0.105, 46, 86);
  L.btnX = W - L.btnR - 18;
  L.btnY = H - L.btnR - 18;
  L.playR = clamp(Math.min(W, H) * 0.10, 44, 84);
  L.playX = W * 0.60;
  L.playY = H * (H > W ? 0.62 : 0.64);
  L.againX = W * 0.16;
  L.againY = H * 0.70;
  /* telefon på höjden: Kotten står där, så knappen hamnar i mitten under texten */
  if (H > W && W < 600) { L.againX = W * 0.5; L.againY = H * 0.47; }
  L.hudY = 12;
}

/* ---------------- stigen ---------------- */
const ALT = [0, 0, 0.45, 0.6, 0.8, 0.45];

function valjTyp() {
  const kP = MAAL.pinne - G.inv.pinne, kS = MAAL.sten - G.inv.sten;
  if (kP > 0 && kS > 0) return Math.random() < kP / (kP + kS) ? 'pinne' : 'sten';
  return kP > 0 ? 'pinne' : 'sten';
}
function laggItem(x) {
  G.items.push({
    x: x, typ: valjTyp(),
    alt: ALT[(Math.random() * ALT.length) | 0] * JMAX,
    bob: Math.random() * 6.28, dead: false
  });
  G.front = x;
}
function start() {
  G.x = 0; G.jy = 0; G.vy = 0; G.onGround = true; G.jumpHeld = false;
  G.items = []; G.inv = { pinne: 0, sten: 0 };
  G.sparks = []; G.fly = []; G.confetti = [];
  G.byggeT = 0; G.klarT = 0; G.stars = 0; G.wave = 0;
  G.hint = 5; G.hintSaid = false; G.idle = 0; G.idleSaid = 0;
  let f = 620;
  for (let i = 0; i < 9; i++) { laggItem(f); f += 320 + Math.random() * 120; }
  G.front = f;
}

/* ---------------- fysik ---------------- */
function hoppa() {
  if (G.screen !== 'spel' || !G.onGround) return false;
  G.vy = V0; G.onGround = false; G.jy = 0.01;
  sfx.jump();
  G.hint = 0; G.idle = 0;
  return true;
}
function landa() {
  sfx.land();
  for (let i = 0; i < 6; i++) G.sparks.push({
    x: knX() + (Math.random() - 0.5) * L.kW * 0.6, y: L.gy + 4,
    vx: (Math.random() - 0.5) * 160, vy: -30 - Math.random() * 70, r: 2 + Math.random() * 3,
    life: 0.5, col: '#e8f4e2'
  });
}
function knX() { return W * 0.34; }        // Kottens fotpunkt på skärmen
function camX() {
  const a = G.x - W * 0.34;
  if (G.screen === 'bygge' || G.screen === 'klar') {
    const p = clamp(G.byggeT / 1.3, 0, 1);
    const b = G.koja.x - W * 0.66;
    return a + (b - a) * p;
  }
  return a;
}

/* ---------------- samla ---------------- */
function samla(it, idx) {
  const sx = it.x - camX(), sy = L.gy - it.alt - 10;
  G.items.splice(idx, 1);
  if (G.inv[it.typ] < MAAL[it.typ]) G.inv[it.typ]++;
  G.fly.push({ x: it.x, y: sy, typ: it.typ, t: 0 });
  for (let i = 0; i < 12; i++) G.sparks.push({
    x: sx, y: sy, vx: (Math.random() - 0.5) * 320, vy: -60 - Math.random() * 200,
    r: 2 + Math.random() * 4, life: 0.8,
    col: [COL.woodL, COL.stoneL, COL.star][i % 3]
  });
  if (it.typ === 'pinne') { sfx.pinne(); say('en pinne'); } else { sfx.sten(); say('en sten'); }
  if (G.inv.pinne >= MAAL.pinne && G.inv.sten >= MAAL.sten) byggStart();
}
function byggStart() {
  G.screen = 'bygge'; G.byggeT = 0;
  G.koja.x = G.x + 420;
  for (const it of G.items) { if (it.x > G.x - 200) it.x += 0; }
  sfx.star();
  say('Nu bygger vi kojan!');
  setTimeout(() => say('Fyra pinnar och tre stenar!'), 1400);
}

/* ---------------- uppdatering ---------------- */
function update(dt) {
  G.t += dt;
  G.wave = Math.max(0, G.wave - dt);
  for (let i = G.sparks.length - 1; i >= 0; i--) {
    const s = G.sparks[i];
    s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 900 * dt; s.life -= dt;
    if (s.life <= 0) G.sparks.splice(i, 1);
  }
  for (let i = G.fly.length - 1; i >= 0; i--) {
    G.fly[i].t += dt; G.fly[i].y -= 46 * dt;
    if (G.fly[i].t > 1.1) G.fly.splice(i, 1);
  }
  for (let i = G.confetti.length - 1; i >= 0; i--) {
    const c = G.confetti[i];
    c.x += c.vx * dt; c.y += c.vy * dt; c.vy += 320 * dt; c.rot += c.dr * dt; c.life -= dt;
    if (c.life <= 0 || c.y > H + 60) G.confetti.splice(i, 1);
  }

  if (G.screen === 'spel') {
    const fart = SPEED * (1 + 0.05 * (G.inv.pinne + G.inv.sten));
    G.x += fart * dt;
    if (!G.onGround) {
      G.jy += G.vy * dt; G.vy -= GRAV * dt;
      if (G.jy <= 0) { G.jy = 0; G.vy = 0; G.onGround = true; landa(); }
    }
    // samla
    const feetY = L.gy - G.jy;
    for (let i = G.items.length - 1; i >= 0; i--) {
      const it = G.items[i];
      const iy = L.gy - it.alt;
      if (Math.abs(it.x - G.x) < L.item * 1.6 && feetY <= iy + L.item * 0.9 && G.jy >= it.alt * 0.75 - 4) samla(it, i);
    }
    // fyll på framåt
    const cam = G.x - W * 0.34;
    while (G.front < cam + W + 1400) { const nx = G.front + 320 + Math.random() * 120; laggItem(nx); }
    // missade saker flyttar fram — inget går förlorat
    for (const it of G.items) {
      if (it.x < cam - 160) {
        it.x = G.front + 320 + Math.random() * 120;
        G.front = it.x;
        it.typ = valjTyp();
        it.alt = ALT[(Math.random() * ALT.length) | 0] * JMAX;
      }
    }
    // vink om hjälp
    G.hint = Math.max(0, G.hint - dt);
    if (G.onGround) G.idle += dt; else G.idle = 0;
    if (G.idle > 2.6 && G.idleSaid < G.t - 5) {
      const fram = G.items.find(i => i.alt > 20 && i.x - G.x > 60 && i.x - G.x < 420);
      if (fram) { G.idleSaid = G.t; say('hoppa!'); }
    }
  } else if (G.screen === 'bygge') {
    G.byggeT += dt;
    G.wave = 0.8;
    if (!G.onGround) {                      // hon landar först
      G.jy += G.vy * dt; G.vy -= GRAV * dt;
      if (G.jy <= 0) { G.jy = 0; G.vy = 0; G.onGround = true; }
    }
    if (G.byggeT > 3.0 && G.byggeT - dt <= 3.0) {
      for (let i = 0; i < 70; i++) G.confetti.push({
        x: Math.random() * W, y: -20 - Math.random() * 120,
        vx: (Math.random() - 0.5) * 90, vy: 40 + Math.random() * 120, dr: (Math.random() - 0.5) * 6,
        rot: Math.random() * 6, life: 5, col: [COL.star, COL.mint, COL.stone, COL.woodL][i % 4]
      });
      sfx.win();
    }
    if (G.byggeT > 2.0 && G.byggeT - dt <= 2.0) say('Bra jobbat!');
    if (G.byggeT > 5.0) {
      G.screen = 'klar';
      G.stars = 3;
      G.total += 1;
      skolKlar((G.inv.pinne + G.inv.sten) / (MAAL.pinne + MAAL.sten) * 100);
      try { localStorage.setItem('skogsstigen-kojor', String(G.total)); } catch (e) { }
    }
  } else if (G.screen === 'klar') {
    G.klarT += dt;
    G.wave = 0.6 + 0.25 * Math.sin(G.t * 5);
  }
}

/* ---------------- rita världen ---------------- */
function drawSky() {
  const g = ctx.createLinearGradient(0, 0, 0, L.gy + 30);
  g.addColorStop(0, COL.sky1);
  g.addColorStop(0.55, COL.sky2);
  g.addColorStop(1, COL.sky3);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, L.gy + 40);
}
function drawClouds(cam) {
  const sp = 520, p = 0.14;
  const i0 = Math.floor((cam * p - sp) / sp) - 1;
  for (let i = i0; i < i0 + W / sp + 4; i++) {
    const x = i * sp - cam * p, y = 40 + hash(i * 3.1) * H * 0.16, s = 26 + hash(i * 7.7) * 22;
    ctx.globalAlpha = 0.85;
    ci(x, y, s, '#ffffff'); ci(x + s * 0.9, y - s * 0.25, s * 0.8, '#ffffff'); ci(x - s * 0.85, y + s * 0.15, s * 0.62, '#ffffff');
    ctx.globalAlpha = 1;
  }
}
function drawHills(cam) {
  ctx.fillStyle = COL.hill1;
  let sp = 300, p = 0.26;
  let i0 = Math.floor((cam * p - sp) / sp) - 1;
  for (let i = i0; i < i0 + W / sp + 4; i++) {
    const x = i * sp - cam * p, r = 150 + hash(i * 2.3) * 80;
    ctx.beginPath(); ctx.arc(x, L.gy + 34, r, Math.PI, 0); ctx.fill();
  }
  ctx.fillStyle = COL.hill2;
  sp = 240; p = 0.48;
  i0 = Math.floor((cam * p - sp) / sp) - 1;
  for (let i = i0; i < i0 + W / sp + 4; i++) {
    const x = i * sp - cam * p, r = 110 + hash(i * 5.1) * 70;
    ctx.beginPath(); ctx.arc(x + 60, L.gy + 40, r, Math.PI, 0); ctx.fill();
  }
}
function drawPine(x, baseY, h, dark) {
  const w = h * 0.52;
  ctx.fillStyle = COL.trunkD;
  ctx.fillRect(x - h * 0.045, baseY - h * 0.28, h * 0.09, h * 0.30);
  for (let k = 0; k < 3; k++) {
    const y = baseY - h * (0.20 + k * 0.26), hw = w * (1 - k * 0.20), hh = h * 0.42;
    tri([x - hw / 2, y], [x + hw / 2, y], [x, y - hh], k % 2 ? (dark ? COL.pineD : COL.pine) : (dark ? COL.pine : COL.pineL));
  }
  tri([x - w * 0.34, baseY - h * 0.56], [x + w * 0.34, baseY - h * 0.56], [x, baseY - h * 1.02], dark ? COL.pineD : COL.pine);
}
function drawTrees(cam, p, h) {
  const sp = 200;
  const i0 = Math.floor((cam * p - sp) / sp) - 1;
  for (let i = i0; i < i0 + W / sp + 4; i++) {
    const x = i * sp - cam * p + hash(i * 9.3) * 70;
    const hh = h * (0.85 + hash(i * 4.4) * 0.4);
    drawPine(x, L.gy + 16, hh, hash(i * 6.6) > 0.55);
  }
}
function drawGround() {
  // skogsbotten: mörk mossa, så att den ljusa stigen syns som en väg
  ctx.fillStyle = '#6c8a5f';
  ctx.fillRect(0, L.gy, W, H - L.gy);
  const gb = ctx.createLinearGradient(0, L.gy, 0, H);
  gb.addColorStop(0, '#7f9d6c');
  gb.addColorStop(1, '#5d7a52');
  ctx.fillStyle = gb;
  ctx.fillRect(0, L.gy + 6, W, H - L.gy);
  // gräskant
  ctx.fillStyle = '#5b8757';
  ctx.fillRect(0, L.gy - 10, W, 22);
  ctx.fillStyle = COL.grass;
  ctx.fillRect(0, L.gy - 10, W, 13);
}

/* En riktig stig: en sammanhängande, mjukt slingrande väg med kant och fotspår,
   ritad i världens koordinater så den hänger ihop när kameran rullar. */
function stigMitt(wx) {
  const band = H - L.gy;
  return L.gy + band * 0.54 + Math.sin(wx / 470) * band * 0.22 + Math.sin(wx / 139 + 1.2) * 4 * U;
}
function drawStig(cam) {
  const band = H - L.gy;
  const w = Math.max(46, Math.min(band * 0.60, 116 * U));
  const step = 12;
  const x0 = -step, x1 = W + step;
  const topp = [], bot = [], mitt = [];
  for (let x = x0; x <= x1; x += step) {
    const y = stigMitt(x + cam);
    topp.push([x, y - w / 2]);
    bot.push([x, y + w / 2]);
    mitt.push([x, y]);
  }
  const linje = (pts) => {
    const p = new Path2D();
    p.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) p.lineTo(pts[i][0], pts[i][1]);
    return p;
  };
  const vag = new Path2D();
  vag.moveTo(topp[0][0], topp[0][1]);
  for (let i = 1; i < topp.length; i++) vag.lineTo(topp[i][0], topp[i][1]);
  for (let i = bot.length - 1; i >= 0; i--) vag.lineTo(bot[i][0], bot[i][1]);
  vag.closePath();

  ctx.save();
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';

  // vägbanan: ljus sand med en mjuk mörkare rand längst ner
  ctx.fillStyle = '#e8cba2'; ctx.fill(vag);
  ctx.strokeStyle = '#d8b789'; ctx.lineWidth = 2.5 * U; ctx.stroke(vag);
  ctx.clip(vag);
  const g = ctx.createLinearGradient(0, L.gy, 0, H);
  g.addColorStop(0, 'rgba(247,229,199,0.75)');
  g.addColorStop(0.55, 'rgba(232,203,162,0)');
  g.addColorStop(1, 'rgba(176,138,86,0.45)');
  ctx.fillStyle = g; ctx.fillRect(0, L.gy, W, H - L.gy);

  // trampad mittsträng (en linje, inte konturen) – ger stigen riktning
  ctx.strokeStyle = 'rgba(198,160,112,0.55)';
  ctx.lineWidth = w * 0.42;
  ctx.stroke(linje(mitt));
  ctx.strokeStyle = 'rgba(214,180,134,0.55)';
  ctx.lineWidth = w * 0.24;
  ctx.stroke(linje(mitt));

  // fotspår som pekar framåt, två och två
  const sp = 78 * U;
  const i0 = Math.floor(cam / sp) - 1;
  for (let i = i0; i < i0 + W / sp + 3; i++) {
    const wx = i * sp + 28 * U;
    const x = wx - cam, y = stigMitt(wx);
    ctx.fillStyle = 'rgba(146,108,66,0.62)';
    ctx.beginPath(); ctx.ellipse(x, y + (i % 2 ? 7 : -5) * U, 5 * U, 7.4 * U, -0.2, 0, 6.2832); ctx.fill();
    ctx.beginPath(); ctx.ellipse(x + 15 * U, y + (i % 2 ? 2 : -9) * U, 5 * U, 7.4 * U, 0.2, 0, 6.2832); ctx.fill();
  }

  // gruskorn inuti vägen
  const gr = 42 * U;
  const k0 = Math.floor(cam / gr) - 1;
  for (let i = k0; i < k0 + W / gr + 3; i++) {
    const wx = i * gr + hash(i * 5.1) * 26 * U;
    const y = stigMitt(wx) + (hash(i * 7.7) - 0.5) * w * 0.72;
    ctx.fillStyle = hash(i * 2.3) > 0.5 ? 'rgba(211,171,118,0.9)' : 'rgba(246,228,199,0.9)';
    ctx.beginPath(); ctx.arc(wx - cam, y, (1.8 + hash(i * 9.9) * 3) * U, 0, 6.2832); ctx.fill();
  }
  ctx.restore();

  // gräs och småsten alldeles utanför kanterna
  const e = 84 * U;
  const j0 = Math.floor(cam / e) - 1;
  for (let i = j0; i < j0 + W / e + 3; i++) {
    const wx = i * e + hash(i * 3.9) * 34 * U;
    const y = stigMitt(wx);
    const s = (0.8 + hash(i * 6.2) * 0.45) * U;
    const kant = hash(i * 4.4) > 0.5 ? -1 : 1;
    const px = wx - cam, py = y + kant * (w / 2 + 9 * U);
    if (hash(i * 8.1) < 0.5) {
      ctx.fillStyle = COL.pebbleD;
      ctx.beginPath(); ctx.ellipse(px, py, 9 * s, 5.6 * s, 0, 0, 6.2832); ctx.fill();
      ctx.fillStyle = COL.pebble;
      ctx.beginPath(); ctx.ellipse(px, py - 2.2 * s, 7.6 * s, 4.6 * s, 0, 0, 6.2832); ctx.fill();
    } else {
      for (let k = -1; k <= 1; k++) {
        ctx.strokeStyle = k === 0 ? COL.grassD : COL.grass;
        ctx.lineWidth = 3 * s;
        ctx.beginPath(); ctx.moveTo(px + k * 6 * s, py);
        ctx.quadraticCurveTo(px + k * 9 * s, py - 12 * s, px + k * 12 * s, py - 19 * s);
        ctx.stroke();
      }
    }
  }
}

function drawDecor(cam) {
  const sp = 150;
  const i0 = Math.floor((cam - sp) / sp) - 1;
  for (let i = i0; i < i0 + W / sp + 4; i++) {
    const x = i * sp - cam + hash(i * 1.7) * 60;
    const y = L.gy + 8 + hash(i * 3.3) * (H - L.gy) * 0.5;
    const kind = hash(i * 8.8), s = (0.7 + hash(i * 2.2) * 0.6) * U;
    if (kind < 0.30) {                 // grästuva
      for (let k = -1; k <= 1; k++) {
        ctx.strokeStyle = k === 0 ? COL.grassD : COL.grass;
        ctx.lineWidth = 3 * s;
        ctx.beginPath(); ctx.moveTo(x + k * 7 * s, y);
        ctx.quadraticCurveTo(x + k * 11 * s, y - 14 * s, x + k * 15 * s, y - 22 * s);
        ctx.stroke();
      }
    } else if (kind < 0.52) {          // blomma
      ctx.strokeStyle = COL.grassD; ctx.lineWidth = 3 * s;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - 20 * s); ctx.stroke();
      const c = [COL.star, '#f2a2b6', '#cbc2ea'][(hash(i * 11.1) * 3) | 0];
      ci(x, y - 24 * s, 6 * s, c); ci(x, y - 24 * s, 2.4 * s, COL.cream);
    } else if (kind < 0.70) {          // svamp
      ctx.fillStyle = COL.cream; ctx.fillRect(x - 3.5 * s, y - 14 * s, 7 * s, 15 * s);
      ctx.fillStyle = '#e07a5f';
      ctx.beginPath(); ctx.ellipse(x, y - 14 * s, 13 * s, 9 * s, 0, Math.PI, 0); ctx.fill();
      ci(x - 5 * s, y - 17 * s, 2 * s, COL.cream); ci(x + 6 * s, y - 15 * s, 1.6 * s, COL.cream);
    } else if (kind < 0.86) {          // liten sten
      const r = 9 * s;
      ctx.fillStyle = COL.pebbleD;
      ctx.beginPath(); ctx.ellipse(x, y - r * 0.30, r * 1.02, r * 0.72, 0, 0, 6.2832); ctx.fill();
      ctx.fillStyle = COL.pebble;
      ctx.beginPath(); ctx.ellipse(x, y - r * 0.55, r * 0.92, r * 0.68, 0, 0, 6.2832); ctx.fill();
    } else {                           // stock i gräset (bara prydnad)
      const w = 34 * s;
      ctx.fillStyle = COL.trunkD; rr(x - w / 2, y - 9 * s, w, 15 * s, 7 * s); ctx.fill();
      ctx.fillStyle = COL.trunk; rr(x - w / 2, y - 11 * s, w, 13 * s, 6 * s); ctx.fill();
      ctx.fillStyle = COL.woodL; ci(x + w / 2 - 4 * s, y - 4.5 * s, 3.4 * s, COL.woodL);
    }
  }
}

/* ---------------- saker att plocka ---------------- */
function drawPinne(x, y, s, rot) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot || -0.35);
  ctx.fillStyle = COL.woodD; rr(-5 * s, -32 * s, 10 * s, 64 * s, 5 * s); ctx.fill();
  ctx.fillStyle = COL.wood; rr(-5 * s + 1.5 * s, -32 * s + 1.5 * s, 6 * s, 61 * s, 4 * s); ctx.fill();
  ctx.strokeStyle = COL.wood; ctx.lineWidth = 5 * s; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, -16 * s); ctx.lineTo(13 * s, -27 * s); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-1 * s, 8 * s); ctx.lineTo(-14 * s, 20 * s); ctx.stroke();
  ctx.restore();
}
function drawSten(x, y, s, rot) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot || 0);
  ctx.fillStyle = COL.stoneD;
  ctx.beginPath();
  ctx.moveTo(-20 * s, 6 * s); ctx.quadraticCurveTo(-22 * s, -12 * s, -6 * s, -18 * s);
  ctx.quadraticCurveTo(10 * s, -24 * s, 19 * s, -8 * s);
  ctx.quadraticCurveTo(24 * s, 6 * s, 8 * s, 15 * s);
  ctx.quadraticCurveTo(-8 * s, 20 * s, -20 * s, 6 * s);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = COL.stone;
  ctx.beginPath();
  ctx.moveTo(-15 * s, 2 * s); ctx.quadraticCurveTo(-16 * s, -10 * s, -4 * s, -14 * s);
  ctx.quadraticCurveTo(8 * s, -17 * s, 14 * s, -6 * s);
  ctx.quadraticCurveTo(16 * s, 3 * s, 4 * s, 9 * s);
  ctx.quadraticCurveTo(-9 * s, 12 * s, -15 * s, 2 * s);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = COL.stoneL; ci(-5 * s, -6 * s, 4 * s, COL.stoneL);
  ctx.restore();
}
function drawItems(cam) {
  for (const it of G.items) {
    const x = it.x - cam;
    if (x < -90 || x > W + 90) continue;
    const y = L.gy - it.alt - 8 + Math.sin(G.t * 2.6 + it.bob) * 4;
    const s = L.item / 46;
    ctx.save();
    ctx.globalAlpha = 0.5;
    ci(x, y, 30 * s, COL.glow); ctx.globalAlpha = 1;
    if (it.typ === 'pinne') drawPinne(x, y, s, -0.3 + Math.sin(G.t + it.bob) * 0.12);
    else drawSten(x, y, s, Math.sin(G.t * 0.8 + it.bob) * 0.1);
    ctx.restore();
  }
}
function drawFly(cam) {
  for (const f of G.fly) {
    const a = clamp(1 - f.t / 1.1, 0, 1);
    ctx.globalAlpha = a;
    text('+ ' + f.typ, f.x - cam, f.y, 22 * U, f.typ === 'pinne' ? COL.woodD : COL.stoneD, 'center');
    ctx.globalAlpha = 1;
  }
}
function drawSparks() {
  for (const s of G.sparks) {
    ctx.globalAlpha = clamp(s.life / 0.8, 0, 1);
    ci(s.x, s.y, s.r, s.col);
    ctx.globalAlpha = 1;
  }
}
function drawConfetti() {
  for (const c of G.confetti) {
    ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.rot);
    ctx.globalAlpha = clamp(c.life / 2, 0, 1);
    ctx.fillStyle = c.col;
    ctx.fillRect(-6, -6, 12, 8);
    ctx.restore(); ctx.globalAlpha = 1;
  }
}

/* ---------------- Kotten ---------------- */
function drawKotten(cam) {
  const sx = knX();
  const feetY = L.gy - G.jy;
  const bob = G.onGround ? Math.abs(Math.sin(G.t * 8)) * 3 : 0;
  // skugga
  const sh = clamp(1 - G.jy / (JMAX * 1.2), 0.35, 1);
  ctx.globalAlpha = 0.20 * sh;
  el(sx, L.gy + 5, L.kW * 0.34 * sh, L.kW * 0.10 * sh, '#3d3529');
  ctx.globalAlpha = 1;
  const rot = G.onGround ? Math.sin(G.t * 8) * 0.03 : clamp(-G.vy * 0.00018, -0.16, 0.16);
  ctx.save();
  ctx.translate(sx, feetY - bob);
  ctx.rotate(rot);
  KOTTEN.drawAtFeet(ctx, 0, 0, L.kW, { wave: G.wave > 0 ? Math.min(1, G.wave) : (G.onGround ? 0.12 : 0.25) });
  ctx.restore();
}

/* ---------------- kojan ---------------- */
const KOJA_DELAR = [
  { t0: 0.15, typ: 'pinne', x: -48, y: -22, rot: -0.50 },
  { t0: 0.50, typ: 'pinne', x: 48, y: -22, rot: 0.50 },
  { t0: 0.85, typ: 'pinne', x: -26, y: -58, rot: -0.20 },
  { t0: 1.20, typ: 'pinne', x: 26, y: -58, rot: 0.20 },
  { t0: 1.60, typ: 'sten', x: -70, y: 20, rot: 0.3 },
  { t0: 1.85, typ: 'sten', x: 0, y: 30, rot: -0.2 },
  { t0: 2.10, typ: 'sten', x: 72, y: 20, rot: 0.5 }
];
function drawKoja(cam) {
  const kx = G.koja.x - cam;
  const by = L.gy + 6;
  const s = L.kW / 150;
  const tt = G.byggeT;
  // mossig tak-topp när allt är på plats
  const klarP = clamp((tt - 2.45) / 0.55, 0, 1);
  for (let i = 0; i < KOJA_DELAR.length; i++) {
    const d = KOJA_DELAR[i];
    const p = clamp((tt - d.t0) / 0.42, 0, 1);
    if (p <= 0) continue;
    const e = 1 - Math.pow(1 - p, 3);
    const frånX = knX() - kx, frånY = L.gy - by;      // från Kotten
    const x = kx + frånX + (d.x - frånX) * e;
    const y = by + frånY + (d.y - frånY) * e - Math.sin(e * Math.PI) * 70;
    const rot = (1 - e) * 2.2 + d.rot;
    if (d.typ === 'pinne') drawPinne(x, y, 0.9 * s, rot);
    else drawSten(x, y, 0.9 * s, rot);
  }
  if (klarP > 0) {
    const topY = by - 132 * s;
    ctx.globalAlpha = klarP;
    // ingången — det som gör att det läser som en koja
    ctx.fillStyle = '#3a2c1c';
    ctx.beginPath();
    ctx.moveTo(kx - 24 * s, by + 2);
    ctx.quadraticCurveTo(kx, by - 62 * s, kx + 24 * s, by + 2);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#6b4a24';
    ctx.beginPath();
    ctx.moveTo(kx - 16 * s, by + 2);
    ctx.quadraticCurveTo(kx, by - 46 * s, kx + 16 * s, by + 2);
    ctx.closePath(); ctx.fill();
    // mossa på taket
    ctx.fillStyle = COL.moss;
    ctx.beginPath();
    ctx.moveTo(kx - 78 * s, by - 52 * s);
    ctx.quadraticCurveTo(kx - 60 * s, topY - 6 * s, kx, topY - 14 * s);
    ctx.quadraticCurveTo(kx + 62 * s, topY - 4 * s, kx + 78 * s, by - 52 * s);
    ctx.quadraticCurveTo(kx + 40 * s, by - 70 * s, kx, by - 66 * s);
    ctx.quadraticCurveTo(kx - 42 * s, by - 70 * s, kx - 78 * s, by - 52 * s);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = COL.mossD;
    ctx.beginPath();
    ctx.moveTo(kx - 78 * s, by - 52 * s);
    ctx.quadraticCurveTo(kx - 52 * s, by - 70 * s, kx + 2 * s, by - 64 * s);
    ctx.quadraticCurveTo(kx - 34 * s, by - 56 * s, kx - 78 * s, by - 52 * s);
    ctx.closePath(); ctx.fill();
    // en liten flagga
    ctx.strokeStyle = COL.woodD; ctx.lineWidth = 5 * s;
    ctx.beginPath(); ctx.moveTo(kx + 8 * s, topY - 8 * s); ctx.lineTo(kx + 8 * s, topY - 62 * s); ctx.stroke();
    tri([kx + 10 * s, topY - 60 * s], [kx + 62 * s, topY - 48 * s], [kx + 10 * s, topY - 34 * s], COL.mint);
    ctx.globalAlpha = 1;
  }
}

/* ---------------- HUD ---------------- */
function drawChip(x, y, typ, have, need) {
  const w = 108 * U, h = 56 * U;
  ctx.fillStyle = 'rgba(255,250,243,.85)';
  rr(x, y, w, h, 16 * U); ctx.fill();
  ctx.strokeStyle = 'rgba(74,63,39,.16)'; ctx.lineWidth = 2; ctx.stroke();
  const full = have >= need;
  if (typ === 'pinne') drawPinne(x + 26 * U, y + h / 2, 0.62 * U, -0.45);
  else drawSten(x + 26 * U, y + h / 2, 0.86 * U, 0);
  // prickar i stället för siffror: fylld prick = hämtad, tom = kvar att hämta
  const r0 = 7 * U, gap = 17 * U;
  const x0 = x + w - 18 * U - (need - 1) * gap;
  for (let i = 0; i < need; i++) {
    const cx = x0 + i * gap, cy = y + h / 2;
    if (i < have) { ci(cx, cy, r0, COL.mintD); ci(cx - r0 * 0.3, cy - r0 * 0.3, r0 * 0.3, 'rgba(255,255,255,.6)'); }
    else { ci(cx, cy, r0, 'rgba(74,63,57,.13)'); }
  }
  if (full) {
    ctx.strokeStyle = COL.mintD; ctx.lineWidth = 3 * U; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x + w - 12 * U, y + h / 2 - 4 * U);
    ctx.lineTo(x + w - 8 * U, y + h / 2 + 1 * U);
    ctx.lineTo(x + w - 1 * U, y + h / 2 - 10 * U);
    ctx.stroke();
  }
  return w;
}
function drawHUD() {
  const y = L.hudY;
  drawChip(80, y, 'pinne', G.inv.pinne, MAAL.pinne);
  drawChip(80 + 116 * U, y, 'sten', G.inv.sten, MAAL.sten);
  if (G.total > 0) {
    const x = W - 30 * U, yy = y + 28 * U;
    star(x, yy, 15 * U, COL.star, COL.starD);
    text(String(G.total), x - 26 * U, yy + 1, 22 * U, COL.dim, 'center');
  }
  if (G.hint > 0 && G.screen === 'spel') {
    const a = clamp(G.hint, 0, 1);
    ctx.globalAlpha = a;
    text('Tryck för att hoppa!', W * 0.5, Math.max(78 * U, L.gy - L.kW - 54 * U), 26 * U, COL.ink, 'center');
    ctx.globalAlpha = 1;
  }
}
function drawJumpBtn() {
  const pressed = G.jumpHeld && !G.onGround;
  const puls = 1 + 0.035 * Math.sin(G.t * 6.2) + (G.idle > 2.6 ? 0.05 : 0);
  const r = L.btnR * (pressed ? 0.93 : puls);
  ctx.save();
  ctx.globalAlpha = 0.20; el(L.btnX, L.btnY + 6, r * 1.02, r * 0.98, '#3d3529'); ctx.globalAlpha = 1;
  ci(L.btnX, L.btnY, r, pressed ? COL.mintD : COL.mint);
  ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(L.btnX, L.btnY, r - 5, 0, 6.2832); ctx.stroke();
  ctx.fillStyle = COL.cream;
  ctx.beginPath();
  ctx.moveTo(L.btnX - r * 0.34, L.btnY + r * 0.16);
  ctx.lineTo(L.btnX, L.btnY - r * 0.26);
  ctx.lineTo(L.btnX + r * 0.34, L.btnY + r * 0.16);
  ctx.lineTo(L.btnX + r * 0.16, L.btnY + r * 0.16);
  ctx.lineTo(L.btnX + r * 0.16, L.btnY + r * 0.42);
  ctx.lineTo(L.btnX - r * 0.16, L.btnY + r * 0.42);
  ctx.lineTo(L.btnX - r * 0.16, L.btnY + r * 0.16);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  text('HOPPA', L.btnX, L.btnY - L.btnR - 16 * U, 15 * U, COL.dim, 'center');
}
function drawPlayBtn(x, y, r, typ) {
  const puls = 1 + 0.04 * Math.sin(G.t * 4.4);
  ctx.save();
  ctx.globalAlpha = 0.22; el(x, y + 6, r * puls * 1.02, r * puls * 0.98, '#3d3529'); ctx.globalAlpha = 1;
  ci(x, y, r * puls, COL.mint);
  ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.arc(x, y, r * puls - 6, 0, 6.2832); ctx.stroke();
  ctx.fillStyle = COL.cream;
  if (typ === 'play') {
    ctx.beginPath();
    ctx.moveTo(x - r * 0.22, y - r * 0.34); ctx.lineTo(x + r * 0.38, y); ctx.lineTo(x - r * 0.22, y + r * 0.34);
    ctx.closePath(); ctx.fill();
  } else {
    ctx.strokeStyle = COL.cream; ctx.lineWidth = r * 0.17; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(x, y, r * 0.36, -0.6, Math.PI * 1.5); ctx.stroke();
    tri([x + r * 0.1, y - r * 0.5], [x + r * 0.6, y - r * 0.42], [x + r * 0.16, y - r * 0.02], COL.cream);
  }
  ctx.restore();
}
function drawIntro() {
  ctx.fillStyle = 'rgba(255,250,243,.68)';
  ctx.fillRect(0, 0, W, H);
  text('Skogsstigen', W * 0.5, H * 0.24, clamp(W * 0.075, 30, 62), COL.ink, 'center');
  text('Hjälp Kotten att samla pinnar och stenar', W * 0.5, H * 0.24 + clamp(W * 0.062, 26, 46), 22 * U, COL.dim, 'center', 'normal');
  drawPlayBtn(L.playX, L.playY, L.playR, 'play');
  text('tryck för att gå', L.playX, L.playY + L.playR + 22 * U, 15 * U, COL.dim, 'center', 'normal');
  // visa vad som ska samlas
  const y = H * 0.44;
  drawPinne(W * 0.5 - 74 * U, y, 0.85 * U, -0.3);
  text('4', W * 0.5 - 74 * U + 34 * U, y + 12 * U, 20 * U, COL.woodD, 'center');
  drawSten(W * 0.5 + 46 * U, y, 1.1 * U, 0);
  text('3', W * 0.5 + 46 * U + 40 * U, y + 12 * U, 20 * U, COL.stoneD, 'center');
  text('= en koja', W * 0.5, y + 56 * U, 20 * U, COL.dim, 'center', 'normal');
}
function drawByggeText() {
  if (G.byggeT < 3.0) {
    text('Nu bygger vi kojan!', W * 0.5, H * 0.16, clamp(W * 0.05, 24, 44), COL.ink, 'center');
  } else {
    text('Kojan är klar!', W * 0.5, H * 0.14, clamp(W * 0.055, 26, 48), COL.ink, 'center');
  }
}
function drawKlar() {
  ctx.fillStyle = 'rgba(255,250,243,.42)';
  ctx.fillRect(0, 0, W, H);
  text('Kojan är klar!', W * 0.5, H * 0.14, clamp(W * 0.058, 26, 50), COL.ink, 'center');
  const t = G.klarT;
  for (let i = 0; i < 3; i++) {
    const p = clamp((t - 0.3 - i * 0.28) / 0.4, 0, 1);
    const r = clamp(W * 0.032, 18, 34) * (0.6 + 0.4 * p) * (1 + 0.06 * Math.sin(G.t * 5 + i));
    star(W * 0.5 + (i - 1) * clamp(W * 0.075, 44, 76), H * 0.26, r, COL.star, COL.starD);
  }
  drawPlayBtn(L.againX, L.againY, L.playR, 'again');
  text('en gång till', L.againX, L.againY + L.playR + 22 * U, 16 * U, COL.dim, 'center', 'normal');
  if (G.total > 0) {
    text(G.total === 1 ? 'Du har byggt 1 koja' : 'Du har byggt ' + G.total + ' kojor', W * 0.5, H * 0.40, 20 * U, COL.dim, 'center', 'normal');
  }
}

/* ---------------- rita allt ---------------- */
function draw() {
  const cam = camX();
  drawSky();
  drawClouds(cam);
  drawHills(cam);
  drawTrees(cam, 0.5, 90 * U);
  drawTrees(cam, 0.78, 118 * U);
  drawGround();
  drawDecor(cam);
  drawStig(cam);
  drawItems(cam);
  if (G.screen === 'bygge' || G.screen === 'klar') drawKoja(cam);
  drawKotten(cam);
  drawSparks();
  drawFly(cam);
  drawConfetti();
  if (G.screen !== 'intro') { drawHUD(); }
  if (G.screen === 'spel') drawJumpBtn();
  if (G.screen === 'intro') drawIntro();
  if (G.screen === 'bygge') drawByggeText();
  if (G.screen === 'klar') drawKlar();
}

/* ---------------- pek ---------------- */
function pt(e) {
  const r = cv.getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top };
}
cv.addEventListener('pointerdown', (e) => {
  audio();
  const p = pt(e);
  if (G.screen === 'intro') {
    if (Math.hypot(p.x - L.playX, p.y - L.playY) <= L.playR * 1.2) startSpel(true);
    return;
  }
  if (G.screen === 'klar') {
    if (Math.hypot(p.x - L.againX, p.y - L.againY) <= L.playR * 1.2) startSpel(false);
    return;
  }
  if (G.screen === 'spel') { G.jumpHeld = true; hoppa(); }
}, { passive: true });
cv.addEventListener('pointerup', () => { G.jumpHeld = false; }, { passive: true });
cv.addEventListener('pointercancel', () => { G.jumpHeld = false; }, { passive: true });

function startSpel(första) {
  skolStart();
  audio();
  sfx.star();
  start();
  G.screen = 'spel';
  say(första ? 'Samla pinnar och stenar!' : 'Nu går vi igen!');
}

/* ---------------- start ---------------- */
window.addEventListener('resize', () => layout());
window.addEventListener('orientationchange', () => setTimeout(layout, 140));

G.total = (() => { try { return parseInt(localStorage.getItem('skogsstigen-kojor') || '0', 10) || 0; } catch (e) { return 0; } })();

layout();
start();
G.screen = 'intro';

function frame(ts) {
  const now = ts / 1000;
  let dt = G.last ? now - G.last : 0;
  G.last = now;
  dt = Math.min(0.05, Math.max(0, dt));
  if (Math.abs(window.innerWidth - W) > 1 || Math.abs(window.innerHeight - H) > 1) layout();
  try { update(dt); draw(); } catch (err) { (window.__errs = window.__errs || []).push(String(err)); }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

if ('serviceWorker' in navigator && location.protocol === 'https:') {
  navigator.serviceWorker.register('sw.js').catch(() => { });
}

/* ---------------- testkrok ---------------- */
function tryck(x, y) {
  cv.dispatchEvent(new PointerEvent('pointerdown', { clientX: x, clientY: y, pointerId: 1, bubbles: true }));
  cv.dispatchEvent(new PointerEvent('pointerup', { clientX: x, clientY: y, pointerId: 1, bubbles: true }));
}
window.__st = {
  state: () => ({
    screen: G.screen, x: Math.round(G.x), jy: Math.round(G.jy), onGround: G.onGround,
    inv: { pinne: G.inv.pinne, sten: G.inv.sten }, stars: G.stars, total: G.total,
    byggeT: +G.byggeT.toFixed(2), items: G.items.length, errs: window.__errs || [],
    kW: L.kW, layout: {
      w: W, h: H, gy: Math.round(L.gy), btnR: Math.round(L.btnR), btnX: Math.round(L.btnX),
      btnY: Math.round(L.btnY), playX: Math.round(L.playX), playY: Math.round(L.playY),
      playR: Math.round(L.playR), jmax: Math.round(JMAX)
    }
  }),
  play: () => { start(); G.screen = 'spel'; return window.__st.state(); },
  hoppa: () => { const ok = hoppa(); return { ok, jy: Math.round(G.jy) }; },
  tapBtn: () => tryck(L.btnX, L.btnY),
  tapPlay: () => tryck(L.playX, L.playY),
  tapAgain: () => tryck(L.againX, L.againY),
  step: (ms) => { const n = Math.max(1, Math.round(ms / 16)); for (let i = 0; i < n; i++) update(0.016); return window.__st.state(); },
  full: () => { G.inv = { pinne: MAAL.pinne, sten: MAAL.sten }; byggStart(); return window.__st.state(); },
  auto: (maxMs) => {                       // spela igenom hela stigen
    let t = 0, hops = 0;
    while (t < (maxMs || 40000) && G.screen === 'spel') {
      if (G.onGround) {
        const fram = G.items.filter(i => i.x - G.x > 30 && i.x - G.x < 130).sort((a, b) => a.x - b.x)[0];
        if (fram) { if (hoppa()) hops++; }
      }
      update(0.016); t += 16;
    }
    G.__hops = hops; G.__t = t;
    return { t, hops, state: window.__st.state() };
  },
  layout: () => { layout(); return window.__st.state().layout; }
};
