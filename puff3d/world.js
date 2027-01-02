// 포포 3D: 별빛 대모험 — 3D 월드(하늘·바다·기암절벽·지형 타일·통나무 다리·별 블록·구름 발판·톱니바퀴·별문)
import * as THREE from './vendor/three.module.min.js';

// ================= 테마 팔레트 =================
export const THEMES = {
  meadow: {
    skyTop: 0x1c74e4, skyMid: 0x78c6ff, skyBottom: 0xe2f5ff,
    sun: { color: 0xfff4c8, glow: 0xffe88f, size: 30, frac: 0.74, y: 25, z: -95 },
    sea: { deep: 0x0b7c9c, shallow: 0x3fd9d0, spark: 0xdcffff },
    pillar: { main: 0xf08ab5, light: 0xffc6de, dark: 0xcb6390 },
    hill: 0x7ed688, hill2: 0x62c47c,
    hemi: { sky: 0xdaf0ff, ground: 0xa9e49c, intensity: 1.2 },
    sunLight: { color: 0xfff1d0, intensity: 2.5 },
    rim: { color: 0xffc8ec, intensity: 1.15 },
    seaY: -3.6,
    dirt: 0xb8763e, dirtDark: 0x96592d, cap: 0x58d066, capLight: 0x8ceb86,
    weather: null, bgType: 'meadow',
    cloud: { color: 0xffffff, emissive: 0xd8ecff, emissiveIntensity: 0.8, opacity: 0.93 },
  },
  frost: {
    skyTop: 0x2478e0, skyMid: 0x8ccfff, skyBottom: 0xe8f8ff,
    sun: { color: 0xffffff, glow: 0xcfeaff, size: 24, frac: 0.8, y: 26, z: -95 },
    sea: { deep: 0x2f86c4, shallow: 0x9de4ff, spark: 0xffffff },
    pillar: { main: 0xa4bdf1, light: 0xe2eeff, dark: 0x7a95d4 },
    hill: 0xd2e8ff, hill2: 0xa9d2f4,
    hemi: { sky: 0xe4f2ff, ground: 0xc8e2fc, intensity: 1.22 },
    sunLight: { color: 0xf4fbff, intensity: 2.2 },
    rim: { color: 0xbfe4ff, intensity: 1.05 },
    seaY: -3.6,
    dirt: 0x8ab2db, dirtDark: 0x6992bd, cap: 0xe4f5ff, capLight: 0xffffff,
    weather: 'snow', bgType: 'frost',
    cloud: { color: 0xffffff, emissive: 0xe2f2ff, emissiveIntensity: 0.85, opacity: 0.94 },
  },
  night: {
    skyTop: 0x0c1040, skyMid: 0x282270, skyBottom: 0x6a4fa8,
    sun: { color: 0xfdf6d8, glow: 0xbfd0ff, size: 22, frac: 0.2, y: 27, z: -95 },
    sea: { deep: 0x121750, shallow: 0x4646ac, spark: 0xd8d0ff },
    pillar: { main: 0x453e8c, light: 0x7a70c8, dark: 0x2a2560 },
    hill: 0x2a2a6c, hill2: 0x1d1d52,
    hemi: { sky: 0x9a96ff, ground: 0x5a4d9a, intensity: 1.15 },
    sunLight: { color: 0xdfe0ff, intensity: 2.2 },
    rim: { color: 0xffd98a, intensity: 1.25 },
    seaY: -3.6,
    dirt: 0x4c4090, dirtDark: 0x362d70, cap: 0x6a5fc0, capLight: 0x9187e6,
    weather: 'stars', bgType: 'castle',
    cloud: { color: 0x9a96e8, emissive: 0x5a50c8, emissiveIntensity: 0.6, opacity: 0.72 },
  },
};

// ================= 공용 캐시 =================
const geoCache = new Map();
const matCache = new Map();
const texCache = new Map();

function cachedGeo(key, make) {
  let g = geoCache.get(key);
  if (!g) { g = make(); geoCache.set(key, g); }
  return g;
}

function stdMat(color, o = {}) {
  const key = 's' + color + '|' + JSON.stringify(o);
  let m = matCache.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({
      color,
      roughness: o.roughness == null ? 0.7 : o.roughness,
      metalness: o.metalness == null ? 0 : o.metalness,
      emissive: o.emissive == null ? 0x000000 : o.emissive,
      emissiveIntensity: o.emissiveIntensity == null ? 1 : o.emissiveIntensity,
      transparent: !!o.transparent,
      opacity: o.opacity == null ? 1 : o.opacity,
      depthWrite: o.depthWrite == null ? true : o.depthWrite,
      side: o.side == null ? THREE.FrontSide : o.side,
      flatShading: !!o.flatShading,
    });
    matCache.set(key, m);
  }
  return m;
}

function basicMat(color, o = {}) {
  const key = 'b' + color + '|' + JSON.stringify(o);
  let m = matCache.get(key);
  if (!m) {
    m = new THREE.MeshBasicMaterial({
      color, transparent: !!o.transparent, opacity: o.opacity == null ? 1 : o.opacity,
      blending: o.additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      depthWrite: o.depthWrite == null ? true : o.depthWrite,
      side: o.side == null ? THREE.FrontSide : o.side,
      map: o.map || null,
    });
    matCache.set(key, m);
  }
  return m;
}

// ================= 지오메트리 도우미 =================
export function roundedBoxGeo(w, h, d, r) {
  const key = `rb|${w.toFixed(2)}|${h.toFixed(2)}|${d.toFixed(2)}|${r.toFixed(2)}`;
  return cachedGeo(key, () => {
    r = Math.min(r, w / 2 - 0.002, h / 2 - 0.002, d / 2 - 0.002);
    const rw = Math.max(0.002, w - 2 * r), rh = Math.max(0.002, h - 2 * r), rd = Math.max(0.002, d - 2 * r);
    const rr = Math.min(r * 0.85, rw / 2 - 0.001, rh / 2 - 0.001);
    const hw = rw / 2, hh = rh / 2;
    const s = new THREE.Shape();
    s.moveTo(-hw + rr, -hh);
    s.lineTo(hw - rr, -hh);
    s.absarc(hw - rr, -hh + rr, rr, -Math.PI / 2, 0, false);
    s.lineTo(hw, hh - rr);
    s.absarc(hw - rr, hh - rr, rr, 0, Math.PI / 2, false);
    s.lineTo(-hw + rr, hh);
    s.absarc(-hw + rr, hh - rr, rr, Math.PI / 2, Math.PI, false);
    s.lineTo(-hw, -hh + rr);
    s.absarc(-hw + rr, -hh + rr, rr, Math.PI, Math.PI * 1.5, false);
    const geo = new THREE.ExtrudeGeometry(s, {
      depth: rd, bevelEnabled: true, bevelThickness: r, bevelSize: r, bevelSegments: 3, curveSegments: 5,
    });
    geo.translate(0, 0, -rd / 2);
    geo.computeVertexNormals();
    return geo;
  });
}

export function starShapeGeo(outer, inner, depth, bevel, points = 5) {
  const key = `star|${outer}|${inner}|${depth}|${bevel}|${points}`;
  return cachedGeo(key, () => {
    const s = new THREE.Shape();
    for (let i = 0; i < points * 2; i++) {
      const rad = i % 2 === 0 ? outer : inner;
      const a = Math.PI / 2 + (i * Math.PI) / points;
      const x = Math.cos(a) * rad, y = Math.sin(a) * rad;
      if (i === 0) s.moveTo(x, y); else s.lineTo(x, y);
    }
    s.closePath();
    const geo = new THREE.ExtrudeGeometry(s, {
      depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 2,
    });
    geo.translate(0, 0, -depth / 2);
    geo.computeVertexNormals();
    return geo;
  });
}

// ================= 캔버스 텍스처 =================
function canvasTex(key, w, h, draw) {
  let t = texCache.get(key);
  if (t) return t;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  draw(g, w, h);
  t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  texCache.set(key, t);
  return t;
}

export function glowTexture() {
  return canvasTex('glow', 128, 128, (g, w, h) => {
    const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.25, 'rgba(255,255,255,0.75)');
    gr.addColorStop(0.55, 'rgba(255,255,255,0.28)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  });
}

function dotTexture() {
  return canvasTex('dot', 64, 64, (g, w, h) => {
    const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.5, 'rgba(255,255,255,0.8)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  });
}

function starFaceTexture() {
  return canvasTex('starface', 128, 128, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, w, h);
    gr.addColorStop(0, '#fff0a0'); gr.addColorStop(0.5, '#ffd24a'); gr.addColorStop(1, '#f0a51c');
    g.fillStyle = gr;
    roundRect(g, 4, 4, w - 8, h - 8, 22); g.fill();
    g.lineWidth = 9; g.strokeStyle = '#c97d00';
    roundRect(g, 9, 9, w - 18, h - 18, 18); g.stroke();
    // 별 테두리 음각
    g.save(); g.translate(w / 2, h / 2);
    g.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? 34 : 15; const a = Math.PI / 2 + i * Math.PI / 5;
      const x = Math.cos(a) * r, y = -Math.sin(a) * r;
      if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.closePath();
    g.lineWidth = 6; g.strokeStyle = 'rgba(255,248,200,0.85)'; g.stroke();
    g.restore();
    // 하이라이트
    g.fillStyle = 'rgba(255,255,255,0.35)';
    g.beginPath(); g.ellipse(38, 30, 20, 9, -0.5, 0, Math.PI * 2); g.fill();
  });
}

function crackFaceTexture() {
  return canvasTex('crack', 128, 128, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, w, h);
    gr.addColorStop(0, '#dfe6f4'); gr.addColorStop(1, '#9fabc4');
    g.fillStyle = gr;
    roundRect(g, 4, 4, w - 8, h - 8, 20); g.fill();
    g.lineWidth = 8; g.strokeStyle = '#74809c';
    roundRect(g, 8, 8, w - 16, h - 16, 16); g.stroke();
    // 균열
    g.strokeStyle = '#394053'; g.lineWidth = 6; g.lineJoin = 'round'; g.lineCap = 'round';
    g.beginPath();
    g.moveTo(62, 10); g.lineTo(52, 40); g.lineTo(70, 62); g.lineTo(48, 88); g.lineTo(56, 118);
    g.stroke();
    g.beginPath(); g.moveTo(70, 62); g.lineTo(96, 76); g.lineTo(104, 100); g.stroke();
    g.beginPath(); g.moveTo(52, 40); g.lineTo(28, 52); g.lineTo(22, 76); g.stroke();
    g.strokeStyle = 'rgba(230,238,255,0.55)'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(64, 10); g.lineTo(54, 40); g.lineTo(72, 62); g.stroke();
  });
}

function woodRingTexture() {
  return canvasTex('woodring', 128, 128, (g, w, h) => {
    g.fillStyle = '#e2ad68'; g.beginPath(); g.arc(64, 64, 62, 0, Math.PI * 2); g.fill();
    for (let i = 5; i >= 1; i--) {
      g.strokeStyle = i % 2 ? '#b97a3d' : '#cf9552';
      g.lineWidth = 4;
      g.beginPath(); g.arc(64 + i, 65 - i * 0.4, i * 10.5, 0, Math.PI * 2); g.stroke();
    }
    g.fillStyle = '#9c6532'; g.beginPath(); g.arc(64, 64, 4, 0, Math.PI * 2); g.fill();
  });
}

function pillarTexture(colors) {
  return canvasTex('pillar' + colors.main, 128, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, w, 0);
    const c1 = '#' + coloursHex(colors.light), c2 = '#' + coloursHex(colors.main), c3 = '#' + coloursHex(colors.dark);
    gr.addColorStop(0, c3); gr.addColorStop(0.28, c2); gr.addColorStop(0.5, c1);
    gr.addColorStop(0.68, c2); gr.addColorStop(1, c3);
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.globalAlpha = 0.18; g.strokeStyle = c3; g.lineWidth = 5;
    for (let x = 16; x < w; x += 28) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 3, h); g.stroke(); }
    g.globalAlpha = 0.25; g.fillStyle = '#ffffff';
    g.fillRect(w * 0.42, 0, 6, h);
    g.globalAlpha = 1;
  });
}
function coloursHex(c) { return c.toString(16).padStart(6, '0'); }

function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.lineTo(x + w - r, y); g.quadraticCurveTo(x + w, y, x + w, y + r);
  g.lineTo(x + w, y + h - r); g.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  g.lineTo(x + r, y + h); g.quadraticCurveTo(x, y + h, x, y + h - r);
  g.lineTo(x, y + r); g.quadraticCurveTo(x, y, x + r, y);
  g.closePath();
}

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function setShadow(mesh, cast = true, recv = true) {
  mesh.castShadow = cast; mesh.receiveShadow = recv;
  return mesh;
}

// ================= StageWorld =================
export class StageWorld {
  constructor(scene, stage) {
    this.scene = scene;
    this.stage = stage;
    this.themeName = stage.theme;
    this.theme = THEMES[this.themeName];
    this.width = stage.width;
    this.root = new THREE.Group();
    scene.add(this.root);

    this.solids = [];
    this.blocks = [];
    this.clouds = [];
    this.mushrooms = [];
    this.gears = [];
    this.stars = [];
    this.goal = null;
    this.disposables = [];
    this.rand = mulberry32(1337 + stage.width);
    this._t = 0;

    this._buildSky();
    this._buildBackdrop();
    this._buildWeather();
    this._buildGround();
    this._buildBridges();
    this._buildPlatforms();
    this._buildCrystals();
    this._buildBlocks();
    this._buildClouds();
    this._buildMushrooms();
    this._buildGears();
    this._buildStars();
    this._buildGoal();
  }

  addSolid(x0, x1, y0, y1, kind, ref) {
    const s = { x0, x1, y0, y1, kind, ref: ref || null, alive: true };
    this.solids.push(s);
    return s;
  }

  // ---------- 하늘·바다·태양 ----------
  _buildSky() {
    const t = this.theme;
    const skyGeo = new THREE.SphereGeometry(260, 32, 18);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: {
        topColor: { value: new THREE.Color(t.skyTop) },
        midColor: { value: new THREE.Color(t.skyMid) },
        bottomColor: { value: new THREE.Color(t.skyBottom) },
      },
      vertexShader: `varying vec3 vWorld; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `uniform vec3 topColor; uniform vec3 midColor; uniform vec3 bottomColor; varying vec3 vWorld;
        void main(){
          vec3 d = normalize(vWorld - vec3(0.0, 4.0, 0.0));
          float h = d.y;
          vec3 c = h > 0.0 ? mix(midColor, topColor, pow(clamp(h, 0.0, 1.0), 0.6)) : mix(midColor, bottomColor, clamp(-h * 4.0, 0.0, 1.0));
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    const sky = new THREE.Mesh(skyGeo, skyMat);
    sky.position.set(this.width / 2, 0, -30);
    sky.renderOrder = -10;
    this.root.add(sky);
    this.disposables.push(skyGeo, skyMat);
    this.sky = sky;

    // 바다
    const seaGeo = new THREE.PlaneGeometry(520, 420, 1, 1);
    const seaMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        deep: { value: new THREE.Color(t.sea.deep) },
        shallow: { value: new THREE.Color(t.sea.shallow) },
        spark: { value: new THREE.Color(t.sea.spark) },
        uHorizon: { value: new THREE.Color(t.skyMid) },
      },
      vertexShader: `varying vec3 vWorld; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `uniform float uTime; uniform vec3 deep; uniform vec3 shallow; uniform vec3 spark; uniform vec3 uHorizon; varying vec3 vWorld;
        void main(){
          vec2 p = vWorld.xz;
          float w1 = sin(p.x * 0.42 + p.y * 0.55 + uTime * 1.1) * 0.5 + 0.5;
          float w2 = sin(p.x * 0.95 - p.y * 0.7 - uTime * 1.6) * 0.5 + 0.5;
          float w3 = sin(p.x * 0.2 + p.y * 0.15 + uTime * 0.7) * 0.5 + 0.5;
          float w = w1 * 0.4 + w2 * 0.35 + w3 * 0.25;
          vec3 col = mix(deep, shallow, smoothstep(0.3, 0.86, w));
          float sp = pow(max(0.0, sin(p.x * 0.8 + sin(p.y * 0.75 + uTime) * 1.9 + uTime * 1.5)), 40.0);
          col += spark * sp * 0.55;
          float far = smoothstep(-32.0, -110.0, vWorld.z);
          col = mix(col, uHorizon, far * 0.8);
          gl_FragColor = vec4(col, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    const sea = new THREE.Mesh(seaGeo, seaMat);
    sea.rotation.x = -Math.PI / 2;
    sea.position.set(this.width / 2, t.seaY, -20);
    this.root.add(sea);
    this.disposables.push(seaGeo, seaMat);
    this.seaMat = seaMat;

    // 태양/달 글로우
    const sx = this.width * t.sun.frac, sy = t.sun.y, sz = t.sun.z;
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTexture(), color: t.sun.glow, transparent: true, opacity: 0.95,
      blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    glow.scale.set(t.sun.size * 2.0, t.sun.size * 2.0, 1);
    glow.position.set(sx, sy, sz);
    this.root.add(glow);
    const disc = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTexture(), color: t.sun.color, transparent: true, opacity: 1, depthWrite: false,
    }));
    disc.scale.set(t.sun.size * 0.62, t.sun.size * 0.62, 1);
    disc.position.set(sx, sy, sz + 1);
    this.root.add(disc);
  }

  // ---------- 배경: 언덕·분홍 기암 기둥·구름 리본·성탑 ----------
  _buildBackdrop() {
    const t = this.theme, rnd = this.rand;
    const W = this.width;

    // 먼 언덕
    for (let i = 0; i < 8; i++) {
      const g = new THREE.SphereGeometry(1, 18, 12);
      const m = new THREE.Mesh(g, stdMat(i % 2 ? t.hill : t.hill2, { roughness: 1, emissive: t.hill, emissiveIntensity: t.bgType === 'castle' ? 0.15 : 0.12 }));
      const r = 16 + rnd() * 12;
      m.scale.set(r, r * 0.36, r * 0.55);
      m.position.set(W * (i / 7) + (rnd() - 0.5) * 14, t.seaY + 0.5, -52 - rnd() * 14);
      this.root.add(m);
      this.disposables.push(g);
    }

    // 분홍 기암 기둥(또는 성탑)
    if (t.bgType === 'castle') {
      this._buildCastle();
    } else {
      const ptex = pillarTexture(t.pillar);
      const mat = stdMat(t.pillar.main, { map: ptex, roughness: 0.8, emissive: t.pillar.main, emissiveIntensity: 0.12 });
      // map을 가진 재질은 캐시 키에 map 이 없으므로 직접 생성
      const pillarMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: ptex, roughness: 0.82, emissive: t.pillar.main, emissiveIntensity: 0.16 });
      this.disposables.push(pillarMat);
      const makePillar = (x, R, H, z) => {
        const g = new THREE.CapsuleGeometry(R, H, 5, 14);
        const m = new THREE.Mesh(g, pillarMat);
        m.position.set(x, t.seaY - 1.2 + H / 2 + R, z);
        this.root.add(m);
        this.disposables.push(g);
        // 굵은 마디 링 2개
        for (const k of [0.32, 0.68]) {
          const rg = new THREE.TorusGeometry(R + 0.07, 0.14, 8, 22);
          const rm = new THREE.Mesh(rg, stdMat(t.pillar.dark, { roughness: 0.85 }));
          rm.rotation.x = Math.PI / 2;
          rm.position.set(x, t.seaY - 1.2 + H * k, z);
          this.root.add(rm);
          this.disposables.push(rg);
        }
        // 꼭대기 밝은 띠
        const capG = new THREE.SphereGeometry(R * 0.72, 14, 10);
        const capM = new THREE.Mesh(capG, stdMat(t.pillar.light, { roughness: 0.7, emissive: t.pillar.light, emissiveIntensity: 0.18 }));
        capM.scale.set(1, 0.45, 1);
        capM.position.set(x, t.seaY - 1.2 + H + R * 1.72, z);
        this.root.add(capM);
        this.disposables.push(capG);
      };
      for (let x = -10; x < W + 16; x += 6.4 + rnd() * 2.4) {
        makePillar(x + rnd() * 2, 1.0 + rnd() * 1.3, 6 + rnd() * 9, -11 - rnd() * 12);
      }
      // 가까운 작은 기둥 몇 개
      for (let i = 0; i < Math.ceil(W / 26); i++) {
        makePillar(rnd() * W, 0.65 + rnd() * 0.4, 3 + rnd() * 3, -6.5 - rnd() * 2);
      }
    }

    // 하늘을 가로지르는 구름 리본(아치)
    const cloudMat = new THREE.MeshStandardMaterial({
      color: t.cloud.color, roughness: 1, emissive: t.cloud.emissive, emissiveIntensity: t.cloud.emissiveIntensity,
      transparent: true, opacity: t.cloud.opacity, depthWrite: false,
    });
    this.disposables.push(cloudMat);
    const cloudShape = (scale) => {
      const g = new THREE.Group();
      const parts = [
        [0, 0, 0, 1.0, 0.72, 0.8], [-1.05, -0.12, 0, 0.72, 0.56, 0.62], [1.05, -0.1, 0, 0.75, 0.58, 0.62],
        [0.45, 0.34, 0, 0.62, 0.6, 0.56], [-0.5, 0.28, 0, 0.55, 0.52, 0.5], [0, -0.32, 0, 1.5, 0.45, 0.7],
      ];
      for (const p of parts) {
        const m = new THREE.Mesh(cachedGeo('cloudS', () => new THREE.SphereGeometry(1, 16, 12)), cloudMat);
        m.position.set(p[0], p[1], p[2]);
        m.scale.set(p[3] * scale, p[4] * scale, p[5] * scale);
        g.add(m);
      }
      return g;
    };
    this.skyClouds = [];
    const N = 13;
    for (let i = 0; i < N; i++) {
      const u = i / (N - 1);
      const c = cloudShape(3.4 + rnd() * 2.6 + Math.sin(u * Math.PI) * 1.6);
      const x = -25 + u * (W + 55);
      const y = 10.5 + Math.sin(u * Math.PI) * 11.5 + (rnd() - 0.5) * 2.5;
      c.position.set(x, y, -42 - rnd() * 8);
      c.userData.baseX = x; c.userData.sp = 0.25 + rnd() * 0.35; c.userData.ph = rnd() * 6.28;
      c.renderOrder = 1;
      this.root.add(c);
      this.skyClouds.push(c);
    }
    // 낮게 깔린 작은 구름 몇 조각
    for (let i = 0; i < 8; i++) {
      const c = cloudShape(1.3 + rnd() * 1.2);
      c.position.set(rnd() * (W + 20) - 5, 8 + rnd() * 6, -28 - rnd() * 8);
      c.userData.baseX = c.position.x; c.userData.sp = 0.5 + rnd() * 0.5; c.userData.ph = rnd() * 6.28;
      this.root.add(c);
      this.skyClouds.push(c);
    }
  }

  _buildCastle() {
    const t = this.theme, rnd = this.rand;
    const wallMat = stdMat(0x2b2760, { roughness: 0.9, emissive: 0x1a1748, emissiveIntensity: 0.5 });
    const roofMat = stdMat(0x4a3a9a, { roughness: 0.7, emissive: 0x2a2070, emissiveIntensity: 0.5 });
    const winMat = basicMat(0xffe07a);
    const addTower = (x, w, h, z, roofH) => {
      const body = new THREE.Mesh(cachedGeo('towerB', () => new THREE.CylinderGeometry(1, 1, 1, 16)), wallMat);
      body.scale.set(w, h, w);
      body.position.set(x, t.seaY + h / 2, z);
      this.root.add(body);
      const roof = new THREE.Mesh(cachedGeo('towerR', () => new THREE.ConeGeometry(1, 1, 16)), roofMat);
      roof.scale.set(w * 1.35, roofH, w * 1.35);
      roof.position.set(x, t.seaY + h + roofH / 2 - 0.05, z);
      this.root.add(roof);
      // 창문
      for (let k = 0; k < Math.max(1, Math.floor(h / 3.2)); k++) {
        const win = new THREE.Mesh(cachedGeo('win', () => new THREE.PlaneGeometry(0.5, 0.8)), winMat);
        win.position.set(x + (k % 2 ? 0.18 : -0.14), t.seaY + 2.2 + k * 3.1, z + w + 0.03);
        this.root.add(win);
      }
    };
    // 중앙 성 + 좌우 탑
    const cx = this.width / 2;
    addTower(cx, 4.2, 15, -34, 5.5);
    addTower(cx - 8, 2.2, 11, -30, 4.2);
    addTower(cx + 8, 2.2, 11, -30, 4.2);
    addTower(cx - 15, 1.7, 8, -27, 3.4);
    addTower(cx + 15, 1.7, 8, -27, 3.4);
    for (let i = 0; i < 6; i++) {
      addTower(-4 + i * 10 + rnd() * 3, 1.3 + rnd() * 0.8, 5 + rnd() * 5, -24 - rnd() * 5, 2.6 + rnd() * 1.5);
    }
    // 성벽
    const wall = new THREE.Mesh(roundedBoxGeo(46, 5, 2, 0.3), wallMat);
    wall.position.set(cx, t.seaY + 2.5, -26.5);
    this.root.add(wall);
  }

  _buildWeather() {
    const t = this.theme;
    if (t.weather === 'snow') {
      const N = 320;
      const pos = new Float32Array(N * 3);
      for (let i = 0; i < N; i++) {
        pos[i * 3] = Math.random() * (this.width + 30) - 10;
        pos[i * 3 + 1] = Math.random() * 24 - 2;
        pos[i * 3 + 2] = -10 + Math.random() * 14;
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      const m = new THREE.PointsMaterial({ size: 0.28, map: dotTexture(), transparent: true, opacity: 0.9, depthWrite: false, color: 0xffffff });
      const pts = new THREE.Points(g, m);
      pts.frustumCulled = false;
      this.root.add(pts);
      this.weather = { type: 'snow', pts, speeds: Array.from({ length: N }, () => 0.8 + Math.random() * 1.4) };
      this.disposables.push(g, m);
    } else if (t.weather === 'stars') {
      const N = 260;
      const pos = new Float32Array(N * 3);
      for (let i = 0; i < N; i++) {
        pos[i * 3] = Math.random() * (this.width + 120) - 40;
        pos[i * 3 + 1] = 5 + Math.random() * 45;
        pos[i * 3 + 2] = -60 - Math.random() * 50;
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      const m = new THREE.PointsMaterial({ size: 1.1, map: glowTexture(), transparent: true, opacity: 0.9, depthWrite: false, color: 0xfff2c0, blending: THREE.AdditiveBlending });
      const pts = new THREE.Points(g, m);
      pts.frustumCulled = false;
      this.root.add(pts);
      this.weather = { type: 'stars', pts, m };
      this.disposables.push(g, m);
    }
  }

  // ---------- 지형 ----------
  _capColors() {
    const t = this.theme;
    return { cap: t.cap, capLight: t.capLight, dirt: t.dirt, dirtDark: t.dirtDark };
  }

  _addSpanDecor(x0, x1, top, allowTall) {
    const t = this.theme, rnd = this.rand;
    const W = x1 - x0 + 1;
    // 풀 술 장식(앞쪽 가장자리)
    const fluffMat = stdMat(t.capLight, { roughness: 0.8, emissive: t.capLight, emissiveIntensity: 0.08 });
    const nFl = Math.max(2, Math.round(W / 1.15));
    for (let i = 0; i < nFl; i++) {
      const fx = x0 + 0.25 + (i + 0.5) * ((W - 0.5) / nFl);
      const f = new THREE.Mesh(cachedGeo('fluff', () => new THREE.SphereGeometry(1, 12, 8)), fluffMat);
      f.scale.set(0.26 + rnd() * 0.08, 0.16, 0.2);
      f.position.set(fx, top + 0.02, 0.86);
      this.root.add(f);
    }
    // 양끝 둥근 풀 덩이
    for (const ex of [x0 - 0.02, x1 + 1.02]) {
      const e = new THREE.Mesh(cachedGeo('fluff', () => new THREE.SphereGeometry(1, 12, 8)), fluffMat);
      e.scale.set(0.3, 0.3, 0.95);
      e.position.set(ex, top - 0.12, 0.35);
      this.root.add(e);
    }
    if (!allowTall) return;
    // 잔디/꽃/눈/수정 장식
    const nDecor = Math.round(W / 2.2);
    for (let i = 0; i < nDecor; i++) {
      const dx = x0 + 0.8 + rnd() * Math.max(0.1, W - 1.6);
      const kind = rnd();
      if (t.bgType === 'castle') {
        // 별빛 수정
        const g = new THREE.OctahedronGeometry(1, 0);
        const cm = new THREE.Mesh(g, stdMat(rnd() < 0.5 ? 0xffe27a : 0xa89cff, { roughness: 0.3, emissive: rnd() < 0.5 ? 0xffc23a : 0x6a5cff, emissiveIntensity: 0.7 }));
        const s = 0.12 + rnd() * 0.12;
        cm.scale.set(s * 0.8, s * 1.6, s * 0.8);
        cm.position.set(dx, top + s * 1.1, 0.75 + rnd() * 0.15);
        cm.rotation.z = (rnd() - 0.5) * 0.5;
        this.root.add(cm);
        continue;
      }
      if (kind < 0.3) {
        // 덤불
        const bm = stdMat(rnd() < 0.5 ? t.cap : t.capLight, { roughness: 0.85 });
        for (let k = 0; k < 3; k++) {
          const b = new THREE.Mesh(cachedGeo('bushS', () => new THREE.SphereGeometry(1, 12, 9)), bm);
          const s = 0.24 + rnd() * 0.2;
          b.scale.set(s, s * 0.85, s * 0.8);
          b.position.set(dx + (k - 1) * 0.28, top + s * 0.62, -0.55 + rnd() * 0.15);
          this.root.add(b);
        }
      } else if (kind < 0.78 && t.bgType !== 'frost') {
        // 꽃
        const cols = [0xffffff, 0xff8fc0, 0xffe066, 0xc9a0ff];
        const col = cols[Math.floor(rnd() * cols.length)];
        const fg = new THREE.Group();
        const stem = new THREE.Mesh(cachedGeo('stem', () => new THREE.CylinderGeometry(0.026, 0.03, 0.26, 6)), stdMat(0x3fae4f));
        stem.position.y = 0.13; fg.add(stem);
        const petalMat = stdMat(col, { roughness: 0.6, emissive: col, emissiveIntensity: 0.15 });
        for (let k = 0; k < 5; k++) {
          const a = (k / 5) * Math.PI * 2;
          const p = new THREE.Mesh(cachedGeo('petal', () => new THREE.SphereGeometry(0.062, 8, 6)), petalMat);
          p.position.set(Math.cos(a) * 0.075, 0.27 + Math.sin(a) * 0.075, 0);
          fg.add(p);
        }
        const ctr = new THREE.Mesh(cachedGeo('petal', () => new THREE.SphereGeometry(0.062, 8, 6)), stdMat(0xffd23a));
        ctr.position.set(0, 0.27, 0.02); fg.add(ctr);
        fg.position.set(dx, top, 0.86);
        this.root.add(fg);
      } else {
        // 얼음 수정 / 풀잎
        const g = new THREE.ConeGeometry(1, 1, 5);
        const im = stdMat(t.bgType === 'frost' ? 0xcdf2ff : t.capLight, { roughness: 0.35, emissive: t.bgType === 'frost' ? 0x7fd4ff : t.capLight, emissiveIntensity: t.bgType === 'frost' ? 0.5 : 0.1 });
        const s = 0.1 + rnd() * 0.1;
        const c = new THREE.Mesh(g, im);
        c.scale.set(s, s * 2.2, s);
        c.position.set(dx, top + s * 1.1, 0.78 + rnd() * 0.1);
        c.rotation.z = (rnd() - 0.5) * 0.4;
        this.root.add(c);
      }
    }
  }

  _addGroundSpan(span) {
    const t = this.theme;
    const { x0, x1, top } = span;
    const W = x1 - x0 + 1;
    const cx = (x0 + x1 + 1) / 2;
    const bodyH = 5.0;
    const body = new THREE.Mesh(roundedBoxGeo(W - 0.06, bodyH, 1.9, 0.42), stdMat(t.dirt, { roughness: 0.92 }));
    body.position.set(cx, top - 0.36 - bodyH / 2, 0);
    setShadow(body, true, true);
    this.root.add(body);
    // 흙 속 돌멩이 장식
    const pebbleMat = stdMat(t.dirtDark, { roughness: 0.95 });
    const nP = Math.round(W / 1.4);
    const rnd = this.rand;
    for (let i = 0; i < nP; i++) {
      const p = new THREE.Mesh(cachedGeo('pebble', () => new THREE.SphereGeometry(1, 8, 6)), pebbleMat);
      const s = 0.07 + rnd() * 0.08;
      p.scale.set(s * 1.4, s, s);
      p.position.set(x0 + 0.4 + rnd() * (W - 0.8), top - 0.9 - rnd() * 2.8, 0.95);
      this.root.add(p);
    }
    // 두꺼운 잔디 캡
    const cap = new THREE.Mesh(roundedBoxGeo(W + 0.14, 0.58, 2.16, 0.28), stdMat(t.cap, { roughness: 0.78, emissive: t.cap, emissiveIntensity: 0.06 }));
    cap.position.set(cx, top - 0.26, 0);
    setShadow(cap, true, true);
    this.root.add(cap);
    this._addSpanDecor(x0, x1, top, true);
    this.addSolid(x0, x1 + 1, top - bodyH, top, 'ground');
  }

  _buildGround() {
    for (const span of this.stage.ground) this._addGroundSpan(span);
  }

  _buildPlatforms() {
    const t = this.theme;
    for (const p of this.stage.platforms) {
      const { x0, x1, top } = p;
      const W = x1 - x0 + 1;
      const cx = (x0 + x1 + 1) / 2;
      const bodyH = 0.95;
      const body = new THREE.Mesh(roundedBoxGeo(W - 0.06, bodyH, 1.8, 0.36), stdMat(t.dirt, { roughness: 0.92 }));
      body.position.set(cx, top - 0.34 - bodyH / 2, 0);
      setShadow(body, true, true);
      this.root.add(body);
      const cap = new THREE.Mesh(roundedBoxGeo(W + 0.14, 0.56, 2.06, 0.27), stdMat(t.cap, { roughness: 0.78, emissive: t.cap, emissiveIntensity: 0.06 }));
      cap.position.set(cx, top - 0.26, 0);
      setShadow(cap, true, true);
      this.root.add(cap);
      this._addSpanDecor(x0, x1, top, false);
      this.addSolid(x0, x1 + 1, top - 1, top, 'plat');
    }
  }

  _buildCrystals() {
    const t = this.theme;
    const iceMat = new THREE.MeshPhysicalMaterial({
      color: 0xbfeaff, roughness: 0.12, metalness: 0.05, transparent: true, opacity: 0.86,
      emissive: 0x4aa8ff, emissiveIntensity: 0.35, clearcoat: 0.7, clearcoatRoughness: 0.1,
    });
    this.disposables.push(iceMat);
    for (const c of this.stage.crystals || []) {
      const { x0, x1, top } = c;
      const W = x1 - x0 + 1;
      const cx = (x0 + x1 + 1) / 2;
      const slab = new THREE.Mesh(roundedBoxGeo(W, 0.5, 1.9, 0.18), iceMat);
      slab.position.set(cx, top - 0.25, 0);
      setShadow(slab, true, true);
      this.root.add(slab);
      // 크리스탈 장식
      for (const ex of [x0 - 0.05, x1 + 1.05]) {
        const cr = new THREE.Mesh(cachedGeo('crys', () => new THREE.OctahedronGeometry(1, 0)), iceMat);
        cr.scale.set(0.24, 0.45, 0.24);
        cr.position.set(ex, top - 0.36, 0.5);
        cr.rotation.z = ex < cx ? 0.35 : -0.35;
        this.root.add(cr);
      }
      for (let x = x0 + 0.5; x < x1 + 1; x += 1.0) {
        const shard = new THREE.Mesh(cachedGeo('crys', () => new THREE.OctahedronGeometry(1, 0)), iceMat);
        shard.scale.set(0.1, 0.28, 0.1);
        shard.position.set(x, top + 0.08, -0.55);
        this.root.add(shard);
      }
      this.addSolid(x0, x1 + 1, top - 0.5, top, 'crystal');
    }
  }

  _buildBridges() {
    const t = this.theme;
    const woodMat = stdMat(0xb5652f, { roughness: 0.85, emissive: 0x5a2c10, emissiveIntensity: 0.12 });
    const woodDark = stdMat(0x8a4a22, { roughness: 0.9 });
    const ropeMat = stdMat(0xe0b070, { roughness: 0.9 });
    const ringTex = woodRingTexture();
    const ringMat = new THREE.MeshStandardMaterial({ map: ringTex, roughness: 0.85 });
    this.disposables.push(ringMat);
    const logGeo = new THREE.CylinderGeometry(0.42, 0.42, 2.3, 14, 1);
    const circleGeo = new THREE.CircleGeometry(0.405, 20);
    const postGeo = new THREE.CylinderGeometry(0.085, 0.1, 1.1, 8);
    this.disposables.push(logGeo, circleGeo, postGeo);
    for (const b of this.stage.bridges || []) {
      const { x0, x1, top } = b;
      const W = x1 - x0 + 1;
      // 로그 받침 그림자용 어두운 몸체 (캐릭터가 통나무 앞에 보이도록 통나무는 살짝 뒤로)
      const LZ = -0.36;
      const base = new THREE.Mesh(roundedBoxGeo(W - 0.2, 0.16, 1.4, 0.06), woodDark);
      base.position.set(x0 + W / 2, top - 0.84, LZ);
      this.root.add(base);
      for (let cx = x0; cx <= x1; cx++) {
        const log = new THREE.Mesh(logGeo, woodMat);
        log.rotation.x = Math.PI / 2;
        log.position.set(cx + 0.5, top - 0.42, LZ);
        setShadow(log, true, true);
        this.root.add(log);
        const ringF = new THREE.Mesh(circleGeo, ringMat);
        ringF.position.set(cx + 0.5, top - 0.42, LZ + 1.156);
        this.root.add(ringF);
        const ringB = new THREE.Mesh(circleGeo, ringMat);
        ringB.rotation.y = Math.PI;
        ringB.position.set(cx + 0.5, top - 0.42, LZ - 1.156);
        this.root.add(ringB);
      }
      // 말뚝 + 밧줄 난간
      for (const px of [x0 + 0.14, x1 + 0.86]) {
        for (const pz of [0.92, -1.1]) {
          const post = new THREE.Mesh(postGeo, woodDark);
          post.position.set(px, top + 0.52, pz);
          setShadow(post, true, false);
          this.root.add(post);
          const knob = new THREE.Mesh(cachedGeo('postKnob', () => new THREE.SphereGeometry(0.13, 10, 8)), woodMat);
          knob.position.set(px, top + 1.08, pz);
          this.root.add(knob);
        }
        for (const pz of [0.92, -1.1]) {
          const pts = [];
          for (let i = 0; i <= 8; i++) {
            const u = i / 8;
            const sag = Math.sin(u * Math.PI) * 0.28;
            pts.push(new THREE.Vector3(x0 + 0.14 + (x1 + 0.86 - x0 - 0.14) * u, top + 0.92 - sag, pz));
          }
          const curve = new THREE.CatmullRomCurve3(pts);
          const tubeG = new THREE.TubeGeometry(curve, 20, 0.048, 6, false);
          const rope = new THREE.Mesh(tubeG, ropeMat);
          this.root.add(rope);
          this.disposables.push(tubeG);
        }
      }
      this.addSolid(x0, x1 + 1, top - 0.9, top, 'bridge');
    }
  }

  _buildBlocks() {
    const blockGeo = roundedBoxGeo(0.94, 0.94, 0.94, 0.16);
    const starFaceMat = new THREE.MeshStandardMaterial({ map: starFaceTexture(), roughness: 0.4, metalness: 0.1, emissive: 0xffb000, emissiveIntensity: 0.25 });
    const crackFaceMat = new THREE.MeshStandardMaterial({ map: crackFaceTexture(), roughness: 0.85 });
    this.disposables.push(starFaceMat, crackFaceMat);
    const faceGeo = new THREE.PlaneGeometry(0.84, 0.84);
    this.disposables.push(faceGeo);
    const starEmbossMat = stdMat(0xffe36b, { roughness: 0.28, metalness: 0.25, emissive: 0xffb000, emissiveIntensity: 0.4 });
    const embossGeo = starShapeGeo(0.28, 0.125, 0.08, 0.035, 5);
    const starBodyMat = stdMat(0xffbf33, { roughness: 0.42, metalness: 0.15, emissive: 0x8a5a00, emissiveIntensity: 0.3 });
    const crackBodyMat = stdMat(0xb4bed4, { roughness: 0.85 });
    const addBlock = (kind, cell) => {
      const [cx, cy] = cell;
      const g = new THREE.Group();
      const body = new THREE.Mesh(blockGeo, kind === 'star' ? starBodyMat : crackBodyMat);
      body.castShadow = true; body.receiveShadow = true;
      g.add(body);
      const face = new THREE.Mesh(faceGeo, kind === 'star' ? starFaceMat : crackFaceMat);
      face.position.z = 0.482; g.add(face);
      if (kind === 'star') {
        const emb = new THREE.Mesh(embossGeo, starEmbossMat);
        emb.position.set(0, 0, 0.50); g.add(emb);
        // 옆면에도 별 살짝
        const sideEmb = new THREE.Mesh(embossGeo, starEmbossMat);
        sideEmb.position.set(0.48, 0, 0); sideEmb.rotation.y = Math.PI / 2; sideEmb.scale.set(1, 1, 0.55);
        g.add(sideEmb);
      }
      g.position.set(cx + 0.5, cy + 0.5, 0);
      this.root.add(g);
      const b = { kind, cx, cy, x: cx + 0.5, y: cy + 0.5, x0: cx, x1: cx + 1, y0: cy, y1: cy + 1, mesh: g, alive: true, solid: null };
      b.solid = this.addSolid(cx, cx + 1, cy, cy + 1, 'block', b);
      this.blocks.push(b);
    };
    for (const c of this.stage.starBlocks || []) addBlock('star', c);
    for (const c of this.stage.cracked || []) addBlock('cracked', c);
  }

  _buildClouds() {
    const t = this.theme;
    const cloudMat = new THREE.MeshStandardMaterial({
      color: 0xffffff, roughness: 1, emissive: t.cloud.emissive, emissiveIntensity: 0.5,
      transparent: true, opacity: 0.97,
    });
    this.disposables.push(cloudMat);
    const sph = cachedGeo('cloudS', () => new THREE.SphereGeometry(1, 18, 14));
    for (const c of this.stage.clouds || []) {
      const g = new THREE.Group();
      const parts = [
        [0, -0.12, 0, 0.52 * (c.w / 2.0) * 2.05, 0.34, 0.72],
        [-0.5 * (c.w / 2), -0.08, 0.06, 0.4, 0.3, 0.55], [0.5 * (c.w / 2), -0.08, 0.06, 0.4, 0.3, 0.55],
        [-0.28 * (c.w / 2), -0.26, -0.05, 0.44, 0.26, 0.6], [0.3 * (c.w / 2), -0.26, -0.05, 0.46, 0.26, 0.6],
        [0, -0.36, 0, 0.5 * (c.w / 2), 0.24, 0.62],
      ];
      for (const p of parts) {
        const m = new THREE.Mesh(sph, cloudMat);
        m.position.set(p[0], p[1], p[2]);
        m.scale.set(p[3], p[4], p[5]);
        m.castShadow = true; m.receiveShadow = false;
        g.add(m);
      }
      const solid = this.addSolid(c.x - c.w / 2, c.x + c.w / 2, c.y - 0.42, c.y, 'cloud');
      const obj = { ...c, cx: c.x, cy: c.y, mesh: g, solid, dy: 0, dx: 0 };
      solid.ref = obj;
      g.position.set(c.x, c.y - 0.05, 0);
      this.root.add(g);
      this.clouds.push(obj);
    }
  }

  _buildMushrooms() {
    const t = this.theme;
    const stemMat = stdMat(0xfff0d8, { roughness: 0.6 });
    const capMat = stdMat(0xe8485c, { roughness: 0.4, emissive: 0x7a1420, emissiveIntensity: 0.25 });
    const dotMat = stdMat(0xffffff, { roughness: 0.5 });
    for (const m of this.stage.mushrooms || []) {
      const [x, y] = m;
      const g = new THREE.Group();
      const stem = new THREE.Mesh(cachedGeo('mushStem', () => new THREE.CylinderGeometry(0.2, 0.3, 0.36, 12)), stemMat);
      stem.position.y = 0.18; stem.castShadow = true; g.add(stem);
      const capGrp = new THREE.Group();
      capGrp.position.y = 0.34;
      const cap = new THREE.Mesh(cachedGeo('mushCap', () => new THREE.SphereGeometry(0.5, 20, 14)), capMat);
      cap.scale.set(1.05, 0.72, 1.0);
      cap.position.y = 0.06; cap.castShadow = true;
      capGrp.add(cap);
      const dotG = cachedGeo('mushDot', () => new THREE.SphereGeometry(0.085, 10, 8));
      const dots = [[-0.22, 0.28, 0.3], [0.18, 0.3, 0.32], [0.02, 0.36, 0.12], [-0.34, 0.18, -0.15], [0.34, 0.2, -0.1], [0.0, 0.18, 0.42]];
      for (const d of dots) {
        const dot = new THREE.Mesh(dotG, dotMat);
        dot.position.set(d[0], d[1], d[2]);
        dot.scale.set(1, 1, 0.8);
        capGrp.add(dot);
      }
      g.add(capGrp);
      g.position.set(x, y, 0);
      this.root.add(g);
      this.mushrooms.push({ x, y, w: 0.56, top: y + 0.72, mesh: g, capGrp, sq: 0 });
    }
  }

  makeGearGroup() {
    const gold = stdMat(0xffc62e, { metalness: 0.65, roughness: 0.25, emissive: 0xff9d00, emissiveIntensity: 0.5 });
    const g = new THREE.Group();
    const spin = new THREE.Group();
    const torus = new THREE.Mesh(cachedGeo('gearT', () => new THREE.TorusGeometry(0.4, 0.145, 10, 24)), gold);
    spin.add(torus);
    const toothG = cachedGeo('gearTooth', () => { const b = new THREE.BoxGeometry(0.2, 0.24, 0.22); return b; });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const t = new THREE.Mesh(toothG, gold);
      t.position.set(Math.cos(a) * 0.55, Math.sin(a) * 0.55, 0);
      t.rotation.z = a;
      spin.add(t);
    }
    const hub = new THREE.Mesh(cachedGeo('gearHub', () => new THREE.CylinderGeometry(0.17, 0.17, 0.34, 16)), stdMat(0xfff0a8, { metalness: 0.5, roughness: 0.3, emissive: 0xffc23a, emissiveIntensity: 0.5 }));
    hub.rotation.x = Math.PI / 2;
    spin.add(hub);
    const inner = new THREE.Mesh(cachedGeo('gearIn', () => new THREE.TorusGeometry(0.19, 0.055, 8, 18)), gold);
    spin.add(inner);
    spin.castShadow = true;
    g.add(spin);
    for (const m of spin.children) m.castShadow = true;
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0xffd45e, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }));
    glow.scale.set(2.1, 2.1, 1); glow.position.z = -0.15;
    g.add(glow);
    g.userData.spin = spin;
    return g;
  }

  _buildGears() {
    for (const gc of this.stage.gears || []) {
      const g = this.makeGearGroup();
      g.position.set(gc[0], gc[1], 0);
      this.root.add(g);
      this.gears.push({ x: gc[0], y: gc[1], mesh: g, spin: g.userData.spin, taken: false, phase: gc[0] * 0.7 });
    }
  }

  _buildStars() {
    const starGeo = starShapeGeo(0.3, 0.14, 0.14, 0.045, 5);
    const starMat = stdMat(0xffe24a, { roughness: 0.3, metalness: 0.1, emissive: 0xffb400, emissiveIntensity: 0.95 });
    for (const sc of this.stage.stars || []) {
      const g = new THREE.Group();
      const m = new THREE.Mesh(starGeo, starMat);
      m.castShadow = true;
      g.add(m);
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0xffe066, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }));
      glow.scale.set(1.45, 1.45, 1); glow.position.z = -0.1;
      g.add(glow);
      g.position.set(sc[0], sc[1], 0);
      this.root.add(g);
      this.stars.push({ x: sc[0], y: sc[1], mesh: g, taken: false, phase: sc[0] * 1.3 });
    }
  }

  _buildGoal() {
    const gl = this.stage.goal;
    if (!gl) return;
    const [x, y] = gl;
    const g = new THREE.Group();
    const gold = stdMat(0xffc62e, { metalness: 0.6, roughness: 0.28, emissive: 0xff9d00, emissiveIntensity: 0.45 });
    const frame = stdMat(0xffe08a, { roughness: 0.35, metalness: 0.3, emissive: 0xffb000, emissiveIntensity: 0.35 });
    const base = new THREE.Mesh(roundedBoxGeo(2.3, 0.26, 1.2, 0.1), gold);
    base.position.y = 0.13; base.castShadow = true; g.add(base);
    for (const sx of [-0.9, 0.9]) {
      const pil = new THREE.Mesh(roundedBoxGeo(0.32, 2.1, 0.5, 0.12), frame);
      pil.position.set(sx, 1.2, 0); pil.castShadow = true; g.add(pil);
    }
    const arch = new THREE.Mesh(cachedGeo('goalArch', () => new THREE.TorusGeometry(0.9, 0.18, 12, 28, Math.PI)), frame);
    arch.position.y = 2.25; arch.castShadow = true; g.add(arch);
    const topStar = new THREE.Mesh(starShapeGeo(0.36, 0.17, 0.16, 0.05, 5), stdMat(0xffe85a, { emissive: 0xffc400, emissiveIntensity: 0.9, metalness: 0.3, roughness: 0.25 }));
    topStar.position.set(0, 3.42, 0); g.add(topStar);
    // 포털(반짝이는 별빛)
    const portalMat = new THREE.MeshBasicMaterial({ color: 0xfff0b8, transparent: true, opacity: 0.72, blending: THREE.AdditiveBlending, depthWrite: false });
    this.disposables.push(portalMat);
    const portal = new THREE.Mesh(roundedBoxGeo(1.5, 1.9, 0.12, 0.3), portalMat);
    portal.position.set(0, 1.25, -0.05); g.add(portal);
    g.position.set(x, y, 0);
    this.root.add(g);
    this.goal = { x, y, mesh: g, portal, portalMat, topStar };
  }

  // ---------- 시뮬레이션용: 구름 발판 위치 갱신 ----------
  updateMotion(t) {
    for (const c of this.clouds) {
      const off = Math.sin(t * c.speed + c.phase) * c.range;
      const ncx = c.axis === 'x' ? c.x + off : c.x;
      const ncy = c.axis === 'y' ? c.y + off : c.y;
      c.dx = ncx - c.cx; c.dy = ncy - c.cy;
      c.cx = ncx; c.cy = ncy;
      c.solid.x0 = ncx - c.w / 2; c.solid.x1 = ncx + c.w / 2;
      c.solid.y0 = ncy - 0.42; c.solid.y1 = ncy;
      c.mesh.position.set(ncx, ncy - 0.05, 0);
    }
  }

  // ---------- 시각 애니메이션 ----------
  animate(dt, t) {
    this._t = t;
    if (this.seaMat) this.seaMat.uniforms.uTime.value = t;
    for (const g of this.gears) {
      if (g.taken) continue;
      g.spin.rotation.z = t * 1.8 + g.phase;
      g.mesh.position.y = g.y + Math.sin(t * 2.2 + g.phase) * 0.1;
    }
    for (const s of this.stars) {
      if (s.taken) continue;
      s.mesh.rotation.y = t * 2.4 + s.phase;
      s.mesh.position.y = s.y + Math.sin(t * 3 + s.phase) * 0.07;
    }
    for (const m of this.mushrooms) {
      if (m.sq > 0.001) {
        m.sq *= Math.exp(-dt * 9);
        const s = m.sq * Math.cos(t * 30) * 0.5 + m.sq * 0.5;
        m.capGrp.scale.set(1 + 0.3 * s, 1 - 0.5 * s, 1 + 0.3 * s);
        if (m.sq < 0.002) { m.sq = 0; m.capGrp.scale.set(1, 1, 1); }
      }
    }
    if (this.goal) {
      this.goal.topStar.rotation.y = t * 1.5;
      this.goal.portalMat.opacity = 0.62 + Math.sin(t * 4) * 0.14;
    }
    if (this.skyClouds) {
      for (const c of this.skyClouds) {
        c.position.x = c.userData.baseX + Math.sin(t * 0.12 * c.userData.sp + c.userData.ph) * 3.5;
      }
    }
    const w = this.weather;
    if (w) {
      if (w.type === 'snow') {
        const arr = w.pts.geometry.attributes.position.array;
        for (let i = 0; i < arr.length / 3; i++) {
          arr[i * 3 + 1] -= w.speeds[i] * dt;
          arr[i * 3] += Math.sin(t * 1.2 + i) * 0.25 * dt;
          if (arr[i * 3 + 1] < -2.5) {
            arr[i * 3 + 1] = 21 + Math.random() * 2;
            arr[i * 3] = Math.random() * (this.width + 30) - 10;
          }
        }
        w.pts.geometry.attributes.position.needsUpdate = true;
      } else if (w.type === 'stars') {
        w.m.opacity = 0.75 + Math.sin(t * 2.0) * 0.2;
      }
    }
  }

  dispose() {
    this.scene.remove(this.root);
    this.root.traverse((o) => { if (o.isSprite && o.material && o.material.map && o.material.map === glowTexture()) { /* 공용 */ } });
    for (const d of this.disposables) { try { d.dispose(); } catch (e) {} }
    this.disposables = [];
  }
}
