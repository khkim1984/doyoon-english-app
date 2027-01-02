/* 포포의 별섬 대모험 — 100% synthesized sound (Web Audio API, zero audio files) */
window.PopoSound = (function () {
  'use strict';
  let ac = null, master = null, sfxBus = null, bgmBus = null;
  const enabled = { sfx: true, bgm: true };
  let noiseBuf = null;

  const bgm = {
    playing: false,
    theme: 'meadow',
    step: 0,
    nextTime: 0,
    timer: null
  };

  /* ---------- note helpers ---------- */
  const SEMI = { C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5, 'F#': 6, Gb: 6, G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11 };
  function freqOf(name) {
    if (!name || name === '-') return 0;
    const m = /^([A-G][#b]?)(-?\d)$/.exec(name);
    if (!m) return 0;
    const midi = (parseInt(m[2], 10) + 1) * 12 + SEMI[m[1]];
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  function ensure() {
    if (ac) {
      if (ac.state === 'suspended') { try { ac.resume(); } catch (e) {} }
      return true;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    try {
      ac = new AC();
      master = ac.createGain(); master.gain.value = 0.9; master.connect(ac.destination);
      sfxBus = ac.createGain(); sfxBus.gain.value = 0.85; sfxBus.connect(master);
      bgmBus = ac.createGain(); bgmBus.gain.value = 0.32; bgmBus.connect(master);
      // white noise buffer
      noiseBuf = ac.createBuffer(1, ac.sampleRate * 1.2, ac.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      return true;
    } catch (e) { ac = null; return false; }
  }

  function unlock() {
    if (!ensure()) return;
    if (ac.state === 'suspended') { try { ac.resume(); } catch (e) {} }
  }

  /* ---------- low level voices ---------- */
  function tone(o) {
    if (!ac) return;
    const t0 = (o.t || ac.currentTime) + (o.delay || 0);
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = o.type || 'sine';
    const f1 = o.f || 440, f2 = o.f2 || f1;
    osc.frequency.setValueAtTime(Math.max(20, f1), t0);
    if (f2 !== f1) osc.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t0 + o.dur);
    if (o.vib) {
      const l = ac.createOscillator(); const lg = ac.createGain();
      l.frequency.value = o.vib; lg.gain.value = f1 * (o.vibAmt || 0.03);
      l.connect(lg); lg.connect(osc.frequency); l.start(t0); l.stop(t0 + o.dur + 0.05);
    }
    const v = o.vol == null ? 0.2 : o.vol;
    const a = o.attack == null ? 0.006 : o.attack;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, v), t0 + a);
    if (o.hold) g.gain.setValueAtTime(Math.max(0.0002, v), t0 + Math.max(a, o.hold));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + o.dur);
    osc.connect(g); g.connect(o.bus || sfxBus);
    osc.start(t0); osc.stop(t0 + o.dur + 0.03);
  }

  function noise(o) {
    if (!ac || !noiseBuf) return;
    const t0 = (o.t || ac.currentTime) + (o.delay || 0);
    const src = ac.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
    const flt = ac.createBiquadFilter();
    flt.type = o.type || 'bandpass';
    flt.frequency.setValueAtTime(o.f || 800, t0);
    if (o.f2) flt.frequency.exponentialRampToValueAtTime(Math.max(30, o.f2), t0 + o.dur);
    flt.Q.value = o.q == null ? 1.1 : o.q;
    const g = ac.createGain();
    const v = o.vol == null ? 0.2 : o.vol;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, v), t0 + (o.attack || 0.008));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + o.dur);
    src.connect(flt); flt.connect(g); g.connect(o.bus || sfxBus);
    src.start(t0, Math.random() * 0.5); src.stop(t0 + o.dur + 0.03);
  }

  /* ---------- SFX ---------- */
  const S = {
    jump() { tone({ f: 430, f2: 760, dur: 0.14, type: 'triangle', vol: 0.22 }); },
    puff() { tone({ f: 420, f2: 880, dur: 0.15, type: 'sine', vol: 0.2, vib: 26, vibAmt: 0.05 }); },
    bubble() { tone({ f: 820, f2: 1400, dur: 0.1, type: 'sine', vol: 0.16 }); },
    inhale() { noise({ f: 500, f2: 1050, dur: 0.14, vol: 0.13, q: 1.6 }); },
    gulp() {
      tone({ f: 330, f2: 150, dur: 0.11, type: 'sine', vol: 0.26 });
      tone({ f: 240, f2: 470, dur: 0.1, type: 'sine', vol: 0.2, delay: 0.1 });
    },
    spit() {
      noise({ f: 1800, f2: 600, dur: 0.13, vol: 0.22, q: 0.9 });
      tone({ f: 720, f2: 260, dur: 0.14, type: 'triangle', vol: 0.2 });
    },
    block() {
      noise({ f: 1300, f2: 300, dur: 0.14, vol: 0.26, q: 0.7 });
      tone({ f: 520, f2: 180, dur: 0.12, type: 'square', vol: 0.1 });
    },
    pop() { tone({ f: 600, f2: 240, dur: 0.12, type: 'triangle', vol: 0.22 }); },
    kick() {
      tone({ f: 190, f2: 80, dur: 0.12, type: 'sine', vol: 0.3 });
      noise({ f: 900, f2: 300, dur: 0.09, vol: 0.16 });
    },
    gear() {
      tone({ f: 1047, dur: 0.16, type: 'triangle', vol: 0.24 });
      tone({ f: 1319, dur: 0.2, type: 'triangle', vol: 0.24, delay: 0.1 });
      tone({ f: 1568, dur: 0.24, type: 'sine', vol: 0.16, delay: 0.2 });
    },
    star() { tone({ f: 988, f2: 1319, dur: 0.09, type: 'sine', vol: 0.16 }); },
    fruit() {
      tone({ f: 523, f2: 784, dur: 0.1, type: 'sine', vol: 0.2 });
      tone({ f: 784, f2: 1047, dur: 0.14, type: 'sine', vol: 0.18, delay: 0.08 });
    },
    copy() {
      [523, 659, 784, 1047, 1319].forEach((f, i) => tone({ f, dur: 0.16, type: 'triangle', vol: 0.22, delay: i * 0.065 }));
      tone({ f: 2093, dur: 0.3, type: 'sine', vol: 0.1, delay: 0.3 });
    },
    transform() {
      // bright transformation fanfare with a sparkle tail
      [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => tone({ f, dur: 0.17, type: 'triangle', vol: 0.24, delay: i * 0.05 }));
      [784, 1047, 1319].forEach((f) => tone({ f, dur: 0.42, type: 'triangle', vol: 0.16, delay: 0.3 }));
      tone({ f: 2093, dur: 0.5, type: 'sine', vol: 0.13, delay: 0.31 });
      tone({ f: 2637, dur: 0.38, type: 'sine', vol: 0.09, delay: 0.38 });
      noise({ f: 5600, f2: 2400, dur: 0.28, vol: 0.09, q: 1.2, delay: 0.02 });
    },
    boing() {
      // bouncy super jump
      tone({ f: 280, f2: 820, dur: 0.17, type: 'sine', vol: 0.22, vib: 22, vibAmt: 0.06 });
      tone({ f: 820, f2: 560, dur: 0.15, type: 'sine', vol: 0.12, delay: 0.1 });
    },
    roll() {
      // rolling dash rumble
      noise({ f: 420, f2: 1700, dur: 0.44, vol: 0.16, q: 1.6 });
      tone({ f: 160, f2: 340, dur: 0.42, type: 'sawtooth', vol: 0.08, vib: 26, vibAmt: 0.08 });
      tone({ f: 520, f2: 780, dur: 0.14, type: 'triangle', vol: 0.14 });
    },
    spore() {
      // sparkling puff ring
      [784, 988, 1175, 1568].forEach((f, i) => tone({ f, dur: 0.2, type: 'sine', vol: 0.16, delay: i * 0.045 }));
      noise({ f: 2200, f2: 5600, dur: 0.28, vol: 0.11, q: 1.0 });
    },
    fire() {
      noise({ f: 1100, f2: 320, dur: 0.24, vol: 0.24, q: 0.6 });
      tone({ f: 180, f2: 90, dur: 0.22, type: 'sawtooth', vol: 0.12 });
    },
    sword() {
      noise({ f: 2600, f2: 900, dur: 0.1, vol: 0.18, q: 2.2 });
      tone({ f: 1320, f2: 880, dur: 0.12, type: 'triangle', vol: 0.15 });
    },
    ice() {
      noise({ f: 3800, f2: 1800, dur: 0.22, vol: 0.14, q: 1.5 });
      tone({ f: 1760, dur: 0.14, type: 'sine', vol: 0.12 });
      tone({ f: 2349, dur: 0.16, type: 'sine', vol: 0.1, delay: 0.05 });
      tone({ f: 2637, dur: 0.18, type: 'sine', vol: 0.08, delay: 0.1 });
    },
    hurt() {
      tone({ f: 420, f2: 130, dur: 0.26, type: 'sawtooth', vol: 0.2, vib: 22, vibAmt: 0.05 });
      noise({ f: 700, f2: 220, dur: 0.16, vol: 0.14 });
    },
    fall() { tone({ f: 700, f2: 140, dur: 0.36, type: 'sine', vol: 0.22 }); },
    pad() { tone({ f: 260, f2: 720, dur: 0.14, type: 'sine', vol: 0.24 }); tone({ f: 720, f2: 460, dur: 0.14, type: 'sine', vol: 0.16, delay: 0.12 }); },
    checkpoint() {
      tone({ f: 660, dur: 0.14, type: 'triangle', vol: 0.2 });
      tone({ f: 880, dur: 0.2, type: 'triangle', vol: 0.2, delay: 0.1 });
    },
    bossHit() {
      tone({ f: 160, f2: 70, dur: 0.16, type: 'sine', vol: 0.34 });
      noise({ f: 800, f2: 300, dur: 0.14, vol: 0.2 });
    },
    bossHurt() { tone({ f: 260, f2: 110, dur: 0.3, type: 'sawtooth', vol: 0.18, vib: 18, vibAmt: 0.04 }); },
    bossJump() { tone({ f: 190, f2: 110, dur: 0.22, type: 'sine', vol: 0.2 }); },
    bossLand() {
      tone({ f: 110, f2: 48, dur: 0.28, type: 'sine', vol: 0.42 });
      noise({ f: 420, f2: 120, dur: 0.25, vol: 0.24, type: 'lowpass' });
    },
    bossRoar() { tone({ f: 140, f2: 75, dur: 0.45, type: 'sawtooth', vol: 0.16, vib: 14, vibAmt: 0.05 }); },
    clear() {
      const seq = [523, 659, 784, 1047, 1319, 1568];
      seq.forEach((f, i) => tone({ f, dur: 0.24, type: 'triangle', vol: 0.24, delay: i * 0.1 }));
      seq.forEach((f, i) => tone({ f: f / 2, dur: 0.24, type: 'sine', vol: 0.14, delay: i * 0.1 }));
      tone({ f: 1047, dur: 0.5, type: 'triangle', vol: 0.2, delay: 0.72 });
      tone({ f: 1319, dur: 0.5, type: 'triangle', vol: 0.18, delay: 0.72 });
      tone({ f: 1568, dur: 0.7, type: 'triangle', vol: 0.2, delay: 0.72 });
    },
    ending() {
      const seq = [523, 659, 784, 1047, 784, 1047, 1319, 1568, 2093];
      seq.forEach((f, i) => tone({ f, dur: 0.28, type: 'triangle', vol: 0.24, delay: i * 0.12 }));
      seq.forEach((f, i) => tone({ f: f / 2, dur: 0.28, type: 'sine', vol: 0.13, delay: i * 0.12 }));
      tone({ f: 2093, dur: 0.9, type: 'sine', vol: 0.14, delay: seq.length * 0.12 });
    },
    gameover() {
      [523, 440, 349, 262].forEach((f, i) => tone({ f, dur: 0.34, type: 'triangle', vol: 0.2, delay: i * 0.18 }));
    },
    select() { tone({ f: 720, f2: 900, dur: 0.07, type: 'triangle', vol: 0.16 }); },
    pause() { tone({ f: 520, f2: 380, dur: 0.1, type: 'triangle', vol: 0.16 }); },
    abilityDrop() { tone({ f: 880, f2: 520, dur: 0.14, type: 'triangle', vol: 0.16 }); }
  };

  function play(name) {
    if (!enabled.sfx) return;
    if (!ensure()) return;
    try { if (S[name]) S[name](); } catch (e) {}
  }

  /* ---------- BGM ---------- */
  const THEMES = {
    meadow: {
      bpm: 140, wave: 'triangle', hat: true,
      melody: ('E5 G5 C6 G5 A5 G5 E5 -  D5 E5 G5 E5 D5 C5 D5 -  ' +
               'E5 G5 C6 D6 E6 D6 C6 A5  G5 E5 D5 C5 D5 - C5 -').split(/\s+/),
      bass: ('C3 - G3 - A2 - E3 - F2 - C3 - G2 - G3 -').split(/\s+/)
    },
    cloud: {
      bpm: 128, wave: 'sine', hat: false,
      melody: ('A5 C6 F6 C6 D6 C6 A5 -  G5 A5 C6 A5 G5 F5 G5 -  ' +
               'A5 C6 F6 G6 A6 G6 F6 D6  C6 A5 G5 F5 G5 - F5 -').split(/\s+/),
      bass: ('F3 - C4 - D3 - A3 - Bb2 - F3 - C3 - C4 -').split(/\s+/)
    },
    sunset: {
      bpm: 124, wave: 'triangle', hat: true,
      melody: ('E5 A5 C6 A5 B5 A5 E5 -  D5 E5 A5 E5 D5 C5 B4 -  ' +
               'E5 A5 C6 D6 E6 D6 C6 B5  A5 E5 D5 C5 B4 - A4 -').split(/\s+/),
      bass: ('A2 - E3 - F2 - C3 - G2 - D3 - E3 - E2 -').split(/\s+/)
    },
    castle: {
      bpm: 132, wave: 'triangle', hat: true,
      melody: ('D5 F5 A5 F5 G5 F5 D5 -  C5 D5 F5 D5 C5 A4 C5 -  ' +
               'D5 F5 A5 C6 D6 C6 A5 G5  F5 D5 C5 A4 G4 - A4 -').split(/\s+/),
      bass: ('D3 - A3 - Bb2 - F3 - C3 - G3 - A2 - A3 -').split(/\s+/)
    },
    boss: {
      bpm: 156, wave: 'square', hat: true,
      melody: ('D5 D5 F5 D5 A5 G5 F5 D5  E5 E5 G5 E5 Bb5 A5 G5 E5  ' +
               'F5 F5 A5 F5 C6 Bb5 A5 F5  G5 A5 Bb5 A5 G5 E5 D5 -').split(/\s+/),
      bass: ('D3 D3 D3 D3 Bb2 Bb2 Bb2 Bb2 C3 C3 C3 C3 A2 A2 A2 A2').split(/\s+/)
    }
  };

  function scheduleStep(theme, step, t, stepDur) {
    const th = THEMES[theme] || THEMES.meadow;
    const mel = th.melody[step % th.melody.length];
    const mf = freqOf(mel);
    if (mf) {
      const osc = ac.createOscillator(); const g = ac.createGain();
      osc.type = th.wave; osc.frequency.setValueAtTime(mf, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.26, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + stepDur * 1.7);
      osc.connect(g); g.connect(bgmBus); osc.start(t); osc.stop(t + stepDur * 1.8);
    }
    if (step % 2 === 0) {
      const bf = freqOf(th.bass[(step / 2) % th.bass.length]);
      if (bf) {
        const osc = ac.createOscillator(); const g = ac.createGain();
        osc.type = 'triangle'; osc.frequency.setValueAtTime(bf, t);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.3, t + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0001, t + stepDur * 1.9);
        osc.connect(g); g.connect(bgmBus); osc.start(t); osc.stop(t + stepDur * 2);
      }
    }
    if (th.hat && step % 4 === 2) {
      const src = ac.createBufferSource(); src.buffer = noiseBuf;
      const flt = ac.createBiquadFilter(); flt.type = 'highpass'; flt.frequency.value = 6000;
      const g = ac.createGain();
      g.gain.setValueAtTime(0.05, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
      src.connect(flt); flt.connect(g); g.connect(bgmBus);
      src.start(t, Math.random() * 0.3); src.stop(t + 0.06);
    }
  }

  function bgmTick() {
    if (!ac || !bgm.playing || !enabled.bgm) return;
    const th = THEMES[bgm.theme] || THEMES.meadow;
    const stepDur = 60 / th.bpm / 2;
    if (bgm.nextTime < ac.currentTime - 0.3) bgm.nextTime = ac.currentTime + 0.06;
    while (bgm.nextTime < ac.currentTime + 0.28) {
      try { scheduleStep(bgm.theme, bgm.step, bgm.nextTime, stepDur); } catch (e) {}
      bgm.step++;
      bgm.nextTime += stepDur;
    }
  }

  function startBgm(theme) {
    if (theme) bgm.theme = theme;
    bgm.playing = true;
    if (!ensure()) return;
    if (!bgm.timer) bgm.timer = setInterval(bgmTick, 90);
    bgm.nextTime = ac.currentTime + 0.08;
    if (!enabled.bgm) { try { bgmBus.gain.value = 0; } catch (e) {} }
  }
  function stopBgm() { bgm.playing = false; }
  function setTheme(theme) {
    if (bgm.theme === theme) return;
    bgm.theme = theme; bgm.step = 0;
    if (ac) bgm.nextTime = ac.currentTime + 0.08;
  }
  function setEnabled(kind, on) {
    enabled[kind] = !!on;
    if (!ensure()) return;
    if (kind === 'bgm') {
      try { bgmBus.gain.setTargetAtTime(on ? 0.32 : 0, ac.currentTime, 0.03); } catch (e) { bgmBus.gain.value = on ? 0.32 : 0; }
      if (on && bgm.playing && bgm.timer) bgm.nextTime = ac.currentTime + 0.08;
    }
    if (kind === 'sfx') {
      try { sfxBus.gain.value = on ? 0.85 : 0; } catch (e) {}
    }
  }

  return {
    unlock, play, startBgm, stopBgm, setTheme, setEnabled,
    isEnabled: (k) => enabled[k],
    _bgm: bgm
  };
})();
