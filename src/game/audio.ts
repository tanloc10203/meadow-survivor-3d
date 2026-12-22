/**
 * Zero-asset synthesized Web Audio SFX engine with per-event throttling
 * so hectic waves never clip or spawn hundreds of oscillator nodes.
 */
interface PlaneLoopNodes {
  oscA: OscillatorNode;
  oscB: OscillatorNode;
  lfo: OscillatorNode;
  lfoGain: GainNode;
  filter: BiquadFilterNode;
  rotorGain: GainNode;
  masterGain: GainNode;
}

export class SoundEngine {
  ctx: AudioContext | null;
  muted: boolean;
  voiceEnabled: boolean;
  lastPlayed: Record<string, number>;
  gemCombo: number;
  lastGemTime: number;
  planeLoop: PlaneLoopNodes | null;
  announcerVoice: SpeechSynthesisVoice | null;
  noiseBuffer: AudioBuffer | null;
  activeVoices: number;

  constructor(initialMuted = false, initialVoice = true) {
    this.ctx = null;
    this.muted = initialMuted;
    this.voiceEnabled = initialVoice;
    this.lastPlayed = Object.create(null);
    this.gemCombo = 0;
    this.lastGemTime = 0;
    this.planeLoop = null;
    this.announcerVoice = null;
    this.noiseBuffer = null;
    this.activeVoices = 0;
    this._initVoices();
  }

  private _initVoices(): void {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const pick = () => {
      try {
        const voices = window.speechSynthesis.getVoices();
        if (!voices || voices.length === 0) return;
        this.announcerVoice =
          voices.find((v) => /en[-_](US|GB)/i.test(v.lang) && /(David|Mark|Daniel|Google US English|Guy|Male)/i.test(v.name)) ||
          voices.find((v) => /^en/i.test(v.lang)) ||
          voices[0];
      } catch {
        // Ignore voice lookup errors
      }
    };
    pick();
    try {
      window.speechSynthesis.addEventListener?.('voiceschanged', pick);
    } catch {
      // Ignore
    }
  }

  private _speak(text: string, pitch = 0.72, rate = 1.12): void {
    if (this.muted || !this.voiceEnabled || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    // Defer outside requestAnimationFrame so Windows Chrome TTS never causes a 60->30 FPS VSync hitch!
    window.setTimeout(() => {
      if (this.muted) return;
      try {
        window.speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(text);
        if (this.announcerVoice) u.voice = this.announcerVoice;
        u.lang = this.announcerVoice?.lang || 'en-US';
        u.pitch = pitch;
        u.rate = rate;
        u.volume = 0.95;
        window.speechSynthesis.speak(u);
      } catch {
        // Non-blocking fallback when speech synthesis is unavailable
      }
    }, 0);
  }

  unlock(fromGesture = false): void {
    if (this.muted) return;
    const canCreate = fromGesture || !navigator.userActivation || navigator.userActivation.hasBeenActive;
    if (!this.ctx) {
      if (!canCreate) return;
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      try {
        this.ctx = new AudioCtx();
      } catch {
        return;
      }
    }
    if (this.ctx.state !== 'running') {
      this.ctx.resume().catch(() => {});
    }
  }

  isRunning() {
    return !this.muted && Boolean(this.ctx) && this.ctx.state === 'running';
  }

  setVoiceEnabled(enabled: boolean) {
    this.voiceEnabled = enabled;
    if (!enabled) {
      try {
        if (typeof window !== 'undefined' && 'speechSynthesis' in window) window.speechSynthesis.cancel();
      } catch {
        // Ignore
      }
    }
  }

  setMuted(muted) {
    this.muted = muted;
    if (muted) {
      this.stopPlaneLoop();
      try {
        if (typeof window !== 'undefined' && 'speechSynthesis' in window) window.speechSynthesis.cancel();
      } catch {
        // Ignore
      }
    }
  }

  _canPlay(key, minGapMs) {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return false;
    const now = performance.now();
    const prev = this.lastPlayed[key] || 0;
    if (now - prev < minGapMs) return false;
    this.lastPlayed[key] = now;
    return true;
  }

  _tone(type, f0, f1, duration, volume, delay = 0) {
    if (!this.ctx || this.activeVoices >= 16) return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + duration);
    }
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(volume, t + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    this.activeVoices++;
    osc.onended = () => {
      this.activeVoices = Math.max(0, this.activeVoices - 1);
      try {
        osc.disconnect();
        gain.disconnect();
      } catch {
        // Ignore already disconnected nodes
      }
    };
    osc.start(t);
    osc.stop(t + duration + 0.015);
  }

  _getNoiseBuffer() {
    if (this.noiseBuffer || !this.ctx) return this.noiseBuffer;
    const sampleRate = this.ctx.sampleRate;
    const length = Math.floor(sampleRate * 0.9);
    const buffer = this.ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, 1.25);
    }
    this.noiseBuffer = buffer;
    return buffer;
  }

  shoot() {
    if (!this._canPlay('shoot', 88)) return;
    this._tone('triangle', 620, 290, 0.075, 0.058);
  }

  hit() {
    if (!this._canPlay('hit', 70)) return;
    this._tone('square', 220, 120, 0.042, 0.022);
  }

  kill() {
    if (!this._canPlay('kill', 75)) return;
    this._tone('sine', 300, 520, 0.075, 0.042);
  }

  gem() {
    if (!this._canPlay('gem', 58)) return;
    const now = performance.now();
    if (now - this.lastGemTime < 420) {
      this.gemCombo = Math.min(12, this.gemCombo + 1);
    } else {
      this.gemCombo = 0;
    }
    this.lastGemTime = now;
    const base = 560 * Math.pow(1.06, this.gemCombo);
    this._tone('sine', base, base * 1.25, 0.08, 0.05);
  }

  heal() {
    if (!this._canPlay('heal', 120)) return;
    this._tone('sine', 440, 660, 0.14, 0.08, 0);
    this._tone('sine', 660, 880, 0.16, 0.08, 0.08);
  }

  dash() {
    if (!this._canPlay('dash', 140)) return;
    this._tone('triangle', 260, 540, 0.11, 0.08);
    this._tone('sine', 180, 90, 0.12, 0.06, 0.02);
  }

  waterStep(big = false) {
    if (!this._canPlay(big ? 'wstepBig' : 'wstep', big ? 120 : 175)) return;
    if (!this.ctx || this.activeVoices >= 16) return;
    const buf = this._getNoiseBuffer();
    if (buf) {
      const t = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(big ? 950 : 1450, t);
      filter.Q.setValueAtTime(1.4, t);
      const gain = this.ctx.createGain();
      const dur = big ? 0.16 : 0.065;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(big ? 0.07 : 0.032, t + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      this.activeVoices++;
      src.onended = () => {
        this.activeVoices = Math.max(0, this.activeVoices - 1);
        try {
          src.disconnect();
          filter.disconnect();
          gain.disconnect();
        } catch {
          // Ignore
        }
      };
      src.start(t);
      src.stop(t + dur + 0.02);
    }
    if (big) {
      this._tone('sine', 240, 520, 0.09, 0.055, 0);
    } else {
      const pitch = 340 + Math.random() * 140;
      this._tone('sine', pitch, pitch * 1.45, 0.055, 0.026, 0.01);
    }
  }

  lightning() {
    if (!this._canPlay('lightning', 140)) return;
    this._tone('sawtooth', 980, 140, 0.14, 0.05);
    this._tone('square', 420, 95, 0.11, 0.035, 0.02);
  }

  nova() {
    if (!this._canPlay('nova', 200)) return;
    this._tone('sine', 190, 480, 0.18, 0.085);
    this._tone('triangle', 320, 120, 0.24, 0.06, 0.03);
  }

  hurt() {
    if (!this._canPlay('hurt', 160)) return;
    this._tone('sawtooth', 170, 75, 0.18, 0.1);
  }

  levelUp() {
    if (!this._canPlay('levelUp', 200)) return;
    // League-of-Legends-inspired radiant level-up fanfare:
    // 1. Warm triumphant low-mid chord swell
    this._tone('triangle', 130.81, 130.81, 0.72, 0.095, 0); // C3 bass
    this._tone('sine', 261.63, 261.63, 0.68, 0.075, 0.02);  // C4
    this._tone('sine', 392.0, 392.0, 0.68, 0.065, 0.04);    // G4
    // 2. Crisp ascending golden arpeggio
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51]; // C5 E5 G5 C6 E6
    for (let i = 0; i < notes.length; i++) {
      this._tone('triangle', notes[i], notes[i] * 1.01, 0.28 + i * 0.06, 0.085, i * 0.055);
    }
    // 3. Sparkling high shimmer tail
    this._tone('sine', 1567.98, 1567.98, 0.55, 0.05, 0.24); // G6
    this._tone('sine', 2093.0, 2093.0, 0.62, 0.04, 0.3);    // C7
  }

  boss() {
    if (!this._canPlay('boss', 400)) return;
    this._tone('sawtooth', 130, 82, 0.42, 0.09, 0);
    this._tone('sawtooth', 110, 65, 0.5, 0.1, 0.2);
  }

  gameOver() {
    if (!this._canPlay('gameOver', 300)) return;
    this._tone('triangle', 360, 260, 0.22, 0.09, 0);
    this._tone('triangle', 260, 180, 0.26, 0.09, 0.18);
    this._tone('sine', 180, 110, 0.4, 0.1, 0.38);
  }

  click() {
    if (!this._canPlay('click', 40)) return;
    this._tone('sine', 520, 680, 0.045, 0.05);
  }

  combo(tier = 1) {
    if (!this._canPlay('combo', 160)) return;
    const base = 440 + Math.min(tier, 6) * 75;
    this._tone('triangle', base, base * 1.25, 0.14, 0.065, 0);
    this._tone('sine', base * 1.5, base * 2.0, 0.2, 0.055, 0.055);
  }

  overdrive() {
    if (!this._canPlay('overdrive', 350)) return;
    this._tone('sawtooth', 160, 540, 0.36, 0.09, 0);
    this._tone('triangle', 320, 980, 0.42, 0.085, 0.06);
    const notes = [523.25, 659.25, 783.99, 1046.5];
    for (let i = 0; i < notes.length; i++) {
      this._tone('sine', notes[i], notes[i] * 1.03, 0.26, 0.07, 0.1 + i * 0.045);
    }
  }

  crit() {
    if (!this._canPlay('crit', 85)) return;
    this._tone('triangle', 880, 1320, 0.07, 0.052);
  }

  loot(tier = 0) {
    if (!this._canPlay('loot', 80)) return;
    const base = 480 + tier * 110;
    this._tone('triangle', base, base * 1.25, 0.1, 0.08, 0);
    this._tone('sine', base * 1.5, base * 1.9, 0.14, 0.08, 0.06);
  }

  airdrop() {
    if (!this._canPlay('airdrop', 300)) return;
    this._tone('triangle', 330, 440, 0.22, 0.07, 0);
    this._tone('triangle', 440, 554, 0.22, 0.07, 0.16);
    this._tone('sine', 659, 659, 0.34, 0.08, 0.32);
  }

  crateOpen() {
    if (!this._canPlay('crateOpen', 200)) return;
    const notes = [440, 554, 659, 880, 1174];
    for (let i = 0; i < notes.length; i++) {
      this._tone('triangle', notes[i], notes[i] * 1.03, 0.16, 0.08, i * 0.045);
    }
  }

  /**
   * Continuous warm cargo-plane / helicopter rotor hum that plays smoothly
   * for the entire duration of the flyover and scales volume with distance.
   */
  startPlaneLoop() {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    if (this.planeLoop) return;
    const now = this.ctx.currentTime;

    const masterGain = this.ctx.createGain();
    masterGain.gain.setValueAtTime(0.0001, now);
    masterGain.gain.linearRampToValueAtTime(0.025, now + 0.35);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(210, now);
    filter.Q.setValueAtTime(1.2, now);

    // Subtle rotor/propeller chopper wobble (13.5 Hz LFO modulating gain)
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    const rotorGain = this.ctx.createGain();
    rotorGain.gain.setValueAtTime(0.75, now);
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(13.5, now);
    lfoGain.gain.setValueAtTime(0.28, now);
    lfo.connect(lfoGain);
    lfoGain.connect(rotorGain.gain);

    const oscA = this.ctx.createOscillator();
    oscA.type = 'sawtooth';
    oscA.frequency.setValueAtTime(58, now);

    const oscB = this.ctx.createOscillator();
    oscB.type = 'triangle';
    oscB.frequency.setValueAtTime(87, now);

    oscA.connect(filter);
    oscB.connect(filter);
    filter.connect(rotorGain);
    rotorGain.connect(masterGain);
    masterGain.connect(this.ctx.destination);

    oscA.start(now);
    oscB.start(now);
    lfo.start(now);

    this.planeLoop = { oscA, oscB, lfo, lfoGain, filter, rotorGain, masterGain };
  }

  updatePlaneLoop(distance, quiet = false) {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    if (!this.planeLoop) this.startPlaneLoop();
    if (!this.planeLoop) return;
    const now = this.ctx.currentTime;
    // Stay clearly audible even at far edge of the arena (min 0.024), swell to 0.11 overhead
    const closeness = Math.max(0, 1 - distance / 115);
    const targetVol = quiet ? 0.008 : 0.024 + closeness * closeness * 0.09;
    const targetFreq = 165 + closeness * 165;
    this.planeLoop.masterGain.gain.setTargetAtTime(targetVol, now, 0.08);
    this.planeLoop.filter.frequency.setTargetAtTime(targetFreq, now, 0.1);
  }

  stopPlaneLoop() {
    if (!this.planeLoop) return;
    const loop = this.planeLoop;
    this.planeLoop = null;
    try {
      const now = this.ctx ? this.ctx.currentTime : 0;
      loop.masterGain.gain.cancelScheduledValues(now);
      loop.masterGain.gain.setTargetAtTime(0.0001, now, 0.12);
      setTimeout(() => {
        try {
          loop.oscA.stop();
          loop.oscB.stop();
          loop.lfo.stop();
          loop.masterGain.disconnect();
        } catch {
          // Ignore already-stopped nodes
        }
      }, 420);
    } catch {
      // Ignore audio teardown errors
    }
  }

  heartbeat(urgent = false) {
    if (!this._canPlay('heartbeat', urgent ? 540 : 860)) return;
    const vol = urgent ? 0.14 : 0.095;
    // Low muffled double-thump ("lub-dub")
    this._tone('sine', 66, 36, 0.14, vol, 0);
    this._tone('sine', 58, 32, 0.16, vol * 0.85, urgent ? 0.17 : 0.21);
  }

  superBoss() {
    if (!this._canPlay('superBoss', 800)) return;
    // Deep ominous war-horn + bass rumble
    this._tone('sawtooth', 73.4, 55, 1.35, 0.11, 0);
    this._tone('sawtooth', 110, 82.4, 1.25, 0.085, 0.12);
    this._tone('triangle', 49, 36, 1.6, 0.13, 0);
    this._tone('square', 146.8, 73.4, 0.65, 0.05, 0.35);
  }

  meteor() {
    if (!this._canPlay('meteor', 110)) return;
    this._tone('sawtooth', 180, 42, 0.28, 0.095, 0);
    this._tone('triangle', 95, 28, 0.32, 0.11, 0.02);
  }

  bossShoot() {
    if (!this._canPlay('bossShoot', 180)) return;
    this._tone('triangle', 340, 140, 0.16, 0.065, 0);
  }

  teleport() {
    if (!this._canPlay('teleport', 180)) return;
    // Crisp arcane warp whoosh (down then sharp snap up)
    this._tone('sine', 540, 140, 0.16, 0.11, 0);
    this._tone('triangle', 220, 1080, 0.18, 0.1, 0.08);
    this._tone('sine', 960, 1440, 0.12, 0.06, 0.14);
  }

  stun() {
    if (!this._canPlay('stun', 260)) return;
    // Sharp metallic dizzy chime
    this._tone('triangle', 1046, 880, 0.16, 0.13, 0);
    this._tone('sine', 1318, 987, 0.22, 0.1, 0.07);
    this._tone('square', 659, 440, 0.14, 0.05, 0.02);
  }

  charge() {
    if (!this._canPlay('charge', 280)) return;
    // Tense rising growl before a boss lunge
    this._tone('sawtooth', 95, 220, 0.38, 0.085, 0);
    this._tone('triangle', 65, 130, 0.4, 0.1, 0);
  }

  slam() {
    if (!this._canPlay('slam', 160)) return;
    // Heavy earthquake thud
    this._tone('triangle', 130, 32, 0.34, 0.16, 0);
    this._tone('sawtooth', 90, 26, 0.28, 0.08, 0.01);
  }

  /**
   * Falling bomb / orbital strike whistle as a Boss plunges from high altitude.
   */
  bossDrop() {
    if (!this._canPlay('bossDrop', 120)) return;
    this._tone('sine', 1280, 155, 1.15, 0.095, 0);
    this._tone('triangle', 640, 82, 1.18, 0.07, 0.03);
  }

  /**
   * Heavy bomb-drop detonation + outward rushing wind gust (reuses pre-built noise buffer).
   */
  bossLand(isSuper = false) {
    if (!this._canPlay('bossLand', 110)) return;
    const boost = isSuper ? 1.32 : 1.05;
    // Deep bomb sub-bass explosion
    this._tone('triangle', 160, 26, 0.56, 0.22 * boost, 0);
    this._tone('sine', 98, 22, 0.68, 0.24 * boost, 0.01);
    this._tone('sawtooth', 84, 20, 0.42, 0.1 * boost, 0.015);

    const buffer = this._getNoiseBuffer();
    if (!this.ctx || !buffer) return;
    try {
      const dur = isSuper ? 0.88 : 0.68;
      const src = this.ctx.createBufferSource();
      src.buffer = buffer;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      const now = this.ctx.currentTime;
      filter.frequency.setValueAtTime(isSuper ? 1120 : 920, now);
      filter.frequency.exponentialRampToValueAtTime(140, now + dur);
      filter.Q.setValueAtTime(0.85, now);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.22 * boost, now + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      src.onended = () => {
        try {
          src.disconnect();
          filter.disconnect();
          gain.disconnect();
        } catch {
          // Ignore
        }
      };
      src.start(now);
      src.stop(now + dur + 0.02);
    } catch {
      // Ignore audio node errors
    }
  }

  countdown(sec, isSuper = false) {
    if (!this._canPlay('countdown', 250)) return;
    const isFinal = sec <= 1;
    const step = Math.max(0, Math.min(4, 5 - sec));
    // CrossFire (Đột Kích) Zombie-mode spoken countdown: "Five... Four... Three... Two... One!"
    const words = ['One', 'Two', 'Three', 'Four', 'Five'];
    const word = words[Math.max(0, Math.min(4, sec - 1))];
    if (word) {
      this._speak(word, isSuper ? 0.6 : 0.72, isFinal ? 1.05 : 1.14);
    }

    // Gritty tactical radar-lock tick + rising tension bass drum underneath the announcer voice
    if (isSuper) {
      const base = isFinal ? 620 : 250 + step * 48;
      this._tone('triangle', 86, 40, isFinal ? 0.4 : 0.22, 0.22, 0);
      this._tone('sawtooth', base, base * (isFinal ? 1.15 : 0.96), isFinal ? 0.36 : 0.16, isFinal ? 0.13 : 0.09, 0);
      this._tone('square', 980 + step * 110, 740, 0.055, 0.05, 0);
    } else {
      const notes = [440, 493.88, 523.25, 587.33, 880];
      const freq = notes[step];
      // Metallic tactical tick + tense bass heartbeat
      this._tone('sine', 140, 62, 0.12, 0.16, 0);
      this._tone('square', 1100 + step * 90, 820, 0.045, 0.045, 0);
      this._tone('triangle', freq, freq * 1.01, isFinal ? 0.34 : 0.15, isFinal ? 0.16 : 0.11, 0);
      if (isFinal) {
        this._tone('triangle', 1174.66, 1174.66, 0.32, 0.09, 0.05);
      }
    }
  }

  announceBoss(isSuper = false, isLegend = false) {
    if (this.muted) return;
    if (isLegend) this._speak('Warning! Five Legendary Bosses!', 0.62, 1.05);
    else if (isSuper) this._speak('Warning! Super Boss incoming!', 0.58, 1.02);
    else this._speak('Boss incoming!', 0.7, 1.08);
  }
}
