import { JudgmentGrade, StanceKey } from './rules';

class CelestialAudioEngine {
  private ctx: AudioContext | null = null;
  public muted: boolean = false;
  private bgmAudio: HTMLAudioElement | null = null;
  private bgmTargetVolume: number = 0.35;

  public setMuted(muted: boolean): boolean {
    this.muted = muted;
    if (this.bgmAudio) {
      if (this.muted) {
        this.bgmAudio.volume = 0;
      } else {
        this.bgmAudio.volume = this.bgmTargetVolume;
        if (this.bgmAudio.paused) {
          this.bgmAudio.play().catch(() => {});
        }
      }
    }
    return this.muted;
  }

  public toggleMute(): boolean {
    return this.setMuted(!this.muted);
  }

  public setBgmVolume(volume: number) {
    this.bgmTargetVolume = Math.max(0, Math.min(1, volume));
    if (this.bgmAudio && !this.muted) {
      this.bgmAudio.volume = this.bgmTargetVolume;
    }
  }

  public startBgm() {
    if (typeof window === 'undefined') return;
    try {
      if (!this.bgmAudio) {
        this.bgmAudio = new Audio();
        const canPlayWebm = this.bgmAudio.canPlayType('audio/webm; codecs="opus"');
        this.bgmAudio.src = canPlayWebm
          ? './assets/audio/bgm_forge_battle.webm'
          : './assets/audio/bgm_forge_battle.mp3';
        this.bgmAudio.loop = true;
        this.bgmAudio.preload = 'auto';
      }

      this.bgmAudio.volume = this.muted ? 0 : this.bgmTargetVolume;
      if (this.bgmAudio.paused) {
        const playPromise = this.bgmAudio.play();
        if (playPromise !== undefined) {
          playPromise
            .catch(() => {
              // Browser autoplay policy might block before interaction
            });
        }
      }
    } catch {
      // Ignore audio init issues on unsupported environments
    }
  }

  public pauseBgm() {
    if (this.bgmAudio && !this.bgmAudio.paused) {
      this.bgmAudio.pause();
    }
  }

  public resumeBgm() {
    if (this.muted) return;
    if (this.bgmAudio && this.bgmAudio.paused) {
      this.bgmAudio.volume = this.bgmTargetVolume;
      this.bgmAudio.play().catch(() => {});
    } else if (!this.bgmAudio) {
      this.startBgm();
    }
  }

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (AudioCtx) {
          this.ctx = new AudioCtx();
        }
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  public unlockAudio(): Promise<void> {
    if (typeof window === 'undefined') return Promise.resolve();

    // Start background music loop on first interaction
    this.startBgm();

    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (AudioCtx) {
          this.ctx = new AudioCtx();
        }
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        return this.ctx.resume().then(() => {});
      }
    } catch {}
    return Promise.resolve();
  }

  public triggerHaptic(pattern: number | number[]) {
    if (this.muted || typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
    if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
    try {
      navigator.vibrate(pattern);
    } catch {
      // Ignore on unsupported devices
    }
  }

  // Schedule slightly ahead on the audio clock to avoid frame jitter.
  public beatClick(delayMs: number, accent = false) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const at = ctx.currentTime + Math.max(0, delayMs / 1000);
    const click = ctx.createOscillator();
    const volume = ctx.createGain();
    click.frequency.value = accent ? 1450 : 960;
    volume.gain.setValueAtTime(0.14, at);
    volume.gain.exponentialRampToValueAtTime(0.001, at + 0.055);
    click.connect(volume).connect(ctx.destination);
    click.start(at);
    click.stop(at + 0.06);
  }

  public warnCounter() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const tone = ctx.createOscillator();
    const gain = ctx.createGain();
    const now = ctx.currentTime;
    tone.type = 'triangle';
    tone.frequency.setValueAtTime(220, now);
    tone.frequency.exponentialRampToValueAtTime(65, now + 0.36);
    gain.gain.setValueAtTime(0.25, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
    tone.connect(gain).connect(ctx.destination);
    tone.start(now);
    tone.stop(now + 0.43);
  }

  public playAnvilStrike(grade: JudgmentGrade, stance: StanceKey, overdrive: boolean, fever = false) {
    if (grade === 'PERFECT') {
      this.triggerHaptic(overdrive ? [45, 20, 80, 20, 95] : [35, 25, 65]);
    } else if (grade === 'GREAT') {
      this.triggerHaptic([22]);
    } else {
      this.triggerHaptic([12]);
    }

    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;

    if (grade === 'MISS') {
      // Dull thud + steam hiss
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(110, now);
      osc.frequency.exponentialRampToValueAtTime(38, now + 0.18);

      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.2);
      return;
    }

    // Stance root pitch variation
    const stanceBaseFreq: Record<StanceKey, number> = {
      Q: 587.33, // D5 (Thunder high crisp)
      W: 440.0, // A4 (Fire warm)
      E: 392.0, // G4 (Heavy armor breaker)
      R: 523.25, // C5 (Resonance harmonic)
    };

    const root = stanceBaseFreq[stance] * (fever ? 1.12 : 1) * (0.97 + Math.random() * 0.06);

    // 1. Sub-bass impact hammer blow
    const subOsc = ctx.createOscillator();
    const subGain = ctx.createGain();
    subOsc.type = 'sine';
    subOsc.frequency.setValueAtTime(grade === 'PERFECT' ? 155 : 120, now);
    subOsc.frequency.exponentialRampToValueAtTime(32, now + 0.24);
    subGain.gain.setValueAtTime(grade === 'PERFECT' ? 0.45 : 0.28, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    subOsc.connect(subGain);
    subGain.connect(ctx.destination);
    subOsc.start(now);
    subOsc.stop(now + 0.26);

    // 2. Metallic Anvil Ringing Harmonics (inharmonic ratios typical of forged steel)
    const ratios = grade === 'PERFECT' ? [1, 1.51, 2.42, 3.86] : [1, 1.49, 2.38];
    const ringDuration = grade === 'PERFECT' ? (overdrive ? 0.95 : 0.72) : 0.42;

    ratios.forEach((ratio, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx % 2 === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(root * ratio, now);

      const peakGain = (grade === 'PERFECT' ? 0.22 : 0.14) / (idx + 1);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(peakGain, now + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + ringDuration / (1 + idx * 0.35));

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + ringDuration);
    });

    // 3. Electric Lightning Snap on PERFECT or Overdrive
    if (grade === 'PERFECT' || overdrive) {
      const zapOsc = ctx.createOscillator();
      const zapGain = ctx.createGain();
      zapOsc.type = 'sawtooth';
      zapOsc.frequency.setValueAtTime(root * 4.5, now);
      zapOsc.frequency.exponentialRampToValueAtTime(root * 1.2, now + 0.11);

      zapGain.gain.setValueAtTime(0.12, now);
      zapGain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);

      zapOsc.connect(zapGain);
      zapGain.connect(ctx.destination);
      zapOsc.start(now);
      zapOsc.stop(now + 0.13);
    }
  }

  public playStanceSwitch(stance: StanceKey) {
    this.triggerHaptic(10);
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const freqs: Record<StanceKey, number> = {
      Q: 660,
      W: 520,
      E: 440,
      R: 740,
    };

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freqs[stance], now);
    osc.frequency.exponentialRampToValueAtTime(freqs[stance] * 1.35, now + 0.065);

    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.075);
  }

  public playComboStreakSound(streak: number = 4) {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    const baseFreq = 440 + Math.min(streak, 20) * 22;
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.5, now + 0.12);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.08, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.15);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  public playGlobalBurstFanfare() {
    this.triggerHaptic([60, 30, 90, 30, 140]);
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const chord = [261.63, 329.63, 392.0, 523.25, 659.25];
    chord.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.04);

      gain.gain.setValueAtTime(0.001, now + i * 0.04);
      gain.gain.linearRampToValueAtTime(0.14, now + i * 0.04 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 1.1);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.04);
      osc.stop(now + 1.15);
    });
  }
}

export const soundEngine = new CelestialAudioEngine();
