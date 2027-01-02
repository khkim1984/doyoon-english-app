// 포포 3D: 별빛 대모험 — Web Audio API 100% 합성 사운드(효과음 + 루핑 BGM)
// 외부 오디오 파일 없음. 브라우저 자동재생 정책 때문에 첫 사용자 입력 뒤 ensure() 로 초기화한다.

const midiHz = (m) => 440 * Math.pow(2, (m - 69) / 12);

// ---------- BGM 패턴 ----------
// 각 곡: 8마디 x 8(8분음표) = 64스텝. 0 = 쉼표.
const TRACKS = {
  meadow: {
    tempo: 144,
    wave: 'triangle',
    chords: [
      [48, 52, 55], [41, 45, 48], [48, 52, 55], [41, 45, 48],
      [43, 47, 50], [48, 52, 55], [41, 45, 48], [43, 47, 50],
    ],
    melody: [
      76, 79, 84, 79, 76, 79, 81, 79,
      77, 81, 84, 81, 77, 76, 74, 0,
      76, 79, 84, 88, 86, 84, 81, 79,
      77, 76, 74, 76, 72, 0, 0, 0,
      79, 81, 83, 84, 86, 83, 79, 83,
      84, 81, 77, 81, 79, 76, 72, 76,
      77, 81, 79, 83, 81, 84, 83, 86,
      84, 79, 76, 72, 72, 0, 0, 0,
    ],
  },
  frost: {
    tempo: 126,
    wave: 'sine',
    chords: [
      [53, 57, 60], [50, 53, 57], [53, 57, 60], [48, 52, 55],
      [53, 57, 60], [46, 50, 53], [53, 57, 60], [53, 57, 60],
    ],
    melody: [
      81, 0, 84, 0, 77, 81, 84, 0,
      86, 84, 81, 77, 79, 81, 84, 0,
      81, 84, 89, 84, 81, 79, 77, 0,
      79, 77, 76, 77, 79, 0, 0, 0,
      84, 86, 89, 86, 84, 81, 79, 81,
      82, 81, 79, 77, 76, 79, 81, 0,
      77, 81, 79, 84, 81, 77, 79, 81,
      77, 0, 72, 0, 77, 0, 0, 0,
    ],
  },
  night: {
    tempo: 112,
    wave: 'triangle',
    chords: [
      [45, 48, 52], [41, 45, 48], [43, 47, 50], [40, 43, 47],
      [45, 48, 52], [41, 45, 48], [43, 47, 50], [45, 48, 52],
    ],
    melody: [
      69, 72, 76, 81, 79, 76, 72, 76,
      65, 69, 72, 77, 76, 72, 69, 72,
      67, 71, 74, 79, 77, 74, 71, 74,
      64, 67, 71, 76, 76, 0, 0, 0,
      69, 72, 76, 81, 83, 81, 79, 76,
      77, 76, 74, 72, 71, 72, 74, 76,
      65, 69, 67, 71, 69, 72, 71, 74,
      76, 71, 67, 64, 69, 0, 0, 0,
    ],
  },
  // Stage 3: 노을 화산 절벽 — 뜨겁고 박진감 있는 단조 행진
  volcano: {
    tempo: 152,
    wave: 'triangle',
    chords: [
      [50, 53, 57], [50, 53, 57], [46, 50, 53], [48, 52, 55],
      [50, 53, 57], [50, 53, 57], [46, 50, 53], [45, 49, 52],
    ],
    melody: [
      74, 77, 81, 77, 74, 77, 79, 77,
      74, 77, 81, 84, 81, 79, 77, 0,
      70, 74, 77, 74, 70, 74, 76, 74,
      72, 76, 79, 84, 79, 76, 72, 0,
      74, 77, 81, 86, 84, 81, 77, 81,
      77, 74, 70, 74, 77, 81, 79, 0,
      70, 73, 76, 82, 79, 76, 73, 76,
      69, 73, 76, 81, 76, 0, 0, 0,
    ],
  },
  // Stage 4: 달콤 구름 디저트 섬 — 사탕처럼 통통 튀는 장조 왈츠풍
  dessert: {
    tempo: 136,
    wave: 'sine',
    chords: [
      [53, 57, 60], [53, 57, 60], [55, 59, 62], [48, 52, 55],
      [53, 57, 60], [50, 53, 57], [55, 59, 62], [48, 52, 55],
    ],
    melody: [
      84, 0, 81, 84, 0, 86, 84, 0,
      81, 84, 0, 88, 86, 84, 0, 81,
      79, 0, 83, 86, 0, 83, 79, 0,
      76, 79, 0, 84, 83, 79, 0, 0,
      84, 84, 0, 81, 84, 0, 86, 88,
      86, 84, 0, 81, 79, 0, 76, 0,
      83, 79, 0, 86, 83, 0, 79, 83,
      84, 79, 76, 72, 77, 0, 0, 0,
    ],
  },
  // Stage 5: 황금 별빛 신전 — 장엄하고 신비로운 느린 성가
  temple: {
    tempo: 112,
    wave: 'triangle',
    chords: [
      [50, 54, 57], [47, 50, 54], [50, 54, 57], [45, 49, 52],
      [50, 54, 57], [52, 55, 59], [47, 50, 54], [50, 54, 57],
    ],
    melody: [
      74, 0, 78, 81, 0, 78, 74, 0,
      71, 74, 78, 0, 81, 78, 74, 0,
      74, 78, 81, 86, 0, 81, 78, 81,
      73, 76, 81, 0, 78, 76, 73, 0,
      74, 0, 78, 86, 83, 81, 78, 0,
      76, 79, 83, 0, 86, 83, 79, 0,
      71, 74, 78, 81, 0, 78, 74, 71,
      74, 78, 81, 74, 74, 0, 0, 0,
    ],
  },
};

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.bgmGain = null;
    this.sfxGain = null;
    this.bgmOn = true;
    this.sfxOn = true;
    this.bgmTheme = null;
    this._timer = null;
    this._step = 0;
    this._nextTime = 0;
    this._lastSfx = {};
    this._noiseBuf = null;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') { try { this.ctx.resume(); } catch (e) {} }
      return this.ctx;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.9;
      this.master.connect(this.ctx.destination);
      this.bgmGain = this.ctx.createGain();
      this.bgmGain.gain.value = this.bgmOn ? 0.32 : 0.0;
      this.bgmGain.connect(this.master);
      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.sfxOn ? 0.55 : 0.0;
      this.sfxGain.connect(this.master);
      // 노이즈 버퍼 1회 생성
      const len = this.ctx.sampleRate * 1.0;
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this._noiseBuf = buf;
      if (this.bgmTheme) { const t = this.bgmTheme; this.bgmTheme = null; this.startBgm(t); }
    } catch (e) { this.ctx = null; }
    return this.ctx;
  }

  setBgm(on) {
    this.bgmOn = on;
    if (this.bgmGain) this.bgmGain.gain.value = on ? 0.32 : 0.0;
  }
  setSfx(on) {
    this.sfxOn = on;
    if (this.sfxGain) this.sfxGain.gain.value = on ? 0.55 : 0.0;
  }

  // ---------- 저수준 합성 ----------
  _tone(o) {
    const ctx = this.ctx; if (!ctx) return;
    const t0 = ctx.currentTime + (o.delay || 0);
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(o.f, t0);
    if (o.f2) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.f2), t0 + o.dur);
    const v = o.vol == null ? 0.2 : o.vol;
    const a = o.attack == null ? 0.008 : o.attack;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(v, t0 + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + o.dur);
    osc.connect(g); g.connect(o.dest || this.sfxGain);
    osc.start(t0); osc.stop(t0 + o.dur + 0.03);
  }

  _noise(o) {
    const ctx = this.ctx; if (!ctx || !this._noiseBuf) return;
    const t0 = ctx.currentTime + (o.delay || 0);
    const src = ctx.createBufferSource();
    src.buffer = this._noiseBuf;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = o.type || 'bandpass';
    f.frequency.setValueAtTime(o.f || 800, t0);
    if (o.f2) f.frequency.exponentialRampToValueAtTime(Math.max(30, o.f2), t0 + o.dur);
    f.Q.value = o.q == null ? 0.9 : o.q;
    const g = ctx.createGain();
    const v = o.vol == null ? 0.2 : o.vol;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(v, t0 + (o.attack || 0.005));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + o.dur);
    src.connect(f); f.connect(g); g.connect(o.dest || this.sfxGain);
    src.start(t0, Math.random() * 0.5); src.stop(t0 + o.dur + 0.03);
  }

  // ---------- 효과음 ----------
  sfx(name, throttleMs = 0) {
    if (!this.sfxOn) return;
    const ctx = this.ensure(); if (!ctx) return;
    if (throttleMs > 0) {
      const now = performance.now();
      if (this._lastSfx[name] && now - this._lastSfx[name] < throttleMs) return;
      this._lastSfx[name] = now;
    }
    const T = (o) => this._tone(o);
    const N = (o) => this._noise(o);
    try {
      switch (name) {
        case 'jump': T({ f: 360, f2: 760, dur: 0.16, type: 'sine', vol: 0.28 }); break;
        case 'puff': N({ dur: 0.09, f: 650, f2: 420, vol: 0.14, q: 0.6 }); T({ f: 480, f2: 560, dur: 0.08, vol: 0.08 }); break;
        case 'flutter':
          // 발버둥 파닥: 경쾌한 "푸흡·파닥"
          N({ dur: 0.1, f: 950, f2: 480, vol: 0.2, q: 0.9 });
          T({ f: 500, f2: 780, dur: 0.09, type: 'sine', vol: 0.11 });
          T({ f: 260, f2: 390, dur: 0.06, type: 'triangle', vol: 0.07, delay: 0.035 });
          break;
        case 'puffOut': N({ dur: 0.16, f: 720, f2: 240, vol: 0.16, q: 0.6 }); T({ f: 430, f2: 200, dur: 0.14, type: 'sine', vol: 0.1 }); break;
        case 'land': T({ f: 140, f2: 80, dur: 0.07, type: 'triangle', vol: 0.14 }); break;
        case 'inhale': N({ dur: 0.34, f: 320, f2: 1300, vol: 0.2, q: 1.4 }); break;
        case 'gulp': T({ f: 330, f2: 150, dur: 0.13, type: 'sine', vol: 0.3 }); break;
        case 'spit': T({ f: 740, f2: 320, dur: 0.12, type: 'square', vol: 0.12 }); N({ dur: 0.1, f: 1400, f2: 600, vol: 0.14 }); break;
        case 'transform':
          [523, 659, 784, 1047].forEach((f, i) => T({ f, dur: 0.16, type: 'triangle', vol: 0.24, delay: i * 0.06 }));
          N({ dur: 0.35, f: 5000, vol: 0.09, type: 'highpass', delay: 0.16 });
          break;
        case 'superTransform':
          // 슈퍼 변신 팡파르
          [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => T({ f, dur: 0.2, type: 'triangle', vol: 0.24, delay: i * 0.055 }));
          [262, 392, 523].forEach((f) => T({ f, dur: 0.7, type: 'sine', vol: 0.15, delay: 0.14 }));
          N({ dur: 0.5, f: 5200, vol: 0.1, type: 'highpass', delay: 0.2 });
          break;
        case 'dragonFlare':
          // 화염 용오름: 우르릉 불기둥
          N({ dur: 0.75, f: 140, f2: 1500, vol: 0.34, q: 0.6 });
          T({ f: 82, f2: 38, dur: 0.7, type: 'sawtooth', vol: 0.2 });
          T({ f: 330, f2: 990, dur: 0.5, type: 'sawtooth', vol: 0.11, delay: 0.05 });
          T({ f: 660, f2: 1320, dur: 0.35, type: 'triangle', vol: 0.12, delay: 0.18 });
          break;
        case 'megaBlade':
          // 별빛 대검: 큼직한 베기 쐬익 + 반짝
          N({ dur: 0.42, f: 4200, f2: 600, vol: 0.3, q: 1.3 });
          T({ f: 1480, f2: 220, dur: 0.34, type: 'triangle', vol: 0.16 });
          [1047, 1320, 1568, 2093].forEach((f, i) => T({ f, dur: 0.2, type: 'sine', vol: 0.14, delay: 0.06 + i * 0.045 }));
          break;
        case 'release': N({ dur: 0.16, f: 500, f2: 200, vol: 0.18 }); T({ f: 420, f2: 190, dur: 0.16, type: 'sine', vol: 0.16 }); break;
        case 'star': T({ f: 1320, dur: 0.07, vol: 0.16, type: 'sine' }); T({ f: 1760, dur: 0.1, vol: 0.16, type: 'sine', delay: 0.06 }); break;
        case 'gear':
          [880, 1175, 1568, 2093].forEach((f, i) => T({ f, dur: 0.14, type: 'sine', vol: 0.18, delay: i * 0.05 }));
          break;
        case 'block':
          N({ dur: 0.16, f: 1600, f2: 300, vol: 0.24, q: 0.7 });
          T({ f: 900, f2: 250, dur: 0.13, type: 'square', vol: 0.1 });
          break;
        case 'bump': T({ f: 150, f2: 90, dur: 0.06, type: 'square', vol: 0.1 }); break;
        case 'bounce': T({ f: 240, f2: 880, dur: 0.2, type: 'sine', vol: 0.26 }); T({ f: 480, f2: 1200, dur: 0.14, type: 'triangle', vol: 0.08, delay: 0.03 }); break;
        case 'hurt': T({ f: 250, f2: 100, dur: 0.26, type: 'square', vol: 0.14 }); N({ dur: 0.18, f: 700, f2: 200, vol: 0.16 }); break;
        case 'die':
          [660, 550, 440, 330, 220].forEach((f, i) => T({ f, dur: 0.22, type: 'triangle', vol: 0.18, delay: i * 0.1 }));
          break;
        case 'dash': N({ dur: 0.28, f: 300, f2: 1400, vol: 0.2, q: 0.8 }); T({ f: 170, f2: 90, dur: 0.24, type: 'sawtooth', vol: 0.08 }); break;
        case 'slash': N({ dur: 0.11, f: 3200, f2: 900, vol: 0.2, q: 1.2 }); T({ f: 1250, f2: 420, dur: 0.1, type: 'triangle', vol: 0.1 }); break;
        case 'fire': N({ dur: 0.14, f: 520, f2: 260, vol: 0.12, q: 0.7 }); break;
        case 'ice': N({ dur: 0.12, f: 4200, vol: 0.07, type: 'highpass' }); T({ f: 1900, f2: 1500, dur: 0.08, vol: 0.05 }); break;
        case 'freeze': T({ f: 1500, f2: 820, dur: 0.18, type: 'triangle', vol: 0.16 }); N({ dur: 0.12, f: 5200, vol: 0.07, type: 'highpass' }); break;
        case 'ring': T({ f: 620, f2: 1240, dur: 0.16, type: 'triangle', vol: 0.14 }); break;
        case 'enemyPop': T({ f: 420, f2: 880, dur: 0.11, type: 'square', vol: 0.12 }); N({ dur: 0.12, f: 1500, vol: 0.12 }); break;
        case 'bossHit': T({ f: 170, f2: 60, dur: 0.28, type: 'square', vol: 0.2 }); N({ dur: 0.22, f: 900, f2: 150, vol: 0.24 }); break;
        case 'bossJump': T({ f: 120, f2: 60, dur: 0.2, type: 'triangle', vol: 0.14 }); break;
        case 'bossSlam': N({ dur: 0.4, f: 260, f2: 60, vol: 0.34, q: 0.5 }); T({ f: 95, f2: 40, dur: 0.35, type: 'sine', vol: 0.3 }); break;
        case 'bossDown':
          [440, 392, 330, 262, 196].forEach((f, i) => T({ f, dur: 0.3, type: 'triangle', vol: 0.2, delay: i * 0.12 }));
          N({ dur: 0.9, f: 1200, f2: 100, vol: 0.26, q: 0.5, delay: 0.1 });
          break;
        case 'clear':
          [523, 523, 659, 784, 880, 1047, 1319].forEach((f, i) => T({ f, dur: i === 6 ? 0.6 : 0.2, type: 'triangle', vol: 0.24, delay: i * 0.13 }));
          [131, 196, 262].forEach((f) => T({ f, dur: 0.9, type: 'sine', vol: 0.14, delay: 0.8 }));
          break;
        case 'gameover':
          [392, 330, 262, 196].forEach((f, i) => T({ f, dur: 0.4, type: 'triangle', vol: 0.18, delay: i * 0.22 }));
          break;
        case 'ui': T({ f: 660, dur: 0.06, type: 'sine', vol: 0.16 }); break;
        case 'pause': T({ f: 440, dur: 0.08, type: 'sine', vol: 0.14 }); T({ f: 330, dur: 0.1, type: 'sine', vol: 0.12, delay: 0.07 }); break;
        case 'unlock': [659, 880, 1175].forEach((f, i) => T({ f, dur: 0.2, type: 'sine', vol: 0.2, delay: i * 0.09 })); break;
        default: break;
      }
    } catch (e) { /* 오디오 실패는 게임 진행을 막지 않는다 */ }
  }

  // ---------- BGM 루프 ----------
  startBgm(theme) {
    const name = TRACKS[theme] ? theme : 'meadow';
    if (this.bgmTheme === name && this._timer) return;
    this.stopBgm();
    this.bgmTheme = name;
    const ctx = this.ensure();
    if (!ctx) return;
    this._step = 0;
    this._nextTime = ctx.currentTime + 0.08;
    this._timer = setInterval(() => this._schedule(), 60);
  }

  stopBgm() {
    if (this._timer) { clearInterval(this._timer); this._timer = null; }
    this.bgmTheme = null;
  }

  _schedule() {
    const ctx = this.ctx; if (!ctx || !this.bgmTheme) return;
    const tr = TRACKS[this.bgmTheme];
    if (!tr) return;
    const stepDur = 60 / tr.tempo / 2;
    if (this._nextTime < ctx.currentTime - 0.25) this._nextTime = ctx.currentTime + 0.05;
    while (this._nextTime < ctx.currentTime + 0.22) {
      this._playStep(tr, this._step, stepDur, this._nextTime);
      this._step = (this._step + 1) % 64;
      this._nextTime += stepDur;
    }
  }

  _playStep(tr, step, stepDur, t) {
    const ctx = this.ctx;
    const bar = Math.floor(step / 8);
    const ch = tr.chords[bar % tr.chords.length];
    const inBar = step % 8;
    const dest = this.bgmGain;
    // 멜로디
    const m = tr.melody[step];
    if (m) {
      const osc = ctx.createOscillator(); const g = ctx.createGain();
      osc.type = tr.wave; osc.frequency.setValueAtTime(midiHz(m), t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.22, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + stepDur * 1.7);
      osc.connect(g); g.connect(dest); osc.start(t); osc.stop(t + stepDur * 2);
    }
    // 베이스 (4분음표마다)
    if (inBar % 2 === 0) {
      const root = ch[0] - 12;
      const osc = ctx.createOscillator(); const g = ctx.createGain();
      osc.type = 'triangle'; osc.frequency.setValueAtTime(midiHz(root), t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.26, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + stepDur * 1.5);
      osc.connect(g); g.connect(dest); osc.start(t); osc.stop(t + stepDur * 1.8);
    }
    // 아르페지오(낮은 볼륨)
    {
      const tone = ch[step % 3] + 12;
      const osc = ctx.createOscillator(); const g = ctx.createGain();
      osc.type = 'sine'; osc.frequency.setValueAtTime(midiHz(tone), t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.042, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + stepDur * 0.9);
      osc.connect(g); g.connect(dest); osc.start(t); osc.stop(t + stepDur * 1.1);
    }
    // 가벼운 하이햇
    if (inBar % 2 === 1 && this._noiseBuf) {
      const src = ctx.createBufferSource(); src.buffer = this._noiseBuf;
      const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 6500;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.04, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.045);
      src.connect(f); f.connect(g); g.connect(dest);
      src.start(t, Math.random() * 0.5); src.stop(t + 0.06);
    }
  }
}
