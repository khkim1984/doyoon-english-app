// 포포 3D: 별빛 대모험 — 스테이지 데이터 & 능력/적 정보 (v1.1: 6 스테이지)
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
  // ---- v1.1 슈퍼 변신 (슈퍼 적을 흡입→삼키기로 획득, 제한 시간·횟수) ----
  dragon_flare: { key: 'dragon_flare', name: '화염 용오름 포포', label: '화염 용오름', banner: '화염 용오름 변신!', color: 0xffa85c, accent: 0x7a5cff, ui: '#ff8a3a', desc: '거대 화염 용오름', super: true },
  mega_blade:   { key: 'mega_blade',   name: '별빛 대검 포포',   label: '별빛 대검',   banner: '별빛 대검 변신!',   color: 0x8fe8e4, accent: 0x8a6aff, ui: '#3fc6d8', desc: '별빛 대검 일섬', super: true },
};

export const ENEMY_INFO = {
  acorn:    { ability: 'acorn',    color: 0xc07a3e, name: '도토리',      flying: false },
  mushroom: { ability: 'mushroom', color: 0xf25c6e, name: '리본 버섯',   flying: false },
  fire:     { ability: 'fire',     color: 0xff7a3c, name: '불씨 도깨비', flying: false },
  blade:    { ability: 'sword',    color: 0x63b36b, name: '칼날 벌레',   flying: true  },
  ice:      { ability: 'ice',      color: 0x7fd4ff, name: '눈송이 정령', flying: true  },
  super_fire:  { ability: 'dragon_flare', color: 0xffb04a, name: '슈퍼 불씨 도깨비', flying: false, super: true },
  super_blade: { ability: 'mega_blade',   color: 0x7fe8ff, name: '슈퍼 칼날 벌레',   flying: true,  super: true },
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
    { type: 'super_blade', x: 124.5, y: 5.6, range: 2.2 },
    { type: 'super_fire', x: 148.5, y: 2, range: 3.0 },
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
    { type: 'super_blade', x: 146.0, y: 5.4, range: 2.2 },
    { type: 'mushroom', x: 156.5, y: 2 },
    { type: 'acorn', x: 161.5, y: 2, range: 2.5 },
  ],
};

// ================= Stage 3: 노을 화산 절벽 (신규) =================
const STAGE3 = {
  key: 'volcano', name: '노을 화산 절벽', subtitle: 'STAGE 3', theme: 'volcano',
  width: 168, spawn: [3.5, 2], goal: [162.5, 2],
  ground: [
    { x0: 0, x1: 13, top: 2 },
    { x0: 17, x1: 30, top: 2 },
    { x0: 34, x1: 49, top: 3 },
    { x0: 54, x1: 65, top: 3 },
    { x0: 73, x1: 88, top: 2 },
    { x0: 92, x1: 104, top: 3 },
    { x0: 110, x1: 128, top: 2 },
    { x0: 132, x1: 167, top: 2 },
  ],
  bridges: [
    { x0: 105, x1: 109, top: 3 },
  ],
  platforms: [
    { x0: 22, x1: 25, top: 5 },
    { x0: 37, x1: 40, top: 5 },
    { x0: 62, x1: 65, top: 5 },
    { x0: 80, x1: 83, top: 6 },
    { x0: 97, x1: 101, top: 6 },
    { x0: 118, x1: 121, top: 5 },
  ],
  crystals: [],
  clouds: [
    { x: 67.2, y: 3.8, w: 2.0, axis: 'y', range: 1.0, speed: 1.3, phase: 0.0 },
    { x: 70.0, y: 4.4, w: 2.0, axis: 'x', range: 0.6, speed: 1.1, phase: 1.5 },
  ],
  starBlocks: [
    ...rowBlocks(7, 9, 4),
    ...rowBlocks(26, 28, 4),
    ...rowBlocks(44, 46, 5),
    ...rowBlocks(75, 77, 4),
    ...rowBlocks(85, 87, 4),
    ...rowBlocks(113, 115, 4),
    ...rowBlocks(140, 144, 4),
    ...rowBlocks(141, 143, 5),
  ],
  cracked: [
    [42, 3], [43, 3],
    [58, 3], [59, 3],
    [124, 2], [125, 2],
  ],
  mushrooms: [
    [19.0, 2], [56.0, 3], [78.5, 2], [94.5, 3], [112.5, 2], [136.5, 2], [156.5, 2],
  ],
  gears: [
    [23.5, 5.75], [81.5, 6.75], [99.0, 6.75],
  ],
  stars: [
    ...starRow(4, 10, 3.2, 2),
    [17.8, 3.2], [21.5, 6.1], [23.5, 6.4], [25.4, 6.1],
    [26.5, 5.4], [27.5, 5.7], [28.5, 5.4],
    ...starArc(32.0, 4.4, 4, 4.0, 1.5),
    [37.5, 6.1], [39.2, 6.4], [40.8, 6.1],
    [45.2, 4.2], [47.5, 3.4],
    ...starArc(51.8, 4.6, 4, 4.2, 1.5),
    [56.0, 4.4], [62.4, 6.1], [64.0, 6.4], [65.4, 6.1],
    [67.2, 6.2], [70.0, 6.6],
    [73.8, 4.2], [79.0, 7.2], [81.5, 8.0], [84.0, 7.2],
    [85.5, 4.6], [86.5, 5.6],
    ...starArc(90.0, 4.6, 4, 4.0, 1.4),
    [94.5, 4.6], [98.0, 7.2], [100.0, 7.5], [102.0, 7.2],
    [106.8, 4.6], [112.5, 4.2],
    [118.6, 6.1], [120.0, 6.4], [121.4, 6.1],
    ...starArc(129.8, 4.4, 4, 4.0, 1.5),
    [136.5, 4.4], [140.5, 5.2], [142.0, 6.2], [143.5, 5.2],
    [150.0, 3.2], [153.0, 3.4], [156.5, 4.4], [160.0, 3.2],
  ],
  enemies: [
    { type: 'acorn', x: 9, y: 2, range: 2.5 },
    { type: 'fire', x: 25, y: 2, range: 3.0 },
    { type: 'acorn', x: 36, y: 3, range: 2.2 },
    { type: 'fire', x: 46.5, y: 3, range: 1.8 },
    { type: 'fire', x: 63.0, y: 3, range: 1.4 },
    { type: 'blade', x: 75.5, y: 6.2, range: 2.2 },
    { type: 'fire', x: 86.0, y: 2, range: 2.2 },
    { type: 'blade', x: 95.0, y: 6.6, range: 2.2 },
    { type: 'acorn', x: 115.0, y: 2, range: 3.5 },
    { type: 'fire', x: 122.0, y: 2, range: 2.0 },
    { type: 'blade', x: 136.0, y: 5.8, range: 2.4 },
    { type: 'super_blade', x: 120.5, y: 5.6, range: 2.0 },
    { type: 'fire', x: 147.0, y: 2, range: 3.0 },
    { type: 'super_fire', x: 141.0, y: 2, range: 2.2 },
    { type: 'acorn', x: 153.0, y: 2, range: 2.2 },
    { type: 'mushroom', x: 159.0, y: 2 },
  ],
};

// ================= Stage 4: 달콤 구름 디저트 섬 (신규) =================
const STAGE4 = {
  key: 'dessert', name: '달콤 구름 디저트 섬', subtitle: 'STAGE 4', theme: 'dessert',
  width: 164, spawn: [3.5, 2], goal: [158.5, 2],
  ground: [
    { x0: 0, x1: 12, top: 2 },
    { x0: 16, x1: 28, top: 2 },
    { x0: 36, x1: 52, top: 3 },
    { x0: 56, x1: 70, top: 3 },
    { x0: 74, x1: 96, top: 2 },
    { x0: 104, x1: 124, top: 3 },
    { x0: 128, x1: 163, top: 2 },
  ],
  bridges: [
    { x0: 53, x1: 55, top: 3 },
    { x0: 98, x1: 101, top: 3 },
  ],
  platforms: [
    { x0: 20, x1: 23, top: 5 },
    { x0: 40, x1: 44, top: 5 },
    { x0: 62, x1: 65, top: 6 },
    { x0: 82, x1: 86, top: 5 },
    { x0: 110, x1: 114, top: 6 },
    { x0: 134, x1: 137, top: 5 },
  ],
  crystals: [],
  clouds: [
    { x: 31.2, y: 4.3, w: 2.0, axis: 'y', range: 1.1, speed: 1.3, phase: 0.0 },
    { x: 34.0, y: 5.0, w: 2.0, axis: 'x', range: 0.7, speed: 1.1, phase: 1.6 },
  ],
  starBlocks: [
    ...rowBlocks(6, 8, 4),
    ...rowBlocks(25, 27, 4),
    ...rowBlocks(46, 48, 5),
    ...rowBlocks(66, 68, 5),
    ...rowBlocks(88, 91, 4),
    ...rowBlocks(116, 118, 5),
    ...rowBlocks(140, 144, 4),
    ...rowBlocks(141, 143, 5),
  ],
  cracked: [
    [48, 3], [49, 3],
    [68, 3], [69, 3],
    [92, 2], [93, 2],
    [120, 3], [121, 3],
    [150, 2], [151, 2],
  ],
  mushrooms: [
    [17.5, 2], [38.5, 3], [60.5, 3], [78.5, 2], [108.5, 3], [130.5, 2], [147.5, 2],
  ],
  gears: [
    [21.5, 5.75], [63.5, 6.75], [112.0, 6.75],
  ],
  stars: [
    ...starRow(4, 10, 3.2, 2),
    [17.8, 3.4], [21.0, 6.1], [22.0, 6.4], [23.0, 6.1],
    [26.4, 5.4], [27.4, 5.7], [28.4, 5.4],
    [31.2, 6.4], [34.0, 6.8],
    [37.5, 4.2], [41.5, 6.1], [43.5, 6.3],
    [46.5, 6.4], [50.8, 4.4],
    [57.8, 4.2], [62.8, 6.1], [64.6, 6.4],
    [67.0, 5.8], [69.0, 5.6],
    [75.0, 4.2], [80.0, 4.0], [83.0, 6.1], [85.0, 6.4],
    ...starArc(95.5, 4.4, 4, 4.0, 1.4),
    [101.0, 4.4], [108.5, 4.6], [111.6, 7.1], [113.4, 7.4],
    [115.5, 4.6], [119.0, 4.2],
    [126.0, 4.2], [131.0, 4.4], [135.0, 6.1], [136.6, 6.4],
    [142.0, 5.2], [144.0, 6.2],
    ...starArc(154.0, 4.4, 4, 4.0, 1.4),
  ],
  enemies: [
    { type: 'acorn', x: 9, y: 2, range: 2.5 },
    { type: 'mushroom', x: 25, y: 2 },
    { type: 'ice', x: 31.2, y: 6.2, range: 2.2 },
    { type: 'mushroom', x: 42, y: 3 },
    { type: 'acorn', x: 44.5, y: 3, range: 1.2 },
    { type: 'blade', x: 59, y: 5.6, range: 2.4 },
    { type: 'mushroom', x: 62, y: 3 },
    { type: 'ice', x: 88, y: 4.6, range: 2.4 },
    { type: 'acorn', x: 80, y: 2, range: 3 },
    { type: 'mushroom', x: 100, y: 3 },
    { type: 'fire', x: 109, y: 3, range: 2 },
    { type: 'mushroom', x: 116, y: 3 },
    { type: 'ice', x: 122, y: 5.8, range: 2 },
    { type: 'acorn', x: 132, y: 2, range: 3 },
    { type: 'mushroom', x: 144, y: 2 },
    { type: 'super_fire', x: 138.5, y: 2, range: 2.0 },
    { type: 'super_blade', x: 105.0, y: 5.4, range: 2.0 },
    { type: 'acorn', x: 155, y: 2, range: 2.2 },
  ],
};

// ================= Stage 5: 황금 별빛 신전 (신규) =================
const STAGE5 = {
  key: 'temple', name: '황금 별빛 신전', subtitle: 'STAGE 5', theme: 'temple',
  width: 164, spawn: [3.5, 2], goal: [159.5, 2],
  ground: [
    { x0: 0, x1: 12, top: 2 },
    { x0: 16, x1: 27, top: 2 },
    { x0: 31, x1: 44, top: 3 },
    { x0: 48, x1: 58, top: 3 },
    { x0: 66, x1: 80, top: 2 },
    { x0: 84, x1: 102, top: 3 },
    { x0: 106, x1: 122, top: 2 },
    { x0: 130, x1: 163, top: 2 },
  ],
  bridges: [
    { x0: 123, x1: 127, top: 2 },
  ],
  platforms: [
    { x0: 19, x1: 23, top: 6 },
    { x0: 35, x1: 39, top: 6 },
    { x0: 52, x1: 55, top: 8 },
    { x0: 69, x1: 73, top: 6 },
    { x0: 88, x1: 93, top: 7 },
    { x0: 96, x1: 99, top: 10 },
    { x0: 110, x1: 115, top: 8 },
    { x0: 134, x1: 138, top: 6 },
  ],
  crystals: [],
  clouds: [
    { x: 61.2, y: 4.3, w: 2.0, axis: 'y', range: 1.0, speed: 1.3, phase: 0.0 },
    { x: 64.0, y: 4.8, w: 2.0, axis: 'x', range: 0.6, speed: 1.1, phase: 1.6 },
  ],
  starBlocks: [
    ...rowBlocks(6, 8, 4),
    ...rowBlocks(24, 26, 4),
    ...rowBlocks(40, 42, 5),
    ...rowBlocks(70, 72, 4),
    ...rowBlocks(75, 77, 4),
    ...rowBlocks(100, 102, 5),
    ...rowBlocks(117, 119, 4),
    ...rowBlocks(140, 144, 4),
    ...rowBlocks(141, 143, 5),
  ],
  cracked: [
    [37, 3], [38, 3],
    [56, 3], [57, 3],
    [98, 3], [99, 3],
    [118, 2], [119, 2],
  ],
  mushrooms: [
    [17.5, 2], [33.5, 3], [50.2, 3], [86.5, 3], [94.8, 3], [108.0, 2], [131.5, 2], [147.5, 2],
  ],
  gears: [
    [21.0, 6.75], [90.5, 7.75], [112.5, 8.75],
  ],
  stars: [
    ...starRow(4, 10, 3.2, 2),
    [17.8, 3.2], [20.4, 7.1], [21.4, 7.4], [22.4, 7.1],
    [24.5, 5.4], [26.0, 5.7],
    ...starArc(29.2, 4.4, 4, 4.0, 1.5),
    [36.4, 7.1], [38.2, 7.4],
    [43.0, 4.4], [46.6, 4.6],
    [51.0, 9.2], [53.4, 8.9], [54.6, 9.2],
    ...starArc(62.0, 5.4, 3, 3.6, 1.4), [62.5, 7.6],
    [70.4, 7.1], [72.0, 7.4],
    [76.0, 5.4], [77.5, 5.8], [79.0, 5.4],
    ...starArc(82.0, 4.4, 4, 4.0, 1.4),
    [88.4, 8.1], [90.0, 8.4], [91.6, 8.1],
    [97.2, 11.2], [98.0, 11.6], [98.8, 11.2],
    [103.4, 4.6], [105.0, 4.2],
    [111.0, 9.2], [113.4, 8.9], [114.6, 9.2],
    [116.5, 4.4], [121.0, 4.4],
    [125.0, 4.0], [130.5, 4.4], [135.0, 7.1], [137.0, 7.4],
    [143.0, 5.2], [145.0, 6.2], [147.0, 5.2],
    ...starArc(153.0, 4.6, 4, 4.2, 1.5),
    [158.0, 3.2],
  ],
  enemies: [
    { type: 'acorn', x: 8, y: 2, range: 2.5 },
    { type: 'fire', x: 22, y: 2, range: 2.8 },
    { type: 'mushroom', x: 26, y: 2 },
    { type: 'blade', x: 36, y: 7.2, range: 2.2 },
    { type: 'acorn', x: 42, y: 3, range: 2.0 },
    { type: 'fire', x: 41, y: 3, range: 1.5 },
    { type: 'ice', x: 53.5, y: 9.9, range: 2.0 },
    { type: 'blade', x: 71, y: 6.8, range: 2.2 },
    { type: 'mushroom', x: 76, y: 2 },
    { type: 'ice', x: 79.0, y: 4.6, range: 2.0 },
    { type: 'fire', x: 86, y: 3, range: 2.2 },
    { type: 'acorn', x: 92, y: 3, range: 2.0 },
    { type: 'blade', x: 100, y: 6.6, range: 2.0 },
    { type: 'mushroom', x: 113, y: 2 },
    { type: 'ice', x: 119, y: 5.4, range: 2.0 },
    { type: 'acorn', x: 135, y: 2, range: 3 },
    { type: 'blade', x: 144, y: 5.6, range: 2.4 },
    { type: 'mushroom', x: 146, y: 2 },
    { type: 'super_fire', x: 141.0, y: 2, range: 2.0 },
    { type: 'super_blade', x: 102.5, y: 5.6, range: 2.0 },
    { type: 'acorn', x: 153, y: 2, range: 2.4 },
    { type: 'fire', x: 157, y: 2, range: 1.2 },
  ],
};

// ================= Stage 6: 별빛 왕의 성 (보스전) =================
const STAGE6 = {
  key: 'castle', name: '별빛 왕의 성', subtitle: 'STAGE 6', theme: 'night',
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

export const STAGES = [STAGE1, STAGE2, STAGE3, STAGE4, STAGE5, STAGE6];
