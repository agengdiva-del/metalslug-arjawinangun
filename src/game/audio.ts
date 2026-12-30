class ArcadeAudioSynth {
  private ctx: AudioContext | null = null;
  private muted = false;
  private noiseBuffer: AudioBuffer | null = null;
  private lastShootTime = 0;
  private lastHitTime = 0;

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    return this.muted;
  }

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (typeof window === 'undefined') return null;
    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext })
            .webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      if (!this.noiseBuffer && this.ctx) {
        const len = Math.floor(this.ctx.sampleRate * 0.5);
        const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < len; i++) {
          data[i] = Math.random() * 2 - 1;
        }
        this.noiseBuffer = buf;
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  private playTone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    delay = 0
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    try {
      const now = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(Math.max(30, freqStart), now);
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(30, freqEnd),
        now + duration
      );

      gain.gain.setValueAtTime(volume, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.onended = () => {
        osc.disconnect();
        gain.disconnect();
      };
      osc.start(now);
      osc.stop(now + duration + 0.02);
    } catch {
      // Ignore transient audio voice limits
    }
  }

  private playNoise(
    duration: number,
    filterFreq: number,
    volume: number,
    filterType: BiquadFilterType = 'lowpass'
  ): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;

    try {
      const now = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const filter = ctx.createBiquadFilter();
      filter.type = filterType;
      filter.frequency.setValueAtTime(filterFreq, now);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(volume, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.onended = () => {
        src.disconnect();
        filter.disconnect();
        gain.disconnect();
      };
      src.start(now);
      src.stop(now + duration + 0.02);
    } catch {
      // Ignore transient audio voice limits
    }
  }

  public shootJeruk(): void {
    const now = performance.now();
    if (now - this.lastShootTime < 55) return;
    this.lastShootTime = now;
    this.playTone(540, 175, 0.065, 'triangle', 0.048);
    this.playNoise(0.038, 2200, 0.03, 'bandpass');
  }

  public shootSemangka(): void {
    this.playTone(210, 55, 0.16, 'sawtooth', 0.12);
    this.playNoise(0.14, 1200, 0.14, 'lowpass');
  }

  public shootPisang(): void {
    this.playTone(280, 620, 0.14, 'triangle', 0.09);
    this.playNoise(0.09, 1800, 0.06, 'bandpass');
  }

  public shootNanas(): void {
    this.playTone(980, 340, 0.11, 'sawtooth', 0.08);
    this.playTone(1320, 520, 0.08, 'sine', 0.05);
  }

  public throwDurian(): void {
    this.playTone(320, 540, 0.11, 'sine', 0.08);
  }

  public explodeDurian(): void {
    this.playTone(135, 34, 0.36, 'sawtooth', 0.18);
    this.playNoise(0.38, 650, 0.22, 'lowpass');
  }

  public meleeSlash(): void {
    this.playNoise(0.07, 3200, 0.11, 'highpass');
    this.playTone(480, 210, 0.06, 'triangle', 0.08);
  }

  public jump(): void {
    this.playTone(220, 480, 0.1, 'square', 0.06);
  }

  public land(): void {
    this.playTone(110, 55, 0.06, 'triangle', 0.05);
  }

  public hitEnemy(): void {
    const now = performance.now();
    if (now - this.lastHitTime < 50) return;
    this.lastHitTime = now;
    this.playTone(310, 140, 0.05, 'square', 0.05);
  }

  public enemyDie(): void {
    this.playTone(240, 65, 0.16, 'sawtooth', 0.1);
    this.playNoise(0.12, 900, 0.11, 'lowpass');
  }

  public crateBreak(): void {
    this.playNoise(0.1, 1600, 0.1, 'bandpass');
    this.playTone(190, 90, 0.09, 'square', 0.07);
  }

  public pickup(): void {
    this.playTone(523, 659, 0.08, 'triangle', 0.08, 0);
    this.playTone(659, 880, 0.11, 'triangle', 0.08, 0.06);
  }

  public playerHurt(): void {
    this.playTone(190, 75, 0.2, 'sawtooth', 0.14);
    this.playNoise(0.16, 800, 0.12, 'lowpass');
  }

  public bossWarning(): void {
    for (let i = 0; i < 3; i++) {
      this.playTone(440, 320, 0.16, 'sawtooth', 0.1, i * 0.25);
      this.playTone(220, 180, 0.16, 'square', 0.07, i * 0.25 + 0.08);
    }
  }

  public bossPhase(): void {
    this.playTone(180, 640, 0.32, 'sawtooth', 0.12);
    this.playNoise(0.28, 1400, 0.14, 'lowpass');
  }

  public bossExplode(): void {
    this.playTone(120, 28, 0.65, 'sawtooth', 0.22);
    this.playNoise(0.65, 550, 0.24, 'lowpass');
    this.playTone(260, 45, 0.45, 'square', 0.12, 0.12);
  }

  public levelClear(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.playTone(n, n * 1.02, 0.18, 'triangle', 0.1, idx * 0.1);
    });
  }

  public gameOver(): void {
    const notes = [392, 349.23, 311.13, 261.63];
    notes.forEach((n, idx) => {
      this.playTone(n, n * 0.96, 0.24, 'sawtooth', 0.09, idx * 0.16);
    });
  }

  public click(): void {
    this.playTone(620, 780, 0.045, 'triangle', 0.06);
  }
}

export const arcadeAudio = new ArcadeAudioSynth();
