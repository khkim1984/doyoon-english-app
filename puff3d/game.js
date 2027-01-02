// 포포 3D: 별빛 대모험 — 메인 게임 로직 (Three.js)
import * as THREE from './vendor/three.module.min.js';
import { STAGES, ABILITY_INFO, ENEMY_INFO } from './levels.js';
import { StageWorld, THEMES, starShapeGeo, glowTexture } from './world.js';
import { PopoModel } from './popo.js';
import { buildEnemyModel, buildBossModel } from './enemies.js';
import { AudioEngine } from './audio.js';

// ================= 기본 상수 =================
const SAVE_KEY = 'popo-3d-save-v1';
const SAVE_VER = 2;
const STAGE_COUNT = STAGES.length;
const DT = 1 / 120;
const GRAV = 42;
const RUN_SPEED = 6.6;
const JUMP_V = 15.4;
const JUMP_V_MUSH = 20.4;
const FLOAT_SPEED = 2.3; // (구) 둥실 하강 제한 — v1.1부터는 발버둥 펄스 상승으로 대체
// ---- 발버둥 둥실(길게 눌러 발버둥 상승) ----
const PUFF_INTERVAL = 0.24;   // 파닥임 리듬 주기(초)
const PUFF_VY = 6.6;          // 꾹 누를 때 파닥 상승 펄스 속도
const PUFF_TAP_VY = 5.6;      // 공중에서 다시 탭할 때 1회 펄스 속도
const PUFF_ENTER_VY = 3.2;    // 정점 부근(상승속도 이하)에서 puffing 진입
const PUFF_STAMINA = 2.2;     // 발버둥 스태미나(초)
const PUFF_MAX_RISE = 3.4;    // puffing 진입 지점 대비 최대 상승 고도(소프트 상한)
const PUFF_CEIL_MARGIN = 0.55;
// ---- 슈퍼 변신(화염 용오름 / 별빛 대검) ----
const SUPER_TIME = 20;        // 지속 시간(초)
const SUPER_USES = 5;         // 사용 횟수
const SUPER_CD = 0.55;        // 연속 사용 간격
const ROLL_SPEED = 15.5;
const MAX_FALL = 22;
const CAM_Z = 14.5;
const CAM_LIFT = 2.9;
const HINT_Y = 1.55;

const $ = (id) => document.getElementById(id);
const els = {
  canvas: $('game'), loading: $('loading'), fatal: $('fatal'), fatalMsg: $('fatalMsg'),
  hud: $('hud'), gearSlots: $('gearSlots'), lives: $('lives'), starScore: $('starScore'),
  abilityBadge: $('abilityBadge'), abilityBadgeName: $('abilityBadgeName'),
  btnBgm: $('btnBgm'), btnSfx: $('btnSfx'), btnPause: $('btnPause'),
  faceIcon: $('faceIcon'), hpFill: $('hpFill'), hpNum: $('hpNum'), abilityName: $('abilityName'),
  bossBar: $('bossBar'), bossFill: $('bossFill'), hint: $('hint'), banner: $('banner'), touch: $('touch'),
  stagePill: $('stagePill'), gearTotal: $('gearTotal'), puffFill: $('puffFill'),
  titleScreen: $('titleScreen'), stageScreen: $('stageScreen'), pauseScreen: $('pauseScreen'),
  clearScreen: $('clearScreen'), gameoverScreen: $('gameoverScreen'), endingScreen: $('endingScreen'),
  btnStart: $('btnStart'), btnStages: $('btnStages'), titleBest: $('titleBest'),
  stageList: $('stageList'), btnStageBack: $('btnStageBack'),
  btnResume: $('btnResume'), btnRestart: $('btnRestart'), btnPauseStages: $('btnPauseStages'), btnPauseTitle: $('btnPauseTitle'),
  btnQualityHigh: $('btnQualityHigh'), btnQualityLow: $('btnQualityLow'), btnPauseBgm: $('btnPauseBgm'), btnPauseSfx: $('btnPauseSfx'),
  clearTitle: $('clearTitle'), clearStats: $('clearStats'), btnNextStage: $('btnNextStage'), btnClearRetry: $('btnClearRetry'), btnClearStages: $('btnClearStages'),
  btnRetry: $('btnRetry'), btnGoStages: $('btnGoStages'),
  endingStats: $('endingStats'), btnEndingAgain: $('btnEndingAgain'), btnEndingStages: $('btnEndingStages'),
};

// ================= 저장 =================
// v1.0(3스테이지) → v1.1(6스테이지) 호환.
// 옜 3스테이지: 1 초원, 2 얼음, 3 별빛 왕의 성(보스) → 새 번호: 1, 2, 6(인덱스 5).
function defaultSave() {
  return {
    v: SAVE_VER,
    cleared: Array(STAGE_COUNT).fill(false),
    gears: Array.from({ length: STAGE_COUNT }, () => [false, false, false]),
    bestStars: Array(STAGE_COUNT).fill(0),
    quality: 'high', bgm: true, sfx: true,
  };
}
const _g3 = (g) => [!!(g && g[0]), !!(g && g[1]), !!(g && g[2])];
const _num = (n) => { const v = Number(n); return Number.isFinite(v) && v > 0 ? v : 0; };
function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) {
      const s = JSON.parse(raw);
      if (s && typeof s === 'object') {
        const d = defaultSave();
        const out = {
          ...d,
          quality: s.quality === 'low' ? 'low' : 'high',
          bgm: s.bgm !== false, sfx: s.sfx !== false,
        };
        const cl = Array.isArray(s.cleared) ? s.cleared : [];
        const gr = Array.isArray(s.gears) ? s.gears : [];
        const bs = Array.isArray(s.bestStars) ? s.bestStars : [];
        if (cl.length === 3 && gr.length === 3 && bs.length === 3) {
          // v1.0 저장 → v1.1 안전 마이그레이션 (초원·얼음 유지, 보스 성 → 6번)
          out.cleared = [!!cl[0], !!cl[1], false, false, false, !!cl[2]];
          out.gears = [_g3(gr[0]), _g3(gr[1]), [false, false, false], [false, false, false], [false, false, false], _g3(gr[2])];
          out.bestStars = [_num(bs[0]), _num(bs[1]), 0, 0, 0, _num(bs[2])];
        } else {
          // v1.1+ (6스테이지) 저장
          out.cleared = Array.from({ length: STAGE_COUNT }, (_, i) => !!cl[i]);
          out.gears = Array.from({ length: STAGE_COUNT }, (_, i) => _g3(gr[i]));
          out.bestStars = Array.from({ length: STAGE_COUNT }, (_, i) => _num(bs[i]));
        }
        return out;
      }
    }
  } catch (e) { /* 저장 읽기 실패는 무시 */ }
  return defaultSave();
}
let save = loadSave();
function writeSave() {
  save.v = SAVE_VER;
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { /* ignore */ }
}
// 뒤 단계를 이미 클리어했다면 앞 단계도 열어 준다(v1.0 보스 클리어 저장 호환). 이미 클리어한 단계는 항상 선택 가능.
function stageUnlocked(i) {
  return i === 0 || save.cleared[i] === true || save.cleared[i - 1] === true || save.cleared.slice(i + 1).some(Boolean);
}
function totalSavedGears() {
  let n = 0;
  for (let i = 0; i < STAGE_COUNT; i++) n += (save.gears[i] || []).filter(Boolean).length;
  return n;
}

// ================= 렌더러 & 씬 =================
let renderer, scene, camera, popo, dynGroup;
let hemi, sunLight, rimLight;
let initError = null;
try {
  renderer = new THREE.WebGLRenderer({ canvas: els.canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: true });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
} catch (e) {
  initError = e;
}

scene = new THREE.Scene();
camera = new THREE.PerspectiveCamera(38, window.innerWidth / Math.max(1, window.innerHeight), 0.1, 520);
camera.position.set(34, 8, CAM_Z);
hemi = new THREE.HemisphereLight(0xdaf0ff, 0xa9e49c, 1.2);
scene.add(hemi);
sunLight = new THREE.DirectionalLight(0xfff1d0, 2.5);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(2048, 2048);
sunLight.shadow.camera.left = -15; sunLight.shadow.camera.right = 15;
sunLight.shadow.camera.top = 14; sunLight.shadow.camera.bottom = -12;
sunLight.shadow.camera.near = 1; sunLight.shadow.camera.far = 70;
sunLight.shadow.bias = -0.0005; sunLight.shadow.normalBias = 0.035;
sunLight.shadow.camera.updateProjectionMatrix();
scene.add(sunLight); scene.add(sunLight.target);
rimLight = new THREE.DirectionalLight(0xffc8ec, 1.15);
scene.add(rimLight); scene.add(rimLight.target);
if (renderer) {
  dynGroup = new THREE.Group();
  scene.add(dynGroup);
  popo = new PopoModel(dynGroup);
}
const audio = new AudioEngine();
let fx = null;

// ================= 공용 수학 =================
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function overlapBox(ax, ay, aw, ah, bx, by, bw, bh) {
  return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
}
function mulberry(seed) { let a = seed; return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// ================= FX (파티클/링/바람 고리) =================
class FX {
  constructor(scene) {
    this.scene = scene;
    this.list = [];
    this.pools = {};
    this.max = 260;
    this.slashGeo = new THREE.TorusGeometry(1, 0.1, 8, 30, Math.PI * 1.15);
    this.geos = {
      spark: new THREE.SphereGeometry(0.5, 8, 6),
      cube: new THREE.BoxGeometry(1, 1, 1),
      star: starShapeGeo(0.5, 0.24, 0.2, 0.05),
      ring: new THREE.TorusGeometry(1, 0.07, 8, 36),
      wind: new THREE.TorusGeometry(1, 0.055, 8, 30),
      puff: new THREE.SphereGeometry(0.5, 10, 8),
      flame: new THREE.SphereGeometry(0.5, 10, 8),
      ice: new THREE.SphereGeometry(0.5, 8, 6),
      slash: this.slashGeo,
    };
  }
  _acquire(kind) {
    const pool = this.pools[kind] || (this.pools[kind] = []);
    let m = pool.pop();
    if (!m) {
      const additive = (kind === 'spark' || kind === 'star' || kind === 'ring' || kind === 'wind' || kind === 'slash');
      m = new THREE.Mesh(this.geos[kind] || this.geos.spark, new THREE.MeshBasicMaterial({
        transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      }));
      m.frustumCulled = false;
    }
    m.visible = true;
    this.scene.add(m);
    return m;
  }
  _releaseAt(i) {
    const e = this.list[i];
    this.scene.remove(e.mesh);
    (this.pools[e.kind] || (this.pools[e.kind] = [])).push(e.mesh);
    this.list.splice(i, 1);
  }
  _push(o) {
    if (this.list.length >= this.max) this._releaseAt(0);
    const kind = o.kind || 'spark';
    const mesh = this._acquire(kind);
    mesh.material.color.setHex(o.color == null ? 0xffffff : o.color);
    mesh.material.opacity = o.opacity == null ? 1 : o.opacity;
    mesh.position.set(o.x, o.y, o.z || 0);
    mesh.rotation.set(o.rx || 0, o.ry || 0, o.rz || 0);
    const s0 = o.s0 == null ? 0.2 : o.s0;
    mesh.scale.setScalar(s0);
    if (o.flip) mesh.scale.x *= -1;
    this.list.push({
      mesh, kind, vx: o.vx || 0, vy: o.vy || 0, vz: o.vz || 0, g: o.g == null ? 0 : o.g,
      life: o.life || 0.5, max: o.life || 0.5, s0, s1: o.s1 == null ? s0 : o.s1,
      opacity: o.opacity == null ? 1 : o.opacity, spin: o.spin || 0, spinY: o.spinY || 0, flip: !!o.flip,
    });
  }
  update(dt) {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const e = this.list[i];
      e.life -= dt;
      if (e.life <= 0) { this._releaseAt(i); continue; }
      const k = 1 - e.life / e.max;
      e.mesh.position.x += e.vx * dt; e.mesh.position.y += e.vy * dt; e.mesh.position.z += e.vz * dt;
      e.vy -= e.g * dt;
      if (e.spin) e.mesh.rotation.z += e.spin * dt;
      if (e.spinY) e.mesh.rotation.y += e.spinY * dt;
      const s = e.s0 + (e.s1 - e.s0) * k;
      e.mesh.scale.setScalar(s);
      if (e.flip) e.mesh.scale.x *= -1;
      e.mesh.material.opacity = e.opacity * (1 - k * k);
    }
  }
  clear() {
    for (let i = this.list.length - 1; i >= 0; i--) this._releaseAt(i);
  }
  burst(o) {
    const n = o.count || 10;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = (o.speed || 4) * (0.4 + Math.random() * 0.8);
      this._push({
        kind: o.shape || 'spark', x: o.x, y: o.y, z: o.z == null ? 0.25 : o.z,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp + (o.up || 0), vz: (Math.random() - 0.5) * sp * 0.5,
        g: o.g == null ? 16 : o.g, life: (o.life || 0.5) * (0.7 + Math.random() * 0.6),
        s0: o.size || 0.16, s1: (o.size || 0.16) * 0.15, color: o.color, opacity: 0.95,
        spin: (Math.random() - 0.5) * 10, spinY: (Math.random() - 0.5) * 6,
      });
    }
  }
  ring(x, y, color, r1 = 2.4, life = 0.4, kind = 'ring') {
    this._push({ kind, x, y, z: 0.15, s0: 0.25, s1: r1, life, color, opacity: 0.85 });
  }
  windRing(x, y, facing, color = 0xffd6ea) {
    this._push({ kind: 'wind', x, y, z: 0.15, vx: facing * 7.5, s0: 0.22, s1: 1.25, life: 0.42, color, opacity: 0.75, spin: 6 * facing });
  }
  // 발버둥 파닥 — 아래쪽으로 팡팡 퍼지는 3D 바람 고리 + 공기방울
  puffRing(x, y, color = 0xffffff) {
    this._push({ kind: 'wind', x, y: y - 0.05, z: 0.22, vx: (Math.random() - 0.5) * 0.6, vy: -1.5, rx: 0.28, s0: 0.34, s1: 1.5, life: 0.42, color, opacity: 0.85 });
    this._push({ kind: 'wind', x: x + (Math.random() - 0.5) * 0.25, y: y - 0.2, z: 0.08, vx: (Math.random() - 0.5) * 1.4, vy: -2.1, rx: -0.2, s0: 0.2, s1: 0.95, life: 0.34, color, opacity: 0.7 });
    for (let i = 0; i < 2; i++) {
      this._push({ kind: 'puff', x: x + (Math.random() - 0.5) * 0.5, y: y - 0.08, z: 0.26, vx: (Math.random() - 0.5) * 1.8, vy: -1.0 - Math.random() * 0.9, s0: 0.14, s1: 0.36, life: 0.34, color, opacity: 0.8 });
    }
  }
  puff(x, y, color = 0xffffff, size = 0.34) {
    this._push({ kind: 'puff', x: x + (Math.random() - 0.5) * 0.3, y: y + (Math.random() - 0.5) * 0.2, z: 0.2, vx: (Math.random() - 0.5) * 1.5, vy: -0.6 - Math.random(), s0: size * 0.6, s1: size, life: 0.32, color, opacity: 0.75 });
  }
  slash(x, y, facing, color = 0x9fffdc) {
    this._push({ kind: 'slash', x, y, z: 0.3, vx: facing * 1.2, rz: facing > 0 ? -Math.PI * 0.575 : Math.PI * 0.575, s0: 0.8, s1: 1.5, life: 0.24, color, opacity: 0.95, flip: false });
  }
}

// ================= 게임 상태 =================
const G = {
  mode: 'boot', paused: false, manual: false,
  stageIndex: 0, stage: null, world: null,
  simTime: 0, visTime: 0, acc: 0, hitstop: 0, shake: 0,
  player: null, enemies: [], drops: [], projectiles: [], boss: null,
  starCount: 0, gearCount: 0, gearTaken: [false, false, false], lives: 3,
  clearStarted: false, endingShown: false, ready: false, hudT: 0, titleCamX: 36.9, titleCamY: 4.0,
  puffRingCount: 0, camKick: 0, superFx: null, superUseCount: 0, freezeVis: false,
};
let nextId = 1;

const projGeo = starShapeGeo(0.36, 0.17, 0.18, 0.05);
const dropGeo = starShapeGeo(0.4, 0.19, 0.22, 0.06);
const projMatSpit = new THREE.MeshStandardMaterial({ color: 0xffe24a, emissive: 0xffb400, emissiveIntensity: 1.0, roughness: 0.3 });
const projMatSpore = new THREE.MeshStandardMaterial({ color: 0xd8ff9a, emissive: 0x8fe04a, emissiveIntensity: 0.9, roughness: 0.3 });
const projMatBoss = new THREE.MeshStandardMaterial({ color: 0xfff0a0, emissive: 0xffa800, emissiveIntensity: 1.2, roughness: 0.25 });
const dropMat = new THREE.MeshStandardMaterial({ color: 0xffe04a, emissive: 0xffb400, emissiveIntensity: 0.95, roughness: 0.3 });
const dropGlowMat = new THREE.SpriteMaterial({ map: glowTexture(), color: 0xffe066, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false });

function makePlayer(spawn) {
  return {
    x: spawn[0], y: spawn[1], vx: 0, vy: 0, w: 0.72, h: 1.0,
    facing: 1, onGround: false, coyote: 0, airTime: 0, floatMeter: PUFF_STAMINA, floating: false,
    puffing: false, puffT: 0, puffY0: null, puffPulses: 0, puffKick: 0,
    superT: 0, superUses: 0, superCd: 0,
    hp: 8, maxHp: 8, invuln: 0, hurtT: 0,
    inhaling: false, inhaleT: 0, inhaleRingT: 0, inhalePrev: false, inhaleSfxT: 0,
    held: null, ability: null,
    breathType: null, breathT: 0, breathCd: 0, breathFxT: 0,
    slashT: 0, slashCd: 0, rollT: 0, rollCd: 0, rollBossHit: false, ringCd: 0,
    dead: false, deadT: 0, riding: null, spawn: [spawn[0], spawn[1]],
    puffT: 0,
  };
}

// ================= 입력 =================
const input = { left: false, right: false, down: false, jump: false, attack: false, release: false };
const prevInput = { left: false, right: false, down: false, jump: false, attack: false, release: false };
const edge = { jump: false, attack: false, down: false, release: false };
let jumpBuf = 0;
const actCount = { left: 0, right: 0, down: 0, jump: 0, attack: 0, release: 0 };
const keyHeld = new Set();
const pointerAct = new Map();

function triggerEdge(act) {
  if (act === 'jump') { edge.jump = true; jumpBuf = 0.13; }
  else if (act in edge) edge[act] = true;
}
function pressAct(act) {
  actCount[act]++;
  if (actCount[act] === 1) { input[act] = true; triggerEdge(act); }
}
function releaseAct(act) {
  actCount[act] = Math.max(0, actCount[act] - 1);
  if (actCount[act] === 0) input[act] = false;
}
function resetInput() {
  for (const k of Object.keys(input)) { input[k] = false; actCount[k] = 0; prevInput[k] = false; }
  for (const k of Object.keys(edge)) edge[k] = false;
  jumpBuf = 0; keyHeld.clear();
  for (const [, rec] of pointerAct) rec.el.classList.remove('pressed');
  pointerAct.clear();
}

const KEYMAP = {
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'jump', KeyW: 'jump', Space: 'jump',
  KeyZ: 'attack', KeyJ: 'attack', ShiftLeft: 'attack', ShiftRight: 'attack',
  ArrowDown: 'down', KeyS: 'down', KeyX: 'release', KeyK: 'release',
};
window.addEventListener('keydown', (e) => {
  if (e.code === 'KeyP' || e.code === 'Escape') {
    if (G.mode === 'play') { e.preventDefault(); togglePause(); }
    return;
  }
  const act = KEYMAP[e.code];
  if (!act) return;
  e.preventDefault();
  if (audio.ctx) audio.ensure();
  if (e.repeat || keyHeld.has(e.code)) return;
  keyHeld.add(e.code);
  pressAct(act);
});
window.addEventListener('keyup', (e) => {
  const act = KEYMAP[e.code];
  if (!act) return;
  if (keyHeld.has(e.code)) { keyHeld.delete(e.code); releaseAct(act); }
});
window.addEventListener('blur', () => { for (const c of Array.from(keyHeld)) { keyHeld.delete(c); releaseAct(KEYMAP[c]); } });

document.querySelectorAll('[data-act]').forEach((el) => {
  const act = el.dataset.act;
  el.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    audio.ensure();
    try { el.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    pointerAct.set(e.pointerId, { act, el });
    el.classList.add('pressed');
    pressAct(act);
  });
  const end = (e) => {
    const rec = pointerAct.get(e.pointerId);
    if (!rec) return;
    pointerAct.delete(e.pointerId);
    rec.el.classList.remove('pressed');
    releaseAct(rec.act);
  };
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);
  el.addEventListener('lostpointercapture', end);
  el.addEventListener('contextmenu', (e) => e.preventDefault());
});

const isTouchDevice = ('ontouchstart' in window) || navigator.maxTouchPoints > 0 || (window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
if (isTouchDevice) document.body.classList.add('touch');

// ================= 스테이지 생명주기 =================
function disposeModel(group) {
  if (!group) return;
  group.traverse((o) => {
    if (o.isMesh) {
      if (o.geometry) o.geometry.dispose();
      if (o.material) { if (Array.isArray(o.material)) o.material.forEach((m) => m.dispose()); else o.material.dispose(); }
    } else if (o.isSprite && o.material && o.material !== dropGlowMat) {
      o.material.dispose();
    }
  });
}

function teardownStage() {
  if (G.world) { G.world.dispose(); G.world = null; }
  // 적·보스 모델의 지오메트리/재질을 정리해 GPU 메모리 누수 방지
  for (const e of G.enemies || []) if (e.model && e.model.group) disposeModel(e.model.group);
  if (G.boss && G.boss.model && G.boss.model.group) disposeModel(G.boss.model.group);
  if (dynGroup) { while (dynGroup.children.length) dynGroup.remove(dynGroup.children[0]); }
  if (fx) fx.clear();
  G.enemies = []; G.drops = []; G.projectiles = []; G.boss = null;
  if (popo) {
    dynGroup.add(popo.root);
    popo.root.rotation.z = 0; popo.root.visible = true; popo.rollAngle = 0; popo.setAbility(null);
  }
}

function applyThemeLights() {
  const t = G.world ? G.world.theme : THEMES.meadow;
  hemi.color.setHex(t.hemi.sky); hemi.groundColor.setHex(t.hemi.ground); hemi.intensity = t.hemi.intensity;
  sunLight.color.setHex(t.sunLight.color); sunLight.intensity = t.sunLight.intensity;
  rimLight.color.setHex(t.rim.color); rimLight.intensity = t.rim.intensity;
}

function startStage(idx, opts = {}) {
  idx = clamp(idx | 0, 0, STAGES.length - 1);
  const mode = opts.mode || 'play';
  teardownStage();
  resetInput();
  G.stageIndex = idx;
  G.stage = STAGES[idx];
  G.world = new StageWorld(scene, G.stage);
  G.world.updateMotion(0);
  applyThemeLights();
  G.simTime = 0; G.acc = 0; G.hitstop = 0; G.shake = 0; G.camKick = 0; G.superFx = null;
  G.starCount = 0; G.gearTaken = [false, false, false]; G.gearCount = 0; G.puffRingCount = 0; G.superUseCount = 0;
  G.lives = 3; G.paused = false; G.clearStarted = false; G.endingShown = false;
  G.player = makePlayer(mode === 'title' ? [39.6, 2] : G.stage.spawn);
  if (mode === 'title') G.player.facing = -1;
  G.mode = mode;
  buildEntities();
  G.world.updateMotion(0);
  camSnap();
  showScreenForMode();
  updateHUD();
  updateBossHUD();
  if (mode === 'play') {
    audio.ensure();
    audio.startBgm(G.stage.theme);
    showBanner(`${G.stage.subtitle} · ${G.stage.name}`, 2100);
  } else {
    audio.stopBgm();
  }
  updateBossHUD();
}

function buildEntities() {
  for (const def of G.stage.enemies || []) createEnemy(def);
  if (G.stage.arena) createBoss();
}

function createEnemy(def) {
  const info = ENEMY_INFO[def.type];
  const model = buildEnemyModel(def.type);
  const hw = model.hw, hh = model.hh;
  const flying = info.flying;
  const e = {
    id: nextId++, type: def.type, ability: info.ability, color: info.color, name: info.name, flying,
    x: def.x, y: flying ? def.y : def.y + hh + 0.04,
    baseX: def.x, baseY: flying ? def.y : def.y + hh + 0.04,
    range: def.range == null ? 2.2 : def.range,
    hw, hh, vx: 0, vy: 0, dir: def.dir || (Math.random() < 0.5 ? -1 : 1), phase: Math.random() * 6.28,
    alive: true, state: 'idle', freezeT: 0, iceCd: 0, pullT: 0, model,
    speed: (def.type === 'fire' || def.type === 'super_fire') ? 2.6 : def.type === 'acorn' ? 1.8 : 1.2,
    hopT: 0.4 + Math.random() * 1.2, hitCd: 0,
  };
  model.group.position.set(e.x, e.y, 0);
  dynGroup.add(model.group);
  G.enemies.push(e);
  return e;
}

function removeEnemy(e) {
  if (!e.alive) return;
  e.alive = false;
  if (e.model.group.parent) e.model.group.parent.remove(e.model.group);
}
function killEnemy(e, cause) {
  if (!e.alive) return;
  fx.burst({ x: e.x, y: e.y, color: e.color, count: 12, speed: 5, size: 0.17, life: 0.45 });
  fx.ring(e.x, e.y, 0xffffff, 1.1, 0.22);
  audio.sfx('enemyPop', 45);
  removeEnemy(e);
}
function freezeEnemy(e) {
  if (!e.alive || e.state === 'frozen') return;
  e.state = 'frozen'; e.freezeT = 5.0; e.vy = 0; e.vx = 0; e.iceCd = 0.6;
  e.model.setFrozen(true);
  e.model.group.rotation.z = 0;
  audio.sfx('freeze', 40);
  fx.burst({ x: e.x, y: e.y, color: 0xbfeeff, count: 8, speed: 3, size: 0.11, life: 0.35 });
}
function thawEnemy(e) {
  if (!e.alive) return;
  e.state = 'idle'; e.model.setFrozen(false);
  fx.burst({ x: e.x, y: e.y, color: 0xd8f4ff, count: 5, speed: 2, size: 0.09, life: 0.25 });
}
function kickFrozen(e, dir) {
  if (!e.alive || e.state !== 'frozen') return;
  e.state = 'kicked'; e.vx = (dir || 1) * 13; e.vy = 4.6;
  audio.sfx('enemyPop');
  fx.burst({ x: e.x, y: e.y, color: 0x9fe4ff, count: 6, speed: 3, size: 0.12, life: 0.3 });
}
function shatterEnemy(e) {
  fx.burst({ x: e.x, y: e.y, color: 0x9fe4ff, count: 16, speed: 5.5, size: 0.15, shape: 'cube', life: 0.6, g: 16 });
  audio.sfx('block', 50);
  removeEnemy(e);
}

function createBoss() {
  const arena = G.stage.arena;
  const model = buildBossModel();
  model.group.visible = false;
  dynGroup.add(model.group);
  G.boss = {
    active: false, state: 'dormant', sub: '', timer: 0,
    x: arena.bossSpawn[0], y: arena.bossSpawn[1], baseY: arena.bossSpawn[1],
    hp: 6, maxHp: 6, vy: 0, vx: 0, dir: 1, charges: 0,
    iframe: 0, hurtFlash: 0, squash: 0, tilt: 0, expr: 'angry', lookX: 0, lookY: 0,
    raiseHands: false, touchCd: 0, slowT: 0, model, cycleIdx: 0, dropsSpawned: 0, deadT: 0, bursts: 0, enraged: false,
    groundY: G.stage.ground[0].top, slamY: G.stage.ground[0].top + 1.2,
  };
}
function resetBoss() {
  const b = G.boss; if (!b) return;
  if (b.state === 'dead') return;
  b.active = false; b.state = 'dormant'; b.sub = ''; b.hp = b.maxHp; b.iframe = 0; b.hurtFlash = 0;
  b.squash = 0; b.tilt = 0; b.vx = 0; b.vy = 0; b.raiseHands = false; b.touchCd = 0; b.slowT = 0; b.enraged = false;
  b.x = G.stage.arena.bossSpawn[0]; b.y = G.stage.arena.bossSpawn[1]; b.baseY = G.stage.arena.bossSpawn[1];
  b.model.group.visible = false;
  b.model.setExpr('idle');
  for (const d of G.drops) if (d.alive) removeDrop(d);
  updateBossHUD();
}

function activateBoss() {
  const b = G.boss; if (!b || b.active) return;
  b.active = true; b.state = 'intro'; b.timer = 1.4; b.expr = 'angry';
  b.model.group.visible = true;
  b.model.setExpr('angry');
  showBanner('👑 구름대왕 등장!', 1900, '#7a6ad8');
  audio.sfx('bossJump');
  audio.sfx('bossSlam', 0);
  G.shake = Math.max(G.shake, 0.35);
  updateBossHUD();
}

function damageBoss(dmg, sx) {
  const b = G.boss;
  if (!b || !b.active || b.state === 'dead' || b.state === 'intro' || b.iframe > 0) return false;
  b.hp = Math.max(0, b.hp - dmg);
  b.iframe = 0.38; b.hurtFlash = 0.28; b.squash = 0.4;
  G.shake = Math.max(G.shake, 0.4);
  audio.sfx('bossHit');
  fx.burst({ x: b.x + (sx != null && sx > b.x ? 1 : -1) * 0.8, y: b.y + 0.2, color: 0xffe066, count: 14, speed: 6, size: 0.2, life: 0.5 });
  fx.ring(b.x, b.y, 0xffe066, 2.6, 0.3);
  updateBossHUD();
  if (b.hp <= 0) bossDefeat();
  return true;
}

function bossDefeat() {
  const b = G.boss; if (!b) return;
  b.state = 'dead'; b.deadT = 1.6; b.expr = 'hurt'; b.vx = 0; b.vy = 0; b.bursts = 0; b.raiseHands = false;
  b.model.setExpr('hurt');
  G.hitstop = 0.22; G.shake = 0.85;
  audio.sfx('bossDown');
  fx.ring(b.x, b.y, 0xffe066, 5, 0.6);
  fx.burst({ x: b.x, y: b.y, color: 0xffe066, count: 26, speed: 8, size: 0.24, life: 0.8 });
  for (const d of G.drops) if (d.alive) removeDrop(d);
  for (const e of G.enemies) if (e.alive) removeEnemy(e);
  updateBossHUD();
}

function spawnDrop(x) {
  const group = new THREE.Group();
  const m = new THREE.Mesh(dropGeo, dropMat);
  group.add(m);
  const glow = new THREE.Sprite(dropGlowMat);
  glow.scale.set(1.9, 1.9, 1); glow.position.z = -0.1;
  group.add(glow);
  const groundY = G.stage.ground[0].top;
  const d = { x, y: 12.5, vy: -2.0, vx: 0, landed: false, life: 16, state: 'idle', alive: true, hw: 0.32, hh: 0.32, mesh: group, pullT: 0, groundY };
  group.position.set(d.x, d.y, 0);
  dynGroup.add(group);
  G.drops.push(d);
  return d;
}
function removeDrop(d) {
  if (!d.alive) return;
  d.alive = false;
  if (d.mesh.parent) d.mesh.parent.remove(d.mesh);
}

function spawnProjectile(x, y, vx, vy, dmg, kind, gravity = 0) {
  const mat = kind === 'spore' ? projMatSpore : kind === 'bossstar' ? projMatBoss : projMatSpit;
  const mesh = new THREE.Mesh(projGeo, mat);
  mesh.position.set(x, y, 0);
  mesh.rotation.z = Math.random() * 3;
  dynGroup.add(mesh);
  const pr = { x, y, vx, vy, dmg, kind, r: kind === 'spore' ? 0.26 : 0.34, life: kind === 'spore' ? 1.15 : 2.4, gravity, mesh, alive: true };
  G.projectiles.push(pr);
  return pr;
}
function destroyProjectile(pr) {
  if (!pr.alive) return;
  pr.alive = false;
  if (pr.mesh.parent) pr.mesh.parent.remove(pr.mesh);
  fx.burst({ x: pr.x, y: pr.y, color: pr.kind === 'spore' ? 0xd8ff9a : 0xffe066, count: 5, speed: 2.5, size: 0.11, life: 0.25 });
}

// ================= 시뮬레이션 =================
function simulate(dt) {
  if (G.mode !== 'play') return;
  const p = G.player;
  if (!p) return;
  // 히트스톱 동안에는 입력 엣지를 소비하지 않고 그대로 모아둔다
  if (G.hitstop > 0) { G.hitstop -= dt; for (const key of Object.keys(input)) prevInput[key] = input[key]; return; }
  const k = {
    jump: edge.jump || (input.jump && !prevInput.jump),
    attack: edge.attack || (input.attack && !prevInput.attack),
    down: edge.down || (input.down && !prevInput.down),
    release: edge.release || (input.release && !prevInput.release),
    jumpHeld: input.jump, attackHeld: input.attack, downHeld: input.down, releaseHeld: input.release,
  };
  edge.jump = edge.attack = edge.down = edge.release = false;
  if (k.jump) jumpBuf = 0.13; else jumpBuf = Math.max(0, jumpBuf - dt);
  for (const key of Object.keys(input)) prevInput[key] = input[key];
  G.simTime += dt;
  const t = G.simTime;
  if (G.shake > 0) G.shake = Math.max(0, G.shake - dt * 2.4);

  G.world.updateMotion(t);
  updatePlayer(dt, t, k);
  updateEnemies(dt, t);
  updateDrops(dt, t);
  updateProjectiles(dt);
  updateBoss(dt, t);
  checkCollisions(dt);
  checkGoal();
  if (G.enemies.some((e) => !e.alive)) G.enemies = G.enemies.filter((e) => e.alive);
  if (G.drops.some((d) => !d.alive)) G.drops = G.drops.filter((d) => d.alive);
  if (G.projectiles.some((pr) => !pr.alive)) G.projectiles = G.projectiles.filter((pr) => pr.alive);
}

function inCone(ox, oy, facing, tx, ty, range, spread) {
  const dx = (tx - ox) * facing;
  if (dx < -0.5 || dx > range) return false;
  const dy = Math.abs(ty - oy);
  return dy < spread + Math.max(0, dx) * 0.34;
}

// ---------- 발버둥 둥실(길게 눌러 발버둥 상승) ----------
function doFlutterPulse(p, vyTarget, isTap) {
  if (p.floatMeter <= 0) return false;
  if (p.puffY0 == null) p.puffY0 = p.y;
  // 소프트 상한: puffing 진입 지점보다 너무 높이 오르지 않게
  if (p.y > p.puffY0 + PUFF_MAX_RISE - PUFF_CEIL_MARGIN) return false;
  p.vy = Math.max(p.vy, vyTarget);
  p.floatMeter = Math.max(0, p.floatMeter - (isTap ? 0.16 : 0.04));
  p.puffPulses++;
  p.puffKick = 1;
  G.puffRingCount++;
  const col = p.ability && ABILITY_INFO[p.ability] ? ABILITY_INFO[p.ability].accent : 0xfff0fa;
  fx.puffRing(p.x, p.y + 0.08, col);
  audio.sfx('flutter', 45);
  return true;
}
function endPuff(p, deflate) {
  if (!p.puffing) return;
  p.puffing = false; p.floating = false; p.puffT = 0;
  if (deflate) {
    // 버튼을 떼면 공기방울을 풉 하며 뱉고 자연스럽게 하강
    fx.burst({ x: p.x, y: p.y + 0.5, color: 0xffffff, count: 6, speed: 2.4, size: 0.13, life: 0.32, g: -1.5 });
    audio.sfx('puffOut', 60);
  }
}

function updatePlayer(dt, t, k) {
  const p = G.player, world = G.world;
  const solids = world.solids;
  if (p.invuln > 0) p.invuln -= dt;
  if (p.rollCd > 0) p.rollCd -= dt;
  if (p.slashCd > 0) p.slashCd -= dt;
  if (p.breathCd > 0) p.breathCd = Math.max(0, p.breathCd - dt);
  if (p.ringCd > 0) p.ringCd = Math.max(0, p.ringCd - dt);
  if (p.hurtT > 0) p.hurtT -= dt;
  if (p.puffKick > 0) p.puffKick = Math.max(0, p.puffKick - dt * 7);
  if (p.superCd > 0) p.superCd = Math.max(0, p.superCd - dt);
  if ((p.ability === 'dragon_flare' || p.ability === 'mega_blade') && p.superT > 0) {
    p.superT -= dt;
    if (p.superT <= 0) { p.superT = 0; endSuperAbility('time'); }
  }

  if (p.dead) {
    p.deadT -= dt;
    p.vy -= GRAV * dt;
    p.y += p.vy * dt;
    if (p.deadT <= 0) respawnOrGameover();
    return;
  }

  // ---- 능력 해제 ----
  if (k.release && p.ability) dropAbility();

  // ---- 이동 입력 ----
  const moveDir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  if (p.hurtT <= 0 && p.rollT <= 0) {
    if (moveDir !== 0) p.facing = moveDir;
    let target = RUN_SPEED;
    if (p.inhaling) target = 2.2;
    else if (p.held) target = 5.2;
    else if (p.breathType) target = 1.9;
    else if (p.slashT > 0) target = 3.2;
    const tvx = moveDir * target;
    const acc = (p.onGround ? 62 : 40) * dt;
    if (moveDir !== 0) {
      if (p.vx < tvx) p.vx = Math.min(tvx, p.vx + acc);
      else if (p.vx > tvx) p.vx = Math.max(tvx, p.vx - acc);
    } else {
      const fr = (p.onGround ? 58 : 8) * dt;
      if (p.vx > 0) p.vx = Math.max(0, p.vx - fr); else if (p.vx < 0) p.vx = Math.min(0, p.vx + fr);
    }
  }

  // ---- 공격 / 변신 기술 트리거 ----
  const ability = p.ability;
  if (k.attack) {
    if (p.held) spitHeld();
    else if (ability === 'sword' && p.slashT <= 0 && p.slashCd <= 0) startSlash();
    else if (ability === 'acorn' && p.rollT <= 0 && p.rollCd <= 0) startRoll();
    else if (ability === 'mushroom' && p.ringCd <= 0) sporeRing();
    else if (ability === 'dragon_flare' && p.superCd <= 0) startSuperAttack('dragon_flare');
    else if (ability === 'mega_blade' && p.superCd <= 0) startSuperAttack('mega_blade');
  }
  if (k.down && p.held) swallowHeld();

  // ---- 브레스 (불꽃/얼음) ----
  if ((ability === 'fire' || ability === 'ice') && k.attackHeld && p.breathCd <= 0) {
    if (!p.breathType) { p.breathType = ability; p.breathT = 0; p.breathFxT = 0; }
    p.breathT += dt;
    breathTick(dt, p.breathType);
    if (p.breathT >= 1.1) { p.breathType = null; p.breathT = 0; p.breathCd = 0.32; }
  } else if (p.breathType) {
    p.breathType = null; p.breathT = 0; p.breathCd = 0.16;
  }

  // ---- 흡입 ----
  const wantInhale = !ability && !p.held && k.attackHeld && p.hurtT <= 0 && p.rollT <= 0;
  if (wantInhale) {
    if (!p.inhaling) { p.inhaling = true; p.inhaleT = 0; p.inhaleRingT = 0; p.inhaleSfxT = 0; audio.sfx('inhale'); }
    p.inhaleT += dt;
    p.inhaleRingT += dt; p.inhaleSfxT += dt;
    if (p.inhaleRingT >= 0.07) {
      p.inhaleRingT = 0;
      fx.windRing(p.x + p.facing * 0.5, p.y + 0.56, p.facing, 0xffd6ea);
    }
    if (p.inhaleSfxT >= 0.34) { p.inhaleSfxT = 0; audio.sfx('inhale', 20); }
  } else if (p.inhaling) {
    p.inhaling = false;
  }

  // ---- 점프 / 발버둥 둥실 ----
  if (p.rollT > 0) {
    // 구르기 중: 자동 이동
    p.rollT -= dt;
    p.vx = p.facing * ROLL_SPEED;
    if (p.rollT <= 0) { p.rollT = 0; p.vx *= 0.35; }
  } else if (p.hurtT <= 0) {
    if (jumpBuf > 0 && (p.onGround || p.coyote > 0)) {
      jumpBuf = 0;
      // 머금은 상태에서는 둥실 불가 · 묵직한 점프
      p.vy = (ability === 'mushroom' ? JUMP_V_MUSH : JUMP_V) * (p.held ? 0.9 : 1);
      p.onGround = false; p.coyote = 0; p.riding = null; p.airTime = 0; p.floatMeter = PUFF_STAMINA;
      p.floating = false; p.puffing = false; p.puffT = 0; p.puffY0 = null; p.puffPulses = 0; p.puffKick = 0;
      audio.sfx(ability === 'mushroom' ? 'bounce' : 'jump');
      fx.puff(p.x, p.y + 0.1, 0xffffff, 0.3);
      if (p.inhaling) p.inhaling = false;
    }
  }
  // 짧은 점프(버튼 떼면 상승 감소)
  if (!k.jumpHeld && p.vy > 0 && !p.onGround && !p.puffing) p.vy -= 34 * dt;

  // ---- 발버둥 둥실: 공중에서 점프를 꾹 누르면 볼이 빵빵해지며 발버둥 상승 ----
  p.floating = p.puffing;
  // 1) 공중에서 다시 탭(연타): 누를 때마다 즉시 파닥 상승 펄스 1회
  if (k.jump && !p.onGround && p.rollT <= 0 && p.hurtT <= 0 && !p.held && p.airTime > 0.06 && p.floatMeter > 0 && !p.puffing) {
    doFlutterPulse(p, PUFF_TAP_VY, true);
  }
  // 2) 꾹 누르기: 정점 부근에서 puffing 진입 → 일정 리듬(0.24초)으로 둥실 상승 펄스
  const canHoldPuff = !p.onGround && p.rollT <= 0 && p.hurtT <= 0 && !p.dead && !p.held && p.floatMeter > 0 && k.jumpHeld;
  if (!p.puffing && canHoldPuff && p.airTime > 0.08 && p.vy <= PUFF_ENTER_VY) {
    p.puffing = true; p.puffT = 0; p.puffY0 = p.y; p.puffPulses = 0; p.puffKick = 0;
  }
  if (p.puffing) {
    if (!canHoldPuff) {
      endPuff(p, !k.jumpHeld && !p.onGround);
    } else {
      p.floatMeter = Math.max(0, p.floatMeter - dt);
      p.puffT -= dt;
      if (p.puffT <= 0) {
        p.puffT += PUFF_INTERVAL;
        doFlutterPulse(p, PUFF_VY, false);
      }
      if (p.floatMeter <= 0) endPuff(p, false);
    }
  }
  p.floating = p.puffing;
  // 중력
  if (!p.onGround) {
    p.vy -= GRAV * dt;
    if (p.vy < -MAX_FALL) p.vy = -MAX_FALL;
    p.airTime += dt;
  } else {
    p.airTime = 0;
  }
  if (p.onGround) p.coyote = 0.08; else p.coyote = Math.max(0, p.coyote - dt);

  // ---- 변신 기술 지속 효과 ----
  if (p.slashT > 0) {
    p.slashT -= dt / 0.24;
    if (p.slashT > 0.22) slashHits();
    if (p.slashT <= 0) p.slashT = 0;
  }
  if (p.rollT > 0) rollHits();

  // ---- 구름 발판 이동분 태우기 ----
  if (p.riding && p.riding.kind === 'cloud' && p.riding.alive && p.riding.ref) {
    p.x += p.riding.ref.dx || 0;
    p.y += p.riding.ref.dy || 0;
  }

  // ---- 이동 & 충돌 ----
  p.x += p.vx * dt;
  resolveHorizontal(p, solids);
  if (G.boss && G.boss.active && G.boss.state !== 'dead') {
    const a = G.stage.arena;
    p.x = clamp(p.x, a.x0 + 0.5, a.x1 - 0.5);
  }
  p.x = clamp(p.x, 0.35, G.stage.width - 0.35);

  const prevY = p.y;
  p.y += p.vy * dt;
  // 점프 버섯 패드 (지면 충돌 전에 체크)
  if (p.vy <= 0) {
    for (const m of world.mushrooms) {
      if (Math.abs(p.x - m.x) < m.w + 0.18 && prevY >= m.top - 0.04 && p.y <= m.top && p.y > m.top - 0.5) {
        p.y = m.top; p.vy = 20.8; p.onGround = false; p.riding = null; p.floatMeter = PUFF_STAMINA; p.airTime = 0;
        p.puffing = false; p.puffY0 = null; p.puffT = 0; p.floating = false;
        m.sq = 1;
        audio.sfx('bounce');
        fx.ring(m.x, m.top - 0.1, 0xffd0d8, 1.5, 0.3);
        fx.burst({ x: m.x, y: m.top, color: 0xffffff, count: 5, speed: 2.5, size: 0.1, life: 0.3, g: 4 });
      }
    }
  }
  const wasGround = p.onGround;
  const impactVy = p.vy;
  p.onGround = false; p.riding = null;
  resolveVertical(p, solids);
  if (p.onGround) {
    p.floatMeter = PUFF_STAMINA;
    p.puffing = false; p.floating = false; p.puffY0 = null; p.puffT = 0; p.puffKick = 0;
    if (!wasGround && impactVy < -6) {
      popo.onLand(-impactVy);
      if (impactVy < -13) audio.sfx('land');
      if (impactVy < -16) fx.burst({ x: p.x, y: p.y + 0.05, color: 0xffffff, count: 5, speed: 2.2, size: 0.1, life: 0.3, g: 6, up: 1 });
    }
  }

  // ---- 바다 추락 ----
  if (p.y < -4.6 && !p.dead) {
    p.hp = 0;
    diePlayer();
    return;
  }

  // ---- 흡입 끌어오기 ----
  if (p.inhaling) inhalePull(dt);
}

function resolveHorizontal(p, solids) {
  const half = p.w / 2;
  for (const s of solids) {
    if (!s.alive) continue;
    if (p.x + half <= s.x0 + 0.0005 || p.x - half >= s.x1 - 0.0005) continue;
    if (p.y + p.h <= s.y0 + 0.0005 || p.y >= s.y1 - 0.0005) continue;
    if (p.vx > 0) { p.x = s.x0 - half - 0.001; p.vx = 0; }
    else if (p.vx < 0) { p.x = s.x1 + half + 0.001; p.vx = 0; }
    else {
      if (p.x < (s.x0 + s.x1) / 2) p.x = s.x0 - half - 0.001; else p.x = s.x1 + half + 0.001;
    }
  }
}

function resolveVertical(p, solids) {
  const half = p.w / 2;
  for (const s of solids) {
    if (!s.alive) continue;
    if (p.x + half <= s.x0 + 0.0005 || p.x - half >= s.x1 - 0.0005) continue;
    if (p.y + p.h <= s.y0 + 0.0005 || p.y >= s.y1 - 0.0005) continue;
    if (p.vy <= 0) {
      p.y = s.y1; p.vy = 0; p.onGround = true; p.riding = s;
    } else {
      p.y = s.y0 - p.h; p.vy = 0;
      if (s.kind === 'block' && s.ref) { audio.sfx('bump', 80); }
    }
  }
  // 표면에 딱 붙어 있어 중력 이동이 없던 스텝에서도 접지 상태 유지
  if (!p.onGround && p.vy <= 0) {
    for (const s of solids) {
      if (!s.alive) continue;
      if (p.x + half <= s.x0 + 0.0005 || p.x - half >= s.x1 - 0.0005) continue;
      if (p.y <= s.y1 + 0.04 && p.y >= s.y1 - 0.3 && p.y + p.h > s.y0) {
        p.y = s.y1; p.vy = 0; p.onGround = true; p.riding = s; break;
      }
    }
  }
}

// ---------- 능력 & 공격 ----------
function dropAbility() {
  const p = G.player;
  if (!p.ability) return;
  const color = ABILITY_INFO[p.ability] ? ABILITY_INFO[p.ability].color : 0xffffff;
  p.ability = null; p.breathType = null; p.breathT = 0; p.slashT = 0; p.rollT = 0;
  p.superT = 0; p.superUses = 0; p.superCd = 0;
  popo.setAbility(null);
  fx.ring(p.x, p.y + 0.5, color, 1.6, 0.3);
  fx.burst({ x: p.x, y: p.y + 0.5, color, count: 10, speed: 3.5, size: 0.14, life: 0.35, g: 4 });
  audio.sfx('release');
  updateHUD();
}

// 능력 장착(일반 5종 / 슈퍼 2종)
function equipAbility(name) {
  const p = G.player;
  const info = ABILITY_INFO[name];
  if (!info) return;
  p.ability = name;
  p.superT = info.super ? SUPER_TIME : 0;
  p.superUses = info.super ? SUPER_USES : 0;
  p.superCd = 0;
  popo.setAbility(name);
}

function spitHeld() {
  const p = G.player, h = p.held;
  if (!h) return;
  p.held = null;
  const isBossStar = !!h.star;
  const pr = spawnProjectile(p.x + p.facing * 0.72, p.y + 0.56, p.facing * 15.5, 0, isBossStar ? 2 : 1, isBossStar ? 'bossstar' : 'spit', 0);
  pr.mesh.rotation.z = 0;
  audio.sfx('spit');
  fx.ring(p.x + p.facing * 0.7, p.y + 0.56, h.color || 0xffe066, 1.0, 0.22);
  fx.burst({ x: p.x + p.facing * 0.7, y: p.y + 0.56, color: h.color || 0xffe066, count: 5, speed: 3, size: 0.1, life: 0.25, g: 0 });
  updateHUD();
}

function swallowHeld() {
  const p = G.player, h = p.held;
  if (!h) return;
  p.held = null;
  if (h.star || !h.ability) {
    // 별을 삼키면 별 점수 +2
    G.starCount += 2;
    audio.sfx('star');
    fx.ring(p.x, p.y + 0.5, 0xffe066, 1.3, 0.3);
    updateHUD();
    return;
  }
  const info = ABILITY_INFO[h.ability];
  equipAbility(h.ability);
  G.hitstop = info.super ? 0.26 : 0.17;
  p.invuln = Math.max(p.invuln, info.super ? 1.4 : 1.05);
  G.shake = Math.max(G.shake, info.super ? 0.5 : 0.32);
  audio.sfx(info.super ? 'superTransform' : 'transform');
  fx.ring(p.x, p.y + 0.5, info.color, info.super ? 4.0 : 2.8, 0.45);
  fx.ring(p.x, p.y + 0.5, info.super ? 0x8a7cff : 0xffffff, info.super ? 2.8 : 1.7, 0.3);
  if (info.super) fx.ring(p.x, p.y + 0.5, 0xffe27a, 5.2, 0.55);
  fx.burst({ x: p.x, y: p.y + 0.5, color: info.color, count: info.super ? 30 : 20, speed: info.super ? 8 : 6, size: 0.18, life: 0.55, g: 6 });
  fx.burst({ x: p.x, y: p.y + 0.5, color: info.accent, count: info.super ? 18 : 10, speed: 4, size: 0.16, life: 0.5, g: 2, shape: 'star' });
  showBanner(info.super ? info.banner : `${info.name} 변신!`, info.super ? 1800 : 1400, info.ui);
  updateHUD();
}

function startSlash() {
  const p = G.player;
  p.slashT = 1; p.slashCd = 0.4;
  audio.sfx('slash');
  fx.slash(p.x + p.facing * 0.95, p.y + 0.55, p.facing, 0x9fffdc);
}

function slashHits() {
  const p = G.player;
  const x0 = p.facing > 0 ? p.x + 0.05 : p.x - 2.1;
  const y0 = p.y - 0.35, w = 2.05, h = 1.9;
  for (const b of G.world.blocks) {
    if (!b.alive) continue;
    if (overlapBox(x0, y0, w, h, b.x0, b.y0, 1, 1)) breakBlock(b, 'slash');
  }
  for (const e of G.enemies) {
    if (!e.alive || e.state === 'pulled' || e.state === 'kicked') continue;
    if (overlapBox(x0, y0, w, h, e.x - e.hw, e.y - e.hh, e.hw * 2, e.hh * 2)) {
      if (e.state === 'frozen') kickFrozen(e, p.facing); else killEnemy(e, 'slash');
    }
  }
  if (G.boss && G.boss.active && G.boss.state !== 'dead' && overlapBox(x0, y0, w, h, G.boss.x - 1.55, G.boss.y - 1.15, 3.1, 2.3)) {
    damageBoss(1, p.x);
  }
}

function startRoll() {
  const p = G.player;
  p.rollT = 0.62; p.rollCd = 0.85; p.rollBossHit = false;
  audio.sfx('dash');
  fx.ring(p.x, p.y + 0.45, 0xd08a4a, 1.4, 0.25);
}

function rollHits() {
  const p = G.player;
  const x0 = p.x - 0.62, y0 = p.y - 0.15, w = 1.24, h = 1.25;
  for (const b of G.world.blocks) {
    if (!b.alive) continue;
    if (overlapBox(x0, y0, w, h, b.x0, b.y0, 1, 1)) breakBlock(b, 'roll');
  }
  for (const e of G.enemies) {
    if (!e.alive || e.state === 'pulled' || e.state === 'kicked') continue;
    if (overlapBox(x0, y0, w, h, e.x - e.hw, e.y - e.hh, e.hw * 2, e.hh * 2)) {
      if (e.state === 'frozen') kickFrozen(e, p.facing); else killEnemy(e, 'roll');
    }
  }
  if (!p.rollBossHit && G.boss && G.boss.active && G.boss.state !== 'dead' && overlapBox(x0, y0, w, h, G.boss.x - 1.55, G.boss.y - 1.15, 3.1, 2.3)) {
    if (damageBoss(1, p.x)) p.rollBossHit = true;
  }
}

function sporeRing() {
  const p = G.player;
  p.ringCd = 0.72;
  const cx = p.x, cy = p.y + 0.55;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    spawnProjectile(cx + Math.cos(a) * 0.5, cy + Math.sin(a) * 0.5, Math.cos(a) * 9.5, Math.sin(a) * 9.5, 1, 'spore', 0);
  }
  audio.sfx('ring');
  fx.ring(cx, cy, 0xd8ff9a, 1.8, 0.32);
  G.shake = Math.max(G.shake, 0.12);
}

// ---------- 슈퍼 변신: 화염 용오름 / 별빛 대검 ----------
function endSuperAbility() {
  const p = G.player;
  if (!p || !p.ability) return;
  dropAbility();
}

function startSpeedLines(ms = 620) {
  const el = document.getElementById('speedLines');
  if (!el) return;
  el.classList.remove('hidden', 'run');
  void el.offsetWidth;
  el.classList.add('run');
  if (startSpeedLines._t) clearTimeout(startSpeedLines._t);
  startSpeedLines._t = setTimeout(() => { el.classList.add('hidden'); el.classList.remove('run'); startSpeedLines._t = null; }, ms);
}

function superSweep(x0, y0, w, h, bossDmg) {
  const p = G.player;
  for (const b of G.world.blocks) {
    if (!b.alive) continue;
    if (overlapBox(x0, y0, w, h, b.x0, b.y0, 1, 1)) breakBlock(b, 'super');
  }
  for (const e of G.enemies) {
    if (!e.alive || e.state === 'pulled' || e.state === 'kicked') continue;
    if (overlapBox(x0, y0, w, h, e.x - e.hw, e.y - e.hh, e.hw * 2, e.hh * 2)) killEnemy(e, 'super');
  }
  if (G.boss && G.boss.active && G.boss.state !== 'dead' && overlapBox(x0, y0, w, h, G.boss.x - 1.55, G.boss.y - 1.15, 3.1, 2.3)) {
    damageBoss(bossDmg, p.x);
  }
}

function startSuperAttack(kind) {
  const p = G.player, dir = p.facing;
  if (p.superUses <= 0) { endSuperAbility(); return; }
  p.superUses = Math.max(0, p.superUses - 1);
  p.superCd = SUPER_CD;
  G.superUseCount++;
  if (kind === 'dragon_flare') {
    // 화염 용오름: 짧은 히트스톱 + 카메라 줌/흔들림 + 거대 불꽃 기둥·별 불꽃이 앞쪽을 쓸어버린다
    G.hitstop = 0.15; G.shake = Math.max(G.shake, 0.55); G.camKick = 0.38;
    audio.sfx('dragonFlare');
    const bx = p.x + dir * 0.7, by = p.y;
    const flameCols = [0xff4a1e, 0xff6a1e, 0xff9a2a, 0xffd24a, 0xffe97a];
    // 궁뚤거리며 솟아오르는 거대 불꽃 기둥
    for (let i = 0; i < 54; i++) {
      const u = Math.random();
      const dx = u * 7.4;
      const swirl = Math.sin(u * 7.5 + i) * 0.55;
      fx._push({
        kind: 'flame', x: bx + dir * dx, y: by - 0.3 + Math.random() * 5.4 + u * 0.3 + swirl * 0.5, z: 0.2 + Math.random() * 0.6,
        vx: dir * (2.2 + Math.random() * 3.6), vy: 2.6 + Math.random() * 3.8, g: -3.4,
        life: 0.42 + Math.random() * 0.4, s0: 0.4 + Math.random() * 0.3, s1: 1.35 + Math.random() * 1.2,
        color: flameCols[Math.floor(Math.random() * flameCols.length)], opacity: 0.93,
      });
    }
    // 휘쓸리는 큰 반투명 별 불꽃들
    for (let i = 0; i < 6; i++) {
      fx._push({
        kind: 'star', x: bx + dir * (1.0 + i * 1.15), y: by + 0.7 + (i % 3) * 0.95 + Math.random() * 0.5, z: 0.42 + i * 0.02,
        vx: dir * 2.6, vy: 0.7 + Math.random() * 1.1, rz: Math.random() * 6.28, spin: 4.2 * dir,
        life: 0.5 + Math.random() * 0.16, s0: 0.65, s1: 1.55 + (i % 2) * 0.5,
        color: i % 2 ? 0xffc84a : 0xff7a3a, opacity: 0.8,
      });
    }
    fx.ring(p.x + dir * 1.1, p.y + 0.7, 0xffb04a, 4.4, 0.45);
    fx.ring(p.x + dir * 2.2, p.y + 0.9, 0x8a7cff, 5.8, 0.5);
    fx.burst({ x: p.x + dir * 2.6, y: p.y + 1.0, color: 0xffd24a, count: 22, speed: 9.5, size: 0.24, life: 0.55, g: 2 });
    const x0 = dir > 0 ? p.x - 0.8 : p.x - 7.6;
    superSweep(x0, p.y - 1.4, 8.6, 7.8, 3);
  } else {
    // 별빛 대검: 초대형 하늘빛 3D 대검을 위에서 아래로 크게 내려치기
    G.hitstop = 0.22; G.shake = Math.max(G.shake, 0.8); G.camKick = 0.5;
    audio.sfx('megaBlade');
    startSpeedLines(900);
    G.superFx = { type: 'mega_blade', t: 0, dur: 0.5, x: p.x, y: p.y, facing: dir };
    for (let i = 0; i < 4; i++) {
      fx._push({
        kind: 'slash', x: p.x + dir * (1.5 + i * 1.15), y: p.y + 0.8 + i * 0.55, z: 0.34 + i * 0.02,
        vx: dir * 2.8, rz: dir > 0 ? -Math.PI * 0.575 : Math.PI * 0.575,
        s0: 1.3 + i * 0.4, s1: 3.2 + i * 0.55, life: 0.3 + i * 0.02,
        color: i === 1 ? 0xffffff : (i % 2 ? 0xa8f0ff : 0x8fdcff), opacity: 0.92, spin: 2 * dir,
      });
    }
    fx.ring(p.x + dir * 1.5, p.y + 0.9, 0x9fe8ff, 5.4, 0.42);
    fx.ring(p.x + dir * 1.5, p.y + 0.9, 0xd8c8ff, 3.6, 0.32);
    fx.burst({ x: p.x + dir * 2.4, y: p.y + 1.0, color: 0xa8f0ff, count: 24, speed: 10.5, size: 0.22, life: 0.5, g: 2, shape: 'star' });
    const x0 = dir > 0 ? p.x - 0.8 : p.x - 8.4;
    superSweep(x0, p.y - 1.4, 9.4, 7.8, 3);
  }
  updateHUD();
  if (p.superUses <= 0) {
    // 마지막 한 방 뒤에는 여운을 주고 해제
    p.superT = 0;
    setTimeout(() => { if (G.player === p && p.superUses <= 0 && (p.ability === 'dragon_flare' || p.ability === 'mega_blade')) endSuperAbility(); }, 0);
  }
}

function breathTick(dt, type) {
  const p = G.player;
  const mx = p.x + p.facing * 0.55, my = p.y + 0.56;
  const range = type === 'fire' ? 4.3 : 4.0;
  // 파티클
  p.breathFxT += dt;
  while (p.breathFxT >= 0.019) {
    p.breathFxT -= 0.019;
    const d = 0.5 + Math.random() * 3.4;
    const spreadY = (Math.random() - 0.5) * (0.5 + d * 0.3);
    if (type === 'fire') {
      fx._push({
        kind: 'flame', x: mx + p.facing * (0.2 + Math.random() * 0.6), y: my + (Math.random() - 0.5) * 0.28, z: 0.35,
        vx: p.facing * (7.5 + Math.random() * 5), vy: spreadY * 2.4, g: -2.0, drag: 0,
        life: 0.38, s0: 0.3, s1: 0.86, color: [0xff5a1e, 0xff7a1e, 0xffa62a, 0xffd23a][Math.floor(Math.random() * 4)], opacity: 0.92,
      });
    } else {
      fx._push({
        kind: 'ice', x: mx + p.facing * (0.2 + Math.random() * 0.6), y: my + (Math.random() - 0.5) * 0.24, z: 0.35,
        vx: p.facing * (5.5 + Math.random() * 4), vy: spreadY * 2.0, g: 0.5,
        life: 0.4, s0: 0.2, s1: 0.58, color: [0x8fdcff, 0x6fcaff, 0xd8f4ff, 0xffffff][Math.floor(Math.random() * 4)], opacity: 0.9,
      });
    }
  }
  audio.sfx(type === 'fire' ? 'fire' : 'ice', 130);
  // 블록
  for (const b of G.world.blocks) {
    if (!b.alive) continue;
    if (type === 'fire' && b.kind === 'star' && inCone(mx, my, p.facing, b.x, b.y, range, 1.2)) breakBlock(b, 'fire');
  }
  // 적
  for (const e of G.enemies) {
    if (!e.alive || e.state === 'pulled' || e.state === 'kicked') continue;
    if (!inCone(mx, my, p.facing, e.x, e.y, range + 0.3, 0.85)) continue;
    if (type === 'fire') {
      if (e.state === 'frozen') kickFrozen(e, p.facing); else killEnemy(e, 'fire');
    } else {
      if (e.state === 'frozen') { if (e.iceCd <= 0) kickFrozen(e, p.facing); }
      else freezeEnemy(e);
    }
  }
  // 보스
  if (G.boss && G.boss.active && G.boss.state !== 'dead' && inCone(mx, my, p.facing, G.boss.x, G.boss.y, range + 1.4, 1.6)) {
    if (type === 'fire') damageBoss(1, p.x);
    else G.boss.slowT = Math.max(G.boss.slowT, 1.4);
  }
}

function inhalePull(dt) {
  const p = G.player;
  const mx = p.x + p.facing * 0.55, my = p.y + 0.56;
  for (const e of G.enemies) {
    if (!e.alive || e.state !== 'idle') continue;
    if (inCone(mx, my, p.facing, e.x, e.y, 5.0, 0.9)) { e.state = 'pulled'; e.pullT = 0; }
  }
  for (const d of G.drops) {
    if (!d.alive || d.state !== 'idle') continue;
    if (inCone(mx, my, p.facing, d.x, d.y, 5.0, 0.9)) { d.state = 'pulled'; d.pullT = 0; }
  }
  for (const b of G.world.blocks) {
    if (b.alive && b.kind === 'star' && inCone(mx, my, p.facing, b.x, b.y, 4.8, 1.15)) breakBlock(b, 'inhale');
  }
  for (const s of G.world.stars) {
    if (s.taken) continue;
    if (inCone(mx, my, p.facing, s.x, s.y, 3.2, 1.2)) collectStar(s);
  }
}

function breakBlock(b, cause) {
  if (!b.alive) return;
  b.alive = false;
  if (b.solid) b.solid.alive = false;
  if (b.mesh.parent) b.mesh.parent.remove(b.mesh);
  const isStar = b.kind === 'star';
  fx.burst({ x: b.x, y: b.y, color: isStar ? 0xffc63a : 0x9aa5bd, count: 7, speed: 5, size: 0.22, shape: 'cube', life: 0.6, g: 22 });
  if (isStar) fx.burst({ x: b.x, y: b.y, color: 0xfff0a0, count: 8, speed: 4, size: 0.13, life: 0.4, g: 4 });
  G.shake = Math.max(G.shake, 0.16);
  audio.sfx('block', 35);
  if (isStar) { G.starCount += 1; updateHUD(); }
}

function collectStar(s) {
  if (s.taken) return;
  s.taken = true; s.mesh.visible = false;
  G.starCount += 1;
  audio.sfx('star', 35);
  fx.burst({ x: s.x, y: s.y, color: 0xffe24a, count: 6, speed: 2.6, size: 0.12, life: 0.3, g: 2 });
  updateHUD();
}
function collectGear(g) {
  if (g.taken) return;
  g.taken = true; g.mesh.visible = false;
  const i = G.world.gears.indexOf(g);
  if (i >= 0) G.gearTaken[i] = true;
  G.gearCount = G.gearTaken.filter(Boolean).length;
  audio.sfx('gear');
  fx.ring(g.x, g.y, 0xffd45e, 2.0, 0.42);
  fx.burst({ x: g.x, y: g.y, color: 0xffd45e, count: 14, speed: 4.5, size: 0.16, life: 0.5, g: 4 });
  updateHUD();
}

// ---------- 적 갱신 ----------
function updateEnemies(dt, t) {
  const p = G.player, world = G.world;
  for (const e of G.enemies) {
    if (!e.alive) continue;
    const model = e.model;
    if (e.state === 'frozen') {
      e.freezeT -= dt;
      if (e.iceCd > 0) e.iceCd -= dt;
      if (e.freezeT <= 0) thawEnemy(e);
      continue;
    }
    if (e.state === 'pulled') {
      const mx = p.x + p.facing * 0.55, my = p.y + 0.55;
      const dx = mx - e.x, dy = my - e.y;
      const d = Math.hypot(dx, dy) || 0.001;
      e.x += (dx / d) * 11 * dt; e.y += (dy / d) * 11 * dt;
      e.pullT += dt;
      if (d < 0.6) {
        if (!p.held) {
          p.held = { type: e.type, ability: e.ability, color: e.color, name: e.name, star: false };
          audio.sfx('gulp');
          fx.ring(p.x, p.y + 0.5, e.color, 0.9, 0.25);
          updateHUD();
        }
        removeEnemy(e);
        continue;
      }
      if (!p.inhaling || e.pullT > 1.8) { e.state = 'idle'; }
      model.group.position.set(e.x, e.y, 0);
      model.group.scale.setScalar(0.88);
      continue;
    }
    if (e.state === 'kicked') {
      e.vy -= GRAV * dt;
      e.x += e.vx * dt; e.y += e.vy * dt;
      model.group.position.set(e.x, e.y, 0);
      model.group.rotation.z += dt * 11 * Math.sign(e.vx || 1);
      let hit = false;
      for (const o of G.enemies) {
        if (o === e || !o.alive || o.state === 'frozen' || o.state === 'pulled' || o.state === 'kicked') continue;
        if (overlapBox(e.x - e.hw, e.y - e.hh, e.hw * 2, e.hh * 2, o.x - o.hw, o.y - o.hh, o.hw * 2, o.hh * 2)) { killEnemy(o, 'kick'); hit = true; break; }
      }
      if (!hit && G.boss && G.boss.active && G.boss.state !== 'dead' && overlapBox(e.x - e.hw, e.y - e.hh, e.hw * 2, e.hh * 2, G.boss.x - 1.55, G.boss.y - 1.15, 3.1, 2.3)) { damageBoss(2, e.x); hit = true; }
      if (!hit) {
        for (const b of world.blocks) if (b.alive && overlapBox(e.x - e.hw, e.y - e.hh, e.hw * 2, e.hh * 2, b.x0, b.y0, 1, 1)) { breakBlock(b, 'kick'); hit = true; break; }
      }
      if (!hit) {
        for (const s of world.solids) {
          if (!s.alive || s.kind === 'block') continue;
          if (overlapBox(e.x - e.hw, e.y - e.hh, e.hw * 2, e.hh * 2, s.x0, s.y0, s.x1 - s.x0, s.y1 - s.y0)) { hit = true; break; }
        }
      }
      if (hit || e.x < -2 || e.x > G.stage.width + 2 || e.y < -5) shatterEnemy(e);
      continue;
    }
    // 일반 AI
    model.group.scale.setScalar(1);
    if (e.flying) {
      if (e.type === 'blade' || e.type === 'super_blade') {
        e.x = e.baseX + Math.sin(t * 1.5 + e.phase) * e.range;
        e.y = e.baseY + Math.sin(t * 3.1 + e.phase) * 0.4;
        e.dir = Math.cos(t * 1.5 + e.phase) >= 0 ? 1 : -1;
      } else {
        e.x = e.baseX + Math.sin(t * 1.0 + e.phase) * e.range;
        e.y = e.baseY + Math.sin(t * 2.4 + e.phase) * 0.55;
        e.dir = Math.cos(t * 1.0 + e.phase) >= 0 ? 1 : -1;
      }
    } else {
      e.x += e.dir * e.speed * dt;
      if (e.x > e.baseX + e.range) { e.x = e.baseX + e.range; e.dir = -1; }
      if (e.x < e.baseX - e.range) { e.x = e.baseX - e.range; e.dir = 1; }
      if (e.type === 'mushroom' || e.type === 'fire' || e.type === 'super_fire') {
        e.hopT -= dt;
        if (e.hopT <= 0 && e.y <= e.baseY + 0.02 && e.vy === 0) {
          e.vy = e.type === 'mushroom' ? 10.0 : 7.5;
          e.hopT = e.type === 'mushroom' ? 1.25 : (e.type === 'super_fire' ? 1.5 : 1.9);
        }
        if (e.y > e.baseY + 0.01 || e.vy > 0) {
          e.vy -= GRAV * dt; e.y += e.vy * dt;
          if (e.y <= e.baseY) { e.y = e.baseY; e.vy = 0; }
        } else { e.y = e.baseY; e.vy = 0; }
      }
    }
    model.group.position.set(e.x, e.y, 0);
    model.animate(dt, e, t);
  }
}

function updateDrops(dt, t) {
  const p = G.player;
  for (const d of G.drops) {
    if (!d.alive) continue;
    if (d.state === 'pulled') {
      const mx = p.x + p.facing * 0.55, my = p.y + 0.55;
      const dx = mx - d.x, dy = my - d.y;
      const dist = Math.hypot(dx, dy) || 0.001;
      d.x += (dx / dist) * 11.5 * dt; d.y += (dy / dist) * 11.5 * dt;
      d.pullT += dt;
      if (dist < 0.6) {
        if (!p.held) {
          p.held = { type: 'star', ability: null, color: 0xffd23a, name: '별', star: true };
          audio.sfx('gulp');
          fx.ring(p.x, p.y + 0.5, 0xffd23a, 0.9, 0.25);
          updateHUD();
        }
        removeDrop(d);
        continue;
      }
      if (!p.inhaling || d.pullT > 1.8) d.state = 'idle';
      d.mesh.position.set(d.x, d.y, 0);
      d.mesh.rotation.y = t * 5;
      continue;
    }
    if (!d.landed) {
      d.vy -= 30 * dt;
      d.x += d.vx * dt; d.y += d.vy * dt;
      d.mesh.rotation.y = t * 6;
      if (d.y <= d.groundY + 0.42) {
        d.y = d.groundY + 0.42; d.landed = true; d.vy = 0; d.life = 14;
        fx.ring(d.x, d.groundY + 0.3, 0xffe9a0, 1.1, 0.3);
      }
    } else {
      d.life -= dt;
      d.y = d.groundY + 0.42 + Math.sin(t * 4 + d.x) * 0.08;
      d.mesh.rotation.y = t * 3;
      if (d.life <= 0) {
        fx.burst({ x: d.x, y: d.y, color: 0xffe066, count: 6, speed: 2, size: 0.12, life: 0.35 });
        removeDrop(d);
        continue;
      }
    }
    d.mesh.position.set(d.x, d.y, 0);
  }
}

function updateProjectiles(dt) {
  const world = G.world;
  for (const pr of G.projectiles) {
    if (!pr.alive) continue;
    pr.life -= dt;
    if (pr.life <= 0) { destroyProjectile(pr); continue; }
    pr.x += pr.vx * dt; pr.y += pr.vy * dt;
    if (pr.gravity) pr.vy -= pr.gravity * dt;
    pr.mesh.position.set(pr.x, pr.y, 0);
    pr.mesh.rotation.z += dt * 16 * (pr.kind === 'spore' ? 1 : Math.sign(pr.vx || 1));
    let hit = false;
    // 블록
    for (const b of world.blocks) {
      if (b.alive && overlapBox(pr.x - pr.r, pr.y - pr.r, pr.r * 2, pr.r * 2, b.x0, b.y0, 1, 1)) { breakBlock(b, 'star'); hit = true; break; }
    }
    if (hit) { destroyProjectile(pr); continue; }
    // 적
    for (const e of G.enemies) {
      if (!e.alive || e.state === 'pulled' || e.state === 'kicked') continue;
      if (overlapBox(pr.x - pr.r, pr.y - pr.r, pr.r * 2, pr.r * 2, e.x - e.hw, e.y - e.hh, e.hw * 2, e.hh * 2)) {
        if (e.state === 'frozen') kickFrozen(e, Math.sign(pr.vx) || 1); else killEnemy(e, 'star');
        hit = true; break;
      }
    }
    if (hit) { destroyProjectile(pr); continue; }
    // 보스
    if (G.boss && G.boss.active && G.boss.state !== 'dead' && overlapBox(pr.x - pr.r, pr.y - pr.r, pr.r * 2, pr.r * 2, G.boss.x - 1.55, G.boss.y - 1.15, 3.1, 2.3)) {
      damageBoss(pr.dmg, pr.x);
      destroyProjectile(pr);
      continue;
    }
    // 지형
    for (const s of world.solids) {
      if (!s.alive || s.kind === 'block') continue;
      if (pr.x + pr.r > s.x0 && pr.x - pr.r < s.x1 && pr.y + pr.r > s.y0 && pr.y - pr.r < s.y1) { hit = true; break; }
    }
    if (hit) destroyProjectile(pr);
  }
}

function chooseBossPattern(b) {
  const p = G.player;
  const opts = b.enraged ? ['jump', 'rain', 'charge', 'rain', 'charge'] : ['jump', 'rain', 'charge'];
  const pat = opts[b.cycleIdx % opts.length];
  b.cycleIdx++;
  if (pat === 'jump') { b.state = 'jump'; b.sub = 'crouch'; b.timer = b.enraged ? 0.24 : 0.3; b.squash = 0.35; b.expr = 'angry'; b.model.setExpr('angry'); }
  else if (pat === 'rain') { b.state = 'rain'; b.timer = 1.15; b.dropsSpawned = 0; b.expr = 'cast'; b.model.setExpr('cast'); }
  else {
    b.state = 'charge'; b.sub = 'windup'; b.timer = b.enraged ? 0.42 : 0.55; b.dir = p.x >= b.x ? 1 : -1; b.charges = b.enraged ? 3 : 2;
    b.expr = 'charge'; b.model.setExpr('charge');
  }
}

function updateBoss(dt, t) {
  const b = G.boss; if (!b) return;
  const p = G.player, arena = G.stage.arena;
  if (b.hurtFlash > 0) b.hurtFlash -= dt;
  if (b.iframe > 0) b.iframe -= dt;
  if (b.slowT > 0) b.slowT -= dt;
  if (b.touchCd > 0) b.touchCd -= dt;
  b.squash = Math.max(0, b.squash - dt * 3.2);
  if (b.state === 'dormant') {
    if (G.mode === 'play' && !p.dead && p.x > arena.triggerX) activateBoss();
    return;
  }
  if (b.state === 'dead') {
    b.deadT -= dt;
    b.y -= dt * 1.0; b.tilt += dt * 0.7;
    b.bursts -= dt;
    if (b.bursts <= 0) {
      b.bursts = 0.22;
      fx.burst({ x: b.x + (Math.random() - 0.5) * 2.4, y: b.y + (Math.random() - 0.5) * 1.6, color: [0xffe066, 0xff8fb8, 0x9fe0ff][Math.floor(Math.random() * 3)], count: 8, speed: 5, size: 0.2, life: 0.6 });
      G.shake = Math.max(G.shake, 0.22);
    }
    if (b.deadT <= 0 && !G.endingShown) showEnding();
    return;
  }
  const spd = b.slowT > 0 ? 0.55 : 1;
  // 후반 페이즈(HP 절반 이하): 분노 모드 — 색·속도·공격이 더 격렬해진다
  if (!b.enraged && b.hp <= b.maxHp / 2) {
    b.enraged = true;
    showBanner('👑 구름대왕 분노!', 1500, '#e0457a');
    fx.ring(b.x, b.y, 0xff6a8a, 4.2, 0.5);
    fx.burst({ x: b.x, y: b.y, color: 0xff6a8a, count: 18, speed: 6, size: 0.2, life: 0.6 });
    G.shake = Math.max(G.shake, 0.45);
    audio.sfx('bossSlam', 0);
  }
  b.lookX = clamp((p.x - b.x) / 5, -1, 1);
  b.lookY = clamp((p.y + 0.5 - b.y) / 4, -1, 1);
  if (b.state !== 'intro' && b.touchCd <= 0 && !p.dead) {
    if (overlapBox(p.x - p.w / 2, p.y, p.w, p.h, b.x - 1.45, b.y - 1.1, 2.9, 2.2)) {
      damagePlayer(1, b.x); b.touchCd = 0.6;
    }
  }
  switch (b.state) {
    case 'intro': {
      b.timer -= dt;
      b.expr = 'angry'; b.raiseHands = false;
      b.y += (b.baseY - b.y) * Math.min(1, dt * 4);
      if (b.timer <= 0) { b.state = 'idle'; b.timer = b.enraged ? 0.55 : 0.8; }
      break;
    }
    case 'idle': {
      b.timer -= dt * spd;
      b.expr = 'idle'; b.raiseHands = false; b.model.setExpr('idle');
      b.tilt += (0 - b.tilt) * Math.min(1, dt * 6);
      b.y += (b.baseY - b.y) * Math.min(1, dt * 6);
      if (b.timer <= 0) chooseBossPattern(b);
      break;
    }    case 'jump': {
      if (b.sub === 'crouch') {
        b.timer -= dt * spd;
        b.squash = Math.max(b.squash, 0.42 * (1 - Math.max(0, b.timer) / 0.3));
        if (b.timer <= 0) {
          b.sub = 'air'; b.vy = 15.8; b.vx = clamp((p.x - b.x) * 0.95, -7.5, 7.5);
          audio.sfx('bossJump'); fx.ring(b.x, b.y - 1.1, 0xd8d0ff, 2.2, 0.35);
        }
      } else if (b.sub === 'air') {
        b.vy -= 34 * dt;
        b.x += b.vx * dt; b.y += b.vy * dt;
        b.x = clamp(b.x, arena.x0 + 1.8, arena.x1 - 1.8);
        if (b.y <= b.slamY && b.vy < 0) {
          b.y = b.slamY; b.vy = 0; b.vx = 0; b.squash = 1; b.sub = 'land'; b.timer = 0.5; b.expr = 'idle'; b.model.setExpr('idle');
          G.shake = Math.max(G.shake, 0.6); audio.sfx('bossSlam');
          const gy = b.groundY;
          fx.ring(b.x, gy + 0.3, 0xffe9a0, 5.2, 0.45);
          fx.burst({ x: b.x, y: gy + 0.2, color: 0xd8d0ff, count: 12, speed: 6, size: 0.2, life: 0.5, g: 4 });
          if (!p.dead && p.onGround && Math.abs(p.x - b.x) < 3.5 && p.y < gy + 1.3) damagePlayer(1, b.x);
        }
      } else {
        b.timer -= dt * spd;
        if (b.timer <= 0) { b.state = 'idle'; b.timer = b.enraged ? 0.5 : 0.75; }
      }
      break;
    }
    case 'rain': {
      b.raiseHands = true;
      b.y += (b.baseY - b.y) * Math.min(1, dt * 5);
      const prev = b.timer; b.timer -= dt * spd;
      const times = [1.0, 0.72, 0.44, 0.16];
      const offs = [-2.5, 1.8, -0.6, 2.5];
      for (const tt of times) {
        if (prev >= tt && b.timer < tt) {
          const dx = offs[b.dropsSpawned % offs.length] || 0;
          const sx = clamp(p.x + dx, arena.x0 + 1.4, arena.x1 - 1.4);
          spawnDrop(sx);
          b.dropsSpawned++;
          audio.sfx('bossJump', 60);
        }
      }
      if (b.timer <= 0) { b.state = 'idle'; b.timer = b.enraged ? 0.58 : 0.85; b.raiseHands = false; }
      break;
    }
    case 'charge': {
      const chargeY = b.groundY + 1.5;
      if (b.sub === 'windup') {
        b.timer -= dt * spd;
        b.tilt = b.dir * 0.16 * (1 - Math.max(0, b.timer) / 0.55);
        b.y += (chargeY - b.y) * Math.min(1, dt * 6);
        if (b.timer <= 0) { b.sub = 'dash'; b.vx = b.dir * 13.5 * (b.slowT > 0 ? 0.6 : 1); audio.sfx('dash'); }
      } else if (b.sub === 'dash') {
        b.x += b.vx * dt;
        b.y += (chargeY - b.y) * Math.min(1, dt * 8);
        b.tilt = b.dir * 0.28;
        let bounced = false;
        if (b.x <= arena.x0 + 2.0) { b.x = arena.x0 + 2.0; b.dir = 1; bounced = true; }
        if (b.x >= arena.x1 - 2.0) { b.x = arena.x1 - 2.0; b.dir = -1; bounced = true; }
        if (bounced) {
          b.charges--; audio.sfx('bossJump', 40);
          fx.ring(b.x, b.y, 0xffd0e0, 2.4, 0.3); G.shake = Math.max(G.shake, 0.3);
          if (b.charges <= 0) { b.sub = 'recover'; b.timer = 0.55; b.vx = 0; }
          else b.vx = b.dir * 13.5 * (b.slowT > 0 ? 0.6 : 1);
        }
      } else {
        b.timer -= dt * spd;
        b.tilt += (0 - b.tilt) * Math.min(1, dt * 8);
        b.squash = Math.max(b.squash, 0.16);
        b.y += (b.baseY - b.y) * Math.min(1, dt * 5);
        if (b.timer <= 0) { b.state = 'idle'; b.timer = 0.75; }
      }
      break;
    }
  }
}

// ---------- 충돌/데미지 ----------
function damagePlayer(dmg, fromX) {
  const p = G.player;
  if (!p || p.dead || p.invuln > 0 || G.mode !== 'play' || G.endingShown) return;
  if (p.rollT > 0) return;
  p.hp -= dmg;
  p.invuln = 1.4; p.hurtT = 0.28; p.inhaling = false; p.breathType = null; p.breathT = 0; p.slashT = 0;
  p.puffing = false; p.floating = false; p.puffY0 = null; p.puffKick = 0;
  G.shake = Math.max(G.shake, 0.28);
  audio.sfx('hurt');
  fx.burst({ x: p.x, y: p.y + 0.5, color: 0xff6fa8, count: 10, speed: 4.5, size: 0.15, life: 0.4 });
  if (p.ability) dropAbility();
  if (p.held) p.held = null;
  if (p.hp <= 0) { p.hp = 0; diePlayer(); updateHUD(); return; }
  const dir = fromX == null ? -p.facing : (p.x < fromX ? -1 : 1);
  p.vx = dir * 6.2; p.vy = 7.6; p.onGround = false; p.riding = null;
  updateHUD();
}

function diePlayer() {
  const p = G.player;
  if (p.dead) return;
  p.dead = true; p.deadT = 1.15; p.vy = 10; p.vx = 0;
  p.held = null; p.breathType = null; p.breathT = 0; p.slashT = 0; p.rollT = 0;
  p.puffing = false; p.floating = false;
  G.lives = Math.max(0, G.lives - 1);
  G.shake = Math.max(G.shake, 0.4);
  audio.sfx('die');
  fx.burst({ x: p.x, y: p.y + 0.5, color: 0xff8fbd, count: 16, speed: 5, size: 0.16, life: 0.6 });
  updateHUD();
}

function respawnOrGameover() {
  const p = G.player;
  if (G.lives > 0) {
    p.dead = false; p.x = p.spawn[0]; p.y = p.spawn[1]; p.vx = 0; p.vy = 0;
    p.hp = p.maxHp; p.invuln = 1.8; p.hurtT = 0; p.facing = 1; p.onGround = false; p.riding = null;
    p.airTime = 0; p.floatMeter = PUFF_STAMINA; p.puffing = false; p.floating = false; p.puffY0 = null; p.puffT = 0; p.puffKick = 0;
    popo.root.rotation.z = 0; popo.rollAngle = 0;
    if (G.boss) resetBoss();
    for (const e of G.enemies) if (e.alive && e.state === 'pulled') e.state = 'idle';
    camSnap();
    fx.ring(p.x, p.y + 0.5, 0xff8fbd, 1.8, 0.4);
    updateHUD();
  } else {
    G.mode = 'gameover'; G.paused = false;
    audio.sfx('gameover');
    showScreenForMode();
  }
}

function checkCollisions(dt) {
  const p = G.player, world = G.world;
  if (p.dead) return;
  const px0 = p.x - p.w / 2, py0 = p.y, pw = p.w, ph = p.h;
  for (const e of G.enemies) {
    if (!e.alive) continue;
    if (e.state === 'idle') {
      if (overlapBox(px0, py0, pw, ph, e.x - e.hw * 0.82, e.y - e.hh * 0.82, e.hw * 1.64, e.hh * 1.64)) damagePlayer(1, e.x);
    } else if (e.state === 'frozen') {
      if (overlapBox(px0, py0, pw, ph, e.x - e.hw - 0.08, e.y - e.hh - 0.08, e.hw * 2 + 0.16, e.hh * 2 + 0.16)) {
        if (p.rollT > 0 || Math.abs(p.vx) > 2.1) kickFrozen(e, p.vx !== 0 ? Math.sign(p.vx) : p.facing);
        else if (p.slashT > 0.22) kickFrozen(e, p.facing);
      }
    }
  }
  for (const d of G.drops) {
    if (!d.alive || d.state !== 'idle') continue;
    if (!d.landed) {
      if (overlapBox(px0, py0, pw, ph, d.x - 0.3, d.y - 0.3, 0.6, 0.6)) damagePlayer(1, d.x);
    } else if (Math.hypot(d.x - p.x, d.y - (p.y + 0.5)) < 0.72) {
      G.starCount += 1;
      audio.sfx('star', 40);
      fx.burst({ x: d.x, y: d.y, color: 0xffe24a, count: 6, speed: 2.5, size: 0.12, life: 0.3 });
      removeDrop(d);
      updateHUD();
    }
  }
  for (const s of world.stars) {
    if (s.taken) continue;
    const dx = s.x - p.x, dy = s.y - (p.y + 0.5);
    if (dx * dx + dy * dy < 1.05) collectStar(s);
  }
  for (const g of world.gears) {
    if (g.taken) continue;
    const dx = g.x - p.x, dy = g.y - (p.y + 0.5);
    if (dx * dx + dy * dy < 1.3) collectGear(g);
  }
}

function checkGoal() {
  const p = G.player, g = G.world.goal;
  if (!g || G.mode !== 'play' || p.dead || G.clearStarted) return;
  if (Math.abs(p.x - g.x) < 0.85 && p.y > g.y - 0.1 && p.y < g.y + 2.4) stageClear();
}

function completeStageSave() {
  const idx = G.stageIndex;
  if (idx >= 0 && idx < STAGE_COUNT) save.cleared[idx] = true;
  for (let i = 0; i < 3; i++) if (G.gearTaken[i]) save.gears[idx][i] = true;
  save.bestStars[idx] = Math.max(save.bestStars[idx], G.starCount);
  writeSave();
}
function overallGearCount() {
  let n = 0;
  for (let i = 0; i < STAGE_COUNT; i++) {
    if (i === G.stageIndex && G.gearTaken) n += G.gearTaken.filter(Boolean).length;
    else n += (save.gears[i] || []).filter(Boolean).length;
  }
  return n;
}
function statsHTML() {
  const g = G.gearTaken.filter(Boolean).length;
  const clearedN = save.cleared.filter(Boolean).length;
  const totalG = overallGearCount();
  return `<div class="stat">별 <b>★ ${G.starCount}</b></div><div class="stat">톱니바퀴 <b>⚙ ${g}/3</b></div><div class="stat">남은 목숨 <b>× ${G.lives}</b></div>`
    + `<div class="stat">전체 클리어 <b>${clearedN}/${STAGE_COUNT}</b></div><div class="stat">전체 톱니바퀴 <b>⚙ ${totalG}/${STAGE_COUNT * 3}</b></div>`;
}

function stageClear() {
  if (G.mode !== 'play' || G.clearStarted) return;
  G.clearStarted = true;
  G.mode = 'clear';
  completeStageSave();
  audio.sfx('clear');
  els.clearTitle.textContent = '스테이지 클리어!';
  els.clearStats.innerHTML = statsHTML();
  els.btnNextStage.classList.toggle('hidden', G.stageIndex >= STAGES.length - 1);
  showScreenForMode();
}

function showEnding() {
  if (G.endingShown) return;
  G.endingShown = true;
  G.mode = 'ending';
  if (G.boss) G.boss.model.group.visible = false;
  completeStageSave();
  audio.sfx('clear');
  els.endingStats.innerHTML = statsHTML();
  showScreenForMode();
}

// ================= 시각 갱신 & 카메라 =================
const cam = { x: 34.4, y: 3.7, z: CAM_Z };
function bossFightOn() { return !!(G.boss && G.boss.active && G.boss.state !== 'dead' && G.boss.state !== 'dormant'); }
function viewHalfWidth() {
  const halfH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * cam.z;
  return halfH * camera.aspect;
}
function camTarget() {
  if (G.mode === 'title') return { x: G.titleCamX, y: G.titleCamY };
  const p = G.player;
  let tx = p.x + p.facing * 1.3 + clamp(p.vx * 0.12, -2, 2);
  let ty = p.y + 1.65 + clamp(p.vy * 0.03, -0.6, 0.8);
  if (bossFightOn()) {
    const a = G.stage.arena, b = G.boss;
    // 플레이어와 보스 사이를 살짝 넓게 보여준다
    tx = p.x * 0.72 + b.x * 0.28 + p.facing * 0.8;
    tx = clamp(tx, a.x0 + 7.2, a.x1 - 7.2);
    ty = Math.max(ty, p.y + 2.0);
  }
  const halfW = viewHalfWidth();
  const minX = Math.min(halfW - 1.0, G.stage.width / 2);
  const maxX = Math.max(G.stage.width - halfW + 1.0, G.stage.width / 2);
  tx = clamp(tx, minX, maxX);
  ty = clamp(ty, 3.85, 11.2);
  return { x: tx, y: ty };
}
function camSnap() { cam.z = bossFightOn() ? 16.8 : CAM_Z; const t = camTarget(); cam.x = t.x; cam.y = t.y; }

function updateCamera(dt) {
  const t = camTarget();
  if (G.mode === 'title') {
    cam.x = t.x; cam.y = t.y;
  } else {
    const kx = Math.min(1, dt * 4.5), ky = Math.min(1, dt * 3.6);
    cam.x += (t.x - cam.x) * kx; cam.y += (t.y - cam.y) * ky;
  }
  let tiltY = 0;
  if (G.mode === 'play' && G.player) tiltY = clamp(G.player.vy * 0.045, -0.8, 0.9);
  let sx = 0, sy = 0;
  if (G.shake > 0.001) { sx = (Math.random() - 0.5) * G.shake * 1.5; sy = (Math.random() - 0.5) * G.shake * 1.5; }
  const zTarget = (bossFightOn() ? 16.8 : CAM_Z) - G.camKick * 3.2;
  if (G.camKick > 0) G.camKick = Math.max(0, G.camKick - dt * 1.5);
  cam.z += (zTarget - cam.z) * Math.min(1, dt * 2.2);
  camera.position.set(cam.x + sx, cam.y + CAM_LIFT + sy, cam.z);
  camera.lookAt(cam.x + sx * 0.4, cam.y + 0.4 + tiltY + sy * 0.4, 0);
  // 해·림 라이트가 카메라를 따라옴
  sunLight.target.position.set(cam.x, cam.y, 0);
  sunLight.position.set(cam.x + 9, cam.y + 16, 13);
  rimLight.target.position.set(cam.x, cam.y + 1, 0);
  rimLight.position.set(cam.x - 10, cam.y + 9, -12);
}

const popoState = { onGround: true, vx: 0, vy: 0, facing: 1, inhaling: false, held: false, ability: null, rolling: false, airFloat: false, puffing: false, puffKick: 0, slashT: 0 };
function updateVisuals(dt) {
  const p = G.player;
  if (!p || !popo) return;
  popo.root.position.set(p.x, p.y + 0.5, 0);
  if (G.mode === 'title') {
    popoState.onGround = true; popoState.vx = 0; popoState.vy = 0; popoState.facing = -1;
    popoState.inhaling = false; popoState.held = false; popoState.ability = null;
    popoState.rolling = false; popoState.airFloat = false; popoState.puffing = false; popoState.puffKick = 0; popoState.slashT = 0;
    popo.root.visible = true;
    popo.update(dt, popoState);
    return;
  }
  popoState.onGround = p.onGround;
  popoState.vx = p.vx; popoState.vy = p.vy; popoState.facing = p.facing;
  popoState.inhaling = p.inhaling; popoState.held = !!p.held; popoState.ability = p.ability;
  popoState.rolling = p.rollT > 0; popoState.airFloat = p.puffing && !p.onGround;
  popoState.puffing = p.puffing && !p.onGround; popoState.puffKick = p.puffKick;
  popoState.slashT = p.ability === 'sword' ? Math.max(0, p.slashT) : 0;
  // 슈퍼 무기 이펙트(별빛 대검 3D 메쉬)
  updateSuperFxVisual(dt);
  // 무적 깜빡임
  popo.root.visible = !(p.invuln > 0 && !p.dead && Math.floor(G.visTime * 16) % 2 === 0);
  if (p.dead) popo.root.rotation.z += dt * 9;
  popo.update(dt, popoState);
  // 보스 모델
  const b = G.boss;
  if (b) {
    b.model.group.visible = (b.state !== 'dormant');
    if (b.state !== 'dormant') b.model.update(dt, b);
  }
}

function updateBossHUD() {
  const b = G.boss;
  const show = !!(b && b.active && b.state !== 'dead' && b.state !== 'dormant' && G.mode === 'play');
  els.bossBar.classList.toggle('hidden', !show);
  if (b) els.bossFill.style.width = Math.max(0, Math.round((b.hp / b.maxHp) * 100)) + '%';
}

function updateHUD() {
  if (!G.player) return;
  const p = G.player;
  const slots = els.gearSlots.querySelectorAll('.gear-slot');
  slots.forEach((el, i) => el.classList.toggle('on', !!G.gearTaken[i]));
  els.lives.textContent = '×' + Math.max(0, G.lives);
  els.starScore.textContent = String(G.starCount);
  const info = p.ability ? ABILITY_INFO[p.ability] : null;
  els.abilityBadge.classList.toggle('hidden', !info);
  els.abilityBadge.classList.toggle('super', !!(info && info.super));
  if (info) {
    if (info.super) {
      els.abilityBadgeName.textContent = `${info.label} ×${p.superUses} · ${Math.ceil(p.superT)}s`;
      els.abilityBadge.style.background = '';
    } else {
      els.abilityBadgeName.textContent = info.name;
      els.abilityBadge.style.background = info.ui;
    }
    els.abilityName.textContent = info.name;
    els.faceIcon.style.background = `radial-gradient(circle at 35% 28%, rgba(255,255,255,.8), ${info.ui} 55%, rgba(50,20,50,.35) 100%)`;
  } else {
    els.abilityName.textContent = '포포';
    els.faceIcon.style.background = '';
  }
  els.hpFill.style.width = Math.round(clamp(p.hp / p.maxHp, 0, 1) * 100) + '%';
  els.hpFill.classList.toggle('low', p.hp <= 3);
  els.hpNum.textContent = String(Math.max(0, p.hp));
  if (els.puffFill) {
    els.puffFill.style.width = Math.round(clamp(p.floatMeter / PUFF_STAMINA, 0, 1) * 100) + '%';
    els.puffFill.classList.toggle('empty', p.floatMeter <= 0.01);
    els.puffFill.classList.toggle('active', p.puffing);
  }
  if (els.stagePill) els.stagePill.textContent = `${G.stageIndex + 1}/${STAGE_COUNT}`;
  if (els.gearTotal) els.gearTotal.textContent = `${overallGearCount()}/${STAGE_COUNT * 3}`;
  updateBossHUD();
}

function updateHUDLive(dt) {
  // 변신 힌트(머금었을 때)
  const p = G.player;
  if (G.mode === 'play' && !G.paused && p && !p.dead && p.held && p.held.ability) {
    els.hint.classList.remove('hidden');
    const v = new THREE.Vector3(p.x, p.y + HINT_Y, 0).project(camera);
    els.hint.style.left = ((v.x * 0.5 + 0.5) * window.innerWidth) + 'px';
    els.hint.style.top = ((-v.y * 0.5 + 0.5) * window.innerHeight) + 'px';
  } else if (!els.hint.classList.contains('hidden')) {
    els.hint.classList.add('hidden');
  }
  G.hudT -= dt;
  if (G.hudT <= 0) { G.hudT = 0.1; updateHUD(); }
}

// ================= 슈퍼 무기 3D 이펙트(별빛 대검) =================
let superSwordGroup = null;
function buildSuperSword() {
  const g = new THREE.Group();
  g.visible = false;
  const bladeMat = new THREE.MeshPhysicalMaterial({ color: 0xa8f0ff, emissive: 0x4ac8ff, emissiveIntensity: 0.9, roughness: 0.12, metalness: 0.3, transparent: true, opacity: 0.9, clearcoat: 1 });
  const edgeMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xffd24a, metalness: 0.7, roughness: 0.25, emissive: 0xffa000, emissiveIntensity: 0.6 });
  const gripMat = new THREE.MeshStandardMaterial({ color: 0x3a4a9a, roughness: 0.6 });
  const wingMat = new THREE.MeshBasicMaterial({ color: 0x8fe8ff, transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false });
  const blade = new THREE.Mesh(new THREE.BoxGeometry(1.15, 8.4, 0.24), bladeMat);
  blade.position.y = 4.9; g.add(blade);
  const ridge = new THREE.Mesh(new THREE.BoxGeometry(0.26, 8.2, 0.32), edgeMat);
  ridge.position.y = 4.9; g.add(ridge);
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.82, 1.8, 4), bladeMat);
  tip.position.y = 10.0; tip.rotation.y = Math.PI / 4; tip.scale.set(1, 1, 0.35); g.add(tip);
  for (const sx of [-1, 1]) {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(0.3, 7.4, 0.06), wingMat);
    wing.position.set(sx * 0.72, 4.9, 0); g.add(wing);
  }
  const guard = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.42, 0.55), goldMat);
  guard.position.y = 0.55; g.add(guard);
  const guardGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.34, 0), new THREE.MeshStandardMaterial({ color: 0x8ff0ff, emissive: 0x4ac8ff, emissiveIntensity: 1.0, roughness: 0.1 }));
  guardGem.position.set(0, 0.55, 0.32); g.add(guardGem);
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 2.0, 12), gripMat);
  grip.position.y = -0.6; g.add(grip);
  const pommel = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), goldMat);
  pommel.position.y = -1.75; g.add(pommel);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0x8fe8ff, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false }));
  glow.scale.set(11, 16, 1); glow.position.y = 5.2; g.add(glow);
  g.userData = { bladeMat, edgeMat, wingMat, glowMat: glow.material };
  scene.add(g);
  superSwordGroup = g;
}
function updateSuperFxVisual(dt) {
  const sf = G.superFx;
  if (!sf) { if (superSwordGroup && superSwordGroup.visible) superSwordGroup.visible = false; return; }
  sf.t += dt;
  const u = clamp(sf.t / sf.dur, 0, 1);
  if (superSwordGroup) {
    const g = superSwordGroup;
    g.visible = u < 1;
    let ang, yy, xoff;
    if (u < 0.26) {
      const k = u / 0.26;
      ang = -0.35 - k * 0.1; yy = 2.5; xoff = 0.7;
    } else if (u < 0.58) {
      const k = (u - 0.26) / 0.32;
      const e = 1 - Math.pow(1 - k, 2);
      ang = -0.45 - e * 1.95; yy = 2.5 - e * 1.0; xoff = 0.7 + e * 1.5;
    } else {
      ang = -2.4; yy = 1.5; xoff = 2.2;
    }
    const fade = u > 0.72 ? Math.max(0, 1 - (u - 0.72) / 0.28) : 1;
    g.scale.set(1, 1, 1);
    g.position.set(sf.x + sf.facing * xoff, sf.y + yy, 0.42);
    g.rotation.z = sf.facing * ang;
    g.userData.bladeMat.opacity = 0.9 * fade;
    g.userData.wingMat.opacity = 0.42 * fade;
    g.userData.edgeMat.opacity = 0.85 * fade;
    g.userData.glowMat.opacity = 0.6 * fade;
  }
  if (u >= 1) G.superFx = null;
}

// ================= 배너 =================
let bannerTimer = null;
function showBanner(text, ms = 1800, color = null) {
  els.banner.textContent = text;
  els.banner.style.background = color
    ? `linear-gradient(180deg, ${color}, ${color}cc)`
    : 'linear-gradient(180deg, rgba(255,130,190,0.82), rgba(255,90,160,0.58))';
  els.banner.classList.remove('hidden');
  els.banner.style.animation = 'none';
  void els.banner.offsetWidth;
  els.banner.style.animation = '';
  if (bannerTimer) clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => { els.banner.classList.add('hidden'); }, ms);
}

// ================= 오버레이 & UI =================
function showScreenForMode() {
  els.titleScreen.classList.toggle('hidden', G.mode !== 'title');
  if (G.mode !== 'title') els.stageScreen.classList.add('hidden');
  els.pauseScreen.classList.add('hidden');
  els.clearScreen.classList.toggle('hidden', G.mode !== 'clear');
  els.gameoverScreen.classList.toggle('hidden', G.mode !== 'gameover');
  els.endingScreen.classList.toggle('hidden', G.mode !== 'ending');
  els.hud.classList.toggle('hidden', G.mode === 'title' || G.mode === 'boot');
  els.touch.classList.toggle('hidden', G.mode !== 'play');
  if (G.mode === 'title') { updateTitleBest(); refreshStageList(); }
  updateHoundButtons();
}
function updateTitleBest() {
  const c = save.cleared.filter(Boolean).length;
  const g = totalSavedGears();
  const s = save.bestStars.reduce((a, b) => a + b, 0);
  els.titleBest.textContent = `기록 · 클리어 ${c}/${STAGE_COUNT} · 별 ★ ${s} · 톱니바퀴 ⚙ ${g}/${STAGE_COUNT * 3}`;
}
function refreshStageList() {
  const emoji = ['🌿', '❄️', '🌋', '🍰', '🏛️', '🏰'];
  els.stageList.innerHTML = STAGES.map((st, i) => {
    const locked = !stageUnlocked(i);
    const cleared = save.cleared[i];
    const g = save.gears[i].filter(Boolean).length;
    return `<button class="stage-card${locked ? ' locked' : ''}" data-stage="${i}" data-theme="${st.theme}">
      ${cleared ? '<span class="stage-badge">CLEAR ★</span>' : ''}
      <div class="stage-num">${st.subtitle}</div>
      <div class="stage-emoji">${locked ? '🔒' : emoji[i]}</div>
      <div class="stage-name">${st.name}</div>
      <div class="stage-meta">${locked ? '이전 스테이지를 클리어하면 열려요' : `톱니바퀴 ⚙ ${g}/3 · 최고 별 ★ ${save.bestStars[i]}`}</div>
    </button>`;
  }).join('');
  els.stageList.querySelectorAll('.stage-card').forEach((card) => {
    card.addEventListener('click', () => {
      const i = Number(card.dataset.stage);
      if (!stageUnlocked(i)) { audio.sfx('ui'); return; }
      audio.ensure(); audio.sfx('ui');
      startStage(i, { mode: 'play' });
    });
  });
}
function openStageSelect() {
  refreshStageList();
  els.stageScreen.classList.remove('hidden');
}
function closeStageSelect() {
  els.stageScreen.classList.add('hidden');
  if (G.mode === 'play' && G.paused) els.pauseScreen.classList.remove('hidden');
}
function updateSoundButtons() {
  els.btnBgm.classList.toggle('off', !save.bgm);
  els.btnSfx.classList.toggle('off', !save.sfx);
  els.btnPauseBgm.classList.toggle('off', !save.bgm);
  els.btnPauseSfx.classList.toggle('off', !save.sfx);
}
function updateHoundButtons() {
  const high = save.quality !== 'low';
  els.btnQualityHigh.classList.toggle('on', high);
  els.btnQualityLow.classList.toggle('on', !high);
  updateSoundButtons();
}
function toggleQuality() {
  save.quality = save.quality === 'low' ? 'high' : 'low';
  applyQuality();
  writeSave();
  audio.sfx('ui');
}
function applyQuality() {
  if (!renderer) return;
  const high = save.quality !== 'low';
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, high ? 2 : 1.15));
  sunLight.shadow.mapSize.set(high ? 2048 : 1024, high ? 2048 : 1024);
  if (sunLight.shadow.map) { sunLight.shadow.map.dispose(); sunLight.shadow.map = null; }
  if (fx) fx.max = high ? 260 : 120;
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  updateHoundButtons();
}
function toggleBgm() { save.bgm = !save.bgm; audio.setBgm(save.bgm); writeSave(); updateSoundButtons(); audio.sfx('ui'); }
function toggleSfx() { save.sfx = !save.sfx; audio.setSfx(save.sfx); if (save.sfx) audio.sfx('ui'); writeSave(); updateSoundButtons(); }
function togglePause(force) {
  if (G.mode !== 'play') return;
  const next = force == null ? !G.paused : !!force;
  if (next === G.paused) return;
  G.paused = next;
  els.pauseScreen.classList.toggle('hidden', !G.paused);
  if (G.paused) { updateHoundButtons(); audio.sfx('pause'); }
  else { audio.ensure(); }
  G.acc = 0;
  resetInput();
}

function bindUI() {
  els.btnStart.addEventListener('click', () => { audio.ensure(); audio.sfx('ui'); startStage(0, { mode: 'play' }); });
  els.btnStages.addEventListener('click', () => { audio.ensure(); audio.sfx('ui'); openStageSelect(); });
  els.btnStageBack.addEventListener('click', () => { audio.sfx('ui'); closeStageSelect(); });
  els.btnBgm.addEventListener('click', toggleBgm);
  els.btnSfx.addEventListener('click', toggleSfx);
  els.btnPause.addEventListener('click', () => togglePause());
  els.btnResume.addEventListener('click', () => { togglePause(false); audio.sfx('ui'); });
  els.btnRestart.addEventListener('click', () => { audio.sfx('ui'); startStage(G.stageIndex, { mode: 'play' }); });
  els.btnPauseStages.addEventListener('click', () => { audio.sfx('ui'); els.pauseScreen.classList.add('hidden'); openStageSelect(); });
  els.btnPauseTitle.addEventListener('click', () => { audio.sfx('ui'); startStage(0, { mode: 'title' }); });
  els.btnQualityHigh.addEventListener('click', () => { if (save.quality !== 'high') toggleQuality(); });
  els.btnQualityLow.addEventListener('click', () => { if (save.quality !== 'low') toggleQuality(); });
  els.btnPauseBgm.addEventListener('click', toggleBgm);
  els.btnPauseSfx.addEventListener('click', toggleSfx);
  els.btnNextStage.addEventListener('click', () => { audio.sfx('ui'); startStage(Math.min(STAGES.length - 1, G.stageIndex + 1), { mode: 'play' }); });
  els.btnClearRetry.addEventListener('click', () => { audio.sfx('ui'); startStage(G.stageIndex, { mode: 'play' }); });
  els.btnClearStages.addEventListener('click', () => { audio.sfx('ui'); openStageSelect(); });
  els.btnRetry.addEventListener('click', () => { audio.sfx('ui'); startStage(G.stageIndex, { mode: 'play' }); });
  els.btnGoStages.addEventListener('click', () => { audio.sfx('ui'); openStageSelect(); });
  els.btnEndingAgain.addEventListener('click', () => { audio.sfx('ui'); startStage(STAGES.length - 1, { mode: 'play' }); });
  els.btnEndingStages.addEventListener('click', () => { audio.sfx('ui'); openStageSelect(); });

  // 오버레이 바깥을 눌러도 게임 입력이 새지 않도록
  for (const el of document.querySelectorAll('.overlay')) {
    el.addEventListener('pointerdown', (e) => { if (e.target === el) e.preventDefault(); });
  }
  window.addEventListener('resize', () => {
    if (!renderer) return;
    camera.aspect = window.innerWidth / Math.max(1, window.innerHeight);
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight, false);
  });
}

// ================= 메인 루프 =================
let lastNow = 0;
function contextLost() {
  const gl = renderer && renderer.getContext();
  return !!(gl && gl.isContextLost && gl.isContextLost());
}
function frame(now) {
  requestAnimationFrame(frame);
  if (!renderer) return;
  const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000 || 0.016));
  lastNow = now;
  G.visTime += dt;
  if (!G.manual && G.mode === 'play' && !G.paused) {
    G.acc += dt;
    let n = 0;
    while (G.acc >= DT && n < 8) { simulate(DT); G.acc -= DT; n++; }
    if (G.acc > DT * 8) G.acc = 0;
  }
  if (G.world) G.world.animate(G.freezeVis ? 0 : dt, G.visTime);
  if (fx) fx.update(G.freezeVis ? 0 : dt);
  updateVisuals(G.freezeVis ? 0 : dt);
  updateCamera(G.freezeVis ? 0 : dt);
  updateHUDLive(G.freezeVis ? 0 : dt);
  if (!contextLost()) renderer.render(scene, camera);
}

// ================= 부팅 =================
function boot() {
  if (initError || !renderer) {
    els.loading.classList.add('hidden');
    els.fatal.classList.remove('hidden');
    els.fatalMsg.textContent = 'WebGL을 초기화하지 못했습니다: ' + (initError ? initError.message : '알 수 없는 오류');
    return;
  }
  fx = new FX(scene);
  buildSuperSword();
  audio.setBgm(save.bgm);
  audio.setSfx(save.sfx);
  bindUI();
  applyQuality();
  camera.aspect = window.innerWidth / Math.max(1, window.innerHeight);
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  startStage(0, { mode: 'title' });
  G.ready = true;
  els.loading.classList.add('hidden');
  lastNow = performance.now();
  requestAnimationFrame(frame);
  // 서비스 워커 등록(오프라인 지원)
  if ('serviceWorker' in navigator) {
    try {
      navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(() => {});
    } catch (e) { /* ignore */ }
  }
  updateSoundButtons();
}

// ================= 테스트/검증 API =================
function apiPose() {
  if (!popo) return null;
  const r = (m) => (m ? +m.rotation.z.toFixed(3) : 0);
  const f = (m) => (m ? [+m.position.x.toFixed(3), +m.position.y.toFixed(3), +m.position.z.toFixed(3), +m.rotation.x.toFixed(3)] : null);
  return {
    armZL: r(popo.arms[0]), armZR: r(popo.arms[1]),
    armYL: +popo.arms[0].position.y.toFixed(3), armYR: +popo.arms[1].position.y.toFixed(3),
    footL: f(popo.feet[0]), footR: f(popo.feet[1]),
    bodyScale: [+popo.bodyPivot.scale.x.toFixed(3), +popo.bodyPivot.scale.y.toFixed(3)],
    cheekScale: popo.cheeks && popo.cheeks[0] ? +popo.cheeks[0].scale.x.toFixed(3) : 0,
    puffAmt: +popo.puffAmt.toFixed(3),
  };
}

function apiState() {
  const p = G.player;
  const b = G.boss;
  return {
    version: '1.1.0',
    mode: G.mode, paused: G.paused, manual: G.manual, stageIndex: G.stageIndex, stageKey: G.stage ? G.stage.key : null,
    stageName: G.stage ? G.stage.name : null, stageTheme: G.stage ? G.stage.theme : null, stageCount: STAGES.length,
    stageInfo: G.stage && G.world ? {
      gears: G.world.gears.length, stars: G.world.stars.length, enemies: (G.stage.enemies || []).length,
      platforms: G.stage.platforms.length, clouds: G.stage.clouds.length, mushrooms: G.stage.mushrooms.length,
      hasGoal: !!G.stage.goal, hasBoss: !!G.stage.arena,
    } : null,
    time: G.simTime,
    player: p ? {
      x: p.x, y: p.y, vx: p.vx, vy: p.vy, facing: p.facing, onGround: p.onGround, hp: p.hp, maxHp: p.maxHp,
      invuln: p.invuln, ability: p.ability, held: p.held ? { type: p.held.type, ability: p.held.ability, star: !!p.held.star } : null,
      inhaling: p.inhaling, rolling: p.rollT > 0, slashT: p.slashT, breath: p.breathType, floating: p.floating,
      puffing: p.puffing, puffMeter: +p.floatMeter.toFixed(3), puffPulses: p.puffPulses, puffKick: +p.puffKick.toFixed(3), puffY0: p.puffY0,
      superT: +p.superT.toFixed(2), superUses: p.superUses, superCd: +p.superCd.toFixed(2),
      dead: p.dead, lives: G.lives,
    } : null,
    pose: apiPose(),
    stars: G.starCount, gears: G.gearTaken.slice(), gearCount: G.gearCount, puffRings: G.puffRingCount, superUsesTotal: G.superUseCount,
    enemies: G.enemies.filter((e) => e.alive).map((e) => ({ type: e.type, x: +e.x.toFixed(2), y: +e.y.toFixed(2), state: e.state, frozen: e.freezeT > 0 })),
    blocksAlive: G.world ? G.world.blocks.filter((b2) => b2.alive).length : 0,
    drops: G.drops.filter((d) => d.alive).map((d) => ({ x: +d.x.toFixed(2), y: +d.y.toFixed(2), landed: d.landed, state: d.state })),
    projectiles: G.projectiles.filter((pr) => pr.alive).length,
    boss: b ? { active: b.active, state: b.state, sub: b.sub, hp: b.hp, maxHp: b.maxHp, x: b.x, y: b.y, enraged: !!b.enraged } : null,
    superFx: G.superFx ? { type: G.superFx.type, t: +G.superFx.t.toFixed(3) } : null,
    superSword: !!(superSwordGroup && superSwordGroup.visible),
    fxCount: fx ? fx.list.length : 0,
    fxKinds: fx ? fx.list.reduce((m, e) => { m[e.kind] = (m[e.kind] || 0) + 1; return m; }, {}) : {},
    render: { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles },
  };
}

function apiStep(sec, inp) {
  if (inp) {
    for (const k of Object.keys(inp)) {
      if (k in input) {
        input[k] = !!inp[k];
        actCount[k] = inp[k] ? Math.max(1, actCount[k]) : 0;
      }
    }
  }
  const n = Math.max(1, Math.round(sec / DT));
  for (let i = 0; i < n; i++) { simulate(DT); if (fx && !G.paused) fx.update(DT); }
  updateVisuals(0.016);
  updateCamera(1);
  updateHUD();
  if (!contextLost()) renderer.render(scene, camera);
  return apiState();
}

window.__POPO3D__ = {
  version: '1.1.0',
  ready: () => G.ready,
  state: apiState,
  pose: apiPose,
  setManual(v) { G.manual = !!v; G.acc = 0; },
  startStage(i, mode) { startStage(i || 0, { mode: mode === 'title' ? 'title' : 'play' }); return apiState(); },
  step: apiStep,
  press(act) { if (act in edge) triggerEdge(act); return apiState(); },
  inputs() { return { ...input }; },
  clearInput() { resetInput(); },
  teleport(x, y) { const p = G.player; p.x = x; p.y = y; p.vx = 0; p.vy = 0; p.onGround = false; p.riding = null; p.puffing = false; p.puffY0 = null; camSnap(); return apiState(); },
  setFacing(f) { G.player.facing = f >= 0 ? 1 : -1; return apiState(); },
  giveAbility(name) { equipAbility(name || null); updateHUD(); return apiState(); },
  setHeld(type) {
    const p = G.player;
    if (!type) p.held = null;
    else if (ENEMY_INFO[type]) p.held = { type, ability: ENEMY_INFO[type].ability, color: ENEMY_INFO[type].color, name: ENEMY_INFO[type].name, star: false };
    else p.held = { type: 'star', ability: null, color: 0xffd23a, name: '별', star: true };
    updateHUD(); return apiState();
  },
  hitBoss(n) { return damageBoss(n == null ? 1 : n, G.player.x); },
  defeatBoss() { if (G.boss) { G.boss.iframe = 0; return damageBoss(999, G.player.x); } return false; },
  activateBoss() { const p = G.player; if (G.boss && !G.boss.active) { G.boss.iframe = 0; activateBoss(); } return apiState(); },
  hurtPlayer(n) { const p = G.player; p.invuln = 0; damagePlayer(n == null ? 1 : n, p.x + 1); return apiState(); },
  killAllEnemies() { for (const e of G.enemies) if (e.alive) removeEnemy(e); return apiState(); },
  collectGear(i) { const g = G.world.gears[i | 0]; if (g) collectGear(g); return apiState(); },
  collectAllStars() { for (const s of G.world.stars) if (!s.taken) collectStar(s); return apiState(); },
  setQuality(q) { save.quality = q === 'low' ? 'low' : 'high'; applyQuality(); writeSave(); return save.quality; },
  renderNow() { if (contextLost()) return 0; if (G.world) G.world.animate(0.016, G.visTime); updateVisuals(0.016); updateCamera(0); renderer.render(scene, camera); return renderer.info.render.calls; },
  freezeVisuals(v) { G.freezeVis = !!v; return G.freezeVis; },
  togglePause(force) { togglePause(force); return G.paused; },
  save: () => JSON.parse(JSON.stringify(save)),
  reloadSave() { save = loadSave(); updateTitleBest(); return JSON.parse(JSON.stringify(save)); },
  webgl() {
    const gl = renderer.getContext();
    return {
      context: gl ? (renderer.capabilities.isWebGL2 ? 'webgl2' : 'webgl1') : 'none',
      vendor: gl ? gl.getParameter(gl.VERSION) : '',
      width: renderer.domElement.width, height: renderer.domElement.height,
      pixelRatio: renderer.getPixelRatio(),
      shadowMap: sunLight.shadow.mapSize.x,
      toneMapping: renderer.toneMapping, calls: renderer.info.render.calls, triangles: renderer.info.render.triangles,
      memory: renderer.info.memory,
    };
  },
};

boot();
