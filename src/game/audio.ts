const PROGRESSION: number[][] = [
  [45, 57, 60, 64],
  [41, 53, 57, 60],
  [48, 60, 64, 67],
  [43, 55, 59, 62],
];
const PENTATONIC = [69, 72, 74, 76, 79, 81];

function midiToFreq(note: number): number {
  return 440 * Math.pow(2, (note - 69) / 12);
}

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private musicGain: GainNode | null = null;
  private musicIn: GainNode | null = null;
  private musicTimer: number | null = null;
  private step = 0;
  private nextTime = 0;
  public muted = false;
  public volume = 1.4;
  public volumePercent = 80;
  private inCombat = false;

  public setCombatMode(active: boolean) {
    this.inCombat = active;
  }

  private getEffectiveGain(): number {
    return this.muted ? 0 : (this.volumePercent / 100) * this.volume;
  }

  public setVolume(percent: number): number {
    this.volumePercent = Math.max(0, Math.min(100, Math.round(percent)));
    if (this.volumePercent > 0 && this.muted) {
      this.muted = false;
    }
    if (!this.ctx && this.volumePercent > 0) this.unlock();
    if (this.musicGain) {
      this.musicGain.gain.value = this.getEffectiveGain();
    }
    return this.volumePercent;
  }

  public unlock() {
    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      if (!this.musicGain) {
        this.initMusicPipeline();
      }
    } catch {
      // Ignore audio failures when autoplay blocked
    }
  }

  private initMusicPipeline() {
    if (!this.ctx) return;
    const ac = this.ctx;
    this.musicGain = ac.createGain();
    this.musicGain.gain.value = this.getEffectiveGain();

    const lp = ac.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 3400;

    const dl = ac.createDelay(1);
    const fb = ac.createGain();
    dl.delayTime.value = 0.36;
    fb.gain.value = 0.34;
    dl.connect(fb);
    fb.connect(dl);

    this.musicIn = ac.createGain();
    this.musicIn.connect(lp);
    lp.connect(this.musicGain);
    lp.connect(dl);
    dl.connect(this.musicGain);

    const comp = ac.createDynamicsCompressor();
    this.musicGain.connect(comp);
    comp.connect(ac.destination);

    this.nextTime = ac.currentTime + 0.15;
    this.musicTimer = window.setInterval(() => this.scheduleMusic(), 100);
  }

  private scheduleMusic() {
    if (!this.ctx || !this.musicGain || !this.musicIn) return;
    const ac = this.ctx;
    const beat = 60 / 84 / 2;
    while (this.nextTime < ac.currentTime + 0.35) {
      const i = this.step++;
      const bar = (i >> 3) % 4;
      const s = i % 8;
      const chord = PROGRESSION[bar];
      const t = this.nextTime;

      if (s === 0) {
        chord.slice(1).forEach((n) => this.musicTone(midiToFreq(n), t, beat * 8, 'sine', 0.06, 0.7));
        this.musicTone(midiToFreq(chord[0] - 12), t, beat * 4, 'triangle', 0.11, 0.05);
      }
      if (s === 4) {
        this.musicTone(midiToFreq(chord[0] - 12), t, beat * 4, 'triangle', 0.09, 0.05);
      }
      const arpIdx = [0, 1, 2, 1, 0, 1, 2, 1][s];
      this.musicTone(midiToFreq(chord[1 + arpIdx] + 12), t, beat * 2.2, 'triangle', 0.055, 0.008);

      if (s % 2 === 0 && Math.random() < 0.38) {
        const note = PENTATONIC[(Math.random() * PENTATONIC.length) | 0];
        this.musicTone(midiToFreq(note), t, beat * 3, 'sine', 0.06, 0.02);
      }
      if (s % 2 === 1) {
        this.hihat(t, this.inCombat ? 0.045 : 0.02);
      }
      if (this.inCombat && (s === 0 || s === 4)) {
        const o = ac.createOscillator();
        const g = ac.createGain();
        o.frequency.setValueAtTime(112, t);
        o.frequency.exponentialRampToValueAtTime(44, t + 0.12);
        g.gain.setValueAtTime(0.2, t);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
        o.connect(g).connect(this.musicGain);
        o.start(t);
        o.stop(t + 0.2);
      }
      this.nextTime += beat;
    }
  }

  private musicTone(
    freq: number,
    time: number,
    dur: number,
    type: OscillatorType,
    vol: number,
    attack = 0.01,
  ) {
    if (!this.ctx || !this.musicIn) return;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.value = freq;
    g.gain.setValueAtTime(0, time);
    g.gain.linearRampToValueAtTime(vol, time + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    o.connect(g).connect(this.musicIn);
    o.start(time);
    o.stop(time + dur + 0.05);
  }

  private hihat(time: number, vol: number) {
    if (!this.ctx || !this.musicGain) return;
    const ac = this.ctx;
    const len = (ac.sampleRate * 0.04) | 0;
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    }
    const src = ac.createBufferSource();
    const g = ac.createGain();
    const hp = ac.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 6000;
    g.gain.value = vol;
    src.buffer = buf;
    src.connect(hp);
    hp.connect(g);
    g.connect(this.musicGain);
    src.start(time);
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    if (!this.ctx) this.unlock();
    if (this.musicGain) {
      this.musicGain.gain.value = this.getEffectiveGain();
    }
    return this.muted;
  }

  /** Voice the spell name aloud (browser speech synthesis). Casters sound distinct by pitch/rate. */
  public speakShout(text: string, isPlayer = false) {
    if (this.muted || this.volumePercent <= 0) return;
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      const synth = window.speechSynthesis;
      synth.cancel();
      const u = new SpeechSynthesisUtterance(text.replace(/[!:]/g, '').trim());
      u.rate = isPlayer ? 1.05 : 0.92;
      u.pitch = isPlayer ? 1.25 : 0.75;
      u.volume = Math.min(1, this.volumePercent / 100);
      synth.speak(u);
    } catch {
      /* speech is optional */
    }
  }

  public sfx(freq: number, dur = 0.1, type: OscillatorType = 'square', vol = 0.05) {
    if (this.muted || this.volumePercent <= 0) return;
    try {
      if (!this.ctx) this.unlock();
      if (!this.ctx) return;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = type;
      o.frequency.value = freq;
      g.gain.value = Math.min(0.35, vol * 2.8 * (this.volumePercent / 100));
      g.gain.exponentialRampToValueAtTime(0.0001, this.ctx.currentTime + dur);
      o.connect(g).connect(this.ctx.destination);
      o.start();
      o.stop(this.ctx.currentTime + dur);
    } catch {
      // Ignore
    }
  }

  public sfxSwordClang(parry = false) {
    if (this.muted) return;
    this.sfx(parry ? 920 : 560, 0.22, 'triangle', 0.08);
    this.sfx(parry ? 1380 : 760, 0.18, 'sine', 0.06);
    if (parry) {
      this.sfx(220, 0.28, 'sawtooth', 0.06);
    }
  }

  public sfxDispel() {
    if (this.muted) return;
    this.sfx(640, 0.16, 'triangle', 0.07);
    this.sfx(340, 0.14, 'sawtooth', 0.05);
  }

  public sfxChainBind() {
    if (this.muted) return;
    this.sfx(165, 0.25, 'sawtooth', 0.08);
    this.sfx(940, 0.09, 'triangle', 0.06);
  }

  public dispose() {
    if (this.musicTimer !== null) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
