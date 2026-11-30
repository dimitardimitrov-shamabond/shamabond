// ============================================================================
// MODULE: AUDIO — Web Audio API Procedural Sound Engine
// ============================================================================

class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private volume = 0.7; // 0..1

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      try {
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.volume;
        this.masterGain.connect(this.ctx.destination);
      } catch {
        return null;
      }
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private autoUnlockBound = false;

  /** Automatic iOS/Safari AudioContext unlock on first user gesture */
  public bindAutoUnlock(): void {
    if (this.autoUnlockBound || typeof window === 'undefined') return;
    this.autoUnlockBound = true;
    const unlock = () => {
      const ctx = this.ensureContext();
      if (ctx && ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
    };
    window.addEventListener('touchstart', unlock, { passive: true, once: true });
    window.addEventListener('pointerdown', unlock, { passive: true, once: true });
    window.addEventListener('keydown', unlock, { passive: true, once: true });
  }

  public setVolume(vol0to100: number): void {
    this.volume = Math.max(0, Math.min(1, vol0to100 / 100));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.02);
    }
  }

  public getVolumePercent(): number {
    return Math.round(this.volume * 100);
  }

  private jitter(base: number, pct = 0.08): number {
    return base * (1 + (Math.random() * 2 - 1) * pct);
  }

  /** Menu click sound */
  public playClick(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.volume <= 0.001) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(this.jitter(640, 0.04), now);
    osc.frequency.exponentialRampToValueAtTime(320, now + 0.06);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.07);
  }

  /** Weapon shot sound scaled by hero class */
  public playShot(style: 'bubble' | 'ki' | 'silk' | 'blade' | 'heavy' = 'ki'): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.volume <= 0.001) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    if (style === 'bubble') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(this.jitter(360), now);
      osc.frequency.exponentialRampToValueAtTime(760, now + 0.09);
      gain.gain.setValueAtTime(0.22, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    } else if (style === 'heavy') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(this.jitter(175), now);
      osc.frequency.exponentialRampToValueAtTime(48, now + 0.18);
      gain.gain.setValueAtTime(0.28, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
    } else if (style === 'silk') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(this.jitter(920), now);
      osc.frequency.exponentialRampToValueAtTime(280, now + 0.08);
      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
    } else if (style === 'blade') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(this.jitter(520), now);
      osc.frequency.exponentialRampToValueAtTime(190, now + 0.12);
      gain.gain.setValueAtTime(0.16, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    } else {
      osc.type = 'square';
      osc.frequency.setValueAtTime(this.jitter(680), now);
      osc.frequency.exponentialRampToValueAtTime(170, now + 0.11);
      gain.gain.setValueAtTime(0.17, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    }

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.21);
  }

  /** Ultimate / SUPER activation */
  public playSuper(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.volume <= 0.001) return;
    const now = ctx.currentTime;

    // Sub-bass boom
    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(160, now);
    sub.frequency.exponentialRampToValueAtTime(38, now + 0.42);
    subGain.gain.setValueAtTime(0.42, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
    sub.connect(subGain);
    subGain.connect(this.masterGain);
    sub.start(now);
    sub.stop(now + 0.46);

    // Rising neon shimmer
    const lead = ctx.createOscillator();
    const leadGain = ctx.createGain();
    lead.type = 'sawtooth';
    lead.frequency.setValueAtTime(240, now);
    lead.frequency.exponentialRampToValueAtTime(1180, now + 0.28);
    leadGain.gain.setValueAtTime(0.18, now);
    leadGain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
    lead.connect(leadGain);
    leadGain.connect(this.masterGain);
    lead.start(now);
    lead.stop(now + 0.36);
  }

  /** Hammer repair sound (House upgrades) */
  public playHammer(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.volume <= 0.001) return;
    const now = ctx.currentTime;

    [0, 0.14].forEach((offset, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(idx === 0 ? 420 : 560, now + offset);
      osc.frequency.exponentialRampToValueAtTime(110, now + offset + 0.09);
      gain.gain.setValueAtTime(0.26, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.11);
      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(now + offset);
      osc.stop(now + offset + 0.12);
    });
  }

  /** Police / City Event Siren */
  public playSiren(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.volume <= 0.001) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(620, now);
    osc.frequency.linearRampToValueAtTime(980, now + 0.25);
    osc.frequency.linearRampToValueAtTime(620, now + 0.5);
    osc.frequency.linearRampToValueAtTime(980, now + 0.75);
    osc.frequency.linearRampToValueAtTime(560, now + 1.0);
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 1.05);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 1.06);
  }

  /** Fire whoosh / extinguish hiss */
  public playFire(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.volume <= 0.001) return;
    const now = ctx.currentTime;
    const bufferSize = Math.floor(ctx.sampleRate * 0.26);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(520, now);
    filter.frequency.exponentialRampToValueAtTime(1400, now + 0.24);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    noise.start(now);
  }

  /** Resource & coin pickup chime */
  public playPickup(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.volume <= 0.001) return;
    const now = ctx.currentTime;
    const notes = [660, 880];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(this.jitter(freq, 0.03), now + i * 0.055);
      gain.gain.setValueAtTime(0.18, now + i * 0.055);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.055 + 0.12);
      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(now + i * 0.055);
      osc.stop(now + i * 0.055 + 0.13);
    });
  }

  /** Hit impact thud */
  public playHit(heavy = false): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.volume <= 0.001) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(heavy ? 140 : 210, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + (heavy ? 0.16 : 0.09));
    gain.gain.setValueAtTime(heavy ? 0.3 : 0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (heavy ? 0.17 : 0.1));
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  /** Spray paint hiss for Night Graffiti Tagging */
  public playSpray(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.volume <= 0.001) return;
    const now = ctx.currentTime;
    const bufferSize = Math.floor(ctx.sampleRate * 0.18);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * 0.6;
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 2400;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(now);
  }

  /** Access denied buzzer (foreign Safe / CCTV in guest house) */
  public playError(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.volume <= 0.001) return;
    const now = ctx.currentTime;
    [0, 0.14].forEach((offset) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(145, now + offset);
      osc.frequency.linearRampToValueAtTime(110, now + offset + 0.11);
      gain.gain.setValueAtTime(0.24, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.12);
      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(now + offset);
      osc.stop(now + offset + 0.13);
    });
  }

  /** Sector expansion barrier drop fanfare */
  public playExpand(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.volume <= 0.001) return;
    const now = ctx.currentTime;
    const notes = [330, 440, 554.37, 659.25];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.085);
      gain.gain.setValueAtTime(0.22, now + idx * 0.085);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.085 + 0.28);
      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(now + idx * 0.085);
      osc.stop(now + idx * 0.085 + 0.3);
    });
  }

  /** Gymnasium trampoline spring launch sound */
  public playJump(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.volume <= 0.001) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(780, now + 0.22);
    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.25);
  }

  /** Multiverse Spark crystal chime */
  public playSpark(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.volume <= 0.001) return;
    const now = ctx.currentTime;
    [740, 1108.73, 1480].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.05);
      gain.gain.setValueAtTime(0.2, now + idx * 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.05 + 0.2);
      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(now + idx * 0.05);
      osc.stop(now + idx * 0.05 + 0.22);
    });
  }

  /** Pulsing storm danger tick when player is outside the safe zone */
  public playStormWarn(phase = 1): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.volume <= 0.001) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    const baseFreq = 190 + phase * 38;
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.72, now + 0.14);
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  /** Match start 3-2-1-СТАРТ! beep */
  public playCountdown(isStart = false): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.volume <= 0.001) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = isStart ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(isStart ? 880 : 440, now);
    if (isStart) {
      osc.frequency.exponentialRampToValueAtTime(1180, now + 0.22);
    }
    gain.gain.setValueAtTime(isStart ? 0.26 : 0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (isStart ? 0.28 : 0.14));
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + (isStart ? 0.3 : 0.15));
  }

  /** Subtle green passive heal chime in Arena */
  public playHeal(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.volume <= 0.001) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(760, now + 0.12);
    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.14);
  }

  /** Dual-tone comic city car horn on traffic collision */
  public playHorn(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.volume <= 0.001) return;
    const now = ctx.currentTime;
    [349.23, 440].forEach((freq) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.setValueAtTime(0.14, now + 0.18);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(now);
      osc.stop(now + 0.3);
    });
  }
}

export const AUDIO = new AudioEngine();
