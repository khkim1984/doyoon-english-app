// 포포 3D: 별빛 대모험 — 스테이지 데이터 & 능력/적 정보
// 좌표 규칙:
//  - 지형/블록 셀 [cx, cy] 는 x∈[cx, cx+1], y∈[cy, cy+1] 을 차지한다.
//  - 지면/플랫폼의 top 은 '밟는 윗면'의 y 좌표.
//  - 별/톱니바퀴는 연속 좌표(중심). 적의 y 는 지면형이면 '발밑 y', 비행형이면 '중심 y'.

export const ABILITY_INFO = {
  acorn:    { key: 'acorn',    name: '도토리 포포', color: 0xd08a4a, accent: 0x8a5a2b, ui: '#c9834a', desc: '구르기 돌진' },
  mushroom: { key: 'mushroom', name: '버섯 포포',   color: 0xffd5e0, accent: 0xe8465e, ui: '#e8556e', desc: '슈퍼 점프 · 포자 고리' },
  fire:     { key: 'fire',     name: '불꽃 포포',   color: 0xff7a4d, accent: 0xffd24a, ui: '#ff7a4d', desc: '화염 브레스' },
  sword:    { key: 'sword',    name: '검사 포포',   color: 0x4fd6a8, accent: 0x1f8f6a, ui: '#3fbf93', desc: '반달 베기' },
  ice:      { key: 'ice',      name: '얼음 포포',   color: 0x8fdcff, accent: 0xd8f5ff, ui: '#6fc6f2', desc: '얼음 브레스' },
};

export const ENEMY_INFO = {
  acorn:    { ability: 'acorn',    color: 0xc07a3e, name: '도토리',      flying: false },
  mushroom: { ability: 'mushroom', color: 0xf25c6e, name: '리본 버섯',   flying: false },
  fire:     { ability: 'fire',     color: 0xff7a3c, name: '불씨 도깨비', flying: false },
  blade:    { ability: 'sword',    color: 0x63b36b, name: '칼날 벌레',   flying: true  },
  ice:      { ability: 'ice',      color: 0x7fd4ff, name: '눈송이 정령', flying: true  },
};

// ---- 작은 빌더 도우미 ----
function rowBlocks(x0, x1, y) {
  const a = [];
  for (let x = x0; x <= x1; x++) a.push([x, y]);
  return a;
}
function starRow(x0, x1, y, step = 1) {
  const a = [];
  for (let x = x0; x <= x1; x += step) a.push([x + 0.5, y]);
  return a;
}
function starArc(cx, y0, n, span, lift) {
  const a = [];
  for (let i = 0; i < n; i++) {
    const t = n === 1 ? 0.5 : i / (n - 1);
    const x = cx - span / 2 + span * t;
    const y = y0 + Math.sin(t * Math.PI) * lift;
    a.push([x, y]);
  }
  return a;
}

// ================= Stage 1: 바람의 초원 섬 =================
const STAGE1 = {
  key: 'meadow', name: '바람의 초원 섬', subtitle: 'STAGE 1', theme: 'meadow',
  width: 172, spawn: [3.5, 2], goal: [166.5, 2],
  ground: [
    { x0: 0, x1: 14, top: 2 },
    { x0: 17, x1: 30, top: 2 },
    { x0: 38, x1: 56, top: 2 },
    { x0: 63, x1: 86, top: 3 },
    { x0: 94, x1: 112, top: 3 },
    { x0: 116, x1: 140, top: 2 },
    { x0: 144, x1: 171, top: 2 },
  ],
  bridges: [
    { x0: 31, x1: 37, top: 2 },
    { x0: 87, x1: 93, top: 3 },
  ],
  platforms: [
    { x0: 21, x1: 24, top: 5 },
    { x0: 42, x1: 46, top: 5 },
    { x0: 74, x1: 76, top: 6 },
    { x0: 98, x1: 102, top: 6 },
    { x0: 128, x1: 131, top: 5 },
  ],
  crystals: [],
  clouds: [
    { x: 58.8, y: 4.3, w: 2.0, axis: 'y', range: 1.1, speed: 1.3, phase: 0.0 },
    { x: 61.2, y: 5.2, w: 2.0, axis: 'x', range: 0.8, speed: 1.1, phase: 1.6 },
  ],
  starBlocks: [
    ...rowBlocks(7, 9, 4),
    ...rowBlocks(26, 28, 4),
    ...rowBlocks(33, 34, 4),
    ...rowBlocks(48, 50, 4),
    ...rowBlocks(68, 70, 5),
    ...rowBlocks(104, 106, 5),
    ...rowBlocks(136, 138, 4),
    ...rowBlocks(150, 154, 4),
    ...rowBlocks(151, 153, 5),
  ],
  cracked: [
    [48, 2], [49, 2], [50, 2],
    [79, 3], [80, 3],
    [138, 2], [139, 2],
  ],
  mushrooms: [
    [18.8, 2], [40.5, 2], [72.5, 3], [96.5, 3], [126.5, 2], [147.5, 2],
  ],
  gears: [
    [44.5, 5.75], [75.2, 6.75], [100.2, 6.75],
  ],
  stars: [
    ...starRow(4, 10, 3.2, 2),
    [17.6, 3.2], [19.2, 3.6],
    [21.6, 6.1], [22.5, 6.4], [23.4, 6.1],
    [26.5, 5.6], [27.5, 5.9], [28.5, 5.6],
    ...starArc(34.5, 4.2, 4, 4.0, 1.6),
    [38.6, 3.2], [43.2, 6.0], [45.9, 6.0],
    [54.8, 4.4],
    [58.8, 5.6], [61.2, 6.4],
    [63.6, 4.2], [68.6, 6.2], [69.6, 6.4], [70.6, 6.2],
    [72.5, 8.6], [73.6, 6.2], [76.6, 6.2],
    ...starArc(90, 5.0, 4, 4.0, 1.4),
    [94.6, 4.2], [99, 7.2], [100.3, 7.4], [101.5, 7.2],
    [108.8, 4.2],
    [116.6, 3.2], [121, 3.2], [129, 6.1], [130.2, 6.3], [131.4, 6.1],
    [134.5, 6.2],
    [144.6, 3.2], [146.2, 3.6], [150.5, 5.2], [152, 6.2], [153.5, 5.2],
    [158.6, 3.2], [160.6, 3.2], [163.4, 3.4],
  ],
  enemies: [
    { type: 'acorn', x: 12, y: 2, range: 2.5 },
    { type: 'acorn', x: 25, y: 2, range: 3.5 },
    { type: 'fire', x: 44, y: 2, range: 3.5 },
    { type: 'acorn', x: 51.5, y: 2, range: 3 },
    { type: 'mushroom', x: 54.5, y: 2 },
    { type: 'mushroom', x: 66, y: 3 },
    { type: 'fire', x: 73, y: 3, range: 4 },
    { type: 'acorn', x: 82, y: 3, range: 2.5 },
    { type: 'blade', x: 90, y: 6.4, range: 2.2 },
    { type: 'ice', x: 105.5, y: 6.2, range: 2.2 },
    { type: 'fire', x: 109, y: 3, range: 2.5 },
    { type: 'acorn', x: 122, y: 2, range: 4 },
    { type: 'blade', x: 134, y: 6.0, range: 2.5 },
    { type: 'mushroom', x: 157.5, y: 2 },
    { type: 'fire', x: 162, y: 2, range: 2.5 },
  ],
};

// ================= Stage 2: 얼음 구름 다리 =================
const STAGE2 = {
  key: 'frost', name: '얼음 구름 다리', subtitle: 'STAGE 2', theme: 'frost',
  width: 168, spawn: [3.5, 2], goal: [163.5, 2],
  ground: [
    { x0: 0, x1: 12, top: 2 },
    { x0: 17, x1: 30, top: 2 },
    { x0: 39, x1: 52, top: 3 },
    { x0: 61, x1: 78, top: 3 },
    { x0: 89, x1: 106, top: 3 },
    { x0: 110, x1: 130, top: 2 },
    { x0: 137, x1: 167, top: 2 },
  ],
  bridges: [
    { x0: 107, x1: 109, top: 2 },
  ],
  platforms: [
    { x0: 46, x1: 49, top: 5 },
    { x0: 73, x1: 76, top: 5 },
    { x0: 114, x1: 117, top: 5 },
  ],
  crystals: [
    { x0: 25, x1: 28, top: 4 },
    { x0: 55, x1: 56, top: 4 },
    { x0: 94, x1: 97, top: 6 },
    { x0: 133, x1: 134, top: 4 },
  ],
  clouds: [
    { x: 33.0, y: 4.4, w: 2.0, axis: 'y', range: 1.3, speed: 1.4, phase: 0.0 },
    { x: 36.0, y: 5.2, w: 2.0, axis: 'x', range: 0.9, speed: 1.2, phase: 2.0 },
    { x: 58.5, y: 5.4, w: 2.0, axis: 'y', range: 1.2, speed: 1.5, phase: 0.7 },
    { x: 81.2, y: 4.5, w: 2.0, axis: 'y', range: 1.2, speed: 1.3, phase: 0.0 },
    { x: 84.0, y: 5.5, w: 2.0, axis: 'x', range: 1.0, speed: 1.1, phase: 1.2 },
    { x: 86.8, y: 4.8, w: 2.0, axis: 'y', range: 1.0, speed: 1.5, phase: 2.4 },
  ],
  starBlocks: [
    ...rowBlocks(20, 22, 4),
    ...rowBlocks(47, 49, 5),
    ...rowBlocks(63, 65, 5),
    ...rowBlocks(101, 103, 5),
    ...rowBlocks(128, 130, 4),
    ...rowBlocks(143, 147, 4),
    ...rowBlocks(144, 146, 5),
  ],
  cracked: [
    [45, 3], [45, 4],
    [68, 3], [69, 3],
    [99, 3],
    [123, 2], [124, 2],
  ],
  mushrooms: [
    [19.5, 2], [41.5, 3], [71.5, 3], [78.2, 3], [92.0, 3], [112.5, 2], [140.5, 2],
  ],
  gears: [
    [26.5, 4.75], [74.5, 5.75], [95.5, 6.75],
  ],
  stars: [
    ...starRow(4, 10, 3.2, 2),
    [17.8, 3.2], [25.3, 5.0], [26.5, 5.2], [27.7, 5.0],
    [29.0, 3.2],
    [33.0, 5.8], [36.0, 6.6],
    [40.0, 4.2], [46.5, 6.3], [48.5, 6.5], [50.0, 6.3],
    [55.5, 5.0], [58.5, 6.9],
    [62.0, 4.2], [64.2, 6.3], [73.4, 6.1], [75.6, 6.1], [78.2, 8.2],
    ...starArc(84.0, 6.0, 4, 4.2, 1.4),
    [90.0, 4.2], [95.4, 7.2], [96.6, 7.4],
    [104.4, 4.2], [111.0, 3.2], [115.2, 6.1], [116.6, 6.3],
    [121.0, 4.2], [127.0, 3.2], [129.0, 6.1], [130.2, 6.3],
    [133.6, 5.0], [134.4, 5.1],
    [138.2, 3.2], [143.5, 5.2], [146, 6.2], [148.5, 5.2],
    [152, 3.6], [156.0, 3.2], [160.0, 3.2],
  ],
  enemies: [
    { type: 'acorn', x: 10, y: 2, range: 2 },
    { type: 'ice', x: 23.5, y: 5.6, range: 2.2 },
    { type: 'blade', x: 29.0, y: 6.0, range: 2.0 },
    { type: 'mushroom', x: 43, y: 3 },
    { type: 'fire', x: 50, y: 3, range: 2 },
    { type: 'blade', x: 66, y: 6.8, range: 3.0 },
    { type: 'ice', x: 72.5, y: 6.2, range: 2.2 },
    { type: 'acorn', x: 93, y: 3, range: 3.5 },
    { type: 'mushroom', x: 100.5, y: 3 },
    { type: 'fire', x: 104.5, y: 3, range: 2 },
    { type: 'blade', x: 121, y: 5.8, range: 3.0 },
    { type: 'fire', x: 125.5, y: 2, range: 3.0 },
    { type: 'ice', x: 152.5, y: 5.8, range: 2.5 },
    { type: 'mushroom', x: 156.5, y: 2 },
    { type: 'acorn', x: 161.5, y: 2, range: 2.5 },
  ],
};

// ================= Stage 3: 별빛 왕의 성 (보스전) =================
const STAGE3 = {
  key: 'castle', name: '별빛 왕의 성', subtitle: 'STAGE 3', theme: 'night',
  width: 48, spawn: [4.5, 2], goal: null,
  arena: { x0: 10.5, x1: 43.0, triggerX: 13.0, bossSpawn: [36.0, 5.6] },
  ground: [
    { x0: 0, x1: 47, top: 2 },
  ],
  bridges: [],
  platforms: [],
  crystals: [],
  clouds: [
    { x: 19.5, y: 5.4, w: 2.0, axis: 'y', range: 1.2, speed: 1.0, phase: 0.0 },
    { x: 33.5, y: 5.4, w: 2.0, axis: 'y', range: 1.2, speed: 1.0, phase: 1.6 },
    { x: 26.5, y: 7.0, w: 2.4, axis: 'x', range: 2.0, speed: 0.8, phase: 0.0 },
  ],
  starBlocks: [
    ...rowBlocks(6, 7, 4),
    ...rowBlocks(14, 15, 4),
  ],
  cracked: [],
  mushrooms: [],
  gears: [
    [19.5, 7.3], [33.5, 7.3], [26.5, 8.0],
  ],
  stars: [
    [6.0, 3.2], [7.6, 3.2], [14.6, 5.2], [15.6, 5.2],
    [17.0, 3.2], [24.0, 4.0], [26.5, 4.2], [29.0, 4.0],
    [38.0, 3.2], [40.0, 3.2],
  ],
  enemies: [],
};

export const STAGES = [STAGE1, STAGE2, STAGE3];
