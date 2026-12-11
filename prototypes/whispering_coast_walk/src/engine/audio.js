import { TIME_MODES } from '../config/scenes.js';
import { state } from '../state.js';

// Note frequency table (Hz)
const N = {
  B2: 123.47, C3: 130.81, D3: 146.83, E3: 164.81, G3: 196.00, A3: 220.00, B3: 246.94,
  D4: 293.66, E4: 329.63, Fs4: 369.99, G4: 392.00, A4: 440.00, B4: 493.88,
  C5: 523.25, D5: 587.33, E5: 659.25, Fs5: 739.99, G5: 783.99, A5: 880.00
};

// Ghibli-inspired coastal (D Lydian/Pentatonic) & town (G warm folk) phrases
const COAST_MELODY = [
  N.D4, N.A4, N.B4, N.Fs5, N.E5, null, N.D5, N.A4,
  N.E4, N.B4, N.D5, N.A5, N.Fs5, null, N.E5, N.D5,
  N.G4, N.B4, N.D5, N.E5, N.Fs5, N.E5, N.D5, null,
  N.A4, N.E4, N.Fs4, N.A4, N.D5, null, null, null
];
const COAST_BASS = [N.D3, N.B2, N.G3, N.A3];

const TOWN_MELODY = [
  N.G4, N.B4, N.D5, N.E5, N.D5, N.B4, N.C5, N.E5,
  N.G5, N.E5, N.D5, null, N.B4, N.D5, N.E5, N.D5,
  N.C5, N.E5, N.G5, N.Fs5, N.E5, N.D5, N.B4, null,
  N.A4, N.D5, N.B4, N.G4, N.G4, null, null, null
];
const TOWN_BASS = [N.G3, N.C3, N.D3, N.E3];

export const audio = {
  ctx: null,
  masterGain: null,
  bgmGain: null,
  bgmFilter: null,
  noiseBuffer: null,
  ambientStarted: false,
  rainGain: null,
  bgmStep: 0,
  bgmTimer: null,

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = state.soundMuted ? 0 : 0.72;
      this.masterGain.connect(this.ctx.destination);

      const sr = this.ctx.sampleRate;
      this.noiseBuffer = this.ctx.createBuffer(1, sr * 2, sr);
      const ch = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;

      this.setupBgmBus();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
    if (!this.ambientStarted) this.startAmbient();
  },

  setupBgmBus() {
    if (!this.ctx) return;
    this.bgmGain = this.ctx.createGain();
    this.bgmGain.gain.value = state.musicMuted ? 0 : 0.34;

    this.bgmFilter = this.ctx.createBiquadFilter();
    this.bgmFilter.type = 'lowpass';
    this.bgmFilter.frequency.value = 2600;

    // Gentle acoustic delay echo for warmth
    const delay = this.ctx.createDelay(1.0);
    delay.delayTime.value = 0.34;
    const fbGain = this.ctx.createGain();
    fbGain.gain.value = 0.24;
    const echoFilter = this.ctx.createBiquadFilter();
    echoFilter.type = 'lowpass';
    echoFilter.frequency.value = 1400;

    this.bgmFilter.connect(this.bgmGain);
    this.bgmFilter.connect(delay);
    delay.connect(echoFilter);
    echoFilter.connect(fbGain);
    fbGain.connect(delay);
    echoFilter.connect(this.bgmGain);

    this.bgmGain.connect(this.masterGain);
  },

  setMuted(m) {
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(m ? 0 : 0.72, this.ctx.currentTime, 0.08);
    }
  },

  setMusicMuted(m) {
    if (this.bgmGain && this.ctx) {
      this.bgmGain.gain.setTargetAtTime(m ? 0 : 0.34, this.ctx.currentTime, 0.16);
    }
  },

  setRainVolume(isRain) {
    if (this.rainGain && this.ctx) {
      this.rainGain.gain.setTargetAtTime(isRain ? 0.11 : 0.0, this.ctx.currentTime, 0.35);
    }
  },

  startAmbient() {
    if (!this.ctx || !this.noiseBuffer) return;
    this.ambientStarted = true;
    const now = this.ctx.currentTime;

    // Ocean surf
    const waveSrc = this.ctx.createBufferSource();
    waveSrc.buffer = this.noiseBuffer; waveSrc.loop = true;
    const waveFilter = this.ctx.createBiquadFilter();
    waveFilter.type = 'lowpass'; waveFilter.frequency.value = 320;
    const waveGain = this.ctx.createGain(); waveGain.gain.value = 0.045;
    const lfo = this.ctx.createOscillator(); lfo.frequency.value = 0.14;
    const lfoGain = this.ctx.createGain(); lfoGain.gain.value = 0.028;
    lfo.connect(lfoGain); lfoGain.connect(waveGain.gain); lfo.start(now);
    waveSrc.connect(waveFilter); waveFilter.connect(waveGain); waveGain.connect(this.masterGain);
    waveSrc.start(now);

    // Coastal rain layer
    const rainSrc = this.ctx.createBufferSource();
    rainSrc.buffer = this.noiseBuffer; rainSrc.loop = true;
    const rainFilter = this.ctx.createBiquadFilter();
    rainFilter.type = 'bandpass'; rainFilter.frequency.value = 1400; rainFilter.Q.value = 0.6;
    this.rainGain = this.ctx.createGain();
    this.rainGain.gain.value = state.weather === 'rain' ? 0.11 : 0.0;
    rainSrc.connect(rainFilter); rainFilter.connect(this.rainGain); this.rainGain.connect(this.masterGain);
    rainSrc.start(now);

    // Dynamic Scene BGM loop (step every 420ms)
    this.bgmTimer = setInterval(() => this.tickBgm(), 420);
  },

  tickBgm() {
    if (!this.ctx || !this.bgmFilter || state.soundMuted || state.musicMuted) return;
    if (this.ctx.state !== 'running') return;

    const now = this.ctx.currentTime;
    const isTown = state.currentSceneId === 'town';
    const isNight = TIME_MODES[state.timeIndex].id === 'night';

    // Night softens the tone into delicate music-box bell harmonics
    this.bgmFilter.frequency.setTargetAtTime(isNight ? 1650 : 2800, now, 0.25);

    const melody = isTown ? TOWN_MELODY : COAST_MELODY;
    const bassList = isTown ? TOWN_BASS : COAST_BASS;
    const step = this.bgmStep % melody.length;
    const freq = melody[step];

    if (freq && !(isNight && step % 2 === 1 && Math.random() < 0.35)) {
      const osc = this.ctx.createOscillator();
      const harm = this.ctx.createOscillator();
      const g = this.ctx.createGain();

      osc.type = isNight ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      harm.type = 'sine';
      harm.frequency.setValueAtTime(freq * 2, now);

      const harmGain = this.ctx.createGain();
      harmGain.gain.value = isNight ? 0.18 : 0.08;

      const peak = isNight ? 0.085 : 0.07;
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(peak, now + 0.025);
      g.gain.exponentialRampToValueAtTime(0.0008, now + (isNight ? 1.15 : 0.88));

      osc.connect(g);
      harm.connect(harmGain);
      harmGain.connect(g);
      g.connect(this.bgmFilter);

      osc.start(now);
      harm.start(now);
      osc.stop(now + 1.25);
      harm.stop(now + 1.25);
    }

    // Warm soft bass pad every 8 steps (bar start)
    if (step % 8 === 0) {
      const barIdx = Math.floor(step / 8) % bassList.length;
      const bOsc = this.ctx.createOscillator();
      const bGain = this.ctx.createGain();
      bOsc.type = 'sine';
      bOsc.frequency.setValueAtTime(bassList[barIdx], now);
      bGain.gain.setValueAtTime(0.0001, now);
      bGain.gain.linearRampToValueAtTime(0.065, now + 0.35);
      bGain.gain.exponentialRampToValueAtTime(0.0008, now + 3.2);
      bOsc.connect(bGain);
      bGain.connect(this.bgmFilter);
      bOsc.start(now);
      bOsc.stop(now + 3.3);
    }

    this.bgmStep = (this.bgmStep + 1) % melody.length;
  },

  playFootstep(surface, ds) {
    if (!this.ctx || state.soundMuted) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource(); src.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter(); const g = this.ctx.createGain();
    const vol = Math.max(0.03, Math.min(0.13, 0.1 * ds));

    if (surface === 'water') {
      f.type = 'bandpass'; f.frequency.value = 2350 + Math.random() * 550; f.Q.value = 1.4;
    } else if (surface === 'stone') {
      f.type = 'bandpass'; f.frequency.value = 1150 + Math.random() * 250; f.Q.value = 2.0;
    } else if (surface === 'dirt') {
      f.type = 'bandpass'; f.frequency.value = 620 + Math.random() * 200;
    } else {
      f.type = 'highpass'; f.frequency.value = 1650 + Math.random() * 450;
    }

    g.gain.setValueAtTime(vol * (surface === 'grass' ? 0.7 : 1.0), now);
    g.gain.exponentialRampToValueAtTime(0.001, now + (surface === 'water' ? 0.10 : 0.075));
    src.connect(f); f.connect(g); g.connect(this.masterGain);
    src.start(now, Math.random() * 1.4, 0.11);
  },

  playJump() {
    if (!this.ctx || state.soundMuted) return;
    const now = this.ctx.currentTime, osc = this.ctx.createOscillator(), g = this.ctx.createGain();
    osc.type = 'sine'; osc.frequency.setValueAtTime(190, now); osc.frequency.exponentialRampToValueAtTime(420, now + 0.14);
    g.gain.setValueAtTime(0.11, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(g); g.connect(this.masterGain); osc.start(now); osc.stop(now + 0.17);
  },

  playDash() {
    if (!this.ctx || state.soundMuted) return;
    const now = this.ctx.currentTime, src = this.ctx.createBufferSource(); src.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter(); f.type = 'bandpass';
    f.frequency.setValueAtTime(1400, now); f.frequency.exponentialRampToValueAtTime(360, now + 0.22);
    const g = this.ctx.createGain(); g.gain.setValueAtTime(0.16, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.23);
    src.connect(f); f.connect(g); g.connect(this.masterGain); src.start(now, 0, 0.24);
  },

  playSwordSlash(comboStep = 1) {
    if (!this.ctx || state.soundMuted) return;
    const now = this.ctx.currentTime, src = this.ctx.createBufferSource(); src.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter(); f.type = 'bandpass';
    const pitchBoost = comboStep === 2 ? 1.18 : (comboStep === 3 ? 0.86 : 1.0);
    f.frequency.setValueAtTime(1100 * pitchBoost, now);
    f.frequency.exponentialRampToValueAtTime(2800 * pitchBoost, now + 0.06);
    f.frequency.exponentialRampToValueAtTime(420 * pitchBoost, now + 0.20);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(comboStep === 3 ? 0.24 : 0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + (comboStep === 3 ? 0.26 : 0.21));
    src.connect(f); f.connect(g); g.connect(this.masterGain);
    src.start(now, 0.15, 0.28);
  },

  playPerfectDodge() {
    if (!this.ctx || state.soundMuted) return;
    this.playChime([880, 1318.5, 1760]);
  },

  playThunder() {
    if (!this.ctx || state.soundMuted || !this.noiseBuffer) return;
    const now = this.ctx.currentTime + 0.25;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(155, now);
    f.frequency.exponentialRampToValueAtTime(65, now + 1.5);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.24, now + 0.12);
    g.gain.exponentialRampToValueAtTime(0.001, now + 1.65);
    src.connect(f); f.connect(g); g.connect(this.masterGain);
    src.start(now, 0, 1.75);
  },

  playSlimeHit(crit) {
    if (!this.ctx || state.soundMuted) return;
    const now = this.ctx.currentTime, osc = this.ctx.createOscillator(), g = this.ctx.createGain();
    osc.type = 'triangle'; osc.frequency.setValueAtTime(crit ? 440 : 280, now); osc.frequency.exponentialRampToValueAtTime(95, now + 0.12);
    g.gain.setValueAtTime(crit ? 0.2 : 0.14, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(g); g.connect(this.masterGain); osc.start(now); osc.stop(now + 0.15);
  },

  playPlayerHurt() {
    if (!this.ctx || state.soundMuted) return;
    const now = this.ctx.currentTime, osc = this.ctx.createOscillator(), g = this.ctx.createGain();
    osc.type = 'sawtooth'; osc.frequency.setValueAtTime(160, now); osc.frequency.exponentialRampToValueAtTime(62, now + 0.18);
    g.gain.setValueAtTime(0.16, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(g); g.connect(this.masterGain); osc.start(now); osc.stop(now + 0.21);
  },

  playSlimePop() {
    if (!this.ctx || state.soundMuted) return;
    const now = this.ctx.currentTime, osc = this.ctx.createOscillator(), g = this.ctx.createGain();
    osc.type = 'sine'; osc.frequency.setValueAtTime(220, now); osc.frequency.exponentialRampToValueAtTime(680, now + 0.12);
    g.gain.setValueAtTime(0.16, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    osc.connect(g); g.connect(this.masterGain); osc.start(now); osc.stop(now + 0.16);
  },

  playChime(freqs = [587.33, 880, 1174.66]) {
    if (!this.ctx || state.soundMuted) return;
    const now = this.ctx.currentTime;
    freqs.forEach((freq, i) => {
      const osc = this.ctx.createOscillator(), g = this.ctx.createGain();
      osc.type = 'sine'; osc.frequency.setValueAtTime(freq, now + i * 0.06);
      g.gain.setValueAtTime(0.1, now + i * 0.06); g.gain.exponentialRampToValueAtTime(0.001, now + 0.45 + i * 0.06);
      osc.connect(g); g.connect(this.masterGain); osc.start(now + i * 0.06); osc.stop(now + 0.5 + i * 0.06);
    });
  },

  playWindSkill() {
    if (!this.ctx || state.soundMuted) return;
    this.playChime([523.25, 659.25, 783.99, 1046.5]);
    this.playDash();
  },

  playTextBlip() {
    if (!this.ctx || state.soundMuted) return;
    const now = this.ctx.currentTime, osc = this.ctx.createOscillator(), g = this.ctx.createGain();
    osc.type = 'sine'; osc.frequency.setValueAtTime(520 + Math.random() * 90, now);
    g.gain.setValueAtTime(0.032, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.035);
    osc.connect(g); g.connect(this.masterGain); osc.start(now); osc.stop(now + 0.04);
  }
};
