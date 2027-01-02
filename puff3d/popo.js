// 포포 3D: 별빛 대모험 — 주인공 포포(Popo) 3D 모델 & 5종 변신 소품/애니메이션
import * as THREE from './vendor/three.module.min.js';
import { ABILITY_INFO } from './levels.js';
import { glowTexture } from './world.js';

const BASE = {
  body: 0xff8fb8, arms: 0xffa4c4, feet: 0xe2537e,
};

function makeBodyMat(color) {
  return new THREE.MeshPhysicalMaterial({
    color, roughness: 0.32, metalness: 0.0, clearcoat: 0.55, clearcoatRoughness: 0.22,
    emissive: color, emissiveIntensity: 0.1,
  });
}

export class PopoModel {
  constructor(parent) {
    this.root = new THREE.Group();          // 위치(몸통 중심) — 게임이 설정
    this.facingGroup = new THREE.Group();   // 좌우 3/4 회전
    this.bodyPivot = new THREE.Group();     // 스쿼시 & 스트레치
    this.root.add(this.facingGroup);
    this.facingGroup.add(this.bodyPivot);
    parent.add(this.root);

    this.rotY = 0.48;
    this.rollAngle = 0;
    this.phase = 0;
    this.blinkT = 2.2;
    this.blinkPhase = 0;
    this.land = 0;
    this.mouthScale = 0;
    this.t = 0;
    this.puffAmt = 0;      // 발버둥 둥실(볼 빵빵) 보간 0..1
    this.puffKick = 0;     // 파닥 펄스 순간 확대 0..1

    // ---- 몸통 ----
    this.bodyMat = makeBodyMat(BASE.body);
    this.body = new THREE.Mesh(new THREE.SphereGeometry(0.46, 36, 26), this.bodyMat);
    this.body.scale.set(1, 0.96, 0.94);
    this.body.castShadow = true;
    this.bodyPivot.add(this.body);

    // ---- 눈 ----
    const eyeMat = new THREE.MeshPhysicalMaterial({ color: 0x17141f, roughness: 0.06, metalness: 0.05, clearcoat: 1, clearcoatRoughness: 0.04 });
    const hlMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const eyeGeo = new THREE.SphereGeometry(0.105, 20, 16);
    const hlGeo = new THREE.SphereGeometry(0.038, 10, 8);
    const hl2Geo = new THREE.SphereGeometry(0.02, 8, 6);
    this.eyes = [];
    for (const sx of [-1, 1]) {
      const eg = new THREE.Group();
      eg.position.set(sx * 0.165, 0.13, 0.378);
      const e = new THREE.Mesh(eyeGeo, eyeMat);
      e.scale.set(0.82, 1.32, 0.55);
      eg.add(e);
      const h1 = new THREE.Mesh(hlGeo, hlMat);
      h1.position.set(-0.028, 0.052, 0.055); h1.scale.set(1, 1.15, 0.5);
      eg.add(h1);
      const h2 = new THREE.Mesh(hl2Geo, hlMat);
      h2.position.set(0.03, -0.045, 0.055); h2.scale.set(1, 1, 0.5);
      eg.add(h2);
      eg.rotation.y = sx * 0.22;
      this.bodyPivot.add(eg);
      this.eyes.push(eg);
    }

    // ---- 볼터치(발버둥 땐 빵빵하게 부풀어 오름) ----
    const cheekMat = new THREE.MeshStandardMaterial({ color: 0xff5c92, roughness: 0.5, emissive: 0xff4a86, emissiveIntensity: 0.3 });
    const cheekGeo = new THREE.SphereGeometry(0.09, 14, 10);
    this.cheeks = [];
    for (const sx of [-1, 1]) {
      const ch = new THREE.Mesh(cheekGeo, cheekMat);
      ch.scale.set(1.15, 0.68, 0.35);
      ch.position.set(sx * 0.3, -0.03, 0.305);
      ch.rotation.y = sx * 0.5;
      ch.userData.sx = sx;
      this.bodyPivot.add(ch);
      this.cheeks.push(ch);
    }

    // ---- 입(흡입할 때 크게 벌어짐) ----
    this.mouth = new THREE.Group();
    this.mouth.position.set(0, -0.11, 0.345);
    const mouthMat = new THREE.MeshStandardMaterial({ color: 0x4a0d22, roughness: 0.7, emissive: 0x22030e, emissiveIntensity: 0.4 });
    const mouthM = new THREE.Mesh(new THREE.SphereGeometry(0.17, 18, 12), mouthMat);
    mouthM.scale.set(0.95, 1.08, 0.55);
    this.mouth.add(mouthM);
    const tongueMat = new THREE.MeshStandardMaterial({ color: 0xff6f95, roughness: 0.6 });
    const tongue = new THREE.Mesh(new THREE.SphereGeometry(0.095, 12, 8), tongueMat);
    tongue.position.set(0, -0.06, 0.05); tongue.scale.set(1, 0.55, 0.5);
    this.mouth.add(tongue);
    this.mouth.scale.setScalar(0.001);
    this.mouth.visible = false;
    this.bodyPivot.add(this.mouth);

    // ---- 팔 ----
    this.arms = [];
    const armGeo = new THREE.SphereGeometry(0.14, 16, 12);
    for (const sx of [-1, 1]) {
      this['armMat_' + (sx < 0 ? 'L' : 'R')] = makeBodyMat(BASE.arms);
      const a = new THREE.Mesh(armGeo, this['armMat_' + (sx < 0 ? 'L' : 'R')]);
      a.scale.set(0.85, 1.05, 0.8);
      a.position.set(sx * 0.455, 0.0, 0.05);
      a.castShadow = true;
      a.userData.sx = sx;
      a.userData.baseX = sx * 0.455;
      this.bodyPivot.add(a);
      this.arms.push(a);
    }

    // ---- 발 ----
    this.feet = [];
    const footGeo = new THREE.SphereGeometry(0.17, 18, 14);
    for (const sx of [-1, 1]) {
      this['footMat_' + (sx < 0 ? 'L' : 'R')] = makeBodyMat(BASE.feet);
      const f = new THREE.Mesh(footGeo, this['footMat_' + (sx < 0 ? 'L' : 'R')]);
      f.scale.set(1.05, 0.62, 1.45);
      f.position.set(sx * 0.2, -0.42, 0.12);
      f.castShadow = true;
      f.userData.sx = sx;
      f.userData.baseX = sx * 0.2;
      this.bodyPivot.add(f);
      this.feet.push(f);
    }

    // ---- 변신 소품 ----
    this.hats = {};
    this._buildHats();

    // ---- 검 ----
    this._buildSword();

    // ---- 슈퍼 변신 오라(파랑·보라 회전 링 + 궤도 파티클) ----
    this._buildAura();

    this.ability = undefined;
    this.setAbility(null);
  }

  _buildAura() {
    const g = new THREE.Group();
    g.visible = false;
    this.aura = g;
    this.auraRings = [];
    const mkRing = (r, tube, color, rx, ry) => {
      const m = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 8, 36), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }));
      m.rotation.x = rx; m.rotation.y = ry;
      g.add(m); this.auraRings.push({ m, rx, ry });
    };
    mkRing(0.8, 0.035, 0x5a8cff, Math.PI * 0.42, 0.2);
    mkRing(0.68, 0.03, 0xb07cff, Math.PI * 0.5, 0.9);
    mkRing(0.9, 0.026, 0x7ad8ff, Math.PI * 0.2, -0.4);
    this.auraOrbs = [];
    const cols = [0x6aa0ff, 0xb07cff, 0xff7ad8, 0x7fe8ff, 0xffe27a, 0x9a8cff];
    for (let i = 0; i < 10; i++) {
      const o = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), new THREE.MeshBasicMaterial({ color: cols[i % cols.length], transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false }));
      o.userData.off = (i / 10) * Math.PI * 2; o.userData.r = 0.66 + (i % 3) * 0.12; o.userData.sp = 2.2 + (i % 4) * 0.5;
      g.add(o); this.auraOrbs.push(o);
    }
    this.auraGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0x8a7cff, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.auraGlow.scale.set(3.2, 3.2, 1); this.auraGlow.position.z = -0.35;
    g.add(this.auraGlow);
    this.root.add(g);
  }

  _buildHats() {
    const g = new THREE.Group();
    this.hatsGroup = g;
    this.bodyPivot.add(g);
    const mk = (name) => { const h = new THREE.Group(); h.visible = false; g.add(h); this.hats[name] = h; return h; };

    // 1) 도토리 모자
    {
      const h = mk('acorn');
      const capMat = new THREE.MeshStandardMaterial({ color: 0x7d4a22, roughness: 0.9, flatShading: true, emissive: 0x3a1f0a, emissiveIntensity: 0.2 });
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.5, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.52), capMat);
      cap.scale.set(1.07, 0.95, 1.05); cap.position.y = 0.16; cap.castShadow = true;
      h.add(cap);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.49, 0.075, 8, 26), new THREE.MeshStandardMaterial({ color: 0x6a3d1a, roughness: 0.85 }));
      rim.rotation.x = Math.PI / 2; rim.position.y = 0.17; h.add(rim);
      // 꼭지
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.075, 0.18, 8), new THREE.MeshStandardMaterial({ color: 0x5a3416, roughness: 0.9 }));
      stem.position.set(0.02, 0.66, 0); stem.rotation.z = -0.18; h.add(stem);
      // 잎사귀
      const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), new THREE.MeshStandardMaterial({ color: 0x6fd05a, roughness: 0.6, emissive: 0x2a7a22, emissiveIntensity: 0.25 }));
      leaf.scale.set(1.4, 0.35, 0.8); leaf.position.set(0.24, 0.61, 0.05); leaf.rotation.z = 0.5; h.add(leaf);
      // 도토리 결 돋보기
      const bumpMat = new THREE.MeshStandardMaterial({ color: 0x8f5a2c, roughness: 0.9, flatShading: true });
      const bg = new THREE.SphereGeometry(0.075, 6, 4);
      const bumps = [[0, 0.63, 0.1], [0.2, 0.56, 0.2], [-0.22, 0.55, 0.18], [0.08, 0.5, 0.36], [-0.12, 0.5, 0.34], [-0.3, 0.48, -0.08], [0.3, 0.46, -0.1], [0, 0.55, -0.32]];
      for (const bp of bumps) { const b = new THREE.Mesh(bg, bumpMat); b.position.set(...bp); b.scale.set(1, 0.55, 1); h.add(b); }
    }

    // 2) 리본 버섯 갓
    {
      const h = mk('mushroom');
      const capMat = new THREE.MeshStandardMaterial({ color: 0xe8465e, roughness: 0.42, emissive: 0x7a1424, emissiveIntensity: 0.25 });
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.6, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.56), capMat);
      cap.scale.set(1.04, 0.78, 1.04); cap.position.y = 0.2; cap.castShadow = true;
      h.add(cap);
      const under = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.5, 0.07, 22), new THREE.MeshStandardMaterial({ color: 0xffe9d6, roughness: 0.7 }));
      under.position.y = 0.22; h.add(under);
      const spotMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5, emissive: 0xffffff, emissiveIntensity: 0.15 });
      const sg = new THREE.SphereGeometry(0.095, 12, 9);
      const spots = [[0, 0.66, 0.06], [0.3, 0.55, 0.24], [-0.32, 0.54, 0.2], [0.16, 0.52, 0.44], [-0.14, 0.53, 0.45], [0.44, 0.46, -0.12], [-0.44, 0.46, -0.1], [0.1, 0.56, -0.4], [-0.1, 0.56, -0.4]];
      for (const sp of spots) { const s = new THREE.Mesh(sg, spotMat); s.position.set(...sp); s.scale.set(1, 0.42, 1); s.lookAt(new THREE.Vector3(0, 0.1, 0)); s.scale.set(1, 0.42, 1); h.add(s); }
      // 리본
      const ribMat = new THREE.MeshStandardMaterial({ color: 0xff9ec6, roughness: 0.4, emissive: 0xc04a80, emissiveIntensity: 0.2 });
      const bg = new THREE.SphereGeometry(0.14, 12, 9);
      for (const sx of [-1, 1]) {
        const bow = new THREE.Mesh(bg, ribMat);
        bow.scale.set(1.25, 0.8, 0.5); bow.position.set(0.42 + sx * 0.13, 0.36, 0.26); bow.rotation.z = sx * 0.55;
        h.add(bow);
      }
      const knot = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), ribMat);
      knot.position.set(0.42, 0.36, 0.3); h.add(knot);
    }

    // 3) 불꽃 왕관
    {
      const h = mk('fire');
      this.flames = [];
      const outerMat = new THREE.MeshStandardMaterial({ color: 0xff6a22, roughness: 0.4, emissive: 0xff4400, emissiveIntensity: 0.9 });
      const innerMat = new THREE.MeshStandardMaterial({ color: 0xffe066, roughness: 0.4, emissive: 0xffc400, emissiveIntensity: 0.9 });
      const fg = new THREE.ConeGeometry(0.12, 0.4, 8);
      const fin = new THREE.ConeGeometry(0.065, 0.26, 8);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.05, 8, 20), outerMat);
      ring.rotation.x = Math.PI / 2; ring.position.y = 0.43; h.add(ring);
      const N = 6;
      for (let i = 0; i < N; i++) {
        const a = (i / N) * Math.PI * 2;
        const g = new THREE.Group();
        g.position.set(Math.cos(a) * 0.21, 0.42, Math.sin(a) * 0.21);
        const big = i === 0 ? 1.25 : 0.9 + (i % 2) * 0.2;
        const f = new THREE.Mesh(fg, outerMat);
        f.position.y = 0.2 * big; f.scale.set(1, big, 1); f.castShadow = false;
        g.add(f);
        const fi = new THREE.Mesh(fin, innerMat);
        fi.position.set(0, 0.16 * big, 0.045); fi.scale.set(1, big, 1);
        g.add(fi);
        g.userData.baseY = g.position.y;
        g.userData.i = i;
        h.add(g);
        this.flames.push(g);
      }
    }

    // 4) 초록 모험가 모자
    {
      const h = mk('sword');
      const hatMat = new THREE.MeshStandardMaterial({ color: 0x2c9a70, roughness: 0.6, emissive: 0x0f4a34, emissiveIntensity: 0.25 });
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.56, 0.075, 24), hatMat);
      brim.position.y = 0.34; brim.castShadow = true; h.add(brim);
      const crown = new THREE.Mesh(new THREE.SphereGeometry(0.34, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), hatMat);
      crown.scale.set(1, 0.95, 1); crown.position.y = 0.36; crown.castShadow = true; h.add(crown);
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.335, 0.04, 8, 22), new THREE.MeshStandardMaterial({ color: 0xffd24a, roughness: 0.4, metalness: 0.3, emissive: 0xa07000, emissiveIntensity: 0.3 }));
      band.rotation.x = Math.PI / 2; band.position.y = 0.39; h.add(band);
      // 깃털
      const feather = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.42, 7), new THREE.MeshStandardMaterial({ color: 0xffe066, roughness: 0.5, emissive: 0xc08a00, emissiveIntensity: 0.3 }));
      feather.position.set(0.34, 0.62, 0.04); feather.rotation.z = -0.95; feather.scale.set(1, 1, 0.5); h.add(feather);
      const quill = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.3, 6), new THREE.MeshStandardMaterial({ color: 0xfff6e0 }));
      quill.position.set(0.27, 0.5, 0.05); quill.rotation.z = -0.95; h.add(quill);
    }

    // 5) 얼음 결정 왕관
    {
      const h = mk('ice');
      const iceMat = new THREE.MeshPhysicalMaterial({
        color: 0xc8f2ff, roughness: 0.06, metalness: 0.0, transparent: true, opacity: 0.88,
        emissive: 0x5fc8ff, emissiveIntensity: 0.55, clearcoat: 1, clearcoatRoughness: 0.05,
      });
      this.iceCrownMat = iceMat;
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.045, 8, 22), new THREE.MeshStandardMaterial({ color: 0x9fe4ff, roughness: 0.15, metalness: 0.3, emissive: 0x4ab8ff, emissiveIntensity: 0.5 }));
      band.rotation.x = Math.PI / 2; band.position.y = 0.43; h.add(band);
      const cg = new THREE.OctahedronGeometry(1, 0);
      const N = 5;
      for (let i = 0; i < N; i++) {
        const a = (i / N) * Math.PI * 2 + Math.PI / 2;
        const c = new THREE.Mesh(cg, iceMat);
        const hgt = 0.24 + (i === 0 ? 0.1 : 0);
        c.scale.set(0.085, hgt, 0.085);
        c.position.set(Math.cos(a) * 0.22, 0.54 + hgt * 0.55, Math.sin(a) * 0.22);
        h.add(c);
      }
      const center = new THREE.Mesh(cg, iceMat);
      center.scale.set(0.11, 0.32, 0.11);
      center.position.y = 0.66; h.add(center);
    }

    // 6) 화염 용오름 왕관 — 금색 룕 + 붉은 불꽃 갈기
    {
      const h = mk('dragon_flare');
      const goldMat = new THREE.MeshStandardMaterial({ color: 0xffc62e, metalness: 0.7, roughness: 0.25, emissive: 0xff8a00, emissiveIntensity: 0.55 });
      const hornMat = new THREE.MeshStandardMaterial({ color: 0xffd65a, metalness: 0.55, roughness: 0.3, emissive: 0xffa000, emissiveIntensity: 0.5 });
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.075, 10, 26), goldMat);
      band.rotation.x = Math.PI / 2; band.position.y = 0.42; band.castShadow = true; h.add(band);
      for (const sx of [-1, 1]) {
        const horn = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.62, 8), hornMat);
        horn.position.set(sx * 0.34, 0.78, 0.02); horn.rotation.z = -sx * 0.5; horn.castShadow = true; h.add(horn);
        const horn2 = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.34, 7), hornMat);
        horn2.position.set(sx * 0.54, 0.6, 0.02); horn2.rotation.z = -sx * 1.05; h.add(horn2);
      }
      this.dragonMane = [];
      const outer = new THREE.MeshStandardMaterial({ color: 0xff4a2a, roughness: 0.4, emissive: 0xff2a00, emissiveIntensity: 1.0 });
      const inner = new THREE.MeshStandardMaterial({ color: 0xffd24a, roughness: 0.4, emissive: 0xffb000, emissiveIntensity: 1.0 });
      const fg = new THREE.ConeGeometry(0.14, 0.56, 8);
      const fgi = new THREE.ConeGeometry(0.075, 0.36, 8);
      const spots = [[0, 0.6, 0.02, 1.25, 0], [0.2, 0.54, 0.06, 0.9, -0.35], [-0.2, 0.54, 0.06, 0.9, 0.35], [0.36, 0.46, 0.0, 0.75, -0.7], [-0.36, 0.46, 0.0, 0.75, 0.7], [0, 0.5, -0.22, 0.85, 0]];
      for (const s of spots) {
        const g2 = new THREE.Group();
        g2.position.set(s[0], s[1], s[2]); g2.rotation.z = s[4];
        const f = new THREE.Mesh(fg, outer); f.position.y = 0.22 * s[3]; f.scale.set(1, s[3], 1); g2.add(f);
        const fi = new THREE.Mesh(fgi, inner); fi.position.set(0, 0.16 * s[3], 0.05); fi.scale.set(1, s[3], 1); g2.add(fi);
        h.add(g2); this.dragonMane.push(g2);
      }
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.09, 0), new THREE.MeshStandardMaterial({ color: 0xff5a8a, roughness: 0.15, emissive: 0xff2a6a, emissiveIntensity: 0.8 }));
      gem.position.set(0, 0.42, 0.44); h.add(gem);
    }

    // 7) 별빛 대검 왕관 — 황금 띄 + 초록 보석·깃털
    {
      const h = mk('mega_blade');
      const goldMat = new THREE.MeshStandardMaterial({ color: 0xffd24a, metalness: 0.65, roughness: 0.25, emissive: 0xffa000, emissiveIntensity: 0.5 });
      const greenMat = new THREE.MeshStandardMaterial({ color: 0x4fe8a4, roughness: 0.3, emissive: 0x14a868, emissiveIntensity: 0.6 });
      const cyanMat = new THREE.MeshStandardMaterial({ color: 0x9fe8ff, roughness: 0.15, emissive: 0x4ac8ff, emissiveIntensity: 0.7 });
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.48, 0.2, 22, 1, true), new THREE.MeshStandardMaterial({ color: 0xffd24a, metalness: 0.65, roughness: 0.25, emissive: 0xffa000, emissiveIntensity: 0.5, side: THREE.DoubleSide }));
      band.position.y = 0.42; band.castShadow = true; h.add(band);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.045, 8, 24), greenMat);
      rim.rotation.x = Math.PI / 2; rim.position.y = 0.53; h.add(rim);
      const N = 5;
      for (let i = 0; i < N; i++) {
        const a = (i / N) * Math.PI * 2 + Math.PI / 2;
        const big = i === 0 ? 1.4 : 0.85;
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.44, 6), i % 2 ? greenMat : goldMat);
        spike.position.set(Math.cos(a) * 0.36, 0.48 + 0.22 * big, Math.sin(a) * 0.36);
        spike.scale.set(1, big, 1); spike.castShadow = true; h.add(spike);
        const feather = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.34, 5), greenMat);
        feather.position.set(Math.cos(a) * 0.52, 0.5 + 0.16 * big, Math.sin(a) * 0.52); feather.rotation.z = -Math.cos(a) * 0.6; h.add(feather);
      }
      const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.12, 0), cyanMat);
      star.position.y = 0.86; star.scale.set(0.9, 1.4, 0.9); h.add(star);
    }
  }

  _buildSword() {
    const g = new THREE.Group();
    g.position.set(0.41, 0.04, 0.3);
    g.rotation.z = -0.35;
    const bladeMat = new THREE.MeshStandardMaterial({ color: 0xeaf3ff, metalness: 0.85, roughness: 0.18, emissive: 0x8fb4ff, emissiveIntensity: 0.25 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xffc62e, metalness: 0.6, roughness: 0.3, emissive: 0xaa7a00, emissiveIntensity: 0.25 });
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.5, 0.045), bladeMat);
    blade.position.y = 0.28; blade.castShadow = true; g.add(blade);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.078, 0.17, 4), bladeMat);
    tip.position.y = 0.615; tip.rotation.y = Math.PI / 4; tip.scale.set(1, 1, 0.45); g.add(tip);
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.07, 0.1), goldMat);
    guard.position.y = 0.02; g.add(guard);
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.22, 10), new THREE.MeshStandardMaterial({ color: 0x8a4a22, roughness: 0.8 }));
    handle.position.y = -0.11; g.add(handle);
    const pommel = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), goldMat);
    pommel.position.y = -0.23; g.add(pommel);
    this.sword = g;
    this.bodyPivot.add(g);
  }

  setAbility(name) {
    if (this.ability === name) return;
    this.ability = name;
    const info = name ? ABILITY_INFO[name] : null;
    const col = info ? info.color : BASE.body;
    const bodyC = new THREE.Color(col);
    this.bodyMat.color.copy(bodyC);
    this.bodyMat.emissive.copy(bodyC);

    const armsC = bodyC.clone().lerp(new THREE.Color(0xffffff), 0.18);
    const feetC = bodyC.clone().lerp(new THREE.Color(0x7a1c46), 0.45);
    for (const k of ['armMat_L', 'armMat_R']) {
      this[k].color.copy(armsC); this[k].emissive.copy(armsC);
    }
    for (const k of ['footMat_L', 'footMat_R']) {
      this[k].color.copy(feetC); this[k].emissive.copy(feetC);
    }
    for (const key of Object.keys(this.hats)) this.hats[key].visible = key === name;
    this.sword.visible = name === 'sword';
  }

  onLand(impact) {
    this.land = Math.min(1, Math.max(0, impact / 18));
  }

  // st: { onGround, vx, vy, facing, inhaling, held, ability, rolling, airFloat, puffing, puffKick, slashT, moving }
  update(dt, st) {
    this.t += dt;
    const t = this.t;
    const puffing = !!st.puffing;
    const pk = Math.max(0, Math.min(1, st.puffKick || 0));
    this.puffAmt += ((puffing ? 1 : 0) - this.puffAmt) * Math.min(1, dt * 16);
    this.puffKick = pk;
    const pa = this.puffAmt;

    // 좌우 3/4 회전
    const targetRot = st.facing * (st.rolling ? 1.05 : st.inhaling ? 0.72 : 0.48);
    this.rotY += (targetRot - this.rotY) * Math.min(1, dt * 14);
    this.facingGroup.rotation.y = this.rotY;

    // 구르기 회전
    if (st.rolling) {
      this.rollAngle -= dt * 21 * st.facing;
    } else {
      this.rollAngle -= this.rollAngle * Math.min(1, dt * 10);
    }
    this.root.rotation.z = this.rollAngle;

    // 스쿼시 & 스트레치
    this.land = Math.max(0, this.land - dt * 6.5);
    let sy = 1, sx = 1;
    if (!st.onGround) {
      sy = Math.max(0.86, Math.min(1.16, 1 + st.vy * 0.011));
    } else {
      sy = 1 + Math.sin(t * 3.2) * 0.02 - this.land * 0.26;
      if (st.rolling) sy = 0.82;
    }
    sx = 1 / Math.sqrt(Math.max(0.5, sy));
    // 머금음(볼 빵빵)
    if (st.held) { sx *= 1.15; sy *= 1.06; }
    if (st.inhaling) { sy *= 1.04; }
    // 발버둥 둥실: 온몸이 통통하게 부풀고, 파닥일 때마다 살짝 더 부푼다
    if (pa > 0.001) {
      const infl = 1 + 0.22 * pa + 0.1 * pk;
      sx *= infl * (1 + 0.07 * pk / (1 + 0.22 * pa));
      sy *= infl * (1 - 0.05 * pk / (1 + 0.22 * pa));
    }
    const k = Math.min(1, dt * 22);
    this._sx = (this._sx == null ? sx : this._sx + (sx - this._sx) * k);
    this._sy = (this._sy == null ? sy : this._sy + (sy - this._sy) * k);
    this.bodyPivot.scale.set(this._sx, this._sy, this._sx);

    // 걷기/공중 발 애니메이션
    const moving = st.onGround && Math.abs(st.vx) > 0.6 && !st.rolling;
    if (moving) this.phase += dt * (4 + Math.abs(st.vx) * 1.7);
    else this.phase += dt * 2;
    const pad = t * 27; // 발버둥 파닥 주기(약 0.23초)
    for (const f of this.feet) {
      const s = f.userData.sx;
      if (st.rolling) {
        f.position.set(s * 0.14, -0.32, 0.05); f.rotation.x = -0.6;
      } else if (puffing) {
        // 발버둥: 양발을 교대로 버둥버둥 크게 차기
        const kick = Math.sin(pad + (s > 0 ? Math.PI : 0));
        f.position.set(s * (0.24 + 0.04 * Math.abs(kick)), -0.42 + kick * 0.14, 0.06 + kick * 0.26);
        f.rotation.x = 0.2 + kick * 0.95;
      } else if (st.onGround) {
        const o = moving ? Math.sin(this.phase + (s > 0 ? Math.PI : 0)) : 0;
        const lift = moving ? Math.max(0, Math.cos(this.phase + (s > 0 ? Math.PI : 0))) : 0;
        f.position.set(s * 0.2, -0.42 + lift * 0.09, 0.12 + o * 0.16);
        f.rotation.x = moving ? -o * 0.35 : 0;
      } else {
        // 공중: 발 버둥거림
        const kick = st.airFloat ? Math.sin(t * 22 + (s > 0 ? Math.PI : 0)) * 0.16 : Math.sin(t * 8 + (s > 0 ? Math.PI : 0)) * 0.05;
        f.position.set(s * 0.21, -0.36 - kick * 0.3, 0.02 + kick);
        f.rotation.x = -0.55 + kick * 0.8;
      }
      f.rotation.z = 0;
    }

    // 팔
    for (const a of this.arms) {
      const s = a.userData.sx;
      let ax = s * 0.455, ay = 0.0, az = 0.05, arc = 0, azRot = 0;
      if (st.inhaling) { ax = s * 0.36; az = 0.2; ay = 0.08; }
      if (st.held) { ax = s * 0.5; ay = 0.04; }
      if (st.rolling) { ax = s * 0.28; az = 0.1; ay = -0.05; }
      if (st.onGround && moving) { ay += Math.sin(this.phase + (s > 0 ? Math.PI : 0)) * 0.04; arc = Math.sin(this.phase + (s > 0 ? Math.PI : 0)) * 0.3; }
      if (!st.onGround) { ay += 0.1; ax = s * 0.47; }
      if (puffing) {
        // 발버둥: 양팔을 위아래로 빠르게 퍼덕퍼덕
        const flap = Math.sin(pad + (s > 0 ? 0 : Math.PI));
        ax = s * (0.47 + 0.09 * Math.abs(flap));
        ay = 0.16 + flap * 0.17;
        az = 0.12;
        azRot = s * (0.25 + flap * 0.78);
        arc = -0.25 + flap * 0.3;
      }
      if (st.ability === 'sword' && s > 0 && st.slashT > 0) { ay = 0.18; ax = 0.42; azRot = 0; }
      a.position.set(ax, ay, az);
      a.rotation.x = arc;
      a.rotation.z = azRot;
    }

    // 볼(빵빵 부풀기)
    for (const ch of this.cheeks) {
      const s = ch.userData.sx;
      const g = 1 + pa * 1.05 + pk * 0.18;
      ch.scale.set(1.15 * g, 0.68 * g, 0.35 * g);
      ch.position.set(s * (0.3 + 0.05 * pa), -0.03 - 0.015 * pa, 0.305);
    }

    // 입 (발버둥 땐 작게 오므린 입으로 바람을 푸흡)
    const mouthTarget = st.inhaling ? 1 + Math.sin(t * 32) * 0.1 : (puffing ? 0.42 + Math.abs(Math.sin(pad * 0.5)) * 0.12 : 0);
    this.mouthScale += (mouthTarget - this.mouthScale) * Math.min(1, dt * 20);
    this.mouth.visible = this.mouthScale > 0.03;
    if (this.mouth.visible) {
      this.mouth.scale.set(this.mouthScale * 1.15, this.mouthScale * 1.1, this.mouthScale * 0.9);
      this.mouth.rotation.z = Math.sin(t * 26) * 0.06;
    }

    // 눈 깜빡임
    this.blinkT -= dt;
    if (this.blinkT <= 0) { this.blinkT = 2.2 + Math.random() * 2.8; this.blinkPhase = 0.11; }
    if (this.blinkPhase > 0) this.blinkPhase -= dt;
    const eyeY = this.blinkPhase > 0 && st.onGround && !st.held ? 0.14 : 1;
    for (const e of this.eyes) {
      e.scale.y += (eyeY - e.scale.y) * Math.min(1, dt * 28);
    }

    // 소품 바운스
    this.hatsGroup.position.y = Math.sin(t * 3.2) * 0.012;
    if (this.ability === 'fire' && this.flames) {
      for (const f of this.flames) {
        const i = f.userData.i;
        f.scale.y = 1 + Math.sin(t * 16 + i * 1.7) * 0.22;
        f.rotation.z = Math.sin(t * 11 + i) * 0.12;
        f.position.y = f.userData.baseY + Math.sin(t * 13 + i) * 0.015;
      }
    }

    // 발버둥 둥실 중에는 온몸이 살짝 둥실거린다
    this.bodyPivot.position.y = pa * Math.sin(pad) * 0.025;
    this.bodyPivot.rotation.z = pa * Math.sin(pad * 0.5) * 0.045;

    // ---- 슈퍼 변신 오라 & 용 갈기 애니메이션 ----
    const superOn = this.ability === 'dragon_flare' || this.ability === 'mega_blade';
    if (this.aura) {
      this.aura.visible = superOn;
      if (superOn) {
        const isDragon = this.ability === 'dragon_flare';
        this.aura.position.set(0, 0.42 + Math.sin(t * 3.4) * 0.05, 0);
        for (const r of this.auraRings) {
          r.m.rotation.z = t * (isDragon ? 3.4 : 2.8) + r.ry;
          r.m.rotation.x = r.rx + Math.sin(t * 2.2 + r.ry) * 0.28;
          r.m.material.color.setHex(isDragon ? 0x6a8cff : 0x8a6aff);
          r.m.material.opacity = 0.65 + Math.sin(t * 6 + r.ry) * 0.2;
        }
        for (const o of this.auraOrbs) {
          const ang = t * o.userData.sp + o.userData.off;
          o.position.set(Math.cos(ang) * o.userData.r, Math.sin(ang * 1.4 + o.userData.off) * 0.42, Math.sin(ang) * o.userData.r * 0.7);
        }
        this.auraGlow.material.color.setHex(isDragon ? 0x7a6aff : 0x9a7cff);
        const gs = 3.2 + Math.sin(t * 6) * 0.35;
        this.auraGlow.scale.set(gs, gs + 0.6, 1);
        this.auraGlow.material.opacity = 0.42 + Math.sin(t * 5) * 0.12;
      }
    }
    if (this.ability === 'dragon_flare' && this.dragonMane) {
      for (let i = 0; i < this.dragonMane.length; i++) {
        const f = this.dragonMane[i];
        f.scale.y = 1 + Math.sin(t * 15 + i * 1.3) * 0.22;
        f.rotation.y = Math.sin(t * 9 + i) * 0.18;
      }
    }

    // 검 휘두르기
    if (this.sword.visible) {
      if (st.slashT > 0) {
        const u = 1 - st.slashT; // 0→1
        const e = 1 - Math.pow(1 - u, 2.2);
        this.sword.rotation.z = 1.45 - 3.0 * e;
        this.sword.position.set(0.3 + 0.15 * Math.sin(u * Math.PI), 0.1, 0.36);
      } else {
        this.sword.rotation.z = -0.35 + Math.sin(t * 3) * 0.06;
        this.sword.position.set(0.41, 0.04, 0.3);
      }
    }
  }
}
