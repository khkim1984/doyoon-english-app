// 포포 3D: 별빛 대모험 — 오리지널 몬스터 5종 & 보스 '구름대왕' 3D 모델
import * as THREE from './vendor/three.module.min.js';
import { roundedBoxGeo } from './world.js';

const mat = (color, o = {}) => new THREE.MeshStandardMaterial({
  color, roughness: o.roughness == null ? 0.6 : o.roughness, metalness: o.metalness || 0,
  emissive: o.emissive == null ? 0x000000 : o.emissive, emissiveIntensity: o.emissiveIntensity == null ? 1 : o.emissiveIntensity,
  transparent: !!o.transparent, opacity: o.opacity == null ? 1 : o.opacity, flatShading: !!o.flatShading,
});

function eyePair(parent, { r = 0.06, x = 0.12, y = 0.04, z = 0.29, gap = 1, tilt = 0.2 } = {}) {
  const eyes = [];
  const white = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const black = new THREE.MeshPhysicalMaterial({ color: 0x15121c, roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.05 });
  const eg = new THREE.SphereGeometry(r, 14, 12);
  const hg = new THREE.SphereGeometry(r * 0.36, 8, 6);
  for (const sx of [-1, 1]) {
    const g = new THREE.Group();
    g.position.set(sx * x, y, z);
    const e = new THREE.Mesh(eg, black);
    e.scale.set(0.85, 1.3, 0.55);
    g.add(e);
    const h = new THREE.Mesh(hg, white);
    h.position.set(-r * 0.25, r * 0.42, r * 0.62); h.scale.set(1, 1.1, 0.5);
    g.add(h);
    g.rotation.y = sx * tilt;
    parent.add(g);
    eyes.push(g);
  }
  return eyes;
}

function iceOverlay(parent, size = 1.0) {
  const m = new THREE.MeshPhysicalMaterial({
    color: 0xbfeeff, roughness: 0.06, metalness: 0.0, transparent: true, opacity: 0.58,
    emissive: 0x55b8ff, emissiveIntensity: 0.35, clearcoat: 1, clearcoatRoughness: 0.05,
  });
  const cube = new THREE.Mesh(roundedBoxGeo(size, size, size, 0.14), m);
  cube.visible = false;
  parent.add(cube);
  return cube;
}

// ================= 적 모델 =================
export function buildEnemyModel(type) {
  const group = new THREE.Group();
  const baseType = type === 'super_fire' ? 'fire' : type === 'super_blade' ? 'blade' : type;
  const isSuper = baseType !== type;
  const model = { group, visual: group, type, baseType, isSuper, parts: {}, frozen: false };

  if (baseType === 'acorn') {
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.34, 20, 16), mat(0xd9985c, { roughness: 0.55, emissive: 0x6a3a14, emissiveIntensity: 0.15 }));
    body.scale.set(1.0, 0.95, 0.9); body.castShadow = true; group.add(body);
    const capMat = mat(0x7a4a24, { roughness: 0.9, flatShading: true, emissive: 0x3a1f0a, emissiveIntensity: 0.2 });
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.4, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), capMat);
    cap.scale.set(1.02, 0.9, 1.0); cap.position.y = 0.1; cap.castShadow = true; group.add(cap);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.39, 0.06, 8, 20), mat(0x643a1a, { roughness: 0.85 }));
    rim.rotation.x = Math.PI / 2; rim.position.y = 0.11; group.add(rim);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, 0.15, 8), mat(0x5a3416, { roughness: 0.9 }));
    stem.position.set(0, 0.5, 0); stem.rotation.z = 0.2; group.add(stem);
    model.parts.eyes = eyePair(group, { r: 0.055, x: 0.115, y: 0.0, z: 0.27 });
    for (const sx of [-1, 1]) {
      const f = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), mat(0x6a3d1c, { roughness: 0.8 }));
      f.scale.set(1, 0.6, 1.3); f.position.set(sx * 0.14, -0.33, 0.1); group.add(f);
    }
    model.radius = 0.36; model.hw = 0.34; model.hh = 0.42;
  }

  else if (baseType === 'mushroom') {
    const stemMat = mat(0xfff0dc, { roughness: 0.6 });
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.27, 0.4, 14), stemMat);
    stem.position.y = -0.12; stem.castShadow = true; group.add(stem);
    const capMat = mat(0xf2556e, { roughness: 0.4, emissive: 0x7a1424, emissiveIntensity: 0.25 });
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.44, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.56), capMat);
    cap.scale.set(1.02, 0.78, 1.0); cap.position.y = 0.06; cap.castShadow = true; group.add(cap);
    const under = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.36, 0.06, 18), mat(0xffe9d6, { roughness: 0.7 }));
    under.position.y = 0.07; group.add(under);
    const spotMat = mat(0xffffff, { roughness: 0.5 });
    const sg = new THREE.SphereGeometry(0.075, 10, 8);
    for (const sp of [[0, 0.4, 0.05], [0.22, 0.32, 0.2], [-0.24, 0.32, 0.16], [0.1, 0.3, 0.35], [-0.1, 0.3, 0.34], [0.3, 0.28, -0.12], [-0.3, 0.28, -0.1]]) {
      const s = new THREE.Mesh(sg, spotMat); s.position.set(...sp); s.scale.set(1, 0.42, 1); group.add(s);
    }
    // 리본
    const ribMat = mat(0xff9ec6, { roughness: 0.4, emissive: 0xc04a80, emissiveIntensity: 0.25 });
    for (const sx of [-1, 1]) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), ribMat);
      b.scale.set(1.2, 0.8, 0.5); b.position.set(0.3 + sx * 0.1, 0.24, 0.24); b.rotation.z = sx * 0.55; group.add(b);
    }
    model.parts.eyes = eyePair(group, { r: 0.052, x: 0.1, y: -0.1, z: 0.22 });
    model.radius = 0.38; model.hw = 0.36; model.hh = 0.42;
  }

  else if (baseType === 'fire') {
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.31, 20, 16), mat(0xff6a3d, { roughness: 0.45, emissive: 0xc22e00, emissiveIntensity: 0.55 }));
    body.scale.set(1, 0.95, 0.9); body.castShadow = true; group.add(body);
    // 머리 불꽃
    model.parts.flames = [];
    const fg = new THREE.ConeGeometry(0.09, 0.3, 7);
    const om = mat(0xff7a2a, { roughness: 0.4, emissive: 0xff4a00, emissiveIntensity: 0.95 });
    const im = mat(0xffe066, { roughness: 0.4, emissive: 0xffc400, emissiveIntensity: 0.95 });
    const fl = [[0, 0.3, 0, 1.15], [-0.14, 0.26, 0, 0.8], [0.14, 0.26, 0, 0.8], [0, 0.24, -0.12, 0.75]];
    for (const f of fl) {
      const g = new THREE.Group();
      g.position.set(f[0], f[1], f[2]);
      const c = new THREE.Mesh(fg, om); c.position.y = 0.13 * f[3]; c.scale.set(1, f[3], 1); g.add(c);
      const c2 = new THREE.Mesh(fg, im); c2.position.set(0, 0.1 * f[3], 0.035); c2.scale.set(0.6, f[3] * 0.7, 0.6); g.add(c2);
      g.userData.baseY = f[1];
      group.add(g); model.parts.flames.push(g);
    }
    model.parts.eyes = eyePair(group, { r: 0.058, x: 0.115, y: -0.01, z: 0.26 });
    // 장난기 눈썹
    const browMat = mat(0x5a1a00);
    for (const sx of [-1, 1]) {
      const br = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.035, 0.04), browMat);
      br.position.set(sx * 0.12, 0.075, 0.29); br.rotation.z = -sx * 0.45; group.add(br);
    }
    for (const sx of [-1, 1]) {
      const f = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 8), mat(0x8a2c10, { roughness: 0.8 }));
      f.scale.set(1, 0.6, 1.3); f.position.set(sx * 0.13, -0.3, 0.08); group.add(f);
    }
    model.radius = 0.34; model.hw = 0.32; model.hh = 0.38;
  }

  else if (baseType === 'blade') {
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.3, 18, 14), mat(0x63b36b, { roughness: 0.5, emissive: 0x1e5a2c, emissiveIntensity: 0.25 }));
    body.scale.set(1.35, 0.82, 0.82); body.castShadow = true; group.add(body);
    const segMat = mat(0x3c8a50, { roughness: 0.6 });
    for (let i = 0; i < 3; i++) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.29 - i * 0.02, 0.035, 6, 16, Math.PI), segMat);
      ring.rotation.y = Math.PI / 2; ring.rotation.z = Math.PI / 2;
      ring.position.x = -0.12 + i * 0.18; ring.scale.set(0.84, 1, 0.84); group.add(ring);
    }
    // 칼날 뿔 2개 (앞쪽 위/아래)
    const bladeMat = mat(0xd8e2f5, { roughness: 0.2, metalness: 0.85, emissive: 0x8aa0d0, emissiveIntensity: 0.2 });
    const bl = new THREE.ConeGeometry(0.13, 0.55, 4);
    for (const sy of [-1, 1]) {
      const b = new THREE.Mesh(bl, bladeMat);
      b.position.set(0.42, sy * 0.2, 0);
      b.rotation.z = sy > 0 ? -1.9 : -1.25;
      b.scale.set(1, 1, 0.45);
      b.castShadow = true;
      group.add(b);
    }
    // 날개
    const wingMat = mat(0xdff6ff, { roughness: 0.3, transparent: true, opacity: 0.75, emissive: 0x8fd8ff, emissiveIntensity: 0.4 });
    model.parts.wings = [];
    for (const sx of [-1, 1]) {
      const w = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), wingMat);
      w.scale.set(1.2, 0.28, 0.7); w.position.set(-0.08, 0.18, sx * 0.28); w.rotation.x = sx * 0.5;
      group.add(w); model.parts.wings.push(w);
    }
    model.parts.eyes = eyePair(group, { r: 0.05, x: 0.13, y: 0.03, z: 0.22 });
    model.radius = 0.42; model.hw = 0.42; model.hh = 0.32;
  }

  else if (baseType === 'ice') {
    const bodyMat = mat(0x9fe0ff, { roughness: 0.12, emissive: 0x4ab4ff, emissiveIntensity: 0.55 });
    const body = new THREE.Mesh(new THREE.IcosahedronGeometry(0.32, 1), bodyMat);
    body.castShadow = true; group.add(body);
    const spikeMat = mat(0xe0f6ff, { roughness: 0.1, emissive: 0x9fe0ff, emissiveIntensity: 0.6 });
    const sp = new THREE.ConeGeometry(0.07, 0.22, 5);
    const spikes = [[0, 0.36, 0, 0], [-0.24, 0.24, 0.05, 0.8], [0.24, 0.24, 0.05, -0.8], [0, 0.2, -0.26, 0], [-0.2, 0.16, -0.2, 0.6], [0.2, 0.16, -0.2, -0.6], [0, 0.12, 0.3, 0]];
    for (const s of spikes) {
      const c = new THREE.Mesh(sp, spikeMat);
      c.position.set(s[0], s[1], s[2]); c.rotation.z = s[3];
      group.add(c);
    }
    model.parts.eyes = eyePair(group, { r: 0.052, x: 0.1, y: 0.0, z: 0.27 });
    model.radius = 0.38; model.hw = 0.36; model.hh = 0.4;
  }

  model.cube = iceOverlay(group, model.hw * 2 + 0.28);
  model.setFrozen = (v) => {
    model.frozen = v;
    model.cube.visible = v;
    for (const e of model.parts.eyes || []) e.visible = !v;
    if (model.parts.flames) for (const f of model.parts.flames) f.visible = true;
    if (model.aura) model.aura.visible = !v;
  };
  model.animate = (dt, e, t) => {
    if (model.frozen) return;
    if (baseType === 'acorn') {
      group.rotation.z = Math.sin(t * 9 + e.x) * 0.09;
      group.position.y = Math.abs(Math.sin(t * 9 + e.x)) * 0.04;
    } else if (baseType === 'mushroom') {
      const s = Math.max(-0.25, Math.min(0.25, e.vy * 0.02));
      group.scale.set(1 + s * 0.5, 1 - s, 1 + s * 0.5);
    } else if (baseType === 'fire') {
      group.rotation.z = Math.sin(t * 10 + e.x) * 0.07;
      for (const f of model.parts.flames) { f.scale.y = 1 + Math.sin(t * 18 + f.userData.baseY * 20) * 0.25; f.rotation.z = Math.sin(t * 12 + f.position.x * 10) * 0.15; }
    } else if (baseType === 'blade') {
      for (const w of model.parts.wings) w.rotation.z = Math.sin(t * 36) * 0.55;
      group.rotation.z = Math.sin(t * 5 + e.x) * 0.12;
    } else if (baseType === 'ice') {
      group.rotation.y = t * 0.9 + e.x;
      group.rotation.z = Math.sin(t * 2.2 + e.x) * 0.1;
    }
    // 슈퍼 적: 무지개·황금 오라가 빙글빙글 + 별방울 궤도 회전
    if (model.aura) {
      const a = model.aura;
      a.rotation.z = t * 2.2 + e.x;
      a.rotation.y = Math.sin(t * 1.6 + e.x) * 0.5;
      const pulse = 1 + Math.sin(t * 6 + e.x) * 0.08;
      a.scale.setScalar(pulse);
      for (const o of model.orbs) {
        const ang = t * 3.0 + o.userData.off;
        const rr = o.userData.r;
        o.position.set(Math.cos(ang) * rr, Math.sin(ang * 1.3) * rr * 0.55, Math.sin(ang) * rr * 0.6);
      }
      model.glow.material.opacity = 0.55 + Math.sin(t * 5 + e.x) * 0.2;
    }
  };
  if (isSuper) {
    // 슈퍼 적: 몸집이 크고, 무지개·황금빛 3D 오라가 둘둘 감긴다
    const root = new THREE.Group();
    root.add(group);
    group.scale.setScalar(1.42);
    const aura = new THREE.Group();
    root.add(aura);
    const ringGold = new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.055, 8, 30), new THREE.MeshBasicMaterial({ color: 0xffd24a, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
    const ringPink = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.045, 8, 26), new THREE.MeshBasicMaterial({ color: 0xff7ad8, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
    ringPink.rotation.x = 1.1; ringGold.rotation.x = 0.55;
    aura.add(ringGold); aura.add(ringPink);
    const orbCols = [0xff6a8a, 0xffd24a, 0x7fe8a8, 0x6ad0ff, 0xb07cff, 0xffffff];
    model.orbs = [];
    for (let i = 0; i < 6; i++) {
      const o = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 8), new THREE.MeshBasicMaterial({ color: orbCols[i], transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false }));
      o.userData.off = (i / 6) * Math.PI * 2; o.userData.r = 0.82;
      aura.add(o); model.orbs.push(o);
    }
    model.glow = new THREE.Sprite(new THREE.SpriteMaterial({ color: isSuper && baseType === 'fire' ? 0xffc24a : 0x9fe8ff, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false }));
    model.glow.scale.set(3.0, 3.0, 1); model.glow.position.z = -0.3;
    root.add(model.glow);
    model.aura = aura;
    model.hw = model.hw * 1.25; model.hh = model.hh * 1.25;
    model.group = root;
  }
  return model;
}

// ================= 보스: 구름대왕 =================
export function buildBossModel() {
  const group = new THREE.Group();
  const model = { group, parts: {}, expr: 'idle', t: 0 };

  const cloudMat = new THREE.MeshStandardMaterial({ color: 0xe9e6ff, roughness: 0.95, emissive: 0x8f88ff, emissiveIntensity: 0.28 });
  const cloudMat2 = new THREE.MeshStandardMaterial({ color: 0xb9b2f0, roughness: 0.95, emissive: 0x6a62d8, emissiveIntensity: 0.25 });
  model.cloudMat = cloudMat;
  model.cloudMat2 = cloudMat2;
  const sph = new THREE.SphereGeometry(1, 22, 16);
  const puffs = [
    [0, 0, 0, 1.55, 1.2, 1.15, 0], [-1.15, -0.12, 0, 0.95, 0.85, 0.85, 1], [1.15, -0.12, 0, 0.95, 0.85, 0.85, 1],
    [-0.72, 0.62, 0, 0.82, 0.72, 0.78, 0], [0.72, 0.62, 0, 0.82, 0.72, 0.78, 0],
    [-0.7, -0.72, 0.05, 0.85, 0.62, 0.8, 1], [0.7, -0.72, 0.05, 0.85, 0.62, 0.8, 1], [0, -0.85, 0, 0.95, 0.6, 0.85, 1],
    [-1.7, -0.42, 0, 0.66, 0.52, 0.62, 1], [1.7, -0.42, 0, 0.66, 0.52, 0.62, 1],
    [0, 0.2, -0.6, 1.2, 0.9, 0.7, 1],
  ];
  for (const p of puffs) {
    const m = new THREE.Mesh(sph, p[6] ? cloudMat2 : cloudMat);
    m.position.set(p[0], p[1], p[2]);
    m.scale.set(p[3], p[4], p[5]);
    m.castShadow = true;
    group.add(m);
  }

  // 얼굴
  const face = new THREE.Group();
  group.add(face);
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.25, emissive: 0xffffff, emissiveIntensity: 0.25 });
  const pupilMat = new THREE.MeshPhysicalMaterial({ color: 0x1a1630, roughness: 0.1, clearcoat: 1 });
  model.pupils = [];
  for (const sx of [-1, 1]) {
    const eg = new THREE.Group();
    eg.position.set(sx * 0.52, 0.28, 1.05);
    const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.34, 20, 16), whiteMat);
    sclera.scale.set(0.85, 1.05, 0.5); eg.add(sclera);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.15, 16, 12), pupilMat);
    pupil.position.set(0, -0.02, 0.15); pupil.scale.set(1, 1.15, 0.6); eg.add(pupil);
    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    glint.position.set(-0.05, 0.05, 0.24); eg.add(glint);
    eg.userData.sx = sx;
    face.add(eg);
    model.pupils.push(pupil);
  }
  // 눈썹
  const browMat = new THREE.MeshStandardMaterial({ color: 0x3a3080, roughness: 0.8 });
  model.brows = [];
  for (const sx of [-1, 1]) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.11, 0.14), browMat);
    b.position.set(sx * 0.5, 0.72, 1.16);
    b.rotation.z = sx * 0.28;
    face.add(b);
    model.brows.push(b);
  }
  // 입
  const mouthMat = new THREE.MeshStandardMaterial({ color: 0x351a55, roughness: 0.6 });
  const mouth = new THREE.Group();
  mouth.position.set(0, -0.42, 1.02);
  const mIn = new THREE.Mesh(new THREE.SphereGeometry(0.3, 16, 12), mouthMat);
  mIn.scale.set(1.25, 0.6, 0.45); mouth.add(mIn);
  const toothMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 });
  for (const sx of [-1, 1]) {
    const t = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.14, 4), toothMat);
    t.position.set(sx * 0.14, 0.11, 0.1); t.rotation.x = Math.PI; mouth.add(t);
  }
  face.add(mouth);
  model.mouth = mouth;

  // 황금 왕관
  const crown = new THREE.Group();
  crown.position.set(0, 1.42, 0.05);
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xffc62e, metalness: 0.7, roughness: 0.22, emissive: 0xff9d00, emissiveIntensity: 0.5 });
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.54, 0.26, 20, 1, true), goldMat);
  band.material.side = THREE.DoubleSide;
  crown.add(band);
  const bandIn = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.2, 18), new THREE.MeshStandardMaterial({ color: 0xb87400, metalness: 0.5, roughness: 0.4 }));
  bandIn.position.y = 0.02; crown.add(bandIn);
  const pg = new THREE.ConeGeometry(0.13, 0.32, 4);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + Math.PI / 2;
    const p = new THREE.Mesh(pg, goldMat);
    p.position.set(Math.cos(a) * 0.42, 0.25, Math.sin(a) * 0.42);
    p.rotation.y = -a; crown.add(p);
    const jewel = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), new THREE.MeshStandardMaterial({ color: [0xff4a6a, 0x4ab8ff, 0x9fff6a, 0xffe066, 0xd08aff][i], roughness: 0.2, emissive: [0xff4a6a, 0x4ab8ff, 0x9fff6a, 0xffe066, 0xd08aff][i], emissiveIntensity: 0.6 }));
    jewel.position.set(Math.cos(a) * 0.5, -0.02, Math.sin(a) * 0.5); crown.add(jewel);
  }
  const topJewel = new THREE.Mesh(new THREE.OctahedronGeometry(0.12, 0), new THREE.MeshStandardMaterial({ color: 0xff5a8a, roughness: 0.15, emissive: 0xff2a6a, emissiveIntensity: 0.7 }));
  topJewel.position.y = 0.46; crown.add(topJewel);
  group.add(crown);
  model.crown = crown;

  // 손(구름 주먹)
  model.hands = [];
  for (const sx of [-1, 1]) {
    const h = new THREE.Group();
    h.position.set(sx * 1.95, -0.3, 0.15);
    for (const p of [[0, 0, 0, 0.5], [sx * 0.3, -0.15, 0, 0.36], [sx * 0.12, 0.25, 0, 0.32]]) {
      const m = new THREE.Mesh(sph, cloudMat);
      m.position.set(p[0], p[1], p[2]); m.scale.setScalar(p[3]); m.castShadow = true;
      h.add(m);
    }
    group.add(h);
    model.hands.push(h);
  }

  model.setExpr = (expr) => {
    if (model.expr === expr) return;
    model.expr = expr;
    for (const b of model.brows) {
      const sx = b.position.x < 0 ? -1 : 1;
      if (expr === 'angry' || expr === 'cast' || expr === 'charge') { b.rotation.z = sx * 0.55; b.position.y = 0.68; }
      else if (expr === 'hurt') { b.rotation.z = -sx * 0.4; b.position.y = 0.78; }
      else { b.rotation.z = sx * 0.28; b.position.y = 0.72; }
    }
    if (expr === 'cast' || expr === 'charge') model.mouth.scale.set(0.85, 1.15, 1.1);
    else if (expr === 'hurt') model.mouth.scale.set(1.2, 0.45, 1);
    else model.mouth.scale.set(1, 0.85, 1);
  };

  model.update = (dt, boss) => {
    model.t += dt;
    const t = model.t;
    // 둥실거림
    const bob = Math.sin(t * 2.2) * 0.18;
    model.group.position.set(boss.x, boss.y + bob, 0);
    // 표정별 눈동자
    for (const p of model.pupils) {
      p.position.x = (boss.lookX || 0) * 0.06;
      p.position.y = -0.02 + (boss.lookY || 0) * 0.05;
    }
    // 찌그러짐 & 기울기
    const sq = boss.squash || 0;
    model.group.scale.set(1 + sq * 0.16, 1 - sq * 0.24, 1 + sq * 0.12);
    model.group.rotation.z = (boss.tilt || 0) + Math.sin(t * 1.3) * 0.03;
    // 손 흔들기
    model.hands.forEach((h, i) => {
      const sx = i === 0 ? -1 : 1;
      h.position.y = -0.3 + Math.sin(t * 2.6 + i * 1.5) * 0.16 + (boss.raiseHands ? 0.7 : 0);
      h.rotation.z = sx * (0.15 + Math.sin(t * 2 + i) * 0.1);
    });
    model.crown.rotation.y = Math.sin(t * 0.9) * 0.12;
    model.crown.position.y = 1.42 + Math.sin(t * 2.2 + 0.4) * 0.05;
    // 피격 깜빡임 / 분노 페이즈 색 변조
    const hurt = boss.hurtFlash > 0;
    const enr = !!boss.enraged;
    const ep = enr ? (0.5 + 0.5 * Math.sin(t * 6.5)) : 0;
    model.cloudMat.emissive.setHex(hurt ? 0xff6a8a : (enr ? 0xff5a70 : 0x8f88ff));
    model.cloudMat2.emissive.setHex(hurt ? 0xff6a8a : (enr ? 0xd83a5a : 0x6a62d8));
    model.cloudMat.emissiveIntensity = 0.28 + (enr ? 0.35 + ep * 0.25 : 0);
    model.cloudMat2.emissiveIntensity = 0.25 + (enr ? 0.35 + ep * 0.2 : 0);
  };
  model.setExpr('idle');
  return model;
}
