/* =========================================================================
   포포의 별섬 대모험 (Popo's Star Island Adventure)
   100% original IP · offline single-file PWA · Canvas 2D + Web Audio
   ========================================================================= */
(function () {
'use strict';

/* ───────────────────────── constants & utils ───────────────────────── */
const TS = 40, ROWS = 16, WORLD_H = 640, VIEW_WORLD_H = 700;
const HP_MAX = 6, START_LIVES = 4;
const GRAV = 1750, MAX_FALL = 920;
const RUN_SPEED = 240, RUN_ACCEL = 1900, AIR_ACCEL = 1450, FRICTION = 2400, AIR_FRICTION = 520;
const JUMP_V = -670, PAD_V = -1120;
const PUFF_TIME = 1.35, PUFF_RISE = -155, PUFF_FALL = 110;
const COYOTE = 0.1, JUMP_BUFFER = 0.13;
const TAU = Math.PI * 2;

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (a, b) => a + Math.random() * (b - a);
const approach = (v, target, delta) => (v < target ? Math.min(v + delta, target) : Math.max(v - delta, target));
const smooth = (t) => t * t * (3 - 2 * t);
function hash(n) { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }
function fmtTime(sec) { const s = Math.max(0, Math.floor(sec)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }

const ABILITY_NAMES = { fire: '불꽃', sword: '칼', ice: '얼음', acorn: '도토리', mushroom: '버섯' };
const FORM_NAMES = { fire: '불꽃 포포', sword: '검사 포포', ice: '얼음 포포', acorn: '도토리 포포', mushroom: '버섯 포포' };
const ABILITY_ORDER = ['fire', 'sword', 'ice', 'acorn', 'mushroom'];
const ABILITY_COLORS = {
  fire: ['#ff8a4c', '#ffe06e'], sword: ['#6de0a8', '#e6ffd8'], ice: ['#88e0ff', '#ffffff'],
  acorn: ['#e2a367', '#ffe2b0'], mushroom: ['#ff94be', '#ffe36e']
};
// Full-form palette: body gradient (b0 highlight → b1 → b2), outline, limbs, blush, portrait bg, portrait ring
const FORM_STYLE = {
  base:     { b0: '#ffd0e4', b1: '#ff93be', b2: '#f25c99', stroke: '#de4a86', arm: '#ff7fb2', armS: '#e24d8a', foot: '#e24d8a', footS: '#c93a74', blush: 'rgba(255,90,140,0.55)', bg: ['#ffffff', '#ffe3f0', '#ffc6df'], ring: '#ff86b8' },
  fire:     { b0: '#ffbf9c', b1: '#ff7a59', b2: '#ff4d3d', stroke: '#d63a2a', arm: '#ff9272', armS: '#d63a2a', foot: '#c9382a', footS: '#a5281c', blush: 'rgba(255,80,60,0.5)',  bg: ['#fff4ea', '#ffd9c2', '#ffb28c'], ring: '#ff7a59' },
  sword:    { b0: '#d6fbe6', b1: '#6de0a8', b2: '#34b87e', stroke: '#1f9660', arm: '#84e8b8', armS: '#1f9660', foot: '#1f8f5e', footS: '#12704a', blush: 'rgba(255,110,150,0.5)', bg: ['#f2fff7', '#d4f7e4', '#a9edc9'], ring: '#34b87e' },
  ice:      { b0: '#e0f8ff', b1: '#88e0ff', b2: '#49b8f0', stroke: '#2f98d6', arm: '#9be7ff', armS: '#2f98d6', foot: '#2e8fd0', footS: '#1f6fae', blush: 'rgba(130,170,255,0.5)', bg: ['#f2fcff', '#d6f2ff', '#aee3fb'], ring: '#49b8f0' },
  acorn:    { b0: '#ffe8c8', b1: '#e2a367', b2: '#c4783e', stroke: '#935222', arm: '#eab27a', armS: '#935222', foot: '#9a5a2c', footS: '#7a4220', blush: 'rgba(255,110,90,0.45)', bg: ['#fff8ec', '#ffe9cb', '#f2c896'], ring: '#e2a367' },
  mushroom: { b0: '#fff0f6', b1: '#ffc2d9', b2: '#ff94be', stroke: '#e06a98', arm: '#ffb0cd', armS: '#e06a98', foot: '#e0689a', footS: '#c24c7e', blush: 'rgba(255,90,140,0.55)', bg: ['#fff5f9', '#ffe0ec', '#ffbfd8'], ring: '#ff94be' }
};
const STAR_PAL = {
  fire: ['#ffe0b0', '#ff8a4c', '#e8562c'], sword: ['#e6ffe0', '#6de0a8', '#2f9e68'], ice: ['#e6f8ff', '#88e0ff', '#3a9ee8'],
  acorn: ['#ffe8c8', '#e2a367', '#a85f34'], mushroom: ['#fff0f5', '#ff94be', '#e8457a']
};
const MUSHROOM_JUMP_MUL = Math.sqrt(1.18) * 1.01; // ~18% higher jump height (slight compensation for discrete stepping)
const ROLL_SPEED = 560, ROLL_TIME = 0.5, ROLL_COOL = 0.85;
const THEME_DEFAULT_BGM = { meadow: 'meadow', cloud: 'cloud', sunset: 'sunset', castle: 'castle' };

const ENEMY_DEF = {
  acorn:    { w: 30, h: 30, speed: 55, flyer: false, ability: 'acorn',    hop: false },
  mushroom: { w: 32, h: 30, speed: 42, flyer: false, ability: 'mushroom', hop: true },
  fire:     { w: 32, h: 32, speed: 68, flyer: false, ability: 'fire',  hop: false },
  blade:    { w: 34, h: 30, speed: 88, flyer: false, ability: 'sword', hop: false },
  frost:    { w: 32, h: 32, speed: 50, flyer: true,  ability: 'ice',   hop: false, flyRange: 104, flySpeed: 1.5 }
};
const CHAR_TO_ENEMY = { '1': 'acorn', '2': 'mushroom', 'F': 'fire', 'S': 'blade', 'I': 'frost' };

const SOLID_SET = { '#': 1, R: 1, L: 1, '=': 1, B: 1, C: 1 };

/* ───────────────────────── DOM refs ───────────────────────── */
const $ = (id) => document.getElementById(id);
const canvas = $('game');
const ctx = canvas.getContext('2d');
let C = ctx; // active drawing context (swapped for portrait canvas)
const dom = {
  app: $('app'), hud: $('hud'), controls: $('controls'), topRight: $('topRight'),
  lives: $('livesNum'), stars: $('starsNum'), hpFill: $('hpFill'), hpBar: $('hpBar'),
  abilityName: $('abilityName'), abilityBadge: $('abilityBadge'), abilityBadgeUse: $('abilityBadgeUse'), abilityBadgeName: $('abilityBadgeName'),
  attackLabel: $('attackLabel'), attackBtn: document.querySelector('.t-attack'),
  portraitWrap: $('portraitWrap'), downBtn: document.querySelector('.t-down'),
  bossBar: $('bossBar'), bossFill: $('bossFill'),
  portrait: $('portrait'), rotateHint: $('rotateHint'),
  btnBgm: $('btnBgm'), btnSfx: $('btnSfx'), btnPause: $('btnPause'),
  stageGrid: $('stageGrid'), unlockAllChk: $('unlockAllChk'),
  clearGears: $('clearGears'), clearStars: $('clearStars'), clearTime: $('clearTime'), clearStageName: $('clearStageName'), clearTitle: $('clearTitle'),
  endingGears: $('endingGears'), endingStars: $('endingStars'), endingTime: $('endingTime'),
  pauseStageName: $('pauseStageName')
};
const gearSlots = Array.from(document.querySelectorAll('.gear-slot'));

/* ───────────────────────── view / resize ───────────────────────── */
let cssW = 800, cssH = 600, dpr = 1, scale = 1, viewW = 800, viewH = 600;
function resize() {
  cssW = Math.max(1, window.innerWidth || document.documentElement.clientWidth || 800);
  cssH = Math.max(1, window.innerHeight || document.documentElement.clientHeight || 600);
  dpr = Math.min(window.devicePixelRatio || 1, 3);
  if (cssH > cssW) {
    scale = clamp(cssW / 560, 0.55, 1.15);
  } else {
    scale = Math.max(1.15, cssH / 600);
    if (cssW / scale > 1450) scale = cssW / 1450;
  }
  viewW = cssW / scale;
  viewH = cssH / scale;
  canvas.width = Math.max(1, Math.round(cssW * dpr));
  canvas.height = Math.max(1, Math.round(cssH * dpr));
  canvas.style.width = cssW + 'px';
  canvas.style.height = cssH + 'px';
  if (G.level && G.player) updateCamera(0, true);
  updateRotateHint();
}

/* ───────────────────────── save data ───────────────────────── */
const SAVE_KEY = 'popo-star-island-save-v1';
function defaultSave() {
  return {
    cleared: [false, false, false, false],
    gears: [[false, false, false], [false, false, false], [false, false, false], [false, false, false]],
    bestStars: [0, 0, 0, 0],
    unlockAll: false,
    lastStage: 0,
    sound: { sfx: true, bgm: true }
  };
}
function loadSave() {
  const base = defaultSave();
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return base;
    const d = JSON.parse(raw);
    if (d && typeof d === 'object') {
      if (Array.isArray(d.cleared)) d.cleared.forEach((v, i) => { if (i < 4) base.cleared[i] = !!v; });
      if (Array.isArray(d.gears)) d.gears.forEach((arr, i) => { if (i < 4 && Array.isArray(arr)) arr.slice(0, 3).forEach((v, k) => { base.gears[i][k] = !!v; }); });
      if (Array.isArray(d.bestStars)) d.bestStars.forEach((v, i) => { if (i < 4) base.bestStars[i] = Math.max(0, Number(v) || 0); });
      base.unlockAll = !!d.unlockAll;
      base.lastStage = clamp(Number(d.lastStage) || 0, 0, 3);
      if (d.sound) { base.sound.sfx = d.sound.sfx !== false; base.sound.bgm = d.sound.bgm !== false; }
    }
  } catch (e) {}
  return base;
}
function writeSave() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(G.save)); } catch (e) {}
}

/* ───────────────────────── game state ───────────────────────── */
const G = {
  state: 'title',        // title | select | playing | paused | clear | ending | gameover
  manual: false,         // test hook: when true the rAF loop does not tick on its own
  levelIndex: 0, level: null, wTiles: 0, grid: [],
  player: null, enemies: [], items: [], projs: [], parts: [], texts: [], hazards: [], movers: [], pads: [], checkpoints: [], boss: null, goal: null,
  arena: null, gears: [false, false, false], starCount: 0, score: 0,
  elapsed: 0, time: 0, animT: 0, cam: { x: 0, y: 0 }, shake: 0, flash: 0,
  checkpoint: { x: 0, y: 0 }, prev: {}, save: loadSave(), audioReady: false,
  hintTimer: 0, hintShown: false, lastResult: null,
  hitstop: 0, rings: [], banner: null, lastTransform: null
};

/* ───────────────────────── sound helper ───────────────────────── */
function sfx(name) {
  try { if (window.PopoSound) window.PopoSound.play(name); } catch (e) {}
}

/* ───────────────────────── input ───────────────────────── */
const ACTIONS = ['left', 'right', 'down', 'jump', 'attack', 'drop'];
const Input = {
  kb: { left: false, right: false, down: false, jump: false, attack: false, drop: false },
  ptr: { left: 0, right: 0, down: 0, jump: 0, attack: 0, drop: 0 },
  keys: { left: false, right: false, down: false, jump: false, attack: false, drop: false },
  ptrMap: new Map()
};
function readInput() {
  const k = Input.keys;
  for (let i = 0; i < ACTIONS.length; i++) { const a = ACTIONS[i]; k[a] = Input.kb[a] || Input.ptr[a] > 0; }
  return k;
}
function resetInputState() {
  for (const a of ACTIONS) { Input.kb[a] = false; Input.ptr[a] = 0; Input.keys[a] = false; }
  Input.ptrMap.forEach((rec) => { if (rec.btn) rec.btn.classList.remove('active'); });
  Input.ptrMap.clear();
  G.prev = {};
}
function snapshotInp(inp) {
  return { left: !!inp.left, right: !!inp.right, down: !!inp.down, jump: !!inp.jump, attack: !!inp.attack, drop: !!inp.drop };
}

/* ───────────────────────── tile helpers ───────────────────────── */
function tileAt(tx, ty) {
  if (tx < 0 || tx >= G.wTiles) return '#';
  if (ty < 0 || ty >= ROWS) return ' ';
  return G.grid[ty][tx];
}
function isSolidCh(ch) { return !!SOLID_SET[ch]; }
function isSolid(tx, ty) { return isSolidCh(tileAt(tx, ty)); }

function sweepX(b) {
  let hit = null;
  if (b.vx > 0) {
    const tx = Math.floor((b.x + b.w - 0.001) / TS);
    const y1 = Math.floor(b.y / TS), y2 = Math.floor((b.y + b.h - 0.001) / TS);
    for (let ty = y1; ty <= y2; ty++) {
      if (isSolid(tx, ty)) { b.x = tx * TS - b.w; hit = { tx: tx, ty: ty, ch: tileAt(tx, ty) }; break; }
    }
  } else if (b.vx < 0) {
    const tx = Math.floor(b.x / TS);
    const y1 = Math.floor(b.y / TS), y2 = Math.floor((b.y + b.h - 0.001) / TS);
    for (let ty = y1; ty <= y2; ty++) {
      if (isSolid(tx, ty)) { b.x = (tx + 1) * TS; hit = { tx: tx, ty: ty, ch: tileAt(tx, ty) }; break; }
    }
  }
  return hit;
}
function sweepY(b) {
  let res = null;
  if (b.vy > 0) {
    const ty = Math.floor((b.y + b.h - 0.001) / TS);
    const x1 = Math.floor(b.x / TS), x2 = Math.floor((b.x + b.w - 0.001) / TS);
    for (let tx = x1; tx <= x2; tx++) {
      if (isSolid(tx, ty)) { b.y = ty * TS - b.h; res = { floor: true, tx: tx, ty: ty, ch: tileAt(tx, ty) }; break; }
    }
  } else if (b.vy < 0) {
    const ty = Math.floor(b.y / TS);
    const x1 = Math.floor(b.x / TS), x2 = Math.floor((b.x + b.w - 0.001) / TS);
    for (let tx = x1; tx <= x2; tx++) {
      if (isSolid(tx, ty)) { b.y = (ty + 1) * TS; res = { ceil: true, tx: tx, ty: ty, ch: tileAt(tx, ty) }; break; }
    }
  }
  return res;
}

function rectsOverlap(ax, ay, aw, ah, bx, by, bw, bh) {
  return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
}
function overlapRect(a, bx, by, bw, bh) { return rectsOverlap(a.x, a.y, a.w, a.h, bx, by, bw, bh); }
function circleRect(cx, cy, r, rx, ry, rw, rh) {
  const nx = clamp(cx, rx, rx + rw), ny = clamp(cy, ry, ry + rh);
  const dx = cx - nx, dy = cy - ny;
  return dx * dx + dy * dy <= r * r;
}
function inCone(ox, oy, facing, tx, ty, range, half) {
  const dx = (tx - ox) * facing, dy = ty - oy;
  if (dx < -12) return false;
  const dist = Math.hypot(dx, dy);
  if (dist > range) return false;
  if (dist < 26) return true;
  return Math.atan2(Math.abs(dy), Math.max(dx, 0.001)) <= half;
}

/* ───────────────────────── player factory ───────────────────────── */
function makePlayer() {
  const p = {
    x: 0, y: 0, w: 32, h: 34, vx: 0, vy: 0, facing: 1, onGround: false, coyote: 0, jumpBuf: 0, jumping: false,
    puff: false, puffUsed: false, puffEnergy: PUFF_TIME,
    hp: HP_MAX, lives: START_LIVES, invuln: 0, hurtT: 0, dead: false,
    ability: null, mouth: null, inhaling: false, inhaleSfxT: 0, cool: 0, atkBuf: 0, act: null,
    roll: 0, rollMax: ROLL_TIME, rollDir: 1, rollHitBoss: false,
    squash: 0, ride: null, walkT: 0, mouthX: 0, mouthY: 0
  };
  Object.defineProperty(p, 'cx', { get: function () { return this.x + this.w / 2; } });
  Object.defineProperty(p, 'cy', { get: function () { return this.y + this.h / 2; } });
  return p;
}

/* ───────────────────────── stage loading ───────────────────────── */
function enemyFromChar(type, cx, feetY, seed) {
  const def = ENEMY_DEF[type];
  const e = {
    type: type, ability: def.ability, alive: true, frozen: false, freezeT: 0, kicked: false, kickT: 0,
    pullT: 0, flyer: !!def.flyer, hop: !!def.hop, speed: def.speed,
    w: def.w, h: def.h, bw: def.w, bh: def.h, x: cx - def.w / 2, y: feetY - def.h,
    vx: 0, vy: 0, onGround: false, dir: (hash(seed) > 0.5 ? 1 : -1),
    anim: hash(seed * 1.7) * 3, phase: hash(seed * 2.3) * TAU,
    homeX: cx, homeY: feetY - def.h / 2, dir0: (hash(seed) > 0.5 ? 1 : -1),
    flyRange: def.flyRange || 0, flySpeed: def.flySpeed || 1, flyT: hash(seed * 3.3) * 2, hopT: 0.4 + hash(seed * 4.1) * 1.2
  };
  if (e.flyer) { e.x = cx - def.w / 2; e.y = e.homeY - def.h / 2; }
  return e;
}

function loadStage(index) {
  const def = window.POPO_LEVELS[index];
  G.levelIndex = index;
  G.level = def;
  G.rowsDef = def.rows;
  G.wTiles = def.rows[0].length;
  G.grid = def.rows.map((r) => r.split(''));
  G.enemies = []; G.items = []; G.projs = []; G.parts = []; G.texts = []; G.hazards = [];
  G.movers = []; G.pads = []; G.checkpoints = []; G.boss = null; G.goal = null;
  G.gears = [false, false, false];
  G.starCount = 0; G.score = 0; G.elapsed = 0; G.time = 0; G.shake = 0; G.flash = 0;
  G.hitstop = 0; G.rings = []; G.banner = null; G.lastTransform = null;
  G.arena = def.arena || null;
  G.hintTimer = 0;
  let spawn = { x: 80, y: 520 };
  // number the gears left → right within the stage
  const gearCells = [];
  for (let ty = 0; ty < ROWS; ty++) for (let tx = 0; tx < G.wTiles; tx++) if (G.grid[ty][tx] === 'g') gearCells.push({ tx: tx, ty: ty });
  gearCells.sort(function (a, b) { return a.tx - b.tx; });
  const gearMap = {};
  gearCells.forEach(function (g, i) { gearMap[g.tx + ',' + g.ty] = i; });
  for (let ty = 0; ty < ROWS; ty++) {
    for (let tx = 0; tx < G.wTiles; tx++) {
      const ch = G.grid[ty][tx];
      const cx = tx * TS + TS / 2, bottom = (ty + 1) * TS;
      if (ch === ' ' || isSolidCh(ch)) continue;
      G.grid[ty][tx] = ' ';
      if (ch === 'p') spawn = { x: cx, y: bottom };
      else if (CHAR_TO_ENEMY[ch]) G.enemies.push(enemyFromChar(CHAR_TO_ENEMY[ch], cx, bottom, tx * 13.7 + ty * 7.1 + index * 3.3));
      else if (ch === 'g') { G.items.push({ kind: 'gear', gearIndex: gearMap[tx + ',' + ty], x: cx, y: bottom - TS / 2, w: 26, h: 26, dyn: false, bob: hash(tx * 5.1) * 6, dead: false }); }
      else if (ch === 's') G.items.push({ kind: 'star', x: cx, y: bottom - TS / 2, w: 22, h: 22, dyn: false, bob: hash(tx * 3.7 + ty) * 6, dead: false });
      else if (ch === 'f') G.items.push({ kind: 'fruit', x: cx, y: bottom - TS / 2, w: 24, h: 24, dyn: false, bob: hash(tx * 2.3) * 6, dead: false });
      else if (ch === 'c') G.checkpoints.push({ x: cx, y: bottom, taken: false });
      else if (ch === 'D') G.goal = { x: cx, y: bottom };
      else if (ch === 'j') G.pads.push({ x: cx - 19, y: bottom - 16, w: 38, h: 16, squish: 0 });
    }
  }
  // moving platforms
  (def.movers || []).forEach((mv, i) => {
    G.movers.push({
      x1: mv.tx * TS, y1: mv.ty * TS, x2: mv.tx2 * TS, y2: mv.ty2 * TS, w: mv.tw * TS, h: 18,
      period: mv.period || 4.5, phase: mv.phase || 0, x: 0, y: 0, prevX: 0, prevY: 0, dx: 0, dy: 0, idx: i
    });
  });
  updateMovers(0, true);

  // player
  const p = makePlayer();
  p.x = spawn.x - p.w / 2;
  p.y = spawn.y - p.h;
  p.onGround = true;
  G.player = p;
  G.checkpoint = { x: spawn.x, y: spawn.y };
  G.prev = {};

  // boss
  if (def.boss && def.arena) initBoss();

  G.cam.x = 0; G.cam.y = 0;
  updateCamera(0, true);
  resetHudCache();
  updateHud();
}

function updateMovers(dt, snap) {
  for (const m of G.movers) {
    m.prevX = m.x; m.prevY = m.y;
    const ph = ((G.elapsed / m.period) + m.phase) % 1;
    const k = 0.5 - 0.5 * Math.cos(ph * TAU);
    m.x = lerp(m.x1, m.x2, k);
    m.y = lerp(m.y1, m.y2, k);
    m.dx = snap ? 0 : m.x - m.prevX;
    m.dy = snap ? 0 : m.y - m.prevY;
  }
}
function updatePads(dt) {
  for (const pad of G.pads) { if (pad.squish > 0) pad.squish = Math.max(0, pad.squish - dt * 4.5); }
}

/* ───────────────────────── particles / texts ───────────────────────── */
function addParticle(o) { if (G.parts.length < 420) G.parts.push(o); }
function burst(x, y, n, color, speed) {
  const sp = speed || 170;
  for (let i = 0; i < n; i++) {
    const a = Math.random() * TAU, v = rand(sp * 0.35, sp);
    addParticle({ kind: Math.random() < 0.45 ? 'star' : 'circle', x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, g: 420, life: rand(0.3, 0.6), max: 0.6, size: rand(3, 6.5), color: color, rot: rand(0, TAU), vr: rand(-6, 6) });
  }
}
function spawnSparkles(x, y, n, colors) {
  for (let i = 0; i < n; i++) {
    const a = rand(0, TAU), v = rand(40, 180);
    addParticle({ kind: 'star', x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 50, g: 160, life: rand(0.45, 0.9), max: 0.9, size: rand(3, 6), color: colors[i % colors.length], rot: rand(0, TAU), vr: rand(-5, 5) });
  }
}
function dust(x, y, n) {
  for (let i = 0; i < n; i++) {
    addParticle({ kind: 'circle', x: x + rand(-10, 10), y: y - 2, vx: rand(-60, 60), vy: rand(-70, -15), g: 80, life: rand(0.25, 0.45), max: 0.45, size: rand(3, 6), color: 'rgba(255,255,255,0.85)', rot: 0, vr: 0 });
  }
}
function spawnStarBurst(x, y, n) {
  const cols = ['#ffe36e', '#fff6c2', '#ffb02e', '#a8e4ff', '#ff9ec9'];
  for (let i = 0; i < n; i++) {
    const a = rand(0, TAU), v = rand(70, 300);
    addParticle({ kind: 'star', x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 80, g: 320, life: rand(0.5, 1.1), max: 1.1, size: rand(4, 8), color: cols[i % cols.length], rot: rand(0, TAU), vr: rand(-7, 7) });
  }
}
function iceBurst(x, y, n) {
  for (let i = 0; i < n; i++) {
    const a = rand(0, TAU), v = rand(60, 250);
    addParticle({ kind: Math.random() < 0.5 ? 'shard' : 'circle', x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, g: 380, life: rand(0.35, 0.7), max: 0.7, size: rand(3, 7), color: i % 2 ? '#dff8ff' : '#8fdcff', rot: rand(0, TAU), vr: rand(-8, 8) });
  }
}
function confetti(n) {
  const cols = ['#ff8fb8', '#ffd95e', '#8fdcff', '#9df2ae', '#c7a6ff', '#ffb07a'];
  for (let i = 0; i < n; i++) {
    addParticle({ kind: 'rect', x: G.cam.x + rand(0, viewW), y: G.cam.y + rand(-40, viewH * 0.4), vx: rand(-40, 40), vy: rand(40, 160), g: 90, life: rand(1.4, 2.6), max: 2.6, size: rand(4, 8), color: cols[i % cols.length], rot: rand(0, TAU), vr: rand(-6, 6) });
  }
}
function floatText(text, x, y, color, size, life) {
  G.texts.push({ text: text, x: x, y: y, color: color || '#fff', size: size || 16, life: life || 1, max: life || 1 });
}
function updateParticles(dt) {
  for (const p of G.parts) { p.life -= dt; p.x += p.vx * dt; p.vy += (p.g || 0) * dt; p.y += p.vy * dt; p.rot += (p.vr || 0) * dt; }
  G.parts = G.parts.filter((p) => p.life > 0);
  for (const t of G.texts) { t.life -= dt; t.y -= 34 * dt; }
  G.texts = G.texts.filter((t) => t.life > 0);
  for (const rg of G.rings) { rg.t -= dt; const k = clamp(1 - rg.t / rg.maxT, 0, 1); rg.r = rg.maxR * (1 - Math.pow(1 - k, 3)); }
  G.rings = G.rings.filter((rg) => rg.t > 0);
  if (G.banner) { G.banner.t -= dt; if (G.banner.t <= 0) G.banner = null; }
}

/* ───────────────────────── score helpers ───────────────────────── */
function addStars(v) { G.starCount += v; }
function collectStar(it) {
  it.dead = true; addStars(10); sfx('star');
  spawnSparkles(it.x, it.y, 4, ['#ffe36e', '#fff6c2']);
}

/* ───────────────────────── tiles breaking ───────────────────────── */
function breakTile(tx, ty, silent) {
  const ch = G.grid[ty][tx];
  if (ch !== 'B' && ch !== 'C') return false;
  G.grid[ty][tx] = ' ';
  const cx = tx * TS + TS / 2, cy = ty * TS + TS / 2;
  burst(cx, cy, 10, ch === 'B' ? '#ffe36e' : '#d9c7ee', 200);
  burst(cx, cy, 4, '#ffffff', 120);
  if (!silent) { sfx('block'); G.shake = Math.max(G.shake, 2.2); }
  return true;
}
function breakTilesInCone(ox, oy, facing, range, half, allow) {
  const tx0 = Math.max(0, Math.floor((ox - range) / TS)), tx1 = Math.min(G.wTiles - 1, Math.floor((ox + range) / TS));
  const ty0 = Math.max(0, Math.floor((oy - range) / TS)), ty1 = Math.min(ROWS - 1, Math.floor((oy + range) / TS));
  let broke = 0;
  for (let ty = ty0; ty <= ty1; ty++) {
    for (let tx = tx0; tx <= tx1; tx++) {
      const ch = G.grid[ty][tx];
      if ((ch === 'B' || ch === 'C') && allow.indexOf(ch) >= 0) {
        if (inCone(ox, oy, facing, tx * TS + TS / 2, ty * TS + TS / 2, range, half)) { if (breakTile(tx, ty)) broke++; }
      }
    }
  }
  return broke;
}

/* ───────────────────────── player actions ───────────────────────── */
function dropAbility(ability, dir) {
  const p = G.player;
  G.items.push({
    kind: 'ability', ability: ability, x: p.x + p.w / 2 + dir * 6, y: p.y + 6, w: 26, h: 26,
    vx: dir * 170 + p.vx * 0.25, vy: -330, dyn: true, pickupCd: 0.7, ttl: 12, bob: 0, dead: false
  });
}
function swallowEnemy(e) {
  const p = G.player;
  if (!e.alive) return;
  e.alive = false;
  p.mouth = { kind: 'enemy', ability: e.ability || null, type: e.type };
  sfx('gulp'); p.squash = 0.6;
}
function swallowMouth() {
  const p = G.player, m = p.mouth;
  if (!m) return;
  p.mouth = null; p.squash = 0.7;
  if (m.kind === 'enemy' && m.ability && ABILITY_NAMES[m.ability]) {
    applyTransform(m.ability, 0.1);
  } else if (m.kind === 'star') {
    p.hp = Math.min(HP_MAX, p.hp + 1); addStars(30); sfx('fruit'); spawnSparkles(p.cx, p.cy, 10, ['#ffe36e', '#fff6c2']);
    floatText('+1 체력', p.cx, p.y - 10, '#9df2ae', 18, 1.0);
  } else if (m.kind === 'enemy') {
    p.hp = Math.min(HP_MAX, p.hp + 1); addStars(15); sfx('gulp');
    floatText('냠냠 +15', p.cx, p.y - 10, '#fff3a8', 16, 0.9);
  } else {
    addStars(5); sfx('gulp'); floatText('+5', p.cx, p.y - 10, '#fff3a8', 15, 0.8);
  }
}
function mouthHintText(m) {
  if (!m) return '';
  return (m.ability && ABILITY_NAMES[m.ability]) ? ('▼ ' + ABILITY_NAMES[m.ability] + '!') : '▼ 변신!';
}
// Full character transformation: hit-stop + color rings + sparkle burst + banner popup + fanfare
function applyTransform(ability, hitstop) {
  const p = G.player;
  if (!p || !ability || !ABILITY_NAMES[ability]) return;
  p.ability = ability; p.squash = 0.6;
  const cols = ABILITY_COLORS[ability] || ['#ffe36e', '#fff6c2'];
  const style = FORM_STYLE[ability] || FORM_STYLE.base;
  G.hitstop = Math.max(G.hitstop || 0, hitstop == null ? 0.1 : hitstop);
  G.flash = 0.24; G.shake = Math.max(G.shake, 4);
  G.rings.push({ x: p.cx, y: p.cy, r: 6, maxR: 104, t: 0.5, maxT: 0.5, color: cols[0], color2: cols[1], lw: 7 });
  G.rings.push({ x: p.cx, y: p.cy, r: 3, maxR: 150, t: 0.62, maxT: 0.62, color: '#ffffff', color2: style.ring, lw: 4 });
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * TAU, v = rand(130, 340);
    addParticle({ kind: i % 3 === 0 ? 'circle' : 'star', x: p.cx, y: p.cy, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40, g: 260, life: rand(0.5, 0.98), max: 0.98, size: rand(3.5, 7.5), color: i % 3 === 0 ? cols[1] : (i % 2 ? cols[0] : '#ffffff'), rot: rand(0, TAU), vr: rand(-7, 7) });
  }
  G.banner = { text: FORM_NAMES[ability] + '!', ability: ability, color: cols[0], color2: cols[1], t: 1.45, max: 1.45 };
  G.lastTransform = { ability: ability, name: FORM_NAMES[ability], time: G.elapsed };
  sfx('transform');
}
function spitStar() {
  const p = G.player, m = p.mouth;
  if (!m) return;
  p.mouth = null;
  const big = m.kind === 'star';
  const mx = p.x + p.w / 2 + p.facing * 22, my = p.y + p.h * 0.4;
  G.projs.push({ kind: 'star', x: mx, y: my, vx: p.facing * 640, vy: -40, r: big ? 21 : 17, dmg: big ? 3 : 2, life: 1.5, big: big, dead: false, rot: 0 });
  p.vx -= p.facing * 70; p.squash = 0.7; sfx('spit'); G.shake = Math.max(G.shake, 2.5);
  spawnSparkles(mx, my, 5, ['#ffe36e', '#fff6c2']);
}
function shootBubble() {
  const p = G.player;
  const mx = p.x + p.w / 2 + p.facing * 20, my = p.y + p.h * 0.4;
  G.projs.push({ kind: 'bubble', x: mx, y: my, vx: p.facing * 440, vy: -60, r: 9, dmg: 1, life: 0.85, dead: false });
  sfx('bubble');
}
function endPuff() {
  const p = G.player;
  p.puff = false; p.vy = Math.max(p.vy, 70); p.puffUsed = true; p.squash = 0.5;
}
function useAbility() {
  const p = G.player, a = p.ability;
  if (!a || p.cool > 0 || p.roll > 0) return;
  const fx = p.x + p.w / 2, fy = p.y + p.h * 0.46;
  if (a === 'fire') {
    p.cool = 0.4; p.act = { type: 'fire', t: 0.24, max: 0.24 }; sfx('fire'); p.vx += p.facing * 95; p.squash = 0.5;
    const ox = fx + p.facing * 12, range = 162, half = 0.52;
    G.enemies.forEach((e) => {
      if (!e.alive || e.pullT > 0) return;
      const ecx = e.x + e.w / 2, ecy = e.y + e.h / 2;
      if (inCone(ox, fy, p.facing, ecx, ecy, range + e.w * 0.3, half)) { if (e.frozen) shatterCube(e); else killEnemy(e, 'fire'); }
    });
    breakTilesInCone(ox, fy, p.facing, range, half, ['B', 'C']);
    const b = G.boss;
    if (b && b.active && b.state !== 'dying' && inCone(ox, fy, p.facing, b.x, b.y, range + 95, half + 0.24)) damageBoss(1.2);
    for (let i = 0; i < 8; i++) addParticle({ kind: i % 3 === 0 ? 'star' : 'circle', x: ox + p.facing * rand(24, 150), y: fy + rand(-46, 46), vx: p.facing * rand(60, 210), vy: rand(-70, 30), g: -70, life: rand(0.22, 0.5), max: 0.5, size: rand(4, 11), color: i % 3 === 0 ? '#fff0a0' : (i % 2 ? '#ffb04c' : '#ffe06e'), rot: rand(0, TAU), vr: rand(-5, 5) });
  } else if (a === 'sword') {
    p.cool = 0.27; p.act = { type: 'sword', t: 0.24, max: 0.24 }; sfx('sword'); p.vx += p.facing * 70; p.squash = 0.55;
    G.projs.push({ kind: 'slash', x: fx + p.facing * 26, y: fy, vx: p.facing * 560, vy: 0, r: 30, dmg: 2, life: 0.3, facing: p.facing, hitSet: new Set(), hitBoss: false, dead: false });
    // star trail flung off the blade
    for (let i = 0; i < 6; i++) addParticle({ kind: 'star', x: fx + p.facing * rand(14, 60), y: fy + rand(-34, 34), vx: p.facing * rand(40, 150), vy: rand(-90, 20), g: 180, life: rand(0.25, 0.5), max: 0.5, size: rand(3, 5.6), color: i % 2 ? '#d6ffe4' : '#fff6c2', rot: rand(0, TAU), vr: rand(-8, 8) });
  } else if (a === 'ice') {
    p.cool = 0.45; p.act = { type: 'ice', t: 0.24, max: 0.24 }; sfx('ice');
    const ox = fx + p.facing * 12, range = 156, half = 0.5;
    G.enemies.forEach((e) => {
      if (!e.alive || e.frozen || e.pullT > 0) return;
      const ecx = e.x + e.w / 2, ecy = e.y + e.h / 2;
      if (inCone(ox, fy, p.facing, ecx, ecy, range + e.w * 0.3, half)) freezeEnemy(e);
    });
    const b = G.boss;
    if (b && b.active && b.state !== 'dying' && inCone(ox, fy, p.facing, b.x, b.y, range + 95, half + 0.24)) damageBoss(1.0);
    for (let i = 0; i < 7; i++) addParticle({ kind: i % 2 ? 'shard' : 'star', x: ox + p.facing * rand(24, 124), y: fy + rand(-44, 44), vx: p.facing * rand(30, 130), vy: rand(-40, 20), g: -20, life: rand(0.25, 0.55), max: 0.55, size: rand(3, 7), color: i % 2 ? '#ffffff' : '#9ce4ff', rot: rand(0, TAU), vr: rand(-5, 5) });
  } else if (a === 'acorn') {
    startRoll(p);
  } else if (a === 'mushroom') {
    sporeRing(p);
  }
}
// 도토리 포포: 데굴데굴 구르기 돌진 — invulnerable, rolls through enemies, star blocks & cracked blocks, hits the boss
function startRoll(p) {
  p.roll = ROLL_TIME; p.rollMax = ROLL_TIME; p.rollDir = p.facing; p.rollHitBoss = false;
  p.act = { type: 'roll', t: ROLL_TIME, max: ROLL_TIME };
  p.cool = ROLL_COOL; p.squash = 0.75; p.inhaling = false;
  G.shake = Math.max(G.shake, 3);
  dust(p.cx, p.y + p.h, 6);
  spawnSparkles(p.cx, p.cy, 8, ABILITY_COLORS.acorn);
  sfx('roll');
}
// 버섯 포포: 버섯 포자 별 고리 — 360° spore stars
function sporeRing(p) {
  p.cool = 0.72; p.act = { type: 'spore', t: 0.3, max: 0.3 }; p.squash = 0.55;
  G.shake = Math.max(G.shake, 3);
  sfx('spore');
  const cx = p.cx, cy = p.cy, n = 12;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + G.time;
    G.projs.push({ kind: 'spore', x: cx + Math.cos(a) * 18, y: cy + Math.sin(a) * 18, vx: Math.cos(a) * 470, vy: Math.sin(a) * 470, r: 12, dmg: 2, life: 0.46, rot: a, idx: i, dead: false });
  }
  G.rings.push({ x: cx, y: cy, r: 12, maxR: 152, t: 0.42, maxT: 0.42, color: '#ff94be', color2: '#ffe36e', lw: 5 });
  // close-range burst hits everything in every direction right away
  const R = 76;
  for (const e of G.enemies) {
    if (!e.alive) continue;
    const ecx = e.x + e.w / 2, ecy = e.y + e.h / 2;
    const rr2 = R + e.w * 0.45;
    if ((ecx - cx) * (ecx - cx) + (ecy - cy) * (ecy - cy) <= rr2 * rr2) { if (e.frozen) shatterCube(e); else killEnemy(e, 'spore'); }
  }
  const tx0 = Math.max(0, Math.floor((cx - R) / TS)), tx1 = Math.min(G.wTiles - 1, Math.floor((cx + R) / TS));
  const ty0 = Math.max(0, Math.floor((cy - R) / TS)), ty1 = Math.min(ROWS - 1, Math.floor((cy + R) / TS));
  for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) {
    const ch = G.grid[ty][tx];
    if (ch !== 'B' && ch !== 'C') continue;
    const bx = tx * TS + TS / 2, by = ty * TS + TS / 2;
    if (Math.hypot(bx - cx, by - cy) <= R + 22) breakTile(tx, ty);
  }
  const b = G.boss;
  if (b && b.active && b.state !== 'dying') {
    const bh = bossHitRect(b);
    if (circleRect(cx, cy, R + 40, bh.x, bh.y, bh.w, bh.h)) damageBoss(1.6);
  }
  spawnSparkles(cx, cy, 12, ['#ff94be', '#ffe36e']);
}

/* ───────────────────────── enemy helpers ───────────────────────── */
function killEnemy(e, cause) {
  if (!e.alive) return;
  e.alive = false;
  const cx = e.x + e.w / 2, cy = e.y + e.h / 2;
  burst(cx, cy, 12, '#ffe36e', 210); burst(cx, cy, 6, '#ffffff', 130);
  if (cause === 'ice' || e.frozen) iceBurst(cx, cy, 6);
  addStars(5); sfx('pop');
}
function freezeEnemy(e) {
  if (!e.alive || e.frozen) return;
  const cx = e.x + e.w / 2, cy = e.y + e.h / 2;
  e.frozen = true; e.freezeT = 8; e.kicked = false; e.kickT = 0; e.vx = 0; e.vy = 0; e.pullT = 0;
  e.w = 38; e.h = 38; e.x = cx - 19; e.y = cy - 19;
  iceBurst(cx, cy, 8);
}
function unfreezeEnemy(e) {
  const cx = e.x + e.w / 2, cy = e.y + e.h / 2;
  e.frozen = false; e.kicked = false; e.w = e.bw; e.h = e.bh; e.x = cx - e.w / 2; e.y = cy - e.h / 2; e.vx = 0; e.vy = 0;
  iceBurst(cx, cy, 5);
}
function shatterCube(e) {
  if (!e.alive) return;
  const cx = e.x + e.w / 2, cy = e.y + e.h / 2;
  iceBurst(cx, cy, 12);
  e.frozen = false; e.kicked = false;
  killEnemy(e, 'ice');
}
function kickCube(e) {
  const p = G.player;
  e.kicked = true; e.kickT = 1.05; e.freezeT = Math.max(e.freezeT, 3);
  const dir = ((e.x + e.w / 2) >= p.cx) ? 1 : -1;
  e.vx = dir * 560; e.vy = -140;
  sfx('kick'); p.vx = -dir * 130; G.shake = Math.max(G.shake, 2.5);
}

/* ───────────────────────── inhale pull ───────────────────────── */
function inhalePull(dt) {
  const p = G.player;
  const fx = p.x + p.w / 2 + p.facing * 22, fy = p.y + p.h * 0.45;
  p.mouthX = fx; p.mouthY = fy;
  const RANGE = 215, HALF = 0.62;
  for (const e of G.enemies) {
    if (!e.alive || e.frozen) continue;
    const ecx = e.x + e.w / 2, ecy = e.y + e.h / 2;
    if (!inCone(fx, fy, p.facing, ecx, ecy, RANGE + 26, HALF)) continue;
    const dx = fx - ecx, dy = fy - ecy;
    const dist = Math.hypot(dx, dy) || 1;
    const sp = Math.min(620, 230 + dist * 2.6);
    e.pullT = 0.16; e.vx = (dx / dist) * sp; e.vy = (dy / dist) * sp;
    e.x += e.vx * dt; e.y += e.vy * dt;
    if (dist < 30) { swallowEnemy(e); break; }
  }
  for (const it of G.items) {
    if (it.dead) continue;
    if (!(it.kind === 'star' || it.kind === 'ability' || it.kind === 'bossStar' || it.kind === 'block')) continue;
    const dx = fx - it.x, dy = fy - it.y;
    const dist = Math.hypot(dx, dy) || 1;
    if (!(inCone(fx, fy, p.facing, it.x, it.y, RANGE + 30, 0.74) || dist < 46)) continue;
    it.pullT = 0.18;
    const sp = Math.min(680, 250 + dist * 2.9);
    it.x += (dx / dist) * sp * dt; it.y += (dy / dist) * sp * dt;
    if (dist < 24) {
      if (it.kind === 'star') { collectStar(it); }
      else if (it.kind === 'ability') { it.dead = true; p.mouth = { kind: 'enemy', ability: it.ability, type: 'drop' }; sfx('gulp'); }
      else if (it.kind === 'bossStar') { it.dead = true; p.mouth = { kind: 'star', ability: null, type: 'bossStar' }; sfx('gulp'); }
      else if (it.kind === 'block') { it.dead = true; p.mouth = { kind: 'block', ability: null, type: 'block' }; sfx('gulp'); }
      p.squash = 0.6;
      if (p.mouth) break;
    }
  }
  if (!p.mouth) {
    const tx0 = Math.max(0, Math.floor((fx - 170) / TS)), tx1 = Math.min(G.wTiles - 1, Math.floor((fx + 170) / TS));
    const ty0 = Math.max(0, Math.floor((fy - 170) / TS)), ty1 = Math.min(ROWS - 1, Math.floor((fy + 170) / TS));
    for (let ty = ty0; ty <= ty1 && !p.mouth; ty++) {
      for (let tx = tx0; tx <= tx1; tx++) {
        if (G.grid[ty][tx] !== 'B') continue;
        const bx = tx * TS + TS / 2, by = ty * TS + TS / 2;
        if (!inCone(fx, fy, p.facing, bx, by, 175, 1.05)) continue;
        breakTile(tx, ty, true);
        G.items.push({ kind: 'block', x: bx, y: by, w: 24, h: 24, vx: 0, vy: 0, dyn: true, pullT: 0.25, ttl: 6, bob: 0, dead: false });
        break;
      }
    }
  }
}

/* ───────────────────────── hurt / respawn / clear ───────────────────────── */
function respawnAtCheckpoint() {
  const p = G.player, cp = G.checkpoint;
  p.x = cp.x - p.w / 2; p.y = cp.y - p.h; p.vx = 0; p.vy = 0;
  p.puff = false; p.puffUsed = false; p.inhaling = false; p.mouth = null; p.ability = null;
  p.invuln = 2.0; p.onGround = true; p.cool = 0; p.act = null; p.ride = null; p.hurtT = 0; p.squash = 0;
  G.projs = G.projs.filter((pr) => pr.kind !== 'slash');
  G.hazards = G.hazards.filter((h) => h.state === 'warn' && h.t < h.warn);
  updateCamera(0, true);
}
function loseLife() {
  const p = G.player;
  p.lives -= 1;
  resetInputState();
  if (p.lives < 0) {
    G.state = 'gameover';
    showGameOver();
    return;
  }
  p.hp = HP_MAX;
  respawnAtCheckpoint();
  sfx('fall');
}
function fallPenalty() {
  const p = G.player;
  p.hp -= 1;
  sfx('fall');
  if (p.hp <= 0) { loseLife(); }
  else { respawnAtCheckpoint(); }
}
function hurtPlayer(fromX, dmg) {
  const p = G.player;
  if (p.invuln > 0 || G.state !== 'playing' || p.dead) return;
  if (p.roll > 0) return; // acorn roll is invulnerable
  p.hp -= (dmg || 1); p.invuln = 1.6; p.hurtT = 0.3;
  p.inhaling = false; p.puff = false; p.puffUsed = true; p.act = null; p.cool = 0.25; p.atkBuf = 0;
  const dir = (p.cx < fromX) ? -1 : 1;
  p.vx = dir * 260; p.vy = -320; p.onGround = false; p.ride = null;
  if (p.ability) { dropAbility(p.ability, -dir); p.ability = null; sfx('abilityDrop'); }
  p.mouth = null;
  sfx('hurt'); G.shake = Math.max(G.shake, 7); G.flash = 0.12;
  if (p.hp <= 0) { loseLife(); }
}

/* ───────────────────────── boss ───────────────────────── */
function initBoss() {
  const ar = G.level.arena;
  G.boss = {
    active: false, done: false, arena: ar,
    x: ar.x1 + 180, y: 240, w: 156, h: 122,
    homeX: (ar.x1 + ar.x2 - 40) / 2, homeY: 330,
    hp: 12, maxHp: 12, state: 'sleep', sub: '', subT: 0, t: 0,
    dir: 1, vx: 0, vy: 0, invuln: 0, flash: 0, face: 'normal',
    patternIdx: 0, jumpCount: 0, rainLeft: 0, rainT: 0, bounces: 0, spin: 0, scale: 1
  };
}
function bossHitRect(b) { return { x: b.x - b.w * 0.42, y: b.y - b.h * 0.46, w: b.w * 0.84, h: b.h * 0.92 }; }
function spawnBossStar(x, y) {
  G.items.push({ kind: 'bossStar', x: x, y: y, w: 28, h: 28, vx: rand(-80, 80), vy: -320, dyn: true, bounce: true, ttl: 14, bob: 0, dead: false });
}
function damageBoss(dmg) {
  const b = G.boss, p = G.player;
  if (!b || !b.active || b.state === 'dying' || b.state === 'enter' || b.state === 'sleep') return;
  if (b.invuln > 0) return;
  b.hp = Math.max(0, b.hp - dmg);
  b.invuln = 0.3; b.flash = 0.28;
  sfx('bossHit'); G.shake = Math.max(G.shake, 6);
  addStars(20);
  spawnStarBurst(p.cx + (b.x - p.cx) * 0.35, b.y, 10);
  if (b.hp <= 0) {
    b.state = 'dying'; b.sub = ''; b.t = 0; b.vx = 0; b.vy = 0;
    sfx('bossHurt'); G.shake = 10; G.flash = 0.3;
    spawnStarBurst(b.x, b.y, 26);
  }
}
function updateHazards(dt) {
  const p = G.player;
  for (const h of G.hazards) {
    if (h.state === 'warn') {
      h.t += dt;
      if (h.t >= h.warn) { h.state = 'fall'; h.y = 132; h.vy = 360; }
    } else if (h.state === 'fall') {
      h.y += h.vy * dt;
      if (rectsOverlap(p.x, p.y, p.w, p.h, h.x - 13, h.y - 13, 26, 26)) {
        hurtPlayer(h.x, 1); h.state = 'done'; burst(h.x, h.y, 8, '#cfe6ff'); continue;
      }
      if (h.y >= 520 - 6) { h.state = 'done'; burst(h.x, 512, 8, '#cfe6ff'); sfx('pop'); }
    }
  }
  G.hazards = G.hazards.filter((h) => h.state !== 'done');
}
function updateBoss(dt) {
  const b = G.boss;
  if (!b) return;
  const p = G.player;
  const floorY = 13 * TS;
  if (!b.active) {
    if (b.done || G.state !== 'playing') return;
    if (p.cx > b.arena.x1 + 30) {
      b.active = true; b.state = 'enter'; b.sub = ''; b.t = 0;
      b.x = b.arena.x1 + 170; b.y = 240;
      // the arena gate closes: clear entry monsters so the boss fight is a clean duel
      G.enemies = [];
      sfx('bossRoar');
      try { if (window.PopoSound) { window.PopoSound.setTheme('boss'); if (G.save.sound.bgm) window.PopoSound.startBgm('boss'); } } catch (e) {}
      floatText('구름대왕 등장!', p.cx + 60, 150, '#ffe58a', 24, 1.8);
    }
    return;
  }
  if (b.invuln > 0) b.invuln -= dt;
  if (b.flash > 0) b.flash -= dt;
  b.t += dt;
  const left = b.arena.x1 + 24 + b.w / 2, right = b.arena.x2 - 40 - b.w / 2;

  if (b.state === 'enter') {
    const k = clamp(b.t / 1.1, 0, 1);
    b.x = lerp(b.arena.x1 + 170, b.homeX, smooth(k));
    b.y = lerp(240, b.homeY, smooth(k)) + Math.sin(b.t * 4) * 6;
    if (b.t >= 1.2) { b.state = 'idle'; b.t = 0; }
  } else if (b.state === 'idle') {
    b.face = 'normal';
    b.y = b.homeY + Math.sin(b.t * 3) * 8;
    b.x = approach(b.x, clamp(p.cx, left, right), 130 * dt);
    if (b.t > 0.9) {
      b.t = 0; b.jumpCount = 0; b.bounces = 0;
      const pat = ['jump', 'rain', 'charge'][b.patternIdx % 3];
      b.patternIdx++;
      b.state = pat; b.sub = 'prep'; b.subT = 0;
      if (pat === 'charge') { b.dir = (p.cx < b.x) ? 1 : -1; sfx('bossRoar'); }
    }
  } else if (b.state === 'jump') {
    if (b.sub === 'prep') {
      b.subT += dt; b.face = 'angry';
      b.x = approach(b.x, clamp(p.cx, left, right), 90 * dt);
      if (b.subT > 0.38) {
        b.sub = 'air'; b.subT = 0;
        b.vx = clamp((p.cx - b.x) * 0.9, -260, 260);
        b.vy = -720; sfx('bossJump');
      }
    } else if (b.sub === 'air') {
      b.x = clamp(b.x + b.vx * dt, left, right);
      b.vy += 1500 * dt; b.y += b.vy * dt;
      if (b.y + b.h / 2 >= floorY) {
        b.y = floorY - b.h / 2; b.vx = 0; b.vy = 0;
        sfx('bossLand'); G.shake = Math.max(G.shake, 9);
        for (let i = 0; i < 10; i++) dust(b.x + rand(-70, 70), floorY, 1);
        spawnBossStar(b.x - 78, floorY - 24); spawnBossStar(b.x + 78, floorY - 24);
        if (Math.abs(p.cx - b.x) < 118 && p.y + p.h > floorY - 34) hurtPlayer(b.x, 1);
        b.jumpCount++; b.sub = 'ground'; b.subT = 0;
      }
    } else if (b.sub === 'ground') {
      b.subT += dt;
      if (b.subT > 0.3) {
        if (b.jumpCount < 2) { b.sub = 'prep'; b.subT = 0; }
        else { b.sub = 'rise'; b.subT = 0; }
      }
    } else if (b.sub === 'rise') {
      b.subT += dt;
      const k = clamp(b.subT / 0.6, 0, 1);
      b.y = lerp(floorY - b.h / 2, b.homeY, smooth(k));
      if (k >= 1) { b.state = 'idle'; b.t = 0; }
    }
  } else if (b.state === 'rain') {
    b.face = 'normal';
    const tx = clamp(p.cx, left + 50, right - 50);
    b.x = approach(b.x, tx, 170 * dt);
    b.y = approach(b.y, 195, 210 * dt);
    if (b.sub === 'prep') {
      b.subT += dt;
      if (b.subT > 0.5) {
        b.sub = 'drop'; b.subT = 0; b.rainLeft = 5; b.rainT = 0.12;
        spawnBossStar(b.x, Math.min(floorY - 30, b.y + 170));
      }
    } else if (b.sub === 'drop') {
      b.subT += dt; b.rainT -= dt;
      if (b.rainLeft > 0 && b.rainT <= 0) {
        b.rainT = 0.3; b.rainLeft--;
        const hx = rand(b.arena.x1 + 90, b.arena.x2 - 130);
        G.hazards.push({ x: hx, y: 140, vy: 0, state: 'warn', t: 0, warn: 0.5 });
      }
      if (b.rainLeft <= 0 && b.subT > 1.95) { b.sub = 'done'; b.subT = 0; }
    } else if (b.sub === 'done') {
      b.subT += dt;
      b.y = approach(b.y, b.homeY, 190 * dt);
      if (b.subT > 0.65) { b.state = 'idle'; b.t = 0; }
    }
  } else if (b.state === 'charge') {
    if (b.sub === 'prep') {
      b.subT += dt; b.face = 'angry';
      const side = b.dir > 0 ? left : right;
      b.x = approach(b.x, side, 250 * dt);
      b.y = approach(b.y, floorY - b.h / 2 - 30, 230 * dt);
      if (b.subT > 0.78) { b.sub = 'dash'; b.subT = 0; b.bounces = 0; b.vx = b.dir * 560; sfx('bossRoar'); }
    } else if (b.sub === 'dash') {
      b.subT += dt;
      b.x += b.vx * dt;
      b.y = floorY - b.h / 2 - 30;
      if (b.x <= left) { b.x = left; b.dir = 1; b.vx = 560; b.bounces++; G.shake = 7; sfx('bossLand'); for (let i = 0; i < 6; i++) dust(b.x - 60, b.y + 30, 1); }
      else if (b.x >= right) { b.x = right; b.dir = -1; b.vx = -560; b.bounces++; G.shake = 7; sfx('bossLand'); for (let i = 0; i < 6; i++) dust(b.x + 60, b.y + 30, 1); }
      if (b.bounces >= 2 || b.subT > 2.4) { b.sub = 'done'; b.subT = 0; b.vx = 0; }
    } else if (b.sub === 'done') {
      b.subT += dt; b.face = 'normal';
      b.y = approach(b.y, b.homeY, 200 * dt);
      if (b.subT > 0.55) { b.state = 'idle'; b.t = 0; }
    }
  } else if (b.state === 'dying') {
    b.spin += dt * 8;
    b.scale = clamp(1 - b.t / 1.8, 0.05, 1);
    b.y += Math.sin(b.t * 9) * 0.7;
    if (Math.random() < 0.5) spawnStarBurst(b.x + rand(-56, 56), b.y + rand(-44, 44), 2);
    if (b.t > 1.85 && G.state === 'playing') {
      b.done = true; b.active = false;
      finishStage(true);
      return;
    }
  }

  // gate clamp & body contact
  if (p.x < b.arena.x1 + 2) { p.x = b.arena.x1 + 2; if (p.vx < 0) p.vx = 0; }
  if (G.state === 'playing' && b.state !== 'dying' && b.state !== 'enter') {
    if (rectsOverlap(p.x, p.y, p.w, p.h, b.x - b.w * 0.3, b.y - b.h * 0.3, b.w * 0.6, b.h * 0.6)) hurtPlayer(b.x, 1);
  }
}

/* ───────────────────────── update: enemies ───────────────────────── */
function updateEnemies(dt) {
  const p = G.player;
  for (const e of G.enemies) {
    if (!e.alive) continue;
    e.anim += dt;
    if (e.pullT > 0) { e.pullT -= dt; continue; }
    if (e.frozen) {
      e.freezeT -= dt;
      if (e.kicked) {
        e.kickT -= dt;
        e.vy = Math.min(e.vy + 1500 * dt, 800);
        e.x += e.vx * dt;
        const hx = sweepX(e);
        if (hx) {
          if (hx.ch === 'B' || hx.ch === 'C') breakTile(hx.tx, hx.ty);
          shatterCube(e); continue;
        }
        e.y += e.vy * dt;
        const hy = sweepY(e);
        if (hy) { if (hy.floor) e.onGround = true; e.vy = 0; }
        for (const o of G.enemies) {
          if (o === e || !o.alive || o.frozen) continue;
          if (rectsOverlap(e.x, e.y, e.w, e.h, o.x, o.y, o.w, o.h)) { killEnemy(o, 'cube'); shatterCube(e); break; }
        }
        if (!e.alive) continue;
        const b = G.boss;
        if (b && b.active && b.state !== 'dying') {
          const bh = bossHitRect(b);
          if (rectsOverlap(e.x, e.y, e.w, e.h, bh.x, bh.y, bh.w, bh.h)) { damageBoss(2); shatterCube(e); continue; }
        }
        if (e.kickT <= 0) { e.kicked = false; e.vx = 0; e.vy = 0; }
        if (e.x < -60 || e.y > 720) { shatterCube(e); }
      } else {
        e.vy = Math.min(e.vy + GRAV * dt, 800);
        e.y += e.vy * dt; sweepY(e);
        if (e.freezeT <= 0) unfreezeEnemy(e);
        else if (p.invuln <= 0 && rectsOverlap(p.x, p.y, p.w, p.h, e.x, e.y, e.w, e.h)) kickCube(e);
      }
      continue;
    }
    if (e.flyer) {
      e.flyT += dt;
      e.dir = Math.cos(e.flyT * e.flySpeed) >= 0 ? 1 : -1;
      e.x = e.homeX + Math.sin(e.flyT * e.flySpeed) * e.flyRange - e.w / 2;
      e.y = e.homeY + Math.sin(e.flyT * 2.2 + e.phase) * 22 - e.h / 2;
    } else {
      if (e.hop) {
        e.hopT -= dt;
        if (e.onGround && e.hopT <= 0) { e.vy = -360; e.hopT = 1.35 + hash(e.homeX) * 0.5; e.onGround = false; }
      }
      e.vx = e.dir * e.speed;
      if (e.onGround) {
        const frontX = e.dir > 0 ? e.x + e.w + 3 : e.x - 3;
        const footTx = Math.floor(frontX / TS), footTy = Math.floor((e.y + e.h + 6) / TS);
        const wallTy = Math.floor((e.y + e.h - 8) / TS);
        if (!isSolid(footTx, footTy) || isSolid(footTx, wallTy)) { e.dir *= -1; e.vx = e.dir * e.speed; }
      }
      e.vy = Math.min(e.vy + GRAV * dt, 800);
      e.onGround = false;
      e.x += e.vx * dt;
      const hx = sweepX(e);
      if (hx) e.dir *= -1;
      e.y += e.vy * dt;
      const hy = sweepY(e);
      if (hy && hy.floor) e.onGround = true;
      if (e.y > 720) { e.alive = false; continue; }
    }
    if (rectsOverlap(p.x, p.y, p.w, p.h, e.x + 2, e.y + 2, e.w - 4, e.h - 4)) hurtPlayer(e.x + e.w / 2, 1);
  }
  G.enemies = G.enemies.filter((e) => e.alive);
}

/* ───────────────────────── update: items ───────────────────────── */
function updateItems(dt) {
  const p = G.player;
  for (const it of G.items) {
    if (it.dead) continue;
    if (it.pullT > 0) { it.pullT -= dt; if (it.pullT <= 0 && it.kind === 'block') { it.kind = 'star'; it.ttl = 8; it.pickupCd = 0; } continue; }
    if (it.ttl > 0) {
      it.ttl -= dt;
      if (it.ttl <= 0) {
        if (it.kind === 'block') { it.kind = 'star'; it.ttl = 8; it.vy = -120; }
        else { it.dead = true; continue; }
      }
    }
    if (it.pickupCd > 0) it.pickupCd -= dt;
    if (it.dyn) {
      it.vy = Math.min(it.vy + 1350 * dt, 800);
      it.x += it.vx * dt;
      const sideTx = Math.floor((it.x + (it.vx >= 0 ? it.w / 2 : -it.w / 2)) / TS);
      const sideTy = Math.floor(it.y / TS);
      if (isSolid(sideTx, sideTy)) { it.vx *= -0.45; it.x += it.vx * dt * 2; }
      it.y += it.vy * dt;
      const bt = Math.floor((it.y + it.h / 2) / TS), btx = Math.floor(it.x / TS);
      if (isSolid(btx, bt)) {
        it.y = bt * TS - it.h / 2; it.vy = -it.vy * 0.5; it.vx *= 0.8;
        if (Math.abs(it.vy) < 85) { it.vy = 0; it.vx *= 0.6; }
      }
      if (it.y > 720) { it.dead = true; continue; }
    }
    const dx = Math.abs(it.x - p.cx), dy = Math.abs(it.y - p.cy);
    if (dx < 25 && dy < 27) {
      if (it.kind === 'star') collectStar(it);
      else if (it.kind === 'gear') {
        const gi = it.gearIndex;
        if (!G.gears[gi]) {
          G.gears[gi] = true; it.dead = true; addStars(20); sfx('gear'); G.shake = Math.max(G.shake, 2.5);
          spawnSparkles(it.x, it.y, 20, ['#ffe36e', '#fff6c2', '#ffb02e']);
          floatText('톱니바퀴 획득!', it.x, it.y - 26, '#ffe36e', 19, 1.5);
        }
      } else if (it.kind === 'fruit') {
        p.hp = Math.min(HP_MAX, p.hp + 2); it.dead = true; addStars(5); sfx('fruit');
        floatText('+2 체력', it.x, it.y - 18, '#9df2ae', 17, 1.0);
        spawnSparkles(it.x, it.y, 8, ['#ff8fa8', '#9df2ae']);
      } else if (it.kind === 'ability') {
        if (!p.ability && it.pickupCd <= 0) {
          it.dead = true;
          applyTransform(it.ability, 0.08);
        }
      } else if (it.kind === 'block') collectStar(it);
    }
  }
  G.items = G.items.filter((it) => !it.dead);
}

/* ───────────────────────── update: projectiles ───────────────────────── */
function updateProjectiles(dt) {
  const b = G.boss;
  for (const pr of G.projs) {
    if (pr.dead) continue;
    pr.life -= dt;
    if (pr.life <= 0) { pr.dead = true; continue; }
    pr.x += pr.vx * dt; pr.y += pr.vy * dt;
    if (pr.kind === 'slash') {
      const tx = Math.floor(pr.x / TS), ty = Math.floor(pr.y / TS);
      const ch = tileAt(tx, ty);
      if (ch === 'B' || ch === 'C') breakTile(tx, ty);
      else if (isSolidCh(ch)) { pr.dead = true; continue; }
      for (const e of G.enemies) {
        if (!e.alive || pr.hitSet.has(e)) continue;
        if (pr.x > e.x - 34 && pr.x < e.x + e.w + 34 && pr.y > e.y - 26 && pr.y < e.y + e.h + 26) {
          pr.hitSet.add(e);
          if (e.frozen) shatterCube(e); else killEnemy(e, 'sword');
        }
      }
      if (b && b.active && b.state !== 'dying' && !pr.hitBoss) {
        const bh = bossHitRect(b);
        if (circleRect(pr.x, pr.y, pr.r * 0.9, bh.x, bh.y, bh.w, bh.h)) { pr.hitBoss = true; damageBoss(pr.dmg); }
      }
      continue;
    }
    if (pr.kind === 'spore') {
      const tx = Math.floor(pr.x / TS), ty = Math.floor(pr.y / TS);
      const ch = tileAt(tx, ty);
      if (ch === 'B' || ch === 'C') { breakTile(tx, ty); burst(pr.x, pr.y, 4, '#ffd0e4', 140); pr.dead = true; continue; }
      if (isSolidCh(ch)) { pr.dead = true; continue; }
      let hit = false;
      for (const e of G.enemies) {
        if (!e.alive) continue;
        if (circleRect(pr.x, pr.y, pr.r, e.x, e.y, e.w, e.h)) { if (e.frozen) shatterCube(e); else killEnemy(e, 'spore'); hit = true; break; }
      }
      if (hit) { pr.dead = true; burst(pr.x, pr.y, 6, '#ff94be', 160); continue; }
      if (b && b.active && b.state !== 'dying') {
        const bh = bossHitRect(b);
        if (circleRect(pr.x, pr.y, pr.r, bh.x, bh.y, bh.w, bh.h)) { damageBoss(1.2); pr.dead = true; burst(pr.x, pr.y, 8, '#ffe36e', 170); continue; }
      }
      if (pr.x < -80 || pr.x > G.wTiles * TS + 80 || pr.y > 760 || pr.y < -200) pr.dead = true;
      continue;
    }
    const tx = Math.floor(pr.x / TS), ty = Math.floor(pr.y / TS);
    const ch = tileAt(tx, ty);
    if (isSolidCh(ch)) {
      if (ch === 'B' || ch === 'C') breakTile(tx, ty);
      burst(pr.x, pr.y, pr.kind === 'star' ? 9 : 4, pr.kind === 'star' ? '#ffe36e' : '#cdefff', 170);
      pr.dead = true; continue;
    }
    let hit = false;
    for (const e of G.enemies) {
      if (!e.alive) continue;
      if (circleRect(pr.x, pr.y, pr.r, e.x, e.y, e.w, e.h)) {
        if (e.frozen) shatterCube(e); else killEnemy(e, pr.kind);
        hit = true; break;
      }
    }
    if (hit) { burst(pr.x, pr.y, 10, '#ffe36e', 200); G.shake = Math.max(G.shake, 3); pr.dead = true; continue; }
    if (b && b.active && b.state !== 'dying') {
      const bh = bossHitRect(b);
      if (circleRect(pr.x, pr.y, pr.r, bh.x, bh.y, bh.w, bh.h)) {
        damageBoss(pr.dmg); burst(pr.x, pr.y, 12, '#ffe36e', 220); G.shake = Math.max(G.shake, 4); pr.dead = true; continue;
      }
    }
    if (pr.x < -80 || pr.x > G.wTiles * TS + 80 || pr.y > 760 || pr.y < -200) pr.dead = true;
  }
  G.projs = G.projs.filter((pr) => !pr.dead);
}

/* ───────────────────────── camera ───────────────────────── */
function updateCamera(dt, snap) {
  const p = G.player;
  if (!p) return;
  let tx, ty;
  const lw = G.wTiles * TS;
  if (G.boss && G.boss.active && G.arena) {
    const innerL = G.arena.x1, innerR = G.arena.x2 - 40;
    const aw = innerR - innerL;
    if (viewW >= aw) tx = innerL - (viewW - aw) / 2;
    else tx = clamp(p.cx - viewW * 0.46, innerL, innerR - viewW);
  } else if (viewW >= lw) {
    tx = (lw - viewW) / 2;
  } else {
    tx = clamp(p.cx - viewW * 0.45, 0, lw - viewW);
  }
  ty = viewH >= VIEW_WORLD_H ? (VIEW_WORLD_H - viewH) : clamp(p.cy - viewH * 0.58, 0, VIEW_WORLD_H - viewH);
  if (snap || dt <= 0) { G.cam.x = tx; G.cam.y = ty; return; }
  const kx = 1 - Math.exp(-dt * 7.5), ky = 1 - Math.exp(-dt * 6);
  G.cam.x += (tx - G.cam.x) * kx;
  G.cam.y += (ty - G.cam.y) * ky;
}

/* ───────────────────────── main tick ───────────────────────── */
function tick(dt, inp) {
  if (G.state !== 'playing') return;
  const p = G.player;
  G.time += dt; G.elapsed += dt;
  // transformation hit-stop: everything freezes for a beat while sparkles fly
  if (G.hitstop > 0) {
    G.hitstop = Math.max(0, G.hitstop - dt);
    updateParticles(dt);
    G.prev = snapshotInp(inp);
    return;
  }
  G.flash = Math.max(0, G.flash - dt * 2.6);
  G.shake = Math.max(0, G.shake - dt * 30);
  const pressed = (k) => !!inp[k] && !G.prev[k];

  updateMovers(dt);
  updatePads(dt);

  p.invuln = Math.max(0, p.invuln - dt);
  p.cool = Math.max(0, p.cool - dt);
  if (p.atkBuf > 0) p.atkBuf -= dt;
  p.squash = Math.max(0, p.squash - dt * 4.6);
  p.hurtT = Math.max(0, p.hurtT - dt);
  p.walkT += dt;
  if (p.roll > 0) {
    p.roll -= dt;
    if (p.roll <= 0) { p.roll = 0; p.vx = p.rollDir * RUN_SPEED * 0.55; p.act = null; }
  }
  if (p.act) { p.act.t -= dt; if (p.act.t <= 0) p.act = null; }
  if (p.ride) { p.x += p.ride.dx; p.y += p.ride.dy; p.ride = null; }

  // horizontal movement
  let mx = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
  if (p.inhaling) mx = 0;
  if (p.roll > 0) {
    p.facing = p.rollDir;
    p.vx = p.rollDir * ROLL_SPEED;
  } else {
    if (mx !== 0) p.facing = mx;
    const maxSp = p.inhaling ? 0 : RUN_SPEED;
    if (mx !== 0) p.vx = approach(p.vx, mx * maxSp, (p.onGround ? RUN_ACCEL : AIR_ACCEL) * dt);
    else p.vx = approach(p.vx, 0, (p.onGround ? FRICTION : AIR_FRICTION) * dt);
  }

  // jump / hover
  if (p.onGround) { p.coyote = COYOTE; p.puffUsed = false; p.puff = false; p.puffEnergy = PUFF_TIME; p.jumping = false; }
  else p.coyote -= dt;
  if (pressed('jump')) p.jumpBuf = JUMP_BUFFER; else p.jumpBuf -= dt;
  if (p.jumpBuf > 0 && (p.onGround || p.coyote > 0) && !p.inhaling) {
    const mushroomJump = p.ability === 'mushroom' && p.roll <= 0;
    p.vy = JUMP_V * (mushroomJump ? MUSHROOM_JUMP_MUL : 1);
    p.onGround = false; p.coyote = 0; p.jumpBuf = 0; p.jumping = true; p.puffUsed = false; p.puff = false;
    p.squash = mushroomJump ? 0.78 : 0.55;
    sfx(mushroomJump ? 'boing' : 'jump'); dust(p.cx, p.y + p.h, mushroomJump ? 6 : 4);
    if (mushroomJump) spawnSparkles(p.cx, p.y + p.h - 4, 5, ['#ff94be', '#ffe36e']);
  }
  if (p.jumping && !inp.jump && p.vy < -270) { p.vy = -270; p.jumping = false; }
  if (!p.onGround && !p.puff && !p.puffUsed && inp.jump && p.puffEnergy > 0 && p.vy > -175) {
    p.puff = true; p.puffUsed = true; p.vy = Math.min(p.vy, 30); p.jumping = false; sfx('puff');
  }
  if (p.puff) {
    p.puffEnergy -= dt;
    if (inp.jump) p.vy = approach(p.vy, PUFF_RISE, 1500 * dt);
    else p.vy = approach(p.vy, PUFF_FALL, 800 * dt);
    if (p.puffEnergy <= 0) { p.puff = false; p.vy = Math.max(p.vy, 40); }
  }

  // actions
  if (pressed('drop') && p.ability && !p.mouth && p.roll <= 0) {
    dropAbility(p.ability, p.facing); p.ability = null; sfx('abilityDrop'); p.squash = 0.5;
  }
  if (pressed('down') && p.mouth) swallowMouth();
  if (p.roll > 0) {
    p.inhaling = false;
  } else if (p.mouth) {
    if (pressed('attack')) spitStar();
  } else if (p.ability) {
    if (pressed('attack')) { if (p.cool <= 0) useAbility(); else p.atkBuf = 0.18; }
    else if (p.atkBuf > 0 && p.cool <= 0) { p.atkBuf = 0; useAbility(); }
  } else if (!p.onGround && p.puff && pressed('attack')) {
    shootBubble(); endPuff();
  } else if (inp.attack) {
    if (!p.inhaling) { p.inhaling = true; p.inhaleSfxT = 0; }
  } else if (p.inhaling) {
    p.inhaling = false;
  }
  if (p.mouth || p.ability) p.inhaling = false;

  // gravity & movement
  if (!p.puff) p.vy = Math.min(p.vy + GRAV * dt, MAX_FALL);
  p.vx = clamp(p.vx, -640, 640);
  const prevBottom = p.y + p.h;
  if (p.vx !== 0) {
    p.x += p.vx * dt;
    let hx = sweepX(p);
    // acorn roll smashes through star blocks (B) and cracked blocks (C)
    while (hx && p.roll > 0 && (hx.ch === 'B' || hx.ch === 'C')) {
      breakTile(hx.tx, hx.ty);
      G.shake = Math.max(G.shake, 3.5);
      hx = sweepX(p);
    }
    if (hx) { p.vx = 0; if (p.roll > 0) { p.roll = 0; p.act = null; } }
  }
  const wasGround = p.onGround;
  p.onGround = false;
  if (p.vy !== 0) { p.y += p.vy * dt; const hy = sweepY(p); if (hy) { if (hy.floor) p.onGround = true; p.vy = 0; } }
  for (const m of G.movers) {
    if (p.vy >= -40 && p.x + p.w > m.x + 4 && p.x < m.x + m.w - 4) {
      const nb = p.y + p.h;
      if (prevBottom <= m.prevY + 10 && nb >= m.y - 2 && nb <= m.y + 26) {
        p.y = m.y - p.h; p.vy = 0; p.onGround = true; p.ride = m;
      }
    }
  }
  for (const pad of G.pads) {
    if (p.vy >= 0 && p.x + p.w > pad.x + 2 && p.x < pad.x + pad.w - 2) {
      const nb = p.y + p.h;
      if (prevBottom <= pad.y + 6 && nb >= pad.y - 2 && nb <= pad.y + 26) {
        p.y = pad.y - p.h; p.vy = PAD_V; p.onGround = false; p.puff = false; p.puffUsed = false; p.jumping = false;
        pad.squish = 1; sfx('pad'); p.squash = 0.8;
      }
    }
  }
  if (p.onGround && !wasGround) {
    if (p.puff || p.vy > 350) dust(p.cx, p.y + p.h, 5);
    p.puff = false; p.jumping = false;
  }
  if (p.vy < -50) p.ride = null;
  if (G.boss && G.boss.active && p.x < G.boss.arena.x1 + 2) { p.x = G.boss.arena.x1 + 2; if (p.vx < 0) p.vx = 0; }
  if (p.x < 0) { p.x = 0; if (p.vx < 0) p.vx = 0; }
  if (p.x + p.w > G.wTiles * TS) { p.x = G.wTiles * TS - p.w; if (p.vx > 0) p.vx = 0; }

  // acorn roll: steamroll enemies, shatter frozen cubes and ram the boss
  if (p.roll > 0) {
    const rx = p.x - 2, ry = p.y - 3, rw = p.w + 4, rh = p.h + 6;
    for (const e of G.enemies) {
      if (!e.alive) continue;
      if (!rectsOverlap(rx, ry, rw, rh, e.x, e.y, e.w, e.h)) continue;
      if (e.frozen) shatterCube(e); else killEnemy(e, 'roll');
    }
    const b = G.boss;
    if (b && b.active && b.state !== 'dying' && b.state !== 'enter' && !p.rollHitBoss) {
      const bh = bossHitRect(b);
      if (rectsOverlap(rx, ry, rw, rh, bh.x, bh.y, bh.w, bh.h)) { p.rollHitBoss = true; damageBoss(2.2); }
    }
    if (Math.random() < 0.55) dust(p.cx - p.rollDir * 12, p.y + p.h, 1);
  }

  // inhale
  if (p.inhaling && !p.mouth) {
    p.inhaleSfxT -= dt;
    if (p.inhaleSfxT <= 0) { sfx('inhale'); p.inhaleSfxT = 0.14; }
    inhalePull(dt);
    if (p.mouth) p.inhaling = false;
  }

  // fell into abyss
  if (p.y > 700) {
    fallPenalty();
    if (G.state !== 'playing') { G.prev = snapshotInp(inp); return; }
  }

  // checkpoints & goal
  for (const cp of G.checkpoints) {
    if (!cp.taken && p.cx > cp.x - 24 && p.cx < cp.x + 32 && Math.abs((p.y + p.h) - cp.y) < 72) {
      cp.taken = true; G.checkpoint = { x: cp.x + 4, y: cp.y };
      sfx('checkpoint'); spawnSparkles(cp.x, cp.y - 70, 10, ['#ffe36e', '#ffffff', '#ff9ec9']);
      floatText('세이브!', cp.x, cp.y - 92, '#ffffff', 18, 1.1);
    }
  }
  if (G.goal && overlapRect(p, G.goal.x - 28, G.goal.y - 220, 56, 220)) {
    finishStage(false);
    G.prev = snapshotInp(inp); return;
  }

  // systems
  updateEnemies(dt);
  updateItems(dt);
  updateProjectiles(dt);
  updateHazards(dt);
  updateBoss(dt);
  updateParticles(dt);
  updateCamera(dt);

  G.prev = snapshotInp(inp);
}

/* ═════════════════════ RENDERING ═════════════════════ */
const TILE_PAL = {
  meadow: { body: ['#f2d6aa', '#c8966a'], grass: ['#c0f78f', '#68d35c', '#3fa64c'], rock: ['#ffd3da', '#f494b4', '#d96e97'], log: ['#f2c083', '#b8783f'], plat: ['#f6fbff', '#b9e2ff'], block: ['#fff0a0', '#ffb52e'], crack: ['#ead9f4', '#a98cc8'], crackLine: '#7d5fa0' },
  cloud:  { body: ['#f4fbff', '#a9d8f2'], grass: ['#ffffff', '#cdeeff', '#8ccdf2'], rock: ['#e2f5ff', '#94c9ec', '#6aa6d0'], log: ['#e7c49a', '#a37a52'], plat: ['#ffffff', '#bfe6ff'], block: ['#fff0a0', '#ffb52e'], crack: ['#e6f1fb', '#93b4d8'], crackLine: '#5f7fa8' },
  sunset: { body: ['#f6d0a2', '#b9795e'], grass: ['#ffd58a', '#f09a58', '#c86f3e'], rock: ['#ffb9ab', '#d66f86', '#a84f73'], log: ['#f2b272', '#a8623a'], plat: ['#ffecd6', '#f0a888'], block: ['#fff0a0', '#ffb52e'], crack: ['#eed9e2', '#a87f9c'], crackLine: '#7a4f70' },
  castle: { body: ['#bcaae2', '#6e5ba8'], grass: ['#cdbcf4', '#917dd2', '#6957ae'], rock: ['#cfbcf4', '#7d68bf', '#58479a'], log: ['#c6aae2', '#7a5fae'], plat: ['#ece4ff', '#a894e0'], block: ['#fff0a0', '#ffb52e'], crack: ['#ded2ee', '#846fae'], crackLine: '#5a4686' }
};

function rr(x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  C.beginPath();
  C.moveTo(x + r, y);
  C.lineTo(x + w - r, y); C.quadraticCurveTo(x + w, y, x + w, y + r);
  C.lineTo(x + w, y + h - r); C.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  C.lineTo(x + r, y + h); C.quadraticCurveTo(x, y + h, x, y + h - r);
  C.lineTo(x, y + r); C.quadraticCurveTo(x, y, x + r, y);
  C.closePath();
}
function ell(x, y, rx, ry, fill, stroke, lw) {
  C.beginPath(); C.ellipse(x, y, rx, ry, 0, 0, TAU);
  if (fill) { C.fillStyle = fill; C.fill(); }
  if (stroke) { C.strokeStyle = stroke; C.lineWidth = lw || 2; C.stroke(); }
}
function starPath(cx, cy, ro, ri, n, rot) {
  const pts = n || 5;
  C.beginPath();
  for (let i = 0; i < pts * 2; i++) {
    const r = i % 2 === 0 ? ro : ri;
    const a = (rot || 0) + i * Math.PI / pts;
    const px = cx + Math.cos(a) * r, py = cy + Math.sin(a) * r;
    if (i === 0) C.moveTo(px, py); else C.lineTo(px, py);
  }
  C.closePath();
}
function drawStarShape(cx, cy, ro, ri, fill, rot, stroke) {
  starPath(cx, cy, ro, ri, 5, (rot || 0) - Math.PI / 2);
  C.fillStyle = fill; C.fill();
  if (stroke) { C.strokeStyle = stroke; C.lineWidth = 2; C.lineJoin = 'round'; C.stroke(); }
  C.beginPath(); C.arc(cx - ro * 0.2, cy - ro * 0.24, ro * 0.2, 0, TAU); C.fillStyle = 'rgba(255,255,255,0.78)'; C.fill();
}
function drawGearShape(cx, cy, ro, rot, fill, dark) {
  C.save(); C.translate(cx, cy); C.rotate(rot || 0);
  C.fillStyle = fill; C.strokeStyle = dark || '#b8740a'; C.lineWidth = 2;
  for (let i = 0; i < 8; i++) {
    C.save(); C.rotate(i * TAU / 8);
    rr(-3.6, -ro, 7.2, ro * 0.42, 2.4); C.fill(); C.stroke();
    C.restore();
  }
  C.beginPath(); C.arc(0, 0, ro * 0.74, 0, TAU); C.fill(); C.stroke();
  C.beginPath(); C.arc(0, 0, ro * 0.34, 0, TAU); C.fillStyle = dark || '#b8740a'; C.fill();
  C.beginPath(); C.arc(0, 0, ro * 0.6, Math.PI * 1.05, Math.PI * 1.75); C.strokeStyle = 'rgba(255,255,255,0.8)'; C.lineWidth = 2.4; C.stroke();
  C.restore();
}
function drawBlockStar(cx, cy, rot) {
  C.save(); C.translate(cx, cy); C.rotate(rot || 0);
  const g = C.createLinearGradient(0, -13, 0, 13);
  g.addColorStop(0, '#fff0a0'); g.addColorStop(1, '#ffb52e');
  C.fillStyle = g; C.strokeStyle = '#fff'; C.lineWidth = 2.5;
  rr(-13, -13, 26, 26, 6); C.fill(); C.stroke();
  drawStarShape(0, 0, 9.5, 4.3, '#fffbe0', 0, '#e08a00');
  C.restore();
}
function drawBossStar(cx, cy) {
  const pulse = 1 + Math.sin(G.animT * 5 + cx) * 0.06;
  C.save(); C.translate(cx, cy); C.scale(pulse, pulse);
  const gg = C.createRadialGradient(0, 0, 2, 0, 0, 26);
  gg.addColorStop(0, 'rgba(255,240,170,0.75)'); gg.addColorStop(1, 'rgba(255,240,170,0)');
  C.fillStyle = gg; C.fillRect(-28, -28, 56, 56);
  starPath(0, 0, 17, 7.8, 5, -Math.PI / 2 + Math.sin(G.animT * 2 + cx) * 0.12);
  const g = C.createLinearGradient(0, -17, 0, 17);
  g.addColorStop(0, '#fffbe0'); g.addColorStop(0.6, '#ffe36e'); g.addColorStop(1, '#ffb43c');
  C.fillStyle = g; C.fill(); C.strokeStyle = '#fff'; C.lineWidth = 2.4; C.lineJoin = 'round'; C.stroke();
  ell(-3.5, -4, 3, 3, 'rgba(255,255,255,0.85)');
  C.restore();
}
function drawCherry(cx, cy) {
  // stem + leaf
  C.strokeStyle = '#57a84e'; C.lineWidth = 2.4; C.lineCap = 'round';
  C.beginPath(); C.moveTo(-5, 2); C.quadraticCurveTo(-2, -10, 2, -12); C.moveTo(5, 1); C.quadraticCurveTo(4, -8, 2, -12); C.stroke();
  ell(8, -13, 7, 3.4, '#7fd96c', '#4c9a48', 1.4);
  for (const c of [-5.5, 5.5]) {
    const g = C.createRadialGradient(c - 2.5, 1.5, 1, c, 5, 9);
    g.addColorStop(0, '#ffb3c0'); g.addColorStop(0.5, '#ff5f7c'); g.addColorStop(1, '#d9365c');
    C.fillStyle = g; C.beginPath(); C.arc(c, 5, 8, 0, TAU); C.fill();
    C.strokeStyle = '#c22b52'; C.lineWidth = 1.4; C.stroke();
    ell(c - 2.6, 2.2, 2.4, 1.7, 'rgba(255,255,255,0.75)');
  }
}
function drawAbilityStar(cx, cy, ability, blink) {
  if (blink) return;
  const col = STAR_PAL[ability] || STAR_PAL.fire;
  const style = FORM_STYLE[ability] || FORM_STYLE.base;
  C.save(); C.translate(cx, cy);
  const gg = C.createRadialGradient(0, 0, 2, 0, 0, 28);
  gg.addColorStop(0, 'rgba(255,255,255,0.7)'); gg.addColorStop(1, 'rgba(255,255,255,0)');
  C.fillStyle = gg; C.fillRect(-28, -28, 56, 56);
  C.rotate(Math.sin(G.animT * 3 + cx) * 0.16);
  starPath(0, 0, 16, 7.4, 5, -Math.PI / 2);
  const g = C.createLinearGradient(0, -16, 0, 16);
  g.addColorStop(0, col[0]); g.addColorStop(0.55, col[1]); g.addColorStop(1, col[2]);
  C.fillStyle = g; C.fill(); C.strokeStyle = '#fff'; C.lineWidth = 2.6; C.lineJoin = 'round'; C.stroke();
  // tiny unique emblem per ability
  if (ability === 'fire') {
    C.fillStyle = '#fff3c8'; C.beginPath(); C.moveTo(0, -8); C.quadraticCurveTo(6.5, 0, 0, 7.5); C.quadraticCurveTo(-6.5, 0, 0, -8); C.fill();
    C.fillStyle = '#ffb04c'; C.beginPath(); C.moveTo(0, -1); C.quadraticCurveTo(3, 3, 0, 6); C.quadraticCurveTo(-3, 3, 0, -1); C.fill();
  } else if (ability === 'sword') {
    C.strokeStyle = '#fff'; C.lineWidth = 2.6; C.lineCap = 'round'; C.beginPath(); C.moveTo(-4, 5.5); C.lineTo(4, -5.5); C.moveTo(-5, -1.5); C.lineTo(0.5, 2.5); C.moveTo(-4.5, 5); C.lineTo(-1.5, 6.5); C.stroke();
  } else if (ability === 'ice') {
    C.strokeStyle = '#fff'; C.lineWidth = 2.2; C.lineCap = 'round'; C.beginPath(); C.moveTo(0, -7.5); C.lineTo(0, 7.5); C.moveTo(-6.4, -3.8); C.lineTo(6.4, 3.8); C.moveTo(6.4, -3.8); C.lineTo(-6.4, 3.8); C.stroke();
  } else if (ability === 'acorn') {
    // acorn emblem: cap + nut
    C.fillStyle = '#6f401c'; C.beginPath(); C.moveTo(-6.2, -1.2); C.quadraticCurveTo(-6, -6.4, 0, -6.6); C.quadraticCurveTo(6, -6.4, 6.2, -1.2); C.quadraticCurveTo(0, 0.6, -6.2, -1.2); C.fill();
    C.fillStyle = '#fff0d4'; C.beginPath(); C.moveTo(-4.8, 0.2); C.quadraticCurveTo(-4.4, 4.4, 0, 7.2); C.quadraticCurveTo(4.4, 4.4, 4.8, 0.2); C.closePath(); C.fill();
    C.strokeStyle = '#6f401c'; C.lineWidth = 1.6; C.lineCap = 'round'; C.beginPath(); C.moveTo(0, -6.6); C.lineTo(1.6, -8.4); C.stroke();
  } else if (ability === 'mushroom') {
    // mushroom emblem: red cap + stem
    C.fillStyle = '#e83a5e'; C.beginPath(); C.moveTo(-7, 0.8); C.quadraticCurveTo(-7, -7, 0, -7); C.quadraticCurveTo(7, -7, 7, 0.8); C.quadraticCurveTo(0, 3, -7, 0.8); C.closePath(); C.fill();
    C.fillStyle = '#fff6fa'; C.beginPath(); C.arc(-3, -2.6, 1.6, 0, TAU); C.arc(2.6, -3.6, 1.4, 0, TAU); C.arc(4, -0.4, 1.0, 0, TAU); C.fill();
    C.fillStyle = '#fff0dc'; rr(-3.2, 1.6, 6.4, 5.6, 2.6); C.fill();
  }
  // form-color sparkle orbit dots
  for (let i = 0; i < 3; i++) {
    const a = G.animT * 2.4 + i * TAU / 3;
    ell(Math.cos(a) * 22, Math.sin(a) * 22, 1.8, 1.8, style.ring);
  }
  C.restore();
}

/* ───────── backgrounds ───────── */
function bgLayer(par) {
  C.save();
  C.translate(-G.cam.x * par, -G.cam.y);
  return { x0: G.cam.x * par - 150, x1: G.cam.x * par + viewW + 150 };
}
function drawPillar(x, baseY, w, h, col) {
  const top = baseY - h, r = w * 0.44;
  C.beginPath();
  C.moveTo(x - w / 2, baseY);
  C.lineTo(x - w / 2, top + r);
  C.arc(x, top + r, w / 2, Math.PI, 0);
  C.lineTo(x + w / 2, baseY);
  C.closePath();
  const g = C.createLinearGradient(x - w / 2, top, x + w / 2, baseY);
  g.addColorStop(0, col[0]); g.addColorStop(0.55, col[1]); g.addColorStop(1, col[2]);
  C.fillStyle = g; C.fill();
  C.save(); C.clip();
  ell(x - w * 0.2, top + r * 0.8, w * 0.16, h * 0.55, 'rgba(255,255,255,0.32)');
  C.strokeStyle = 'rgba(120,60,90,0.12)'; C.lineWidth = 2;
  for (let i = -1; i <= 1; i++) { C.beginPath(); C.moveTo(x + i * w * 0.25, top + r * 0.4); C.lineTo(x + i * w * 0.25, baseY); C.stroke(); }
  C.fillStyle = 'rgba(170,80,110,0.2)';
  C.beginPath(); C.arc(x + w * 0.13, top + r + h * 0.28, 3.6, 0, TAU); C.arc(x - w * 0.14, top + r + h * 0.55, 3, 0, TAU); C.fill();
  C.restore();
}
function drawPuffCloud(x, y, s, color) {
  C.fillStyle = color || 'rgba(255,255,255,0.9)';
  C.beginPath();
  C.arc(x - s * 0.9, y + s * 0.15, s * 0.55, 0, TAU);
  C.arc(x - s * 0.3, y - s * 0.15, s * 0.7, 0, TAU);
  C.arc(x + s * 0.35, y - s * 0.2, s * 0.75, 0, TAU);
  C.arc(x + s * 0.95, y + s * 0.12, s * 0.55, 0, TAU);
  C.arc(x, y + s * 0.3, s * 0.7, 0, TAU);
  C.fill();
}

function drawBackground(theme, vw, vh) {
  const t = G.animT;
  const g = C.createLinearGradient(0, 0, 0, vh);
  if (theme === 'meadow') { g.addColorStop(0, '#57c3ff'); g.addColorStop(0.42, '#a3e2ff'); g.addColorStop(0.74, '#e6fbff'); g.addColorStop(1, '#fff7e8'); }
  else if (theme === 'cloud') { g.addColorStop(0, '#69c7ff'); g.addColorStop(0.45, '#bdeeff'); g.addColorStop(0.8, '#effcff'); g.addColorStop(1, '#ffffff'); }
  else if (theme === 'sunset') { g.addColorStop(0, '#ff8458'); g.addColorStop(0.36, '#ffb26c'); g.addColorStop(0.66, '#ffd79c'); g.addColorStop(1, '#ffe9c9'); }
  else { g.addColorStop(0, '#101236'); g.addColorStop(0.4, '#2a236e'); g.addColorStop(0.75, '#583b94'); g.addColorStop(1, '#8a5cb0'); }
  C.fillStyle = g; C.fillRect(0, 0, vw, vh);
  if (theme === 'castle') drawNightSky(vw, vh, t);
  else if (theme === 'sunset') drawSunsetSky(vw, vh, t);
  else if (theme === 'cloud') drawCloudSky(vw, vh, t);
  else drawMeadowSky(vw, vh, t);
}

function drawMeadowSky(vw, vh, t) {
  const sx = vw * 0.8, sy = vh * 0.16;
  const gg = C.createRadialGradient(sx, sy, 8, sx, sy, Math.max(vw, vh) * 0.34);
  gg.addColorStop(0, 'rgba(255,252,220,0.95)'); gg.addColorStop(0.25, 'rgba(255,248,200,0.5)'); gg.addColorStop(1, 'rgba(255,248,200,0)');
  C.fillStyle = gg; C.fillRect(0, 0, vw, vh);
  let L = bgLayer(0.05);
  for (let k = Math.floor(L.x0 / 760) - 1; k <= Math.floor(L.x1 / 760) + 1; k++) {
    const x = k * 760 + 120, y = 70 + hash(k) * 90;
    C.strokeStyle = 'rgba(255,255,255,0.42)'; C.lineWidth = 22 + hash(k * 2) * 12; C.lineCap = 'round';
    C.beginPath(); C.moveTo(x, y + 50); C.bezierCurveTo(x + 160, y - 40, x + 380, y + 70, x + 560, y - 10); C.stroke();
    C.strokeStyle = 'rgba(255,255,255,0.3)'; C.lineWidth = 10;
    C.beginPath(); C.moveTo(x + 80, y + 72); C.bezierCurveTo(x + 240, y + 10, x + 420, y + 92, x + 620, y + 40); C.stroke();
    drawPuffCloud(x + 240 * hash(k * 1.7 + 1) + 100, y + 96, 70 + hash(k * 3) * 30, 'rgba(255,255,255,0.85)');
  }
  C.restore();
  L = bgLayer(0.16);
  const sea = C.createLinearGradient(0, 462, 0, 700);
  sea.addColorStop(0, '#7be0d6'); sea.addColorStop(0.4, '#4fc4cf'); sea.addColorStop(1, '#2b98bd');
  C.fillStyle = sea; C.fillRect(L.x0 - 200, 462, L.x1 - L.x0 + 400, 260);
  C.fillStyle = 'rgba(255,255,255,0.35)';
  for (let i = 0; i < 70; i++) {
    const wx = L.x0 + hash(i * 3.3) * Math.max(1, L.x1 - L.x0), wy = 478 + hash(i * 7.7) * 120;
    C.beginPath(); C.ellipse(wx, wy, 16 + hash(i) * 22, 2 + hash(i * 2) * 1.5, 0, 0, TAU); C.fill();
  }
  C.fillStyle = 'rgba(255,255,255,0.7)'; C.fillRect(L.x0 - 200, 460, L.x1 - L.x0 + 400, 5);
  C.restore();
  L = bgLayer(0.22);
  for (let k = Math.floor(L.x0 / 360) - 1; k <= Math.floor(L.x1 / 360) + 1; k++) {
    const cx = k * 360 + 120, rw = 200 + hash(k * 1.3) * 120, rh = 70 + hash(k * 2.1) * 70;
    const hg = C.createLinearGradient(0, 500 - rh, 0, 500);
    hg.addColorStop(0, '#b4f0b4'); hg.addColorStop(1, '#6ac57e');
    C.fillStyle = hg; C.beginPath(); C.ellipse(cx, 505, rw, rh, 0, Math.PI, TAU); C.fill();
    C.beginPath(); C.rect(cx - rw, 500, rw * 2, 14); C.fill();
  }
  C.restore();
  L = bgLayer(0.32);
  for (let k = Math.floor(L.x0 / 300) - 1; k <= Math.floor(L.x1 / 300) + 1; k++) {
    const cx = k * 300 + hash(k * 5.1) * 120, w = 56 + hash(k * 2.9) * 40, h = 100 + hash(k * 3.7) * 110;
    drawPillar(cx, 560, w, h, ['#ffd6de', '#ffb0c2', '#f18aa8', '#fff0f3']);
  }
  C.restore();
  L = bgLayer(0.52);
  for (let k = Math.floor(L.x0 / 470) - 1; k <= Math.floor(L.x1 / 470) + 1; k++) {
    const cx = k * 470 + 200 + hash(k * 4.3) * 150, w = 92 + hash(k * 1.9) * 56, h = 170 + hash(k * 6.1) * 150;
    drawPillar(cx, 640, w, h, ['#ffcdd8', '#ff9fb8', '#e87e9e', '#ffeef2']);
  }
  C.restore();
}

function drawCloudSky(vw, vh, t) {
  const sx = vw * 0.2, sy = vh * 0.14;
  const gg = C.createRadialGradient(sx, sy, 8, sx, sy, Math.max(vw, vh) * 0.3);
  gg.addColorStop(0, 'rgba(255,255,255,0.95)'); gg.addColorStop(0.3, 'rgba(255,250,220,0.4)'); gg.addColorStop(1, 'rgba(255,250,220,0)');
  C.fillStyle = gg; C.fillRect(0, 0, vw, vh);
  let L = bgLayer(0.06);
  for (let k = Math.floor(L.x0 / 640) - 1; k <= Math.floor(L.x1 / 640) + 1; k++) {
    const x = k * 640 + 100, y = 90 + hash(k * 1.1) * 110;
    drawPuffCloud(x, y, 46 + hash(k * 2.2) * 26, 'rgba(255,255,255,0.78)');
    C.strokeStyle = 'rgba(255,255,255,0.4)'; C.lineWidth = 12; C.lineCap = 'round';
    C.beginPath(); C.moveTo(x + 90, y + 66); C.bezierCurveTo(x + 190, y + 20, x + 320, y + 84, x + 430, y + 40); C.stroke();
  }
  C.restore();
  L = bgLayer(0.24);
  for (let k = Math.floor(L.x0 / 320) - 1; k <= Math.floor(L.x1 / 320) + 1; k++) {
    const cx = k * 320 + hash(k * 3.1) * 120, w = 56 + hash(k * 2.3) * 36, h = 130 + hash(k * 4.7) * 110;
    drawPillar(cx, 585, w, h, ['#f4fbff', '#cfeeff', '#a3d4f4', '#ffffff']);
  }
  C.restore();
  L = bgLayer(0.5);
  const cs = C.createLinearGradient(0, 520, 0, 700);
  cs.addColorStop(0, '#f4fcff'); cs.addColorStop(1, '#c2e6ff');
  C.fillStyle = cs; C.fillRect(L.x0 - 200, 560, L.x1 - L.x0 + 400, 200);
  for (let k = Math.floor(L.x0 / 110) - 1; k <= Math.floor(L.x1 / 110) + 1; k++) {
    const cx = k * 110 + hash(k * 2.7) * 50, cy = 548 + hash(k * 5.3) * 34, r = 44 + hash(k * 1.3) * 34;
    C.fillStyle = '#ffffff'; C.beginPath(); C.arc(cx, cy, r, 0, TAU); C.fill();
    C.fillStyle = 'rgba(180,220,250,0.55)'; C.beginPath(); C.arc(cx + r * 0.2, cy + r * 0.36, r * 0.72, 0, TAU); C.fill();
  }
  C.restore();
  C.save(); C.fillStyle = 'rgba(255,255,255,0.9)';
  for (let i = 0; i < 26; i++) {
    const wx = ((i * 263 + G.cam.x * 0.15) % (vw + 120) + vw + 120) % (vw + 120) - 60, wy = 36 + hash(i * 7.1) * vh * 0.55;
    C.globalAlpha = 0.35 + 0.45 * Math.sin(t * 2 + i);
    C.beginPath(); C.arc(wx, wy, 1.6 + hash(i) * 1.6, 0, TAU); C.fill();
  }
  C.restore();
}

function drawSunsetSky(vw, vh, t) {
  const sx = vw * 0.68, sy = vh * 0.42;
  const gg = C.createRadialGradient(sx, sy, 10, sx, sy, Math.max(vw, vh) * 0.42);
  gg.addColorStop(0, 'rgba(255,246,200,1)'); gg.addColorStop(0.18, 'rgba(255,230,150,0.85)'); gg.addColorStop(0.5, 'rgba(255,170,110,0.35)'); gg.addColorStop(1, 'rgba(255,150,100,0)');
  C.fillStyle = gg; C.fillRect(0, 0, vw, vh);
  C.fillStyle = '#fff6cf'; C.beginPath(); C.arc(sx, sy, vh * 0.1, 0, TAU); C.fill();
  let L = bgLayer(0.06);
  for (let k = Math.floor(L.x0 / 700) - 1; k <= Math.floor(L.x1 / 700) + 1; k++) {
    const x = k * 700 + 80, y = 90 + hash(k * 1.4) * 80;
    C.strokeStyle = 'rgba(255,190,140,0.55)'; C.lineWidth = 18; C.lineCap = 'round';
    C.beginPath(); C.moveTo(x, y + 40); C.bezierCurveTo(x + 160, y - 26, x + 360, y + 60, x + 560, y); C.stroke();
    C.strokeStyle = 'rgba(255,220,180,0.5)'; C.lineWidth = 10;
    C.beginPath(); C.moveTo(x + 70, y + 64); C.bezierCurveTo(x + 220, y + 8, x + 420, y + 84, x + 600, y + 36); C.stroke();
  }
  C.restore();
  L = bgLayer(0.2);
  for (let k = Math.floor(L.x0 / 620) - 1; k <= Math.floor(L.x1 / 620) + 1; k++) {
    const cx = k * 620 + 240, base = 520, peak = 320 + hash(k * 2.2) * 60, half = 200 + hash(k * 3.3) * 70;
    const mg = C.createLinearGradient(0, peak, 0, base);
    mg.addColorStop(0, '#a45a8e'); mg.addColorStop(1, '#6d3f78');
    C.fillStyle = mg;
    C.beginPath(); C.moveTo(cx - half, base); C.lineTo(cx - half * 0.22, peak + 12); C.quadraticCurveTo(cx, peak - 6, cx + half * 0.22, peak + 12); C.lineTo(cx + half, base); C.closePath(); C.fill();
    C.fillStyle = 'rgba(255,200,110,0.9)'; C.beginPath(); C.ellipse(cx, peak + 16, 26, 8, 0, 0, TAU); C.fill();
    C.fillStyle = 'rgba(255,150,90,0.35)';
    C.beginPath(); C.ellipse(cx + 20, peak - 28 - (t * 12 % 40), 30, 14, 0, 0, TAU); C.fill();
    C.beginPath(); C.ellipse(cx + 46, peak - 58 - (t * 9 % 50), 40, 18, 0, 0, TAU); C.fill();
  }
  C.restore();
  L = bgLayer(0.26);
  const sea = C.createLinearGradient(0, 480, 0, 700);
  sea.addColorStop(0, '#ffc48b'); sea.addColorStop(0.5, '#ff9f88'); sea.addColorStop(1, '#d9709a');
  C.fillStyle = sea; C.fillRect(L.x0 - 200, 486, L.x1 - L.x0 + 400, 240);
  C.fillStyle = 'rgba(255,245,200,0.55)';
  for (let i = 0; i < 50; i++) {
    const wx = L.x0 + hash(i * 4.1) * Math.max(1, L.x1 - L.x0), wy = 496 + hash(i * 8.3) * 130;
    C.beginPath(); C.ellipse(wx, wy, 18 + hash(i) * 26, 2.2, 0, 0, TAU); C.fill();
  }
  C.restore();
  L = bgLayer(0.46);
  for (let k = Math.floor(L.x0 / 430) - 1; k <= Math.floor(L.x1 / 430) + 1; k++) {
    const cx = k * 430 + 220 + hash(k * 3.9) * 130, w = 86 + hash(k * 1.7) * 50, h = 150 + hash(k * 5.7) * 140;
    drawPillar(cx, 640, w, h, ['#ffb6b0', '#e28296', '#b05a80', '#ffe0d8']);
  }
  C.restore();
}

function drawNightSky(vw, vh, t) {
  C.save();
  for (let i = 0; i < 70; i++) {
    const sx = ((hash(i * 3.7) * vw + G.cam.x * 0.04 * (0.5 + hash(i))) % vw + vw) % vw;
    const sy = hash(i * 9.1) * vh * 0.72;
    C.globalAlpha = 0.45 + 0.4 * Math.sin(t * 2.2 + i * 1.7);
    C.fillStyle = i % 7 === 0 ? '#ffe9a8' : '#ffffff';
    C.beginPath(); C.arc(sx, sy, 1 + hash(i * 1.9) * 1.8, 0, TAU); C.fill();
    if (i % 11 === 0) { starPath(sx, sy, 5, 2.1, 4, 0); C.fill(); }
  }
  C.restore();
  const mx = vw * 0.8, my = vh * 0.2, mr = Math.min(vw, vh) * 0.085;
  const glow = C.createRadialGradient(mx, my, mr * 0.5, mx, my, mr * 3.6);
  glow.addColorStop(0, 'rgba(255,246,200,0.5)'); glow.addColorStop(1, 'rgba(255,246,200,0)');
  C.fillStyle = glow; C.fillRect(mx - mr * 4, my - mr * 4, mr * 8, mr * 8);
  const mg = C.createRadialGradient(mx - mr * 0.3, my - mr * 0.3, mr * 0.2, mx, my, mr);
  mg.addColorStop(0, '#fffbe4'); mg.addColorStop(1, '#ffe9a0');
  C.fillStyle = mg; C.beginPath(); C.arc(mx, my, mr, 0, TAU); C.fill();
  C.fillStyle = 'rgba(230,190,110,0.45)';
  C.beginPath(); C.arc(mx - mr * 0.3, my - mr * 0.15, mr * 0.2, 0, TAU); C.arc(mx + mr * 0.25, my + mr * 0.3, mr * 0.14, 0, TAU); C.arc(mx + mr * 0.1, my - mr * 0.4, mr * 0.1, 0, TAU); C.fill();
  let L = bgLayer(0.22);
  for (let k = Math.floor(L.x0 / 760) - 1; k <= Math.floor(L.x1 / 760) + 1; k++) {
    const bx = k * 760 + 260, base = 545;
    C.fillStyle = '#251d5c'; C.fillRect(bx - 120, base - 110, 240, 110);
    const towers = [[-120, 60, 190], [-40, 50, 150], [40, 46, 250], [112, 56, 200]];
    for (const tw of towers) {
      const tx = bx + tw[0] + tw[1] / 2, th = tw[2], w2 = tw[1];
      C.fillStyle = '#2a2164'; C.fillRect(tx - w2 / 2, base - th, w2, th);
      C.beginPath(); C.moveTo(tx - w2 / 2 - 8, base - th); C.lineTo(tx, base - th - 46); C.lineTo(tx + w2 / 2 + 8, base - th); C.closePath(); C.fillStyle = '#3b2e86'; C.fill();
      C.fillStyle = 'rgba(255,214,110,' + (0.72 + 0.22 * Math.sin(t * 3 + k + tx)) + ')';
      for (let wy = base - th + 22; wy < base - 18; wy += 30) { C.beginPath(); C.ellipse(tx, wy, 5, 8, 0, 0, TAU); C.fill(); }
    }
    C.fillStyle = 'rgba(255,214,110,0.8)';
    for (let i = 0; i < 4; i++) { C.beginPath(); C.ellipse(bx - 84 + i * 56, base - 60, 6, 9, 0, 0, TAU); C.fill(); }
  }
  C.restore();
  L = bgLayer(0.42);
  for (let k = Math.floor(L.x0 / 130) - 1; k <= Math.floor(L.x1 / 130) + 1; k++) {
    const cx = k * 130 + hash(k * 2.9) * 60, cy = 545 + hash(k * 4.4) * 42, r = 46 + hash(k * 1.6) * 38;
    C.fillStyle = '#4b3787'; C.beginPath(); C.arc(cx, cy, r, 0, TAU); C.fill();
    C.fillStyle = 'rgba(120,92,190,0.5)'; C.beginPath(); C.arc(cx - r * 0.15, cy - r * 0.25, r * 0.62, 0, TAU); C.fill();
  }
  C.fillStyle = '#2b2160'; C.fillRect(L.x0 - 200, 585, L.x1 - L.x0 + 400, 150);
  C.restore();
}

/* ───────── tiles ───────── */
function drawTileShape(ch, px, py, theme, topOpen, leftOpen, rightOpen) {
  const P = TILE_PAL[theme] || TILE_PAL.meadow;
  const t = TS;
  const k = hash(px * 0.013 + py * 0.041);
  if (ch === '#') {
    const g = C.createLinearGradient(px, py, px, py + t);
    g.addColorStop(0, P.body[0]); g.addColorStop(1, P.body[1]);
    C.fillStyle = g; rr(px + 0.5, py + 0.5, t - 1, t - 1, 8); C.fill();
    C.strokeStyle = 'rgba(90,55,45,0.14)'; C.lineWidth = 2;
    C.beginPath(); C.arc(px + t / 2, py + t * 0.62, 7.5, 0.4, 4.4); C.stroke();
    C.fillStyle = 'rgba(255,255,255,0.25)'; rr(px + 3.5, py + (topOpen ? 11 : 4), 5, t - 16, 2.5); C.fill();
    C.fillStyle = 'rgba(70,35,35,0.15)'; rr(px + 5, py + t - 7, t - 10, 4, 2); C.fill();
    if (topOpen) {
      const gg = C.createLinearGradient(px, py, px, py + 18);
      gg.addColorStop(0, P.grass[0]); gg.addColorStop(0.55, P.grass[1]); gg.addColorStop(1, P.grass[2]);
      C.fillStyle = gg;
      C.beginPath();
      C.moveTo(px + 0.5, py + 17);
      C.lineTo(px + 0.5, py + 9); C.quadraticCurveTo(px + 0.5, py, px + 10, py);
      C.lineTo(px + t - 10, py); C.quadraticCurveTo(px + t - 0.5, py, px + t - 0.5, py + 9);
      C.lineTo(px + t - 0.5, py + 17);
      C.quadraticCurveTo(px + t - 7, py + 22, px + t - 14, py + 16);
      C.quadraticCurveTo(px + t / 2, py + 22, px + 14, py + 16);
      C.quadraticCurveTo(px + 8, py + 22, px + 0.5, py + 17);
      C.closePath(); C.fill();
      C.fillStyle = 'rgba(255,255,255,0.4)';
      C.beginPath(); C.ellipse(px + 11, py + 5.5, 6, 2.4, -0.2, 0, TAU); C.fill();
      C.fillStyle = P.grass[2];
      C.beginPath(); C.arc(px + t - 10, py + 8.5, 1.9, 0, TAU); C.arc(px + 19, py + 11, 1.5, 0, TAU); C.fill();
    }
  } else if (ch === 'R') {
    const g = C.createLinearGradient(px, py, px + t, py + t);
    g.addColorStop(0, P.rock[0]); g.addColorStop(0.55, P.rock[1]); g.addColorStop(1, P.rock[2]);
    C.fillStyle = g; rr(px + 0.5, py + 0.5, t - 1, t - 1, 8); C.fill();
    C.fillStyle = 'rgba(255,255,255,0.32)'; rr(px + 4, py + 4, 6, t - 10, 3); C.fill();
    C.strokeStyle = 'rgba(120,50,80,0.16)'; C.lineWidth = 2;
    C.beginPath(); C.moveTo(px + t * 0.42, py + 3); C.lineTo(px + t * 0.42, py + t - 3); C.moveTo(px + t * 0.68, py + 3); C.lineTo(px + t * 0.68, py + t - 3); C.stroke();
    C.fillStyle = 'rgba(120,50,80,0.2)'; C.beginPath(); C.arc(px + 26, py + 14 + k * 10, 2.6, 0, TAU); C.arc(px + 15, py + 27 - k * 8, 2, 0, TAU); C.fill();
    C.fillStyle = 'rgba(90,40,70,0.2)'; rr(px + 6, py + t - 6, t - 12, 3.5, 2); C.fill();
  } else if (ch === 'L') {
    const g = C.createLinearGradient(px, py, px, py + t);
    g.addColorStop(0, P.log[0]); g.addColorStop(1, P.log[1]);
    C.fillStyle = g; rr(px, py + 4, t, t - 8, 7); C.fill();
    C.strokeStyle = 'rgba(90,50,20,0.25)'; C.lineWidth = 1.6;
    C.beginPath(); C.moveTo(px + 4, py + 14); C.lineTo(px + t - 4, py + 13); C.moveTo(px + 4, py + 23); C.lineTo(px + t - 4, py + 24); C.moveTo(px + 6, py + 31); C.lineTo(px + t - 6, py + 31); C.stroke();
    C.fillStyle = 'rgba(255,255,255,0.28)'; rr(px + 5, py + 8, t - 10, 4, 2); C.fill();
    if (leftOpen) { C.fillStyle = P.log[0]; C.strokeStyle = '#8a5a2c'; C.lineWidth = 2; C.beginPath(); C.ellipse(px + 5, py + 20, 6, 15, 0, 0, TAU); C.fill(); C.stroke(); ell(px + 5, py + 20, 2.4, 8, 'rgba(120,70,30,0.4)'); }
    if (rightOpen) { C.fillStyle = P.log[0]; C.strokeStyle = '#8a5a2c'; C.lineWidth = 2; C.beginPath(); C.ellipse(px + t - 5, py + 20, 6, 15, 0, 0, TAU); C.fill(); C.stroke(); ell(px + t - 5, py + 20, 2.4, 8, 'rgba(120,70,30,0.4)'); }
    // rope railing
    C.strokeStyle = '#f2d9a8'; C.lineWidth = 2.4;
    C.beginPath(); C.moveTo(px, py + 4); C.quadraticCurveTo(px + t / 2, py + 0, px + t, py + 4); C.stroke();
    if (leftOpen || rightOpen) { C.fillStyle = '#a86a3a'; if (leftOpen) { rr(px + 1, py - 4, 5, 12, 2); C.fill(); } if (rightOpen) { rr(px + t - 6, py - 4, 5, 12, 2); C.fill(); } }
  } else if (ch === '=') {
    const g = C.createLinearGradient(px, py, px, py + t);
    g.addColorStop(0, P.plat[0]); g.addColorStop(0.55, P.plat[0]); g.addColorStop(1, P.plat[1]);
    C.fillStyle = g;
    rr(px, py + 3, t, t - 10, 14); C.fill();
    C.beginPath(); C.arc(px + 10, py + 11, 10.5, 0, TAU); C.arc(px + 21, py + 6, 11.5, 0, TAU); C.arc(px + 32, py + 11, 9.5, 0, TAU); C.fill();
    C.fillStyle = 'rgba(120,180,230,0.32)'; rr(px + 3, py + t - 12, t - 6, 6, 3); C.fill();
    C.fillStyle = 'rgba(255,255,255,0.9)'; C.beginPath(); C.arc(px + 13, py + 6, 2.4, 0, TAU); C.arc(px + 27, py + 4, 1.8, 0, TAU); C.fill();
  } else if (ch === 'B') {
    const g = C.createLinearGradient(px, py, px, py + t);
    g.addColorStop(0, P.block[0]); g.addColorStop(0.55, '#ffd24a'); g.addColorStop(1, P.block[1]);
    C.fillStyle = g; rr(px + 2, py + 2, t - 4, t - 4, 9); C.fill();
    C.strokeStyle = 'rgba(255,255,255,0.85)'; C.lineWidth = 2.4; rr(px + 5.5, py + 5.5, t - 11, t - 11, 6); C.stroke();
    C.strokeStyle = '#d98a10'; C.lineWidth = 2;
    rr(px + 2, py + 2, t - 4, t - 4, 9); C.stroke();
    starPath(px + t / 2, py + t / 2 + 1, 12.5, 5.6, 5, -Math.PI / 2); C.fillStyle = '#fffbe0'; C.fill(); C.strokeStyle = '#e08a00'; C.lineWidth = 1.6; C.lineJoin = 'round'; C.stroke();
    ell(px + 15, py + 14, 2.2, 2.2, 'rgba(255,255,255,0.85)');
  } else if (ch === 'C') {
    const g = C.createLinearGradient(px, py, px, py + t);
    g.addColorStop(0, P.crack[0]); g.addColorStop(1, P.crack[1]);
    C.fillStyle = g; rr(px + 1, py + 1, t - 2, t - 2, 8); C.fill();
    C.strokeStyle = 'rgba(255,255,255,0.6)'; C.lineWidth = 2; rr(px + 4.5, py + 4.5, t - 9, t - 9, 5); C.stroke();
    C.strokeStyle = P.crackLine; C.lineWidth = 2.4; C.lineJoin = 'round'; C.lineCap = 'round';
    const c1 = hash(px * 0.07 + py * 0.03) * 6;
    C.beginPath();
    C.moveTo(px + 7 + c1 * 0.4, py + 6); C.lineTo(px + 16, py + 13); C.lineTo(px + 11 + c1 * 0.5, py + 20); C.lineTo(px + 20, py + 26); C.lineTo(px + 17, py + t - 5);
    C.moveTo(px + 16, py + 13); C.lineTo(px + 24, py + 10);
    C.stroke();
    C.fillStyle = 'rgba(70,45,110,0.22)'; C.beginPath(); C.arc(px + 27, py + 26, 3, 0, TAU); C.arc(px + 13, py + 29, 2, 0, TAU); C.fill();
  }
}

function drawDecor(x0, x1, theme) {
  for (let ty = 0; ty < ROWS - 1; ty++) {
    for (let tx = x0; tx <= x1; tx++) {
      const ch = G.grid[ty][tx];
      if (ch !== '#' && ch !== 'R') continue;
      if (isSolidCh(tileAt(tx, ty - 1))) continue;
      if (ch === 'R' && hash(tx * 9.7 + ty) < 0.55) continue;
      const h = hash(tx * 3.17 + ty * 7.31);
      const px = tx * TS, py = ty * TS;
      const flowerCols = ['#ff8fb8', '#fff3a8', '#ffffff', '#c7a6ff'];
      if (h > 0.86) {
        // bush
        const bx = px + 20, by = py + 2;
        C.fillStyle = 'rgba(40,90,60,0.18)'; C.beginPath(); C.ellipse(bx, py + 5, 17, 5, 0, 0, TAU); C.fill();
        ell(bx - 9, by - 4, 9, 8, '#5cc96a'); ell(bx + 9, by - 4, 9, 8, '#5cc96a'); ell(bx, by - 9, 11, 10, '#74db7c');
        ell(bx - 3, by - 12, 5, 3.5, 'rgba(255,255,255,0.35)');
        const fc = flowerCols[Math.floor(hash(tx * 1.3) * 4)];
        ell(bx - 6, by - 8, 2.6, 2.6, fc); ell(bx + 7, by - 9, 2.6, 2.6, flowerCols[(Math.floor(hash(tx * 1.3) * 4) + 2) % 4]);
        ell(bx - 6, by - 8, 1.1, 1.1, '#fff2a0'); ell(bx + 7, by - 9, 1.1, 1.1, '#fff2a0');
      } else if (h > 0.79) {
        for (let i = 0; i < 3; i++) {
          const fx = px + 8 + i * 12 + hash(tx + i) * 4, fy = py - 3 - hash(tx * 2 + i) * 5;
          C.strokeStyle = '#4fae58'; C.lineWidth = 2; C.beginPath(); C.moveTo(fx, py + 2); C.lineTo(fx, fy); C.stroke();
          ell(fx, fy, 3.4, 3.4, flowerCols[(Math.floor(h * 100) + i) % 4]); ell(fx, fy, 1.4, 1.4, '#fff2a0');
        }
      } else if (h > 0.74) {
        C.strokeStyle = '#4fae58'; C.lineWidth = 2; C.lineCap = 'round';
        for (let i = 0; i < 3; i++) { const gx = px + 10 + i * 9; C.beginPath(); C.moveTo(gx, py + 3); C.quadraticCurveTo(gx + 2, py - 4, gx + (i - 1) * 3, py - 7); C.stroke(); }
      }
    }
  }
}

/* ───────── world objects ───────── */
function drawCheckpoints() {
  for (const cp of G.checkpoints) {
    const baseY = cp.y, top = baseY - 62;
    C.fillStyle = 'rgba(40,80,60,0.2)'; C.beginPath(); C.ellipse(cp.x, baseY, 13, 4, 0, 0, TAU); C.fill();
    C.fillStyle = '#b98a5a'; rr(cp.x - 3, top, 6, 62, 3); C.fill();
    C.fillStyle = '#fff'; C.beginPath(); C.arc(cp.x, top, 5, 0, TAU); C.fill(); C.fillStyle = '#ffb43c'; C.beginPath(); C.arc(cp.x, top, 3.4, 0, TAU); C.fill();
    const wave = cp.taken ? Math.sin(G.animT * 5 + cp.x) * 3 : 0;
    C.beginPath();
    if (cp.taken) {
      C.moveTo(cp.x + 3, top + 4); C.quadraticCurveTo(cp.x + 20, top + 8 + wave, cp.x + 32, top + 12); C.lineTo(cp.x + 3, top + 24);
      C.fillStyle = '#ff6fa8';
    } else {
      C.moveTo(cp.x + 3, top + 8); C.lineTo(cp.x + 26, top + 18); C.lineTo(cp.x + 3, top + 28);
      C.fillStyle = '#b7a6d6';
    }
    C.closePath(); C.fill(); C.strokeStyle = '#fff'; C.lineWidth = 2; C.stroke();
    if (cp.taken) {
      starPath(cp.x + 12, top + 15, 4.5, 2.1, 5, -Math.PI / 2); C.fillStyle = '#fff6c2'; C.fill();
      C.strokeStyle = 'rgba(255,220,120,' + (0.5 + 0.3 * Math.sin(G.animT * 4)) + ')'; C.lineWidth = 2; C.beginPath(); C.arc(cp.x, baseY - 2, 16, 0, TAU); C.stroke();
    }
  }
}
function drawGoal() {
  if (!G.goal) return;
  const gx = G.goal.x, baseY = G.goal.y, w = 48, h = 78;
  const glow = C.createRadialGradient(gx, baseY - h / 2, 8, gx, baseY - h / 2, 80);
  glow.addColorStop(0, 'rgba(255,240,160,0.55)'); glow.addColorStop(1, 'rgba(255,240,160,0)');
  C.fillStyle = glow; C.fillRect(gx - 85, baseY - h - 50, 170, 170);
  C.fillStyle = 'rgba(40,80,60,0.22)'; C.beginPath(); C.ellipse(gx, baseY, 30, 6, 0, 0, TAU); C.fill();
  // outer arch
  C.beginPath(); C.moveTo(gx - w / 2, baseY); C.lineTo(gx - w / 2, baseY - h + 24); C.quadraticCurveTo(gx - w / 2, baseY - h, gx, baseY - h); C.quadraticCurveTo(gx + w / 2, baseY - h, gx + w / 2, baseY - h + 24); C.lineTo(gx + w / 2, baseY); C.closePath();
  const og = C.createLinearGradient(0, baseY - h, 0, baseY);
  og.addColorStop(0, '#ffb7d4'); og.addColorStop(1, '#ff7ab0');
  C.fillStyle = og; C.fill(); C.strokeStyle = '#fff'; C.lineWidth = 3; C.stroke();
  // inner door
  const iw = w - 18, ih = h - 16;
  C.beginPath(); C.moveTo(gx - iw / 2, baseY - 5); C.lineTo(gx - iw / 2, baseY - 5 - ih + 18); C.quadraticCurveTo(gx - iw / 2, baseY - 5 - ih, gx, baseY - 5 - ih); C.quadraticCurveTo(gx + iw / 2, baseY - 5 - ih, gx + iw / 2, baseY - 5 - ih + 18); C.lineTo(gx + iw / 2, baseY - 5); C.closePath();
  const ig = C.createLinearGradient(0, baseY - h, 0, baseY);
  ig.addColorStop(0, '#fff7cf'); ig.addColorStop(1, '#ffd977');
  C.fillStyle = ig; C.fill(); C.strokeStyle = '#ffa63a'; C.lineWidth = 2; C.stroke();
  starPath(gx, baseY - h * 0.48, 11, 5, 5, -Math.PI / 2 + Math.sin(G.animT * 2) * 0.1); C.fillStyle = '#fff'; C.fill(); C.strokeStyle = '#ffb02e'; C.lineWidth = 1.8; C.stroke();
  // base step
  C.fillStyle = '#ffe1ec'; rr(gx - w / 2 - 5, baseY - 6, w + 10, 7, 3); C.fill();
  // floating arrow above
  const ay = baseY - h - 14 + Math.sin(G.animT * 4) * 4;
  C.fillStyle = '#fff'; C.strokeStyle = '#ff6fa8'; C.lineWidth = 2.5;
  C.beginPath(); C.moveTo(gx, ay + 10); C.lineTo(gx - 9, ay); C.lineTo(gx - 3.5, ay); C.lineTo(gx - 3.5, ay - 7); C.lineTo(gx + 3.5, ay - 7); C.lineTo(gx + 3.5, ay); C.lineTo(gx + 9, ay); C.closePath(); C.fill(); C.stroke();
}
function drawMovers() {
  for (const m of G.movers) {
    const x = m.x, y = m.y, w = m.w;
    const g = C.createLinearGradient(0, y, 0, y + 28);
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.6, '#e4f4ff'); g.addColorStop(1, '#a9d6f7');
    C.fillStyle = g;
    rr(x, y, w, 24, 12); C.fill();
    const n = Math.max(2, Math.round(w / 34));
    for (let i = 0; i < n; i++) {
      const cxx = x + (i + 0.5) * (w / n), r = 15 + Math.sin(G.animT * 3 + i + m.idx) * 1.2;
      C.beginPath(); C.arc(cxx, y + 13, r, 0, TAU); C.fill();
    }
    C.strokeStyle = 'rgba(255,255,255,0.95)'; C.lineWidth = 2.5; C.lineCap = 'round';
    C.beginPath(); C.moveTo(x + 14, y + 6); C.lineTo(x + w - 14, y + 6); C.stroke();
    ell(x + 18, y + 20, 3, 2, 'rgba(140,195,240,0.55)'); ell(x + w - 24, y + 22, 2.4, 1.6, 'rgba(140,195,240,0.55)');
  }
}
function drawPads() {
  for (const pad of G.pads) {
    const cx = pad.x + pad.w / 2, baseY = pad.y + pad.h;
    const sq = pad.squish || 0;
    const stemTop = pad.y + 10 + sq * 6;
    C.fillStyle = 'rgba(40,80,60,0.2)'; C.beginPath(); C.ellipse(cx, baseY, 20, 4, 0, 0, TAU); C.fill();
    C.fillStyle = '#fff0d4'; C.strokeStyle = '#e3be8e'; C.lineWidth = 2;
    rr(cx - 10, stemTop, 20, baseY - stemTop + 1, 6); C.fill(); C.stroke();
    const capH = 15 - sq * 5, capW = 23 + sq * 6;
    const g = C.createLinearGradient(0, stemTop - capH, 0, stemTop + 4);
    g.addColorStop(0, '#ffb3c9'); g.addColorStop(1, '#ff5f96');
    C.fillStyle = g;
    C.beginPath(); C.ellipse(cx, stemTop, capW, capH, 0, Math.PI, TAU); C.lineTo(cx + capW, stemTop + 3); C.quadraticCurveTo(cx, stemTop + 9, cx - capW, stemTop + 3); C.closePath(); C.fill();
    C.strokeStyle = '#fff'; C.lineWidth = 2.5; C.stroke();
    C.fillStyle = '#fff6fa'; C.beginPath(); C.arc(cx - 10, stemTop - 6, 3.1, 0, TAU); C.arc(cx + 6, stemTop - 9, 3.6, 0, TAU); C.arc(cx + 15, stemTop - 2, 2.3, 0, TAU); C.fill();
  }
}
function drawItems() {
  for (const it of G.items) {
    if (it.dead) continue;
    const bob = it.dyn ? 0 : Math.sin(G.animT * 3 + (it.bob || 0)) * 4;
    const x = it.x, y = it.y + bob;
    if (it.kind === 'star') drawStarShape(x, y, 12.5, 5.6, '#ffd94a', G.animT * 1.5 + (it.bob || 0), '#f0a81e');
    else if (it.kind === 'gear') {
      const gg = C.createRadialGradient(x, y, 4, x, y, 30);
      gg.addColorStop(0, 'rgba(255,230,120,0.6)'); gg.addColorStop(1, 'rgba(255,230,120,0)');
      C.fillStyle = gg; C.fillRect(x - 32, y - 32, 64, 64);
      drawGearShape(x, y, 16, G.animT * 1.1, '#ffd44d', '#b8740a');
      drawGearShape(x, y, 16, G.animT * 1.1, 'rgba(255,255,255,0.18)', '#b8740a');
    }
    else if (it.kind === 'fruit') drawCherry(x, y);
    else if (it.kind === 'ability') drawAbilityStar(x, y, it.ability, it.ttl && it.ttl < 2.5 && Math.floor(it.ttl * 8) % 2 === 0);
    else if (it.kind === 'bossStar') drawBossStar(x, y);
    else if (it.kind === 'block') drawBlockStar(x, y, G.animT * 5);
  }
}

/* ───────── characters ───────── */
function drawIceWing(side, t, br, bh) {
  C.save();
  C.scale(side, 1);
  const fl = Math.sin(t * 5) * 1.6;
  const g = C.createLinearGradient(br, -8, br + 24, 8);
  g.addColorStop(0, 'rgba(232,250,255,0.95)'); g.addColorStop(1, 'rgba(110,206,255,0.6)');
  for (const f of [[14, -11, 10, 5.4], [19, -2, 13, 5], [15, 7, 10, 4.6]]) {
    C.save();
    C.translate(br - 2, f[1] + fl * 0.4);
    C.rotate(-0.3 + f[0] * 0.03);
    C.beginPath(); C.moveTo(0, 0); C.quadraticCurveTo(f[0] * 0.7, -f[3], f[0] + 3, 0); C.quadraticCurveTo(f[0] * 0.6, f[3], 0, 0); C.closePath();
    C.fillStyle = g; C.fill(); C.strokeStyle = 'rgba(255,255,255,0.92)'; C.lineWidth = 1.2; C.stroke();
    C.restore();
  }
  C.restore();
}
function drawSwordProp(t, br, bh) {
  C.save();
  C.translate(br + 2, 6);
  C.rotate(-0.42 + Math.sin(t * 3) * 0.04);
  const g = C.createLinearGradient(0, -2, 4, -30);
  g.addColorStop(0, '#e8fff2'); g.addColorStop(0.5, '#ffffff'); g.addColorStop(1, '#a9e8cf');
  C.beginPath(); C.moveTo(-2.8, -1); C.lineTo(2.8, -1); C.lineTo(2.2, -26); C.lineTo(0, -31); C.lineTo(-2.2, -26); C.closePath();
  C.fillStyle = g; C.fill(); C.strokeStyle = '#2f9e6e'; C.lineWidth = 1.3; C.lineJoin = 'round'; C.stroke();
  C.strokeStyle = 'rgba(120,210,180,0.75)'; C.lineWidth = 1; C.beginPath(); C.moveTo(0, -4); C.lineTo(0, -24); C.stroke();
  C.fillStyle = '#ffd44d'; C.strokeStyle = '#c98c10'; C.lineWidth = 1.1;
  rr(-6.5, -2.5, 13, 4, 2); C.fill(); C.stroke();
  C.fillStyle = '#8a5a34'; rr(-2.2, 1.5, 4.4, 7, 1.8); C.fill();
  ell(0, 9.2, 2.6, 2.6, '#ffd44d', '#c98c10', 1);
  const sp = 0.5 + 0.5 * Math.sin(t * 7);
  C.globalAlpha = 0.45 + 0.55 * sp;
  drawStarShape(1.5, -29, 3.6, 1.6, '#fffbe0', t * 2, null);
  C.restore();
}
function drawAcornCap(t, br, bh) {
  const capY = -bh * 0.36, capTop = -bh - 13;
  // dome
  const g = C.createLinearGradient(0, capTop, 0, capY);
  g.addColorStop(0, '#c07a44'); g.addColorStop(0.55, '#9c5c2c'); g.addColorStop(1, '#7a4520');
  C.beginPath(); C.moveTo(-br - 6, capY); C.quadraticCurveTo(-br - 4, capTop, 0, capTop); C.quadraticCurveTo(br + 4, capTop, br + 6, capY); C.quadraticCurveTo(0, capY + 6.5, -br - 6, capY); C.closePath();
  C.fillStyle = g; C.fill();
  // checker pattern clipped inside the cap
  C.save(); C.clip();
  const cs = 4.8;
  for (let row = 0; row < 12; row++) {
    for (let col = -8; col <= 8; col++) {
      if (((row + col) & 1) === 0) continue;
      C.fillStyle = 'rgba(255,220,166,0.48)';
      C.fillRect(col * cs + (row & 1 ? cs / 2 : 0), capTop - 2 + row * cs, cs, cs);
    }
  }
  C.restore();
  C.beginPath(); C.moveTo(-br - 6, capY); C.quadraticCurveTo(-br - 4, capTop, 0, capTop); C.quadraticCurveTo(br + 4, capTop, br + 6, capY); C.quadraticCurveTo(0, capY + 6.5, -br - 6, capY); C.closePath();
  C.strokeStyle = '#6a3c18'; C.lineWidth = 1.7; C.lineJoin = 'round'; C.stroke();
  ell(-br * 0.35, capTop + 4.5, br * 0.34, 2.2, 'rgba(255,232,196,0.4)');
  // stem (꼭지)
  C.strokeStyle = '#6a3c18'; C.lineWidth = 3; C.lineCap = 'round';
  C.beginPath(); C.moveTo(0, capTop + 0.5); C.quadraticCurveTo(1.2, capTop - 4.5, 4.2, capTop - 5); C.stroke();
  // leaf accent
  C.fillStyle = '#74d070'; C.strokeStyle = '#3f8f44'; C.lineWidth = 1.1;
  C.beginPath(); C.moveTo(-br + 1, capTop + 5); C.quadraticCurveTo(-br - 12, capTop - 1, -br - 11, capTop + 8); C.quadraticCurveTo(-br - 6, capTop + 11, -br + 1, capTop + 5); C.closePath(); C.fill(); C.stroke();
  C.strokeStyle = 'rgba(255,255,255,0.6)'; C.lineWidth = 0.9; C.beginPath(); C.moveTo(-br - 1, capTop + 5.6); C.lineTo(-br - 8, capTop + 5); C.stroke();
}
function drawMushroomCap(t, br, bh) {
  const capY = -bh * 0.34, capTop = -bh - 16;
  const g = C.createLinearGradient(0, capTop, 0, capY);
  g.addColorStop(0, '#ff7f98'); g.addColorStop(0.6, '#f24a6a'); g.addColorStop(1, '#d92f55');
  C.beginPath(); C.moveTo(-br - 8, capY); C.quadraticCurveTo(-br - 6, capTop, 0, capTop); C.quadraticCurveTo(br + 6, capTop, br + 8, capY); C.quadraticCurveTo(0, capY + 7, -br - 8, capY); C.closePath();
  C.fillStyle = g; C.fill(); C.strokeStyle = '#b92446'; C.lineWidth = 1.7; C.lineJoin = 'round'; C.stroke();
  ell(-br * 0.55, capTop + 6.5, 3.4, 2.7, '#fff4f8'); ell(br * 0.16, capTop + 3.6, 3.9, 3, '#fff4f8'); ell(br * 0.66, capTop + 8, 2.6, 2.1, '#fff4f8'); ell(-br * 0.06, capY - 2.5, 2.4, 1.9, '#fff4f8');
  ell(-br * 0.4, capTop + 3, br * 0.3, 1.8, 'rgba(255,255,255,0.32)');
  // yellow/red ribbon bow on the side
  const bx = br + 3, by = capY + 1;
  C.fillStyle = '#ffd94a'; C.strokeStyle = '#d99816'; C.lineWidth = 1.1;
  C.beginPath(); C.moveTo(bx, by); C.lineTo(bx + 10, by - 6.5); C.lineTo(bx + 10, by + 4.5); C.closePath(); C.fill(); C.stroke();
  C.beginPath(); C.moveTo(bx, by); C.lineTo(bx - 9, by - 6.5); C.lineTo(bx - 9, by + 4.5); C.closePath(); C.fill(); C.stroke();
  ell(bx, by, 3.4, 3.4, '#ff5a78', '#c92a4c', 1.2);
}
function drawPopoAbilityHat(ability, t, br, bh) {
  if (!ability) return;
  if (ability === 'fire') {
    // red flame headband with knot tails
    C.strokeStyle = '#ff4b3a'; C.lineWidth = 4.6; C.lineCap = 'round';
    C.beginPath(); C.moveTo(-br + 2, -8); C.quadraticCurveTo(0, -15, br - 2, -8); C.stroke();
    C.fillStyle = '#ff4b3a';
    C.beginPath(); C.moveTo(-br + 3, -8); C.lineTo(-br - 6, -13); C.lineTo(-br - 4, -5); C.closePath(); C.fill();
    C.beginPath(); C.moveTo(-br + 3, -8); C.lineTo(-br - 7, -3); C.lineTo(-br - 1, -1); C.closePath(); C.fill();
    // roaring flame tuft
    const f = Math.sin(t * 12) * 1.8, f2 = Math.cos(t * 9) * 1.4;
    const gg = C.createRadialGradient(0, -bh - 6, 2, 0, -bh - 6, 22);
    gg.addColorStop(0, 'rgba(255,190,90,0.55)'); gg.addColorStop(1, 'rgba(255,150,60,0)');
    C.fillStyle = gg; C.fillRect(-24, -bh - 30, 48, 40);
    C.fillStyle = '#ff5a2e';
    C.beginPath(); C.moveTo(-8, -bh); C.quadraticCurveTo(-11, -bh - 10 + f, -4, -bh - 17 + f); C.quadraticCurveTo(-2, -bh - 10, 1, -bh - 16 - f2); C.quadraticCurveTo(4, -bh - 9, 5, -bh - 20 - f); C.quadraticCurveTo(10, -bh - 10, 8, -bh); C.closePath(); C.fill();
    C.fillStyle = '#ffb03c';
    C.beginPath(); C.moveTo(-4.5, -bh); C.quadraticCurveTo(-5.5, -bh - 8, -0.5, -bh - 12 + f * 0.5); C.quadraticCurveTo(3, -bh - 7, 5, -bh - 13 - f2 * 0.5); C.quadraticCurveTo(6.5, -bh - 6, 4.5, -bh); C.closePath(); C.fill();
    C.fillStyle = '#ffe06e';
    C.beginPath(); C.moveTo(-2, -bh); C.quadraticCurveTo(-2, -bh - 6, 1, -bh - 9 + f * 0.4); C.quadraticCurveTo(4, -bh - 5, 3, -bh); C.closePath(); C.fill();
    // flying embers
    for (const e of [[-11, -bh - 13 + f], [11, -bh - 10 - f2]]) ell(e[0], e[1], 1.6, 1.6, '#ffe06e');
  } else if (ability === 'sword') {
    // big green adventurer hat with a yellow feather
    C.fillStyle = '#3fae52';
    C.beginPath(); C.moveTo(-16, -6); C.quadraticCurveTo(-13, -21, -3, -27); C.quadraticCurveTo(9, -25, 15, -10); C.lineTo(16, -5); C.closePath(); C.fill();
    C.strokeStyle = '#237a40'; C.lineWidth = 1.6; C.stroke();
    C.fillStyle = '#62cc6c';
    C.beginPath(); C.moveTo(-12, -8); C.quadraticCurveTo(-9, -19, -2, -24); C.quadraticCurveTo(1, -17, 2, -8); C.closePath(); C.fill();
    C.fillStyle = '#2f9442'; rr(-18, -8.5, 36, 6, 3); C.fill();
    C.fillStyle = '#2a7a3a'; C.beginPath(); C.arc(-17, -5.5, 3, 0, TAU); C.fill();
    C.fillStyle = '#ffe06e'; C.strokeStyle = '#d99816'; C.lineWidth = 1;
    C.beginPath(); C.moveTo(9, -13); C.quadraticCurveTo(20, -23, 23, -14); C.quadraticCurveTo(19, -8, 10, -9); C.closePath(); C.fill(); C.stroke();
    ell(9.5, -11.5, 2.4, 2.4, '#ff8fb8');
  } else if (ability === 'ice') {
    // crystal crown
    C.fillStyle = '#ffd44d'; rr(-12, -15, 24, 5, 2.5); C.fill(); C.strokeStyle = '#d99816'; C.lineWidth = 1.2; C.stroke();
    for (const c of [[-9, -21, 6.5], [0, -27, 8.5], [9, -21, 6.5]]) {
      C.beginPath(); C.moveTo(c[0], c[1] - c[2]); C.lineTo(c[0] + c[2] * 0.72, c[1]); C.lineTo(c[0], c[1] + c[2] * 0.75); C.lineTo(c[0] - c[2] * 0.72, c[1]); C.closePath();
      const g = C.createLinearGradient(c[0] - c[2], c[1] - c[2], c[0] + c[2], c[1] + c[2]);
      g.addColorStop(0, '#e8faff'); g.addColorStop(0.5, '#8fe2ff'); g.addColorStop(1, '#3fa9f0');
      C.fillStyle = g; C.fill(); C.strokeStyle = '#fff'; C.lineWidth = 1.4; C.stroke();
    }
    ell(-2.5, -26, 1.4, 2.6, 'rgba(255,255,255,0.8)');
    // extra snow sparkles above crown
    const sp = 0.5 + 0.5 * Math.sin(t * 6);
    C.globalAlpha = 0.5 + 0.5 * sp;
    drawStarShape(13, -24, 3, 1.4, '#ffffff', t * 2, null);
    drawStarShape(-13, -19, 2.4, 1.1, '#dff8ff', -t * 2, null);
    C.globalAlpha = 1;
  } else if (ability === 'acorn') {
    drawAcornCap(t, br, bh);
  } else if (ability === 'mushroom') {
    drawMushroomCap(t, br, bh);
  }
}

function drawPopoAt(cx, cy, sc, st) {
  const F = FORM_STYLE[st.ability] || FORM_STYLE.base;
  C.save();
  C.translate(cx, cy);
  C.scale(sc * (st.facing || 1) * (st.sx || 1), sc * (st.sy || 1));
  const mode = st.mode || 'idle';
  const t = st.t || 0;
  const bodyR = st.bodyR || 16, bodyH = st.bodyH || 15.5;
  const br = mode === 'puff' ? bodyR * 1.16 : (mode === 'full' ? bodyR * 1.1 : bodyR);
  const bh = mode === 'puff' ? bodyH * 1.13 : (mode === 'full' ? bodyH * 1.09 : bodyH);
  if (st.ability === 'ice') { drawIceWing(-1, t, br, bh); drawIceWing(1, t, br, bh); }
  // feet
  if (mode === 'puff') {
    ell(-8, bodyH + 1, 7, 5, F.foot, F.footS, 1.2); ell(8, bodyH + 1, 7, 5, F.foot, F.footS, 1.2);
  } else {
    const step = mode === 'walk' ? Math.sin(t * 14) * 4 : 0;
    ell(-10 + step, bodyH + 2, 8, 6, F.foot, F.footS, 1.2);
    ell(10 - step, bodyH + 2, 8, 6, F.foot, F.footS, 1.2);
  }
  // arms
  const armY = mode === 'puff' ? 5 : (mode === 'inhale' ? 1 : 7);
  ell(-bodyR + 1, armY, 5.5, 6.5, F.arm, F.armS, 1.2);
  ell(bodyR - 1, armY, 5.5, 6.5, F.arm, F.armS, 1.2);
  // body (full-form color gradient)
  const grd = C.createRadialGradient(-br * 0.35, -bh * 0.55, 2, 0, 0, br * 1.35);
  grd.addColorStop(0, F.b0); grd.addColorStop(0.45, F.b1); grd.addColorStop(1, F.b2);
  C.beginPath(); C.ellipse(0, 0, br, bh, 0, 0, TAU); C.fillStyle = grd; C.fill(); C.lineWidth = 1.4; C.strokeStyle = F.stroke; C.stroke();
  C.beginPath(); C.ellipse(0, bh * 0.55, br * 0.72, bh * 0.34, 0, 0, Math.PI); C.fillStyle = 'rgba(120,40,80,0.13)'; C.fill();
  ell(-br * 0.42, -bh * 0.62, br * 0.3, bh * 0.17, 'rgba(255,255,255,0.55)');
  // face
  const blink = st.blink ? 0.12 : 1;
  if (mode === 'full' || mode === 'puff') {
    C.strokeStyle = '#33265f'; C.lineWidth = 1.9; C.lineCap = 'round';
    C.beginPath(); C.moveTo(-11.5, -3.5); C.quadraticCurveTo(-8.2, -7, -4.8, -3.5); C.stroke();
    C.beginPath(); C.moveTo(4.8, -3.5); C.quadraticCurveTo(8.2, -7, 11.5, -3.5); C.stroke();
  } else if (mode === 'inhale') {
    C.strokeStyle = '#33265f'; C.lineWidth = 1.9; C.lineCap = 'round';
    C.beginPath(); C.moveTo(-12, -6); C.lineTo(-5, -3.2); C.stroke();
    C.beginPath(); C.moveTo(4, -4.5); C.lineTo(10, -6.5); C.stroke();
  } else {
    for (const ex of [-7.5, 7.5]) {
      C.save(); C.translate(ex, -3.5); C.scale(1, blink);
      ell(0, 0, 4.3, 6.3, '#2c2358');
      ell(-1.4, -2.4, 1.8, 2.2, '#ffffff');
      ell(1.1, 2.2, 1.1, 1.4, '#8fd4ff');
      C.restore();
    }
  }
  ell(-11.5, 5.2, 3.4, 2.1, F.blush);
  ell(11.5, 5.2, 3.4, 2.1, F.blush);
  if (mode === 'inhale') {
    ell(9.5, 3.4, 7.8, 9.4, '#7c2146', '#5c1533', 1.2);
    ell(10.5, 7.2, 4.8, 4.4, '#ff7fa4');
    ell(9, -3.6, 6.4, 1.8, 'rgba(255,255,255,0.35)');
  } else if (mode === 'full') {
    ell(1.5, 4.4, 2.5, 2.1, '#7c2146');
    ell(10.5, 4.5, 7, 6.5, 'rgba(255,140,180,0.4)');
  } else if (mode === 'puff') {
    ell(0, 3.2, 2.2, 2.0, '#7c2146');
  } else {
    C.strokeStyle = '#7c2146'; C.lineWidth = 1.5; C.lineCap = 'round';
    C.beginPath(); C.moveTo(-2.6, 3.4); C.quadraticCurveTo(0, 6.2, 2.8, 3.2); C.stroke();
  }
  drawPopoAbilityHat(st.ability, G.animT, br, bh);
  if (st.ability === 'sword') drawSwordProp(G.animT, br, bh);
  C.restore();
}

function drawInhaleCone(p) {
  const fx = p.x + p.w / 2 + p.facing * 16, fy = p.y + p.h * 0.45;
  C.save(); C.translate(fx, fy); C.scale(p.facing, 1);
  const R = 215, HALF = 0.62;
  const g = C.createRadialGradient(0, 0, 10, 0, 0, R);
  g.addColorStop(0, 'rgba(255,255,255,0.52)'); g.addColorStop(0.55, 'rgba(220,245,255,0.32)'); g.addColorStop(1, 'rgba(220,245,255,0)');
  C.fillStyle = g;
  C.beginPath(); C.moveTo(0, 0); C.arc(0, 0, R, -HALF, HALF); C.closePath(); C.fill();
  C.strokeStyle = 'rgba(255,255,255,0.55)'; C.lineWidth = 3;
  for (let i = 1; i <= 3; i++) {
    const rr2 = R * (0.26 * i + 0.1);
    C.beginPath(); C.arc(0, 0, rr2, -HALF * (1 - i * 0.12), HALF * (1 - i * 0.12)); C.stroke();
  }
  C.strokeStyle = 'rgba(255,255,255,0.92)'; C.lineCap = 'round';
  for (let i = 0; i < 8; i++) {
    const ph = ((G.time * 2.3 + i / 8) % 1);
    const ang = Math.sin(i * 2.3 + G.time * 2.4) * HALF * 0.85;
    const r1 = R * (1 - ph), r2 = R * (1 - ph) - 52;
    if (r2 < 12) continue;
    C.globalAlpha = Math.sin(ph * Math.PI) * 0.95;
    C.lineWidth = 4.2;
    C.beginPath();
    C.moveTo(Math.cos(ang) * r1, Math.sin(ang) * r1);
    C.quadraticCurveTo(Math.cos(ang * 1.35) * ((r1 + r2) / 2), Math.sin(ang * 1.35) * ((r1 + r2) / 2) + 5, Math.cos(ang * 0.7) * r2, Math.sin(ang * 0.7) * r2);
    C.stroke();
  }
  C.restore();
}
function drawAbilityAura(p) {
  const ab = p.ability;
  const cols = ABILITY_COLORS[ab] || ['#fff', '#fff'];
  const style = FORM_STYLE[ab] || FORM_STYLE.base;
  C.save();
  if (ab === 'fire') {
    const gg = C.createRadialGradient(p.cx, p.cy, 6, p.cx, p.cy, 42);
    gg.addColorStop(0, 'rgba(255,140,70,0.30)'); gg.addColorStop(1, 'rgba(255,140,70,0)');
    C.fillStyle = gg; C.fillRect(p.cx - 44, p.cy - 44, 88, 88);
    for (let i = 0; i < 6; i++) {
      const a = G.time * 2.4 + i * TAU / 6;
      const ox = p.cx + Math.cos(a) * 28, oy = p.cy + Math.sin(a) * 11 - 6 - ((G.time * 26 + i * 9) % 12);
      C.globalAlpha = 0.45 + 0.45 * Math.sin(a * 2);
      ell(ox, oy, 2.4, 3.6, '#ffb04c'); ell(ox, oy + 1.2, 1.2, 1.7, '#fff0a0');
    }
  } else if (ab === 'ice') {
    for (let i = 0; i < 5; i++) {
      const a = G.time * 2.1 + i * TAU / 5;
      const ox = p.cx + Math.cos(a) * 29, oy = p.cy + Math.sin(a) * 11 - 4;
      C.save(); C.translate(ox, oy); C.rotate(G.time * 2 + i);
      C.globalAlpha = 0.5 + 0.4 * Math.sin(a * 2);
      C.strokeStyle = i % 2 ? '#ffffff' : cols[0]; C.lineWidth = 1.8; C.lineCap = 'round';
      for (let k = 0; k < 3; k++) { C.rotate(Math.PI / 3); C.beginPath(); C.moveTo(0, -4.5); C.lineTo(0, 4.5); C.stroke(); }
      C.restore();
    }
  } else if (ab === 'acorn') {
    for (let i = 0; i < 5; i++) {
      const a = G.time * 2.5 + i * TAU / 5;
      const ox = p.cx + Math.cos(a) * 28, oy = p.cy + Math.sin(a) * 10 - 4;
      C.globalAlpha = 0.5 + 0.4 * Math.sin(a);
      drawStarShape(ox, oy, 4.8, 2.2, i % 2 ? cols[0] : cols[1], G.time * 3 + i, 'rgba(147,82,34,0.65)');
    }
  } else if (ab === 'mushroom') {
    for (let i = 0; i < 8; i++) {
      const a = G.time * 2.0 + i * TAU / 8;
      const rr2 = 27 + Math.sin(G.time * 4 + i) * 4;
      const ox = p.cx + Math.cos(a) * rr2, oy = p.cy + Math.sin(a) * rr2 * 0.42 - 4;
      C.globalAlpha = 0.5 + 0.45 * Math.sin(a * 2);
      ell(ox, oy, 2.6, 2.6, i % 2 ? '#ffe36e' : '#ffb0d0');
    }
  } else {
    for (let i = 0; i < 4; i++) {
      const a = G.time * 2.6 + i * TAU / 4;
      const ox = p.cx + Math.cos(a) * 27, oy = p.cy + Math.sin(a) * 9 - 3;
      C.globalAlpha = 0.45 + 0.4 * Math.sin(a);
      drawStarShape(ox, oy, 4.6, 2.1, cols[i % 2], G.time * 3 + i, null);
    }
  }
  C.restore();
}
// aura circling Popo while an enemy/ability star is held in the mouth (transform ready)
function drawMouthAura(p) {
  const m = p.mouth;
  const cols = (m && m.ability && ABILITY_COLORS[m.ability]) || ['#ffe36e', '#fff6c2'];
  C.save();
  const R = 31 + Math.sin(G.time * 8) * 2;
  for (let i = 0; i < 6; i++) {
    const a = G.time * 4 + i * TAU / 6;
    const ox = p.cx + Math.cos(a) * R, oy = p.cy + Math.sin(a) * R * 0.55;
    C.globalAlpha = 0.55 + 0.35 * Math.sin(a * 2);
    drawStarShape(ox, oy, 4.2, 2.0, cols[i % 2], G.time * 4 + i, null);
  }
  C.globalAlpha = 0.32 + 0.25 * Math.sin(G.time * 7);
  C.strokeStyle = cols[0]; C.lineWidth = 2.4;
  C.beginPath(); C.ellipse(p.cx, p.cy, R + 8, (R + 8) * 0.62, 0, 0, TAU); C.stroke();
  C.restore();
}
function drawMouthBubble(p) {
  if (!p.mouth) return;
  const txt = mouthHintText(p.mouth);
  const cols = (p.mouth.ability && ABILITY_COLORS[p.mouth.ability]) || ['#e89a12', '#fff0b0'];
  const bx = p.cx, by = p.y - 30 + Math.sin(G.time * 6) * 2.4;
  C.save();
  C.font = '900 13px "Noto Sans KR", "Noto Sans CJK KR", sans-serif';
  const tw = C.measureText(txt).width;
  const w = Math.max(58, tw + 18), h = 23;
  // tail
  C.fillStyle = '#ffffff'; C.strokeStyle = cols[0]; C.lineWidth = 2.4; C.lineJoin = 'round';
  C.beginPath(); C.moveTo(bx - 6, by - 3); C.lineTo(bx, by + 7); C.lineTo(bx + 6, by - 3); C.closePath(); C.fill(); C.stroke();
  // pill
  const g = C.createLinearGradient(0, by - h, 0, by);
  g.addColorStop(0, '#ffffff'); g.addColorStop(1, cols[1]);
  rr(bx - w / 2, by - h, w, h, 11.5); C.fillStyle = g; C.fill(); C.strokeStyle = cols[0]; C.lineWidth = 2.4; C.stroke();
  // hide the seam between tail and pill
  C.fillStyle = cols[1]; C.fillRect(bx - 5, by - 4.5, 10, 4);
  C.fillStyle = '#5a2a52'; C.textAlign = 'center'; C.textBaseline = 'middle';
  C.fillText(txt, bx, by - h / 2 + 0.5);
  C.restore();
}
function drawActEffect(p) {
  if (!p.act) return;
  const k = 1 - p.act.t / p.act.max;
  if (p.act.type === 'fire' || p.act.type === 'ice') {
    const fire = p.act.type === 'fire';
    const R = fire ? 162 : 156, HALF = fire ? 0.52 : 0.5;
    C.save(); C.translate(p.x + p.w / 2 + p.facing * 12, p.y + p.h * 0.46); C.scale(p.facing, 1);
    const cols = fire ? ['rgba(255,84,44,0.72)', 'rgba(255,140,40,0.82)', 'rgba(255,200,70,0.9)', 'rgba(255,244,170,0.97)'] : ['rgba(120,200,255,0.55)', 'rgba(180,236,255,0.75)', 'rgba(255,255,255,0.92)'];
    const layers = fire ? 4 : 3;
    for (let layer = 0; layer < layers; layer++) {
      const reach = R * (0.5 + 0.5 * Math.min(1, k * 1.7)) * (1 - layer * 0.19);
      const hh = HALF * (1 - layer * 0.13);
      C.beginPath(); C.moveTo(0, 0);
      const segs = 10;
      for (let i = 0; i <= segs; i++) {
        const a = -hh + (2 * hh) * (i / segs);
        const wob = 1 + Math.sin(G.time * 28 + i * 1.8 + layer * 2) * 0.11;
        C.lineTo(Math.cos(a) * reach * wob, Math.sin(a) * reach * wob);
      }
      C.closePath(); C.fillStyle = cols[layer]; C.fill();
    }
    if (fire) {
      for (let i = 0; i < 7; i++) {
        const a = -HALF + (i / 6) * 2 * HALF;
        const rr2 = R * (0.35 + 0.6 * k) * (0.8 + 0.2 * Math.sin(G.time * 30 + i * 2));
        drawStarShape(Math.cos(a) * rr2, Math.sin(a) * rr2, 5, 2.2, '#fff6c2', G.time * 8 + i, '#ffb03c');
      }
    } else {
      for (let i = 0; i < 6; i++) {
        const a = -HALF + (i / 5) * 2 * HALF;
        const rr2 = R * (0.35 + 0.6 * k);
        drawStarShape(Math.cos(a) * rr2, Math.sin(a) * rr2, 4.6, 2, '#ffffff', G.time * 6 + i, '#8fdcff');
      }
    }
    C.restore();
  } else if (p.act.type === 'sword') {
    C.save(); C.translate(p.x + p.w / 2, p.y + p.h * 0.46); C.scale(p.facing, 1);
    const rad = 34 + k * 64;
    C.lineCap = 'round';
    C.strokeStyle = 'rgba(255,255,255,' + Math.max(0, 0.95 - k * 0.6) + ')'; C.lineWidth = Math.max(3, 13 - k * 7);
    C.beginPath(); C.arc(-6, 0, rad, -1.15, 1.15); C.stroke();
    C.strokeStyle = 'rgba(109,224,168,' + Math.max(0, 0.95 - k * 0.55) + ')'; C.lineWidth = Math.max(2.5, 9 - k * 5);
    C.beginPath(); C.arc(-6, 0, rad, -0.92, 0.92); C.stroke();
    // star trail along the swing arc
    for (let i = 0; i < 5; i++) {
      const a = -0.85 + (i / 4) * 1.7;
      const sr = rad - 4;
      C.globalAlpha = Math.max(0, 1 - k) * (0.6 + 0.4 * Math.sin(G.time * 20 + i));
      drawStarShape(-6 + Math.cos(a) * sr, Math.sin(a) * sr, 5.2 - i * 0.4, 2.3 - i * 0.2, i % 2 ? '#fff6c2' : '#d6ffe4', G.time * 7 + i, null);
    }
    C.restore();
  } else if (p.act.type === 'spore') {
    C.save();
    const R = 34 + k * 112;
    C.globalAlpha = Math.max(0, 1 - k * 0.85);
    C.strokeStyle = '#ff94be'; C.lineWidth = 5; C.lineCap = 'round';
    C.beginPath(); C.ellipse(p.cx, p.cy, R, R * 0.72, 0, 0, TAU); C.stroke();
    C.strokeStyle = '#ffe36e'; C.lineWidth = 3;
    C.beginPath(); C.ellipse(p.cx, p.cy, R * 0.74, R * 0.74 * 0.72, 0, 0, TAU); C.stroke();
    for (let i = 0; i < 10; i++) {
      const a = i * TAU / 10 + G.time * 1.5;
      drawStarShape(p.cx + Math.cos(a) * R, p.cy + Math.sin(a) * R * 0.72, 5.4, 2.4, i % 2 ? '#ffe36e' : '#ff94be', G.time * 6 + i, '#ffffff');
    }
    C.restore();
  } else if (p.act.type === 'roll') {
    C.save();
    const dir = p.rollDir || p.facing;
    C.globalAlpha = 0.85;
    C.strokeStyle = 'rgba(255,226,176,0.9)'; C.lineWidth = 4; C.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const rr2 = 22 + i * 7 + k * 10;
      C.beginPath(); C.arc(p.cx, p.cy, rr2, dir > 0 ? -0.9 : Math.PI - 0.9, dir > 0 ? 0.9 : Math.PI + 0.9); C.stroke();
    }
    C.fillStyle = 'rgba(226,163,103,0.35)';
    for (let i = 0; i < 5; i++) {
      const a = k * 26 + i * 1.3;
      ell(p.cx - dir * (18 + ((a * 14) % 46)), p.cy + rand(-12, 12), 4 + (i % 3), 4 + (i % 3), 'rgba(255,232,200,0.55)');
    }
    C.restore();
  }
}
function drawPlayer() {
  const p = G.player;
  if (!p) return;
  const visible = !(p.invuln > 0 && Math.floor(G.time * 18) % 2 === 0);
  // ground shadow
  C.fillStyle = 'rgba(40,40,90,0.16)';
  C.beginPath(); C.ellipse(p.cx, p.y + p.h + 2, 15, 4, 0, 0, TAU); C.fill();
  if (!visible) return;
  C.save();
  if (p.invuln > 0) C.globalAlpha = 0.55;
  if (p.ability) drawAbilityAura(p);
  if (p.mouth) drawMouthAura(p);
  if (p.inhaling) drawInhaleCone(p);
  drawActEffect(p);
  const blink = (G.animT % 3.4) < 0.12;
  if (p.roll > 0) {
    // spinning acorn ball with speed streaks
    const k = 1 - p.roll / p.rollMax;
    const spin = p.rollDir * k * Math.PI * 4;
    C.save();
    C.strokeStyle = 'rgba(255,226,176,0.85)'; C.lineWidth = 3; C.lineCap = 'round';
    for (let i = 0; i < 4; i++) {
      const yy = p.cy - 12 + i * 8;
      const off = ((G.time * 900 + i * 23) % 70);
      C.beginPath(); C.moveTo(p.cx - p.rollDir * (16 + off), yy); C.lineTo(p.cx - p.rollDir * (36 + off), yy); C.stroke();
    }
    C.restore();
    C.save();
    C.translate(p.cx, p.cy);
    C.rotate(spin);
    drawPopoAt(0, 0, 1.06, { facing: 1, sx: 1.06, sy: 0.92, mode: 'idle', ability: p.ability, t: p.walkT, blink: false });
    C.restore();
  } else {
    let mode = 'idle';
    if (p.puff) mode = 'puff';
    else if (p.inhaling) mode = 'inhale';
    else if (p.mouth) mode = 'full';
    else if (!p.onGround) mode = 'jump';
    else if (Math.abs(p.vx) > 30) mode = 'walk';
    let sy = 1 + clamp(-p.vy, -620, 520) * 0.000105 + p.squash * 0.14;
    sy = clamp(sy, 0.82, 1.22); const sx = 2 - sy;
    const bob = p.puff ? Math.sin(G.time * 7) * 1.6 : 0;
    drawPopoAt(p.cx, p.cy + bob, 1.04, { facing: p.facing, sx: sx, sy: sy, mode: mode, ability: p.ability, t: p.walkT, blink: blink });
  }
  if (p.mouth) drawMouthBubble(p);
  if (p.hurtT > 0) {
    C.globalAlpha = p.hurtT * 2;
    ell(p.cx, p.cy, 24, 24, 'rgba(255,90,110,0.35)');
  }
  C.restore();
}
// expanding color rings from the transformation moment
function drawRings() {
  for (const rg of G.rings) {
    const a = clamp(rg.t / rg.maxT, 0, 1);
    C.save();
    C.globalAlpha = a * 0.9;
    C.lineWidth = Math.max(1.5, (rg.lw || 6) * a);
    C.strokeStyle = rg.color;
    C.beginPath(); C.arc(rg.x, rg.y, rg.r, 0, TAU); C.stroke();
    if (rg.r > 14) {
      C.globalAlpha = a * 0.55; C.strokeStyle = rg.color2; C.lineWidth = Math.max(1, (rg.lw || 6) * 0.6 * a);
      C.beginPath(); C.arc(rg.x, rg.y, rg.r * 0.72, 0, TAU); C.stroke();
    }
    C.restore();
  }
}
// big cute form banner popping above Popo on transformation
function drawBanner() {
  const bn = G.banner, p = G.player;
  if (!bn || !p) return;
  const k = clamp(1 - bn.t / bn.max, 0, 1);
  const backOut = (x) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };
  const s = k < 0.18 ? 0.35 + 0.65 * backOut(k / 0.18) : 1;
  const fade = bn.t < bn.max * 0.22 ? bn.t / (bn.max * 0.22) : 1;
  const bx = p.cx, by = p.y - 62 - k * 16 + Math.sin(G.time * 8) * 2;
  C.save();
  C.globalAlpha = clamp(fade, 0, 1);
  C.translate(bx, by);
  C.scale(s, s);
  C.font = '900 24px "Noto Sans KR", "Noto Sans CJK KR", sans-serif';
  const tw = C.measureText(bn.text).width;
  const w = tw + 50, h = 42;
  C.fillStyle = 'rgba(60,30,90,0.28)'; rr(-w / 2, -h / 2 + 5, w, h, 21); C.fill();
  const g = C.createLinearGradient(0, -h / 2, 0, h / 2);
  g.addColorStop(0, '#ffffff'); g.addColorStop(0.34, bn.color2); g.addColorStop(1, bn.color);
  rr(-w / 2, -h / 2, w, h, 21); C.fillStyle = g; C.fill(); C.strokeStyle = '#fff'; C.lineWidth = 4; C.lineJoin = 'round'; C.stroke();
  C.strokeStyle = bn.color; C.lineWidth = 1.8; rr(-w / 2 + 3.5, -h / 2 + 3.5, w - 7, h - 7, 17.5); C.stroke();
  drawStarShape(-w / 2 + 16, 0, 8.5, 4, '#fff6c2', G.time * 2, '#d99816');
  drawStarShape(w / 2 - 16, 0, 8.5, 4, '#fff6c2', -G.time * 2, '#d99816');
  C.textAlign = 'center'; C.textBaseline = 'middle';
  C.lineWidth = 5; C.strokeStyle = 'rgba(90,40,80,0.8)'; C.lineJoin = 'round';
  C.strokeText(bn.text, 0, 1);
  C.fillStyle = '#ffffff'; C.fillText(bn.text, 0, 1);
  C.restore();
}

/* ───────── enemies ───────── */
function drawAcorn(flip, t) {
  C.scale(flip, 1);
  ell(-9, 13, 6, 4, '#c07a3a'); ell(9, 13, 6, 4, '#c07a3a');
  const g = C.createRadialGradient(-4, -1, 1, 0, 3, 15);
  g.addColorStop(0, '#ffe0a8'); g.addColorStop(1, '#e89a4e');
  ell(0, 3, 14, 12, g, '#b96a2c', 1.6);
  // cap
  C.beginPath(); C.moveTo(-16, -2); C.quadraticCurveTo(-15, -17, 0, -18); C.quadraticCurveTo(15, -17, 16, -2); C.quadraticCurveTo(0, 2, -16, -2); C.closePath();
  C.fillStyle = '#a85f34'; C.fill(); C.strokeStyle = '#7f4420'; C.lineWidth = 1.5; C.stroke();
  ell(-5, -11, 6, 2.4, 'rgba(255,220,180,0.4)');
  C.strokeStyle = '#7f4420'; C.lineWidth = 2.6; C.lineCap = 'round'; C.beginPath(); C.moveTo(0, -18); C.quadraticCurveTo(2, -22, 5, -22); C.stroke();
  ell(-5, 3.5, 2.2, 3, '#33265f'); ell(5, 3.5, 2.2, 3, '#33265f');
  ell(-5.6, 2.4, 0.9, 1.1, '#fff'); ell(4.4, 2.4, 0.9, 1.1, '#fff');
  ell(-9.5, 8, 2.6, 1.6, 'rgba(255,110,130,0.55)'); ell(9.5, 8, 2.6, 1.6, 'rgba(255,110,130,0.55)');
  C.strokeStyle = '#7c2146'; C.lineWidth = 1.3; C.beginPath(); C.moveTo(-2, 7.5); C.quadraticCurveTo(0, 9.5, 2, 7.5); C.stroke();
}
function drawMushroom(flip, t) {
  C.scale(flip, 1);
  ell(-8, 13, 6, 4, '#e8b88e'); ell(8, 13, 6, 4, '#e8b88e');
  const sg = C.createLinearGradient(0, 2, 0, 15);
  sg.addColorStop(0, '#fff8ea'); sg.addColorStop(1, '#f2dcb8');
  rr(-11, 1, 22, 14, 7); C.fillStyle = sg; C.fill(); C.strokeStyle = '#d9b184'; C.lineWidth = 1.5; C.stroke();
  // cap
  C.beginPath(); C.moveTo(-18, 1); C.quadraticCurveTo(-18, -17, 0, -17); C.quadraticCurveTo(18, -17, 18, 1); C.quadraticCurveTo(0, 7, -18, 1); C.closePath();
  const cg = C.createLinearGradient(0, -17, 0, 5);
  cg.addColorStop(0, '#ffa6c2'); cg.addColorStop(1, '#f2598c');
  C.fillStyle = cg; C.fill(); C.strokeStyle = '#d63c74'; C.lineWidth = 1.6; C.stroke();
  ell(-8, -7, 4, 3.2, '#fff2f8'); ell(6, -10, 3.4, 2.8, '#fff2f8'); ell(11, -3, 2.6, 2.2, '#fff2f8'); ell(0, -2, 2.2, 1.8, '#fff2f8');
  // ribbon bow (original touch)
  C.fillStyle = '#ffe06e';
  C.beginPath(); C.moveTo(-16, -14); C.lineTo(-27, -20); C.lineTo(-26, -9); C.closePath(); C.fill();
  C.beginPath(); C.moveTo(16, -14); C.lineTo(27, -20); C.lineTo(26, -9); C.closePath(); C.fill();
  ell(0, -14, 5, 4.6, '#ffd24a', '#d99a1a', 1.3);
  ell(-5, 6.5, 2.2, 3, '#33265f'); ell(5, 6.5, 2.2, 3, '#33265f');
  ell(-5.6, 5.4, 0.9, 1.1, '#fff'); ell(4.4, 5.4, 0.9, 1.1, '#fff');
  ell(-9.5, 10.5, 2.4, 1.5, 'rgba(255,110,130,0.5)'); ell(9.5, 10.5, 2.4, 1.5, 'rgba(255,110,130,0.5)');
}
function drawFireImp(flip, t) {
  C.scale(flip, 1);
  const f = Math.sin(t * 11) * 1.8;
  // flame crest
  C.fillStyle = '#ff5a2e';
  C.beginPath(); C.moveTo(-8, -8); C.quadraticCurveTo(-12, -20 + f, -3, -24 + f); C.quadraticCurveTo(-1, -17, 3, -22 - f); C.quadraticCurveTo(8, -15, 9, -8); C.closePath(); C.fill();
  C.fillStyle = '#ffd24a';
  C.beginPath(); C.moveTo(-3, -8); C.quadraticCurveTo(-4, -15, 1, -18 + f * 0.5); C.quadraticCurveTo(5, -13, 5, -8); C.closePath(); C.fill();
  ell(-10, 13, 6, 4, '#c4471f'); ell(10, 13, 6, 4, '#c4471f');
  const g = C.createRadialGradient(-4, 0, 1, 0, 4, 17);
  g.addColorStop(0, '#ffc66e'); g.addColorStop(0.6, '#ff8a3d'); g.addColorStop(1, '#f05a2e');
  ell(0, 4, 14, 13, g, '#c4471f', 1.6);
  ell(0, 8, 7.5, 6.5, '#ffe08a');
  ell(-5, 2, 2.3, 3.2, '#33265f'); ell(5, 2, 2.3, 3.2, '#33265f');
  ell(-5.6, 1, 0.9, 1.2, '#fff'); ell(4.4, 1, 0.9, 1.2, '#fff');
  C.strokeStyle = '#7c2146'; C.lineWidth = 1.4; C.lineCap = 'round';
  C.beginPath(); C.moveTo(-8, -3); C.lineTo(-3, -1.6); C.moveTo(8, -3); C.lineTo(3, -1.6); C.stroke();
  C.beginPath(); C.moveTo(-2.5, 8); C.quadraticCurveTo(0, 10.5, 2.5, 8); C.stroke();
  ell(-10, 7.5, 2.4, 1.5, 'rgba(255,70,60,0.5)'); ell(10, 7.5, 2.4, 1.5, 'rgba(255,70,60,0.5)');
}
function drawBladeBug(flip, t) {
  C.scale(flip, 1);
  ell(-9, 13, 6, 4, '#2f7f44'); ell(9, 13, 6, 4, '#2f7f44');
  // leaf blade on back
  C.save(); C.rotate(Math.sin(t * 4) * 0.06);
  C.beginPath(); C.moveTo(-16, -4); C.quadraticCurveTo(-6, -26, 20, -20); C.quadraticCurveTo(10, -2, -16, -4); C.closePath();
  const lg = C.createLinearGradient(-14, -18, 18, -8);
  lg.addColorStop(0, '#c2f28f'); lg.addColorStop(0.6, '#5fc975'); lg.addColorStop(1, '#2f9450');
  C.fillStyle = lg; C.fill(); C.strokeStyle = '#237a40'; C.lineWidth = 1.5; C.stroke();
  C.strokeStyle = 'rgba(255,255,255,0.6)'; C.lineWidth = 1.4; C.beginPath(); C.moveTo(-12, -6); C.quadraticCurveTo(-2, -16, 16, -18); C.stroke();
  C.restore();
  const g = C.createRadialGradient(-4, 0, 1, 0, 5, 15);
  g.addColorStop(0, '#c9f59a'); g.addColorStop(0.6, '#7fd96c'); g.addColorStop(1, '#3a9e50');
  ell(0, 5, 13.5, 10.5, g, '#237a40', 1.6);
  ell(0, 7.5, 7, 5, 'rgba(230,255,200,0.6)');
  // antennae
  C.strokeStyle = '#237a40'; C.lineWidth = 2; C.lineCap = 'round';
  C.beginPath(); C.moveTo(-5, -4); C.quadraticCurveTo(-9, -12, -12, -12); C.moveTo(5, -4); C.quadraticCurveTo(9, -12, 12, -12); C.stroke();
  ell(-12, -12, 2.2, 2.2, '#ffd24a'); ell(12, -12, 2.2, 2.2, '#ffd24a');
  ell(-5, 3.5, 2.4, 3.1, '#33265f'); ell(5, 3.5, 2.4, 3.1, '#33265f');
  ell(-5.7, 2.4, 0.9, 1.2, '#fff'); ell(4.3, 2.4, 0.9, 1.2, '#fff');
  C.strokeStyle = '#7c2146'; C.lineWidth = 1.3; C.beginPath(); C.moveTo(-2.4, 8.5); C.lineTo(2.4, 8.5); C.stroke();
  ell(-9.5, 7.5, 2.4, 1.5, 'rgba(255,110,150,0.5)'); ell(9.5, 7.5, 2.4, 1.5, 'rgba(255,110,150,0.5)');
}
function drawFrost(flip, t) {
  C.scale(flip, 1);
  // wing puffs
  ell(-17, 4, 6.5, 8, 'rgba(255,255,255,0.75)'); ell(17, 4, 6.5, 8, 'rgba(255,255,255,0.75)');
  const g = C.createRadialGradient(-4, -3, 1, 0, 2, 16);
  g.addColorStop(0, '#f2fdff'); g.addColorStop(0.55, '#b7ecff'); g.addColorStop(1, '#6cc4f2');
  ell(0, 2, 14, 13, g, '#4aa8e6', 1.6);
  ell(-4, -4, 5, 2.6, 'rgba(255,255,255,0.7)');
  // snow crystal
  C.save(); C.translate(0, -15); C.rotate(Math.sin(t * 2) * 0.15);
  C.strokeStyle = '#fff'; C.lineWidth = 2.2; C.lineCap = 'round';
  for (let i = 0; i < 3; i++) { C.rotate(Math.PI / 3); C.beginPath(); C.moveTo(0, -7); C.lineTo(0, 7); C.moveTo(0, -5); C.lineTo(-2.4, -7); C.moveTo(0, -5); C.lineTo(2.4, -7); C.stroke(); }
  C.restore();
  ell(-5, 2, 2.2, 2.9, '#2f4f86'); ell(5, 2, 2.2, 2.9, '#2f4f86');
  ell(-5.6, 1.1, 0.9, 1.1, '#fff'); ell(4.4, 1.1, 0.9, 1.1, '#fff');
  ell(-9.5, 6.5, 2.6, 1.6, 'rgba(120,170,255,0.55)'); ell(9.5, 6.5, 2.6, 1.6, 'rgba(120,170,255,0.55)');
  C.strokeStyle = '#3a5f96'; C.lineWidth = 1.3; C.beginPath(); C.moveTo(-2.4, 6.8); C.quadraticCurveTo(0, 9, 2.4, 6.8); C.stroke();
}
function drawEnemyType(type, flip, t) {
  if (type === 'acorn') drawAcorn(flip, t);
  else if (type === 'mushroom') drawMushroom(flip, t);
  else if (type === 'fire') drawFireImp(flip, t);
  else if (type === 'blade') drawBladeBug(flip, t);
  else drawFrost(flip, t);
}
function drawIceCube(e, cx, cy) {
  C.save(); C.translate(cx, cy);
  if (e.kicked) {
    C.strokeStyle = 'rgba(255,255,255,0.7)'; C.lineWidth = 2.5; C.lineCap = 'round';
    const d = e.vx >= 0 ? -1 : 1;
    for (let i = 0; i < 3; i++) { C.beginPath(); C.moveTo(d * (26 + i * 7), -10 + i * 10); C.lineTo(d * (40 + i * 7), -10 + i * 10); C.stroke(); }
  }
  const g = C.createLinearGradient(-19, -19, 19, 19);
  g.addColorStop(0, 'rgba(224,248,255,0.92)'); g.addColorStop(0.5, 'rgba(150,222,255,0.88)'); g.addColorStop(1, 'rgba(86,170,238,0.92)');
  rr(-19, -19, 38, 38, 9); C.fillStyle = g; C.fill(); C.strokeStyle = 'rgba(255,255,255,0.95)'; C.lineWidth = 3; C.stroke();
  rr(-14.5, -14.5, 29, 29, 6); C.strokeStyle = 'rgba(255,255,255,0.5)'; C.lineWidth = 1.6; C.stroke();
  // trapped silhouette
  C.save(); C.globalAlpha = 0.35; C.rotate(0); C.scale(0.72, 0.72); C.translate(0, 2);
  drawEnemyType(e.type, e.dir < 0 ? -1 : 1, e.anim);
  C.restore();
  // snowflake
  C.save(); C.globalAlpha = 0.85; C.strokeStyle = '#fff'; C.lineWidth = 2; C.lineCap = 'round';
  for (let i = 0; i < 3; i++) { C.rotate(Math.PI / 3); C.beginPath(); C.moveTo(0, -9); C.lineTo(0, 9); C.stroke(); }
  C.restore();
  C.fillStyle = 'rgba(255,255,255,0.75)'; C.beginPath(); C.moveTo(-15, -11); C.lineTo(-8, -16); C.lineTo(-10, -8); C.closePath(); C.fill();
  C.restore();
}
function drawEnemies() {
  for (const e of G.enemies) {
    if (!e.alive) continue;
    const cx = e.x + e.w / 2, cy = e.y + e.h / 2;
    if (e.frozen) { drawIceCube(e, cx, cy); continue; }
    if (!e.flyer) {
      C.fillStyle = 'rgba(40,40,90,0.16)';
      C.beginPath(); C.ellipse(cx, e.y + e.h + 2, e.w * 0.42, 4, 0, 0, TAU); C.fill();
    }
    C.save(); C.translate(cx, cy + (e.flyer ? 0 : Math.abs(Math.sin(e.anim * 9)) * 1.4));
    if (e.pullT > 0) { C.rotate(Math.sin(G.time * 30) * 0.18); }
    drawEnemyType(e.type, e.dir < 0 ? -1 : 1, e.anim);
    C.restore();
    if (e.pullT > 0) {
      C.strokeStyle = 'rgba(255,255,255,0.75)'; C.lineWidth = 2.4; C.lineCap = 'round';
      for (let i = 0; i < 3; i++) { C.beginPath(); C.moveTo(cx - 22 + i * 4, cy - 14 + i * 7); C.lineTo(cx - 30 + i * 4, cy - 12 + i * 7); C.stroke(); }
    }
  }
}

/* ───────── boss ───────── */
function drawBoss() {
  const b = G.boss;
  if (!b) return;
  if (b.state === 'dying' && b.scale <= 0.07) return;
  const groundY = 520;
  const hAbove = clamp(1 - (groundY - (b.y + b.h / 2)) / 420, 0.18, 1);
  C.fillStyle = 'rgba(30,18,80,0.25)';
  C.beginPath(); C.ellipse(b.x, groundY - 2, 72 * hAbove * b.scale, 14 * hAbove * b.scale, 0, 0, TAU); C.fill();
  C.save();
  C.translate(b.x, b.y);
  C.rotate(b.spin || 0);
  C.scale(b.scale, b.scale);
  if (b.state === 'jump' && b.sub === 'prep') C.translate(Math.sin(G.time * 62) * 2.2, 0);
  if (b.state === 'charge' && b.sub === 'prep') C.translate(Math.sin(G.time * 72) * 3.2, 0);
  const flash = b.flash > 0;
  const grad = C.createRadialGradient(-26, -34, 8, 0, 0, 104);
  if (flash) { grad.addColorStop(0, '#ffffff'); grad.addColorStop(0.6, '#ffffff'); grad.addColorStop(1, '#f2e6ff'); }
  else { grad.addColorStop(0, '#faf6ff'); grad.addColorStop(0.55, '#d1bff4'); grad.addColorStop(1, '#9d81d9'); }
  C.fillStyle = grad;
  const lumps = [[-58, 8, 33], [-38, -24, 35], [0, -38, 42], [38, -24, 35], [58, 8, 33], [30, 26, 33], [-30, 26, 33], [0, 12, 42]];
  for (const L of lumps) { C.beginPath(); C.arc(L[0], L[1], L[2], 0, TAU); C.fill(); }
  C.strokeStyle = 'rgba(110,80,170,0.4)'; C.lineWidth = 3.2;
  C.beginPath(); C.ellipse(0, 16, 74, 32, 0, 0.2, Math.PI - 0.2); C.stroke();
  ell(-44, -6, 16, 10, 'rgba(255,255,255,0.28)');
  // crown
  C.save(); C.translate(0, -56 + Math.sin(G.time * 3) * 1.5);
  const cg = C.createLinearGradient(0, -24, 0, 14);
  cg.addColorStop(0, '#fff3a8'); cg.addColorStop(0.5, '#ffcf3a'); cg.addColorStop(1, '#f29a14');
  C.beginPath(); C.moveTo(-30, 14); C.lineTo(-37, -13); C.lineTo(-16, 0); C.lineTo(0, -25); C.lineTo(16, 0); C.lineTo(37, -13); C.lineTo(30, 14); C.closePath();
  C.fillStyle = cg; C.fill(); C.strokeStyle = '#fff'; C.lineWidth = 2.6; C.lineJoin = 'round'; C.stroke();
  ell(-16, 3, 4, 4, '#ff6f9c'); ell(0, 5, 4.5, 4.5, '#6fc8ff'); ell(16, 3, 4, 4, '#8ef08f');
  ell(-37, -13, 5, 5, '#fff4b0'); ell(0, -25, 6, 6, '#fff4b0'); ell(37, -13, 5, 5, '#fff4b0');
  C.restore();
  // face
  const angry = (b.face === 'angry') || (b.state === 'dying');
  const dead = (b.state === 'dying');
  if (dead) {
    C.strokeStyle = '#3a2a70'; C.lineWidth = 5.5; C.lineCap = 'round';
    C.beginPath(); C.moveTo(-25, -8); C.lineTo(-10, 7); C.moveTo(-10, -8); C.lineTo(-25, 7); C.stroke();
    C.beginPath(); C.moveTo(10, -8); C.lineTo(25, 7); C.moveTo(25, -8); C.lineTo(10, 7); C.stroke();
  } else {
    ell(-20, -5, 9.5, 11.5, '#30245e'); ell(20, -5, 9.5, 11.5, '#30245e');
    ell(-23, -9.5, 3.5, 4.2, '#ffffff'); ell(17, -9.5, 3.5, 4.2, '#ffffff');
    ell(-17, 0, 2.2, 2.6, '#9fd8ff'); ell(23, 0, 2.2, 2.6, '#9fd8ff');
    if (angry) {
      C.strokeStyle = '#30245e'; C.lineWidth = 4.4; C.lineCap = 'round';
      C.beginPath(); C.moveTo(-34, -24); C.lineTo(-11, -16); C.stroke();
      C.beginPath(); C.moveTo(34, -24); C.lineTo(11, -16); C.stroke();
    }
    ell(-42, 11, 9, 6, 'rgba(255,110,165,0.55)'); ell(42, 11, 9, 6, 'rgba(255,110,165,0.55)');
  }
  if (angry) {
    C.fillStyle = '#5b2560'; C.beginPath(); C.ellipse(0, 20, 12, 6, 0, Math.PI, TAU); C.fill();
    ell(0, 16, 4.5, 2.6, '#ff8fa8');
  } else {
    C.strokeStyle = '#5b3a86'; C.lineWidth = 4.2; C.lineCap = 'round';
    C.beginPath(); C.moveTo(-11, 14); C.quadraticCurveTo(0, 24, 11, 14); C.stroke();
  }
  C.restore();
}
function drawBossGate() {
  const b = G.boss;
  if (!b || !b.active || b.done) return;
  const x = b.arena.x1, top = 120, bot = 520;
  C.save();
  const g = C.createLinearGradient(x - 14, 0, x + 14, 0);
  g.addColorStop(0, 'rgba(255,180,220,0)'); g.addColorStop(0.5, 'rgba(255,170,215,' + (0.5 + 0.2 * Math.sin(G.time * 5)) + ')'); g.addColorStop(1, 'rgba(255,180,220,0)');
  C.fillStyle = g; C.fillRect(x - 14, top, 28, bot - top);
  C.strokeStyle = 'rgba(255,255,255,0.85)'; C.lineWidth = 3;
  for (let i = 0; i < 6; i++) {
    const y = top + 30 + i * 62 + Math.sin(G.time * 3 + i) * 6;
    starPath(x, y, 10, 4.6, 5, G.time * 2 + i); C.stroke();
  }
  C.restore();
}
function drawHazards() {
  for (const h of G.hazards) {
    if (h.state === 'warn') {
      const k = h.t / h.warn;
      C.save(); C.globalAlpha = 0.35 + 0.5 * (0.5 + 0.5 * Math.sin(G.time * 26));
      C.strokeStyle = '#ffe36e'; C.lineWidth = 3;
      C.beginPath(); C.ellipse(h.x, 512, 20 * (0.5 + k * 0.5), 6 * (0.5 + k * 0.5), 0, 0, TAU); C.stroke();
      C.setLineDash([6, 8]); C.strokeStyle = 'rgba(255,235,150,0.55)'; C.lineWidth = 2.5;
      C.beginPath(); C.moveTo(h.x, 140); C.lineTo(h.x, 500); C.stroke();
      C.setLineDash([]);
      starPath(h.x, 506, 12, 5.4, 5, -Math.PI / 2); C.fillStyle = 'rgba(255,240,170,0.9)'; C.fill();
      C.restore();
    } else if (h.state === 'fall') {
      C.save();
      C.strokeStyle = 'rgba(255,240,170,0.6)'; C.lineWidth = 6; C.lineCap = 'round';
      C.beginPath(); C.moveTo(h.x, h.y - 34); C.lineTo(h.x, h.y - 10); C.stroke();
      drawStarShape(h.x, h.y, 15, 6.8, '#fff3a8', G.time * 10, '#ffb43c');
      C.restore();
    }
  }
}
function drawProjectiles() {
  for (const pr of G.projs) {
    if (pr.dead) continue;
    if (pr.kind === 'star') {
      C.save();
      const col = pr.big ? 'rgba(255,220,120,0.5)' : 'rgba(255,235,160,0.4)';
      C.strokeStyle = col; C.lineWidth = pr.big ? 16 : 12; C.lineCap = 'round';
      C.beginPath(); C.moveTo(pr.x - pr.vx * 0.055, pr.y - pr.vy * 0.055); C.lineTo(pr.x, pr.y); C.stroke();
      drawStarShape(pr.x, pr.y, pr.big ? 22 : 18, pr.big ? 10 : 8, '#ffe05a', G.time * 13, '#ffffff');
      C.restore();
    } else if (pr.kind === 'bubble') {
      ell(pr.x, pr.y, pr.r + 1.5, pr.r + 1.5, 'rgba(200,240,255,0.55)', '#ffffff', 2);
      ell(pr.x - 3, pr.y - 3, 2.6, 2.6, 'rgba(255,255,255,0.9)');
    } else if (pr.kind === 'spore') {
      C.save();
      const glow = C.createRadialGradient(pr.x, pr.y, 1, pr.x, pr.y, 17);
      glow.addColorStop(0, 'rgba(255,240,200,0.78)'); glow.addColorStop(1, 'rgba(255,180,210,0)');
      C.fillStyle = glow; C.fillRect(pr.x - 18, pr.y - 18, 36, 36);
      drawStarShape(pr.x, pr.y, 11, 5, pr.idx % 2 ? '#ffe06e' : '#ff94be', G.time * 10 + pr.idx, '#ffffff');
      ell(pr.x + Math.cos(pr.idx) * 9, pr.y + Math.sin(pr.idx * 1.7) * 9, 2.2, 2.2, pr.idx % 2 ? '#ff94be' : '#ffe06e');
      C.restore();
    } else if (pr.kind === 'slash') {
      C.save(); C.translate(pr.x, pr.y); C.scale(pr.facing, 1);
      const fade = clamp(pr.life / 0.3, 0, 1);
      C.globalAlpha = 0.4 + 0.6 * fade;
      C.lineCap = 'round';
      C.strokeStyle = 'rgba(255,255,255,0.92)'; C.lineWidth = 10;
      C.beginPath(); C.arc(-18, 0, 33, -1.25, 1.25); C.stroke();
      C.strokeStyle = 'rgba(109,224,168,0.95)'; C.lineWidth = 5.5;
      C.beginPath(); C.arc(-18, 0, 33, -1.0, 1.0); C.stroke();
      // star trail
      for (let i = 0; i < 3; i++) {
        const sa = -0.75 + i * 0.75;
        drawStarShape(-18 + Math.cos(sa) * 33, Math.sin(sa) * 33, 5.2 - i * 0.6, 2.3, i % 2 ? '#fff6c2' : '#e6ffe0', G.time * 9 + i, null);
      }
      drawStarShape(0, -2, 6, 2.8, '#fff6c2', G.time * 9, null);
      C.restore();
    }
  }
}
function drawParticles() {
  for (const p of G.parts) {
    const a = clamp(p.life / p.max, 0, 1);
    C.save(); C.globalAlpha = a;
    if (p.kind === 'star') { starPath(p.x, p.y, p.size, p.size * 0.46, 5, p.rot || 0); C.fillStyle = p.color; C.fill(); }
    else if (p.kind === 'rect') { C.translate(p.x, p.y); C.rotate(p.rot || 0); C.fillStyle = p.color; C.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.66); }
    else if (p.kind === 'shard') { C.translate(p.x, p.y); C.rotate(p.rot || 0); C.fillStyle = p.color; C.beginPath(); C.moveTo(0, -p.size); C.lineTo(p.size * 0.6, p.size); C.lineTo(-p.size * 0.6, p.size); C.closePath(); C.fill(); }
    else { C.beginPath(); C.arc(p.x, p.y, p.size * (0.5 + a * 0.6), 0, TAU); C.fillStyle = p.color; C.fill(); }
    C.restore();
  }
}
function drawTexts() {
  C.save();
  C.textAlign = 'center'; C.textBaseline = 'middle';
  for (const t of G.texts) {
    const a = clamp(t.life / t.max, 0, 1);
    C.globalAlpha = Math.min(1, a * 1.6);
    C.font = '900 ' + t.size + 'px ' + '"Noto Sans KR", "Noto Sans CJK KR", sans-serif';
    C.lineWidth = 4; C.strokeStyle = 'rgba(60,35,110,0.75)'; C.lineJoin = 'round';
    C.strokeText(t.text, t.x, t.y);
    C.fillStyle = t.color; C.fillText(t.text, t.x, t.y);
  }
  C.restore();
}

function drawWorld() {
  const theme = G.level.theme;
  const x0 = Math.max(0, Math.floor(G.cam.x / TS) - 1), x1 = Math.min(G.wTiles - 1, Math.ceil((G.cam.x + viewW) / TS) + 1);
  const y0 = Math.max(0, Math.floor(G.cam.y / TS) - 1), y1 = Math.min(ROWS - 1, Math.ceil((G.cam.y + viewH) / TS) + 1);
  // underground earth fill below columns that actually have solid ground (pits keep showing the sea / clouds)
  if (G.cam.y + viewH > ROWS * TS) {
    const ey = ROWS * TS, eh = VIEW_WORLD_H - ey + 60;
    const eg = C.createLinearGradient(0, ey, 0, ey + eh);
    if (theme === 'castle') { eg.addColorStop(0, '#493a82'); eg.addColorStop(1, '#241b50'); }
    else if (theme === 'sunset') { eg.addColorStop(0, '#9b5d59'); eg.addColorStop(1, '#5f3548'); }
    else if (theme === 'cloud') { eg.addColorStop(0, '#9fd0ee'); eg.addColorStop(1, '#5d9ed4'); }
    else { eg.addColorStop(0, '#b3835c'); eg.addColorStop(1, '#7c5440'); }
    C.fillStyle = eg;
    for (let tx = x0; tx <= x1; tx++) {
      if (!isSolidCh(G.grid[ROWS - 1][tx])) continue;
      C.fillRect(tx * TS - 0.5, ey - 1, TS + 1, eh);
    }
  }
  for (let ty = y0; ty <= y1; ty++) {
    for (let tx = x0; tx <= x1; tx++) {
      const ch = G.grid[ty][tx];
      if (ch === ' ' || ch === undefined) continue;
      drawTileShape(ch, tx * TS, ty * TS, theme, !isSolid(tx, ty - 1), !isSolid(tx - 1, ty), !isSolid(tx + 1, ty));
    }
  }
  drawDecor(x0, x1, theme);
  drawCheckpoints();
  drawGoal();
  drawMovers();
  drawPads();
  drawItems();
  drawEnemies();
  if (G.boss && G.boss.active) { drawBoss(); drawBossGate(); }
  drawHazards();
  drawProjectiles();
  drawParticles();
  drawPlayer();
  drawRings();
  drawTexts();
  drawBanner();
}

/* ═════════════════════ UI · SCREENS · LOOP ═════════════════════ */
let hudCache = {};
function resetHudCache() { hudCache = {}; }

function updateHud() {
  const p = G.player;
  if (!p) return;
  for (let i = 0; i < 3; i++) {
    const on = !!G.gears[i];
    if (gearSlots[i]._on !== on) { gearSlots[i]._on = on; gearSlots[i].classList.toggle('on', on); }
  }
  if (hudCache.lives !== p.lives) { hudCache.lives = p.lives; dom.lives.textContent = String(Math.max(0, p.lives)); }
  if (hudCache.stars !== G.starCount) { hudCache.stars = G.starCount; dom.stars.textContent = String(G.starCount); }
  const hpPct = Math.round(Math.max(0, p.hp) / HP_MAX * 1000) / 10 + '%';
  if (hudCache.hp !== hpPct) { hudCache.hp = hpPct; dom.hpFill.style.width = hpPct; }
  const low = p.hp <= 2;
  if (hudCache.low !== low) { hudCache.low = low; dom.hpBar.classList.toggle('low', low); }
  const ab = p.ability || '';
  if (hudCache.ability !== ab) {
    hudCache.ability = ab;
    dom.abilityName.textContent = ab ? (FORM_NAMES[ab] || ABILITY_NAMES[ab] + ' 포포') : '평범한 포포';
    dom.abilityBadge.classList.remove('fire', 'sword', 'ice', 'acorn', 'mushroom');
    if (dom.portraitWrap) {
      dom.portraitWrap.classList.remove('form-fire', 'form-sword', 'form-ice', 'form-acorn', 'form-mushroom');
      if (ab) dom.portraitWrap.classList.add('form-' + ab);
    }
    if (ab) {
      dom.abilityBadge.classList.remove('hidden');
      dom.abilityBadge.classList.add(ab);
      dom.abilityBadgeUse.setAttribute('href', '#ic-' + ab);
      dom.abilityBadgeName.textContent = ABILITY_NAMES[ab];
    } else dom.abilityBadge.classList.add('hidden');
  }
  const ready = !!p.mouth;
  if (hudCache.ready !== ready) {
    hudCache.ready = ready;
    if (dom.downBtn) {
      dom.downBtn.classList.toggle('transform-ready', ready);
      dom.downBtn.setAttribute('aria-label', ready ? '삼키기 — 변신 준비!' : '삼키기');
    }
  }
  let label = '흡입', cls = '';
  if (p.mouth) { label = '뱉기'; cls = 'mouth-full'; }
  else if (p.ability) { label = ABILITY_NAMES[p.ability]; cls = 'ability-' + p.ability; }
  const atkKey = label + '|' + cls;
  if (hudCache.atk !== atkKey) {
    hudCache.atk = atkKey;
    dom.attackLabel.textContent = label;
    dom.attackBtn.className = 'tbtn t-attack' + (cls ? ' ' + cls : '');
  }
  const b = G.boss;
  const showBoss = !!(b && b.active && b.state !== 'dying' && b.hp > 0);
  if (hudCache.showBoss !== showBoss) { hudCache.showBoss = showBoss; dom.bossBar.classList.toggle('hidden', !showBoss); }
  if (showBoss) {
    const bw = Math.round(Math.max(0, b.hp) / b.maxHp * 100) + '%';
    if (hudCache.bossW !== bw) { hudCache.bossW = bw; dom.bossFill.style.width = bw; }
  }
}

function drawPortrait() {
  const p = G.player;
  if (!p) return;
  const pc = dom.portrait;
  const pctx = pc.getContext('2d');
  if (!pctx) return;
  const prevC = C;
  C = pctx;
  pctx.setTransform(1, 0, 0, 1, 0, 0);
  pctx.clearRect(0, 0, 128, 128);
  const F = FORM_STYLE[p.ability] || FORM_STYLE.base;
  const bg = pctx.createRadialGradient(48, 40, 6, 64, 64, 78);
  bg.addColorStop(0, F.bg[0]); bg.addColorStop(0.7, F.bg[1]); bg.addColorStop(1, F.bg[2]);
  pctx.fillStyle = bg;
  pctx.fillRect(0, 0, 128, 128);
  pctx.save();
  pctx.translate(64, 78);
  pctx.scale(1.95, 1.95);
  let mode = 'idle';
  if (p.mouth) mode = 'full';
  else if (p.inhaling) mode = 'inhale';
  else if (p.puff) mode = 'puff';
  drawPopoAt(0, 0, 1, { facing: 1, sx: 1, sy: 1, mode: mode, ability: p.ability, t: p.walkT, blink: (G.animT % 3.4) < 0.12, bodyR: 15.5, bodyH: 15 });
  pctx.restore();
  C = prevC;
}

function renderTitleScene() {
  C = ctx;
  const t = G.animT;
  const portrait = cssW < cssH * 0.95;
  const ts = portrait ? cssW / 640 : Math.max(cssH / 640, cssW / 1260);
  const vw = cssW / ts, vh = cssH / ts;
  ctx.setTransform(dpr * ts, 0, 0, dpr * ts, 0, 0);
  const g = ctx.createLinearGradient(0, 0, 0, vh);
  g.addColorStop(0, '#57c3ff'); g.addColorStop(0.42, '#a3e2ff'); g.addColorStop(0.74, '#e6fbff'); g.addColorStop(1, '#fff7e8');
  ctx.fillStyle = g; ctx.fillRect(0, 0, vw, vh);
  const sx = vw * 0.8, sy = vh * 0.15;
  const sg = ctx.createRadialGradient(sx, sy, 8, sx, sy, Math.max(vw, vh) * 0.34);
  sg.addColorStop(0, 'rgba(255,252,220,0.95)'); sg.addColorStop(0.25, 'rgba(255,248,200,0.5)'); sg.addColorStop(1, 'rgba(255,248,200,0)');
  ctx.fillStyle = sg; ctx.fillRect(0, 0, vw, vh);
  for (let i = 0; i < 3; i++) {
    const y = vh * (0.1 + i * 0.07);
    ctx.strokeStyle = 'rgba(255,255,255,' + (0.34 - i * 0.05) + ')';
    ctx.lineWidth = 26 - i * 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-60, y + 40); ctx.bezierCurveTo(vw * 0.2, y - 30, vw * 0.45, y + 70, vw * 0.72, y - 6); ctx.stroke();
  }
  const groundY = portrait ? vh * 0.56 : vh * 0.8;
  const sea = ctx.createLinearGradient(0, groundY - 170, 0, groundY + 90);
  sea.addColorStop(0, '#86e4da'); sea.addColorStop(1, '#3fb2c8');
  ctx.fillStyle = sea; ctx.fillRect(0, groundY - 150, vw, 260);
  ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.fillRect(0, groundY - 152, vw, 4);
  for (let k = 0; k < 6; k++) {
    const hx = (k * vw / 4.5 + 60) % (vw + 300) - 100, rw = 170 + hash(k * 1.7) * 110, rh = 60 + hash(k * 2.3) * 70;
    const hg = ctx.createLinearGradient(0, groundY - 130 - rh, 0, groundY - 110);
    hg.addColorStop(0, '#b4f0b4'); hg.addColorStop(1, '#6ac57e');
    ctx.fillStyle = hg; ctx.beginPath(); ctx.ellipse(hx, groundY - 106, rw, rh, 0, Math.PI, TAU); ctx.fill();
  }
  drawPillar(vw * 0.1, groundY + 6, 120, 280, ['#ffcdd8', '#ff9fb8', '#e87e9e', '#ffeef2']);
  drawPillar(vw * 0.88, groundY + 6, 150, 340, ['#ffcdd8', '#ff9fb8', '#e87e9e', '#ffeef2']);
  drawPillar(vw * 0.42, groundY - 16, 70, 160, ['#ffd6de', '#ffb0c2', '#f18aa8', '#fff0f3']);
  for (let x = 0; x < vw + 40; x += TS) drawTileShape('#', x, groundY, 'meadow', true, false, false);
  const soil = ctx.createLinearGradient(0, groundY + TS - 2, 0, vh);
  soil.addColorStop(0, '#c9976b'); soil.addColorStop(0.5, '#b98458'); soil.addColorStop(1, '#96684a');
  ctx.fillStyle = soil; ctx.fillRect(0, groundY + TS - 2, vw, vh - groundY - TS + 8);
  for (let i = 0; i < 26; i++) {
    const sx2 = hash(i * 4.7) * vw, sy2 = groundY + TS + 16 + hash(i * 9.3) * Math.max(12, vh - groundY - TS - 34);
    if (sy2 > vh - 8) continue;
    ell(sx2, sy2, 7 + hash(i) * 11, 3.5 + hash(i * 2) * 3, 'rgba(110, 70, 46, 0.32)');
    ell(sx2 - 2, sy2 - 1, 4, 1.8, 'rgba(255, 232, 205, 0.22)');
  }
  for (let i = 0; i < 9; i++) {
    const fx2 = 50 + i * (vw / 8.4) + hash(i * 6.1) * 40, fy2 = groundY + TS + 24 + hash(i * 3.3) * 30;
    if (fy2 > vh - 16) continue;
    ctx.strokeStyle = '#4fae58'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(fx2, fy2 + 8); ctx.lineTo(fx2, fy2); ctx.stroke();
    ell(fx2, fy2 - 2, 4, 4, ['#ff8fb8', '#fff3a8', '#ffffff'][i % 3]); ell(fx2, fy2 - 2, 1.6, 1.6, '#fff2a0');
  }
  for (let i = 0; i < Math.ceil(vw / 190) + 1; i++) {
    const bx = 70 + i * 190 + hash(i * 3.1) * 70;
    if (Math.abs(bx - (portrait ? vw * 0.5 : vw * 0.7)) < 150) continue;
    ell(bx - 9, groundY - 4, 10, 9, '#5cc96a'); ell(bx + 9, groundY - 4, 10, 9, '#5cc96a'); ell(bx, groundY - 10, 12, 11, '#74db7c');
    ell(bx - 3, groundY - 14, 5, 3.5, 'rgba(255,255,255,0.35)');
    ell(bx - 5, groundY - 9, 2.8, 2.8, '#ff8fb8'); ell(bx + 7, groundY - 10, 2.8, 2.8, '#fff3a8');
  }
  const px = portrait ? vw * 0.5 : vw * 0.7;
  const bob = Math.sin(t * 2.1) * 7;
  const psc = clamp(vw / 280, 2.7, 4.8);
  ell(px, groundY + 6, 62, 13, 'rgba(40,40,90,0.18)');
  drawPopoAt(px, groundY - 76 + bob, psc, { facing: -1, sx: 1 + Math.sin(t * 2.1) * 0.015, sy: 1 - Math.sin(t * 2.1) * 0.02, mode: 'idle', ability: null, t: t, blink: (t % 3.4) < 0.12 });
  const orbit = [[-0.24, -230, 'g'], [0.3, -290, 's'], [-0.38, -140, 's'], [0.38, -150, 'g'], [0.04, -340, 's'], [-0.5, -260, 'g'], [0.5, -250, 's']];
  for (let i = 0; i < orbit.length; i++) {
    const o = orbit[i];
    const ox = px + o[0] * psc * 52, oy = groundY - 76 + o[1] + Math.sin(t * 1.8 + i * 1.3) * 9;
    if (o[2] === 'g') drawGearShape(ox, oy, 17, t * 0.9 + i, '#ffd44d', '#b8740a');
    else drawStarShape(ox, oy, 13, 5.8, '#ffd94a', t * 1.2 + i, '#f0a81e');
  }
}

function render() {
  C = ctx;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, cssW, cssH);
  if (!G.level || G.state === 'title' || G.state === 'select') { renderTitleScene(); return; }
  ctx.setTransform(dpr * scale, 0, 0, dpr * scale, 0, 0);
  drawBackground(G.level.theme, viewW, viewH);
  ctx.save();
  const sh = G.shake;
  const ox = sh > 0.05 ? (Math.random() - 0.5) * sh * 1.6 : 0;
  const oy = sh > 0.05 ? (Math.random() - 0.5) * sh * 1.6 : 0;
  ctx.translate(-G.cam.x + ox, -G.cam.y + oy);
  drawWorld();
  ctx.restore();
  if (G.flash > 0.01) {
    ctx.fillStyle = 'rgba(255,255,255,' + Math.min(0.85, G.flash * 1.8) + ')';
    ctx.fillRect(0, 0, viewW, viewH);
  }
}

/* ───────── screens & flow ───────── */
const SCREEN_NAMES = ['title', 'select', 'pause', 'clear', 'ending', 'gameover'];
function showScreen(name) {
  for (const s of SCREEN_NAMES) {
    const elx = $('screen-' + s);
    if (elx) elx.classList.toggle('hidden', s !== name);
  }
}
function setState(s) {
  G.state = s;
  const inGame = (s === 'playing' || s === 'paused');
  dom.app.classList.toggle('in-game', inGame);
  dom.hud.classList.toggle('hidden', !inGame);
  dom.controls.classList.toggle('hidden', s !== 'playing');
  dom.topRight.classList.toggle('hidden', s === 'select' || s === 'clear' || s === 'ending' || s === 'gameover');
  dom.hud.setAttribute('aria-hidden', inGame ? 'false' : 'true');
  dom.controls.setAttribute('aria-hidden', s === 'playing' ? 'false' : 'true');
  showScreen(s === 'playing' ? null : s);
  if (s === 'playing') resetInputState();
  updateRotateHint();
}
function updateRotateHint() {
  const elx = dom.rotateHint;
  if (!elx) return;
  const portrait = window.innerHeight > window.innerWidth * 1.02;
  const want = G.state === 'playing' && portrait && G.hintTimer > 0;
  if (want) {
    elx.classList.remove('hidden');
    if (!elx.classList.contains('show')) requestAnimationFrame(function () { elx.classList.add('show'); });
  } else {
    elx.classList.remove('show');
    elx.classList.add('hidden');
  }
}
function isUnlocked(i) { return i === 0 || G.save.cleared[i - 1] || G.save.unlockAll; }
function gearIconsHtml(arr) {
  let s = '';
  for (let k = 0; k < 3; k++) s += '<svg class="sc-gear ' + (arr[k] ? 'on' : '') + '" viewBox="0 0 24 24"><use href="#ic-gear"/></svg>';
  return s;
}
function buildStageGrid() {
  const levels = window.POPO_LEVELS;
  let html = '';
  for (let i = 0; i < levels.length; i++) {
    const def = levels[i], unlocked = isUnlocked(i), cleared = G.save.cleared[i];
    html += '<button class="stage-card theme-' + def.theme + (unlocked ? '' : ' locked') + '" data-stage="' + i + '"' + (unlocked ? '' : ' disabled aria-disabled="true"') + '>' +
      '<span class="sc-sub">' + def.subtitle + '</span>' +
      '<span class="sc-name">' + def.name + '</span>' +
      '<span class="sc-meta"><span class="sc-gears">' + gearIconsHtml(G.save.gears[i]) + '</span><span class="sc-stars">★ ' + G.save.bestStars[i] + '</span></span>' +
      (cleared ? '<span class="sc-badge"><svg class="ic" viewBox="0 0 24 24"><use href="#ic-check"/></svg></span>' : '') +
      (unlocked ? '' : '<span class="sc-lock"><svg class="ic" viewBox="0 0 24 24"><use href="#ic-lock"/></svg></span>') +
      '</button>';
  }
  dom.stageGrid.innerHTML = html;
  dom.unlockAllChk.checked = !!G.save.unlockAll;
}
function openSelect() {
  buildStageGrid();
  resetInputState();
  setState('select');
  try {
    window.PopoSound.setTheme('meadow');
    if (G.save.sound.bgm) window.PopoSound.startBgm('meadow');
  } catch (e) {}
}
function goTitle() {
  resetInputState();
  G.level = null; G.player = null;
  showScreen('title');
  setState('title');
  try {
    if (window.PopoSound && G.audioReady) { window.PopoSound.setTheme('meadow'); if (G.save.sound.bgm) window.PopoSound.startBgm('meadow'); else window.PopoSound.stopBgm(); }
  } catch (e) {}
}
function startStage(index) {
  index = clamp(index | 0, 0, window.POPO_LEVELS.length - 1);
  loadStage(index);
  G.hintTimer = 9;
  setState('playing');
  unlockAudio();
  try {
    const bgmTheme = THEME_DEFAULT_BGM[G.level.theme] || 'meadow';
    window.PopoSound.setTheme(bgmTheme);
    if (G.save.sound.bgm) window.PopoSound.startBgm(bgmTheme); else window.PopoSound.stopBgm();
  } catch (e) {}
  acc = 0;
  updateHud();
  drawPortrait();
}
function startFromTitle() {
  const save = G.save;
  let idx = -1;
  for (let i = 0; i < window.POPO_LEVELS.length; i++) { if (isUnlocked(i) && !save.cleared[i]) { idx = i; break; } }
  if (idx < 0) idx = clamp(save.lastStage, 0, window.POPO_LEVELS.length - 1);
  startStage(idx);
}
function totalGears() {
  let n = 0;
  for (let i = 0; i < 4; i++) for (let k = 0; k < 3; k++) if (G.save.gears[i][k]) n++;
  return n;
}
function finishStage(ending) {
  if (G.state !== 'playing') return;
  const i = G.levelIndex, save = G.save;
  const totalTime = G.elapsed;
  if (ending) save.cleared[3] = true; else save.cleared[i] = true;
  for (let k = 0; k < 3; k++) save.gears[i][k] = save.gears[i][k] || !!G.gears[k];
  save.bestStars[i] = Math.max(save.bestStars[i], G.starCount);
  save.lastStage = i;
  writeSave();
  G.lastResult = { stage: i, gears: G.gears.slice(), stars: G.starCount, time: totalTime, ending: !!ending };
  resetInputState();
  try { window.PopoSound.stopBgm(); } catch (e) {}
  if (ending) {
    dom.endingGears.textContent = String(totalGears());
    dom.endingStars.textContent = String(G.starCount);
    dom.endingTime.textContent = fmtTime(totalTime);
    setState('ending');
    sfx('ending');
  } else {
    dom.clearStageName.textContent = G.level.name;
    dom.clearStars.textContent = String(G.starCount);
    dom.clearTime.textContent = fmtTime(totalTime);
    dom.clearGears.innerHTML = gearIconsHtml(G.gears);
    dom.clearTitle.textContent = '스테이지 클리어!';
    const hasNext = i < window.POPO_LEVELS.length - 1;
    $('btnNextStage').classList.toggle('hidden', !hasNext);
    setState('clear');
    sfx('clear');
  }
}
function showGameOver() {
  resetInputState();
  setState('gameover');
  sfx('gameover');
  try { window.PopoSound.stopBgm(); } catch (e) {}
}
function pauseGame() {
  if (G.state !== 'playing') return;
  G.state = 'paused';
  resetInputState();
  dom.controls.classList.add('hidden');
  dom.pauseStageName.textContent = G.level ? G.level.name : '';
  showScreen('pause');
  sfx('pause');
  updateRotateHint();
}
function resumeGame() {
  if (G.state !== 'paused') return;
  lastTs = 0; acc = 0;
  setState('playing');
  sfx('select');
}
function togglePause() {
  if (G.state === 'playing') pauseGame();
  else if (G.state === 'paused') resumeGame();
}

/* ───────── sound settings ───────── */
function applySoundSettings() {
  try {
    window.PopoSound.setEnabled('bgm', G.save.sound.bgm);
    window.PopoSound.setEnabled('sfx', G.save.sound.sfx);
  } catch (e) {}
  dom.btnBgm.classList.toggle('off', !G.save.sound.bgm);
  dom.btnSfx.classList.toggle('off', !G.save.sound.sfx);
  dom.btnBgm.setAttribute('aria-pressed', G.save.sound.bgm ? 'true' : 'false');
  dom.btnSfx.setAttribute('aria-pressed', G.save.sound.sfx ? 'true' : 'false');
}
function toggleSound(kind) {
  G.save.sound[kind] = !G.save.sound[kind];
  writeSave();
  G.audioReady = true;
  applySoundSettings();
  try {
    if (kind === 'bgm' && G.save.sound.bgm) {
      if (G.state === 'playing') window.PopoSound.startBgm(G.boss && G.boss.active ? 'boss' : (THEME_DEFAULT_BGM[G.level.theme] || 'meadow'));
      else if (G.state === 'title' || G.state === 'select') window.PopoSound.startBgm('meadow');
    }
  } catch (e) {}
  sfx('select');
}
function unlockAudio() {
  try { window.PopoSound.unlock(); } catch (e) {}
  if (!G.audioReady) {
    G.audioReady = true;
    applySoundSettings();
    try {
      if ((G.state === 'title' || G.state === 'select') && G.save.sound.bgm) window.PopoSound.startBgm('meadow');
    } catch (e) {}
  }
}

/* ───────── input bindings ───────── */
const KEYMAP = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'jump', KeyW: 'jump', Space: 'jump', KeyZ: 'attack', KeyJ: 'attack', ShiftLeft: 'attack', ShiftRight: 'attack', ArrowDown: 'down', KeyS: 'down', KeyX: 'drop', KeyK: 'drop' };

function bindUI() {
  const click = (id, fn) => {
    const elx = $(id);
    if (!elx) return;
    elx.addEventListener('click', (e) => {
      e.preventDefault();
      unlockAudio();
      try { elx.blur(); } catch (err) {}
      fn(e);
    });
  };
  click('btnStart', startFromTitle);
  click('btnSelect', openSelect);
  click('btnSelectBack', goTitle);
  click('btnResume', resumeGame);
  click('btnRestart', () => { startStage(G.levelIndex); });
  click('btnPauseSelect', openSelect);
  click('btnPauseTitle', goTitle);
  click('btnNextStage', () => { startStage(Math.min(window.POPO_LEVELS.length - 1, G.levelIndex + 1)); });
  click('btnReplay', () => { startStage(G.levelIndex); });
  click('btnClearSelect', openSelect);
  click('btnEndingAgain', () => { startStage(0); });
  click('btnEndingSelect', openSelect);
  click('btnRetry', () => { startStage(G.levelIndex); });
  click('btnGameoverSelect', openSelect);
  click('btnPause', togglePause);
  click('btnBgm', () => toggleSound('bgm'));
  click('btnSfx', () => toggleSound('sfx'));

  dom.stageGrid.addEventListener('click', (e) => {
    const target = e.target;
    const card = target && target.closest ? target.closest('.stage-card') : null;
    if (!card) return;
    const i = parseInt(card.getAttribute('data-stage'), 10);
    if (isNaN(i)) return;
    if (!isUnlocked(i)) { sfx('hurt'); return; }
    unlockAudio(); sfx('select');
    startStage(i);
  });
  dom.unlockAllChk.addEventListener('change', () => {
    G.save.unlockAll = !!dom.unlockAllChk.checked;
    writeSave();
    buildStageGrid();
    sfx('select');
  });

  window.addEventListener('keydown', (e) => {
    if (e.code === 'KeyP' || e.code === 'Escape') {
      if (!e.repeat) { e.preventDefault(); togglePause(); }
      return;
    }
    const act = KEYMAP[e.code];
    if (act) {
      if (G.state === 'playing') e.preventDefault();
      unlockAudio();
      Input.kb[act] = true;
    }
  });
  window.addEventListener('keyup', (e) => {
    const act = KEYMAP[e.code];
    if (act) Input.kb[act] = false;
  });
  window.addEventListener('blur', () => { for (const a of ACTIONS) Input.kb[a] = false; });
  document.addEventListener('visibilitychange', () => { if (document.hidden && G.state === 'playing') pauseGame(); });
  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', () => { setTimeout(resize, 80); });
  document.addEventListener('contextmenu', (e) => {
    const t = e.target;
    if (t && t.closest && t.closest('#controls, #game, .tbtn')) e.preventDefault();
  });

  document.querySelectorAll('.tbtn').forEach((btn) => {
    const act = btn.getAttribute('data-act');
    const release = (e) => {
      const rec = Input.ptrMap.get(e.pointerId);
      if (!rec) return;
      Input.ptrMap.delete(e.pointerId);
      Input.ptr[rec.act] = Math.max(0, Input.ptr[rec.act] - 1);
      let still = false;
      Input.ptrMap.forEach((r) => { if (r.btn === rec.btn) still = true; });
      if (!still) rec.btn.classList.remove('active');
    };
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      unlockAudio();
      if (G.state !== 'playing') return;
      try { btn.setPointerCapture(e.pointerId); } catch (err) {}
      if (!Input.ptrMap.has(e.pointerId)) { Input.ptrMap.set(e.pointerId, { act: act, btn: btn }); Input.ptr[act]++; }
      btn.classList.add('active');
    });
    btn.addEventListener('pointerup', release);
    btn.addEventListener('pointercancel', release);
    btn.addEventListener('lostpointercapture', release);
    btn.addEventListener('dragstart', (e) => e.preventDefault());
  });
  document.addEventListener('pointerdown', unlockAudio, true);
  document.addEventListener('keydown', unlockAudio, true);
}

/* ───────── main loop ───────── */
let acc = 0, lastTs = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const t = now / 1000;
  if (!lastTs) lastTs = t;
  let dt = t - lastTs;
  lastTs = t;
  if (!(dt > 0)) dt = 0.016;
  dt = Math.min(dt, 0.06);
  if (G.state === 'playing') {
    G.animT += dt;
    if (G.hintTimer > 0) { G.hintTimer -= dt; if (G.hintTimer <= 0) updateRotateHint(); }
    if (!G.manual) {
      acc += dt;
      const STEP = 1 / 60;
      let n = 0;
      while (acc >= STEP && n < 6) {
        tick(STEP, readInput());
        acc -= STEP; n++;
        if (G.state !== 'playing') { acc = 0; break; }
      }
      if (n >= 6) acc = 0;
    }
    updateHud();
    drawPortrait();
  } else {
    acc = 0;
    if (G.state === 'title' || G.state === 'select') G.animT += dt;
  }
  render();
}

/* ───────── test / debug hooks ───────── */
function snapshot() {
  const p = G.player, b = G.boss;
  return {
    state: G.state, levelIndex: G.levelIndex, levelName: G.level ? G.level.name : null,
    elapsed: G.elapsed,
    player: p ? {
      x: p.x, y: p.y, w: p.w, h: p.h, vx: p.vx, vy: p.vy, cx: p.cx, cy: p.cy, hp: p.hp, lives: p.lives, ability: p.ability,
      formName: p.ability ? (FORM_NAMES[p.ability] || null) : null,
      mouth: p.mouth ? { kind: p.mouth.kind, ability: p.mouth.ability || null, type: p.mouth.type || null, hint: mouthHintText(p.mouth) } : null, inhaling: p.inhaling, puff: p.puff,
      facing: p.facing, onGround: p.onGround, invuln: p.invuln, ride: !!p.ride, cool: p.cool, act: p.act ? p.act.type : null,
      rolling: p.roll > 0, roll: p.roll, rollDir: p.rollDir
    } : null,
    gears: G.gears.slice(), stars: G.starCount, score: G.score,
    hitstop: G.hitstop, rings: G.rings.map((rg) => ({ x: rg.x, y: rg.y, r: rg.r, maxR: rg.maxR, color: rg.color })),
    banner: G.banner ? { text: G.banner.text, ability: G.banner.ability, t: G.banner.t, max: G.banner.max } : null,
    lastTransform: G.lastTransform ? { ability: G.lastTransform.ability, name: G.lastTransform.name } : null,
    enemies: G.enemies.filter((e) => e.alive).map((e) => ({ type: e.type, x: e.x, y: e.y, w: e.w, h: e.h, frozen: !!e.frozen, kicked: !!e.kicked, ability: e.ability || null })),
    items: G.items.filter((i) => !i.dead).map((i) => ({ kind: i.kind, x: i.x, y: i.y, ability: i.ability || null, gearIndex: i.gearIndex })),
    projs: G.projs.map((pr) => ({ kind: pr.kind, x: pr.x, y: pr.y, big: !!pr.big })),
    boss: b ? { active: b.active, done: b.done, state: b.state, sub: b.sub, x: b.x, y: b.y, hp: b.hp, maxHp: b.maxHp } : null,
    hazards: G.hazards.length,
    tiles: null,
    cam: { x: G.cam.x, y: G.cam.y },
    view: { w: viewW, h: viewH, scale: scale, cssW: cssW, cssH: cssH, dpr: dpr },
    save: JSON.parse(JSON.stringify(G.save)),
    checkpoint: G.checkpoint
  };
}

window.__POPO__ = {
  version: '1.1.0',
  snapshot: snapshot,
  startStage: function (i) { startStage(i); },
  goTitle: goTitle,
  openSelect: openSelect,
  step: function (sec, inp) {
    const n = Math.max(0, Math.min(60 * 180, Math.round((sec || 0) * 60)));
    const full = { left: !!(inp && inp.left), right: !!(inp && inp.right), down: !!(inp && inp.down), jump: !!(inp && inp.jump), attack: !!(inp && inp.attack), drop: !!(inp && inp.drop) };
    for (let i = 0; i < n && G.state === 'playing'; i++) { G.animT += 1 / 60; tick(1 / 60, full); }
    updateHud(); drawPortrait();
    return snapshot();
  },
  teleport: function (x, y) {
    const p = G.player;
    if (!p) return;
    p.x = x - p.w / 2; p.y = y - p.h / 2; p.vx = 0; p.vy = 0; p.ride = null; p.onGround = false;
    updateCamera(0, true);
  },
  teleportTile: function (tx, ty) {
    const p = G.player;
    if (!p) return;
    p.x = tx * TS + TS / 2 - p.w / 2; p.y = (ty + 1) * TS - p.h; p.vx = 0; p.vy = 0; p.ride = null; p.onGround = true;
    updateCamera(0, true);
  },
  setAbility: function (a) { if (G.player) { G.player.ability = a || null; updateHud(); } },
  triggerTransform: function (a) { applyTransform(a, 0); updateHud(); drawPortrait(); return snapshot(); },
  formNames: function () { return Object.assign({}, FORM_NAMES); },
  setMouth: function (kind, ability) { if (G.player) { G.player.mouth = kind ? { kind: kind, ability: ability || null, type: 'debug' } : null; updateHud(); } },
  setHp: function (n) { if (G.player) { G.player.hp = clamp(n, 1, HP_MAX); updateHud(); } },
  setLives: function (n) { if (G.player) { G.player.lives = n; updateHud(); } },
  setFacing: function (f) { if (G.player) G.player.facing = f < 0 ? -1 : 1; },
  setInvuln: function (t) { if (G.player) G.player.invuln = t; },
  tile: function (tx, ty) { return tileAt(tx, ty); },
  getInput: function () { return Object.assign({}, Input.keys); },
  setManual: function (v) { G.manual = !!v; acc = 0; },
  pause: pauseGame,
  resume: resumeGame,
  levelInfo: function (i) {
    const def = window.POPO_LEVELS[i];
    if (!def) return null;
    const gears = [], enemies = [], cps = [];
    let spawn = null, goal = null;
    for (let ty = 0; ty < ROWS; ty++) {
      for (let tx = 0; tx < def.rows[ty].length; tx++) {
        const ch = def.rows[ty][tx];
        const cx = tx * TS + TS / 2, cy = ty * TS + TS / 2;
        if (ch === 'p') spawn = { tx: tx, ty: ty, x: cx, y: (ty + 1) * TS };
        else if (ch === 'g') gears.push({ tx: tx, ty: ty, x: cx, y: cy });
        else if (ch === 'c') cps.push({ tx: tx, ty: ty, x: cx, y: (ty + 1) * TS });
        else if (ch === 'D') goal = { tx: tx, ty: ty, x: cx, y: (ty + 1) * TS };
        else if (CHAR_TO_ENEMY[ch]) enemies.push({ tx: tx, ty: ty, type: CHAR_TO_ENEMY[ch] });
      }
    }
    return { id: def.id, name: def.name, theme: def.theme, w: def.rows[0].length, rows: def.rows, movers: def.movers || [], arena: def.arena || null, spawn: spawn, gears: gears, checkpoints: cps, goal: goal, enemies: enemies, boss: !!def.boss };
  }
};

/* ───────── boot ───────── */
function boot() {
  resize();
  bindUI();
  applySoundSettings();
  showScreen('title');
  setState('title');
  requestAnimationFrame(frame);
  try {
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(function () {});
  } catch (e) {}
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { resize(); }).catch(function () {});
}
boot();
})();
