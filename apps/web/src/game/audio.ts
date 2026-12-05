/** 浏览器内合成音效，无需外部资源；首次用户交互后才会创建 AudioContext。 */
export class GameAudio {
  private ctx: AudioContext | null = null;
  enabled = true;

  private get context(): AudioContext | null {
    if (!this.enabled || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      this.ctx = new Ctor();
    }
    return this.ctx;
  }

  resume(): void {
    const ctx = this.context;
    if (ctx && ctx.state === 'suspended') void ctx.resume();
  }

  private tone(freq: number, duration: number, gain: number, type: OscillatorType = 'sine', slide = 0): void {
    const ctx = this.context;
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), ctx.currentTime + duration);
    amp.gain.setValueAtTime(gain, ctx.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);
    osc.connect(amp).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration);
  }

  private noise(duration: number, gain: number, lowpass: number): void {
    const ctx = this.context;
    if (!ctx) return;
    const frames = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, frames, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < frames; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / frames);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(gain, ctx.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);
    source.connect(filter).connect(amp).connect(ctx.destination);
    source.start();
  }

  shot(): void {
    this.noise(0.16, 0.34, 3600);
    this.tone(155, 0.13, 0.16, 'square', -100);
  }

  dryFire(): void {
    this.tone(680, 0.05, 0.1, 'square', -300);
  }

  hit(): void {
    this.tone(1180, 0.07, 0.1, 'sine', 420);
  }

  kill(): void {
    this.tone(420, 0.24, 0.12, 'triangle', -240);
    this.noise(0.2, 0.12, 900);
  }

  reload(): void {
    this.tone(320, 0.06, 0.07, 'square', -100);
  }

  reloadDone(): void {
    this.tone(540, 0.09, 0.09, 'square', 180);
  }

  beacon(): void {
    this.tone(520, 0.32, 0.12, 'sine', 480);
  }

  pickup(): void {
    this.tone(660, 0.18, 0.1, 'sine', 300);
  }

  damage(): void {
    this.tone(95, 0.34, 0.2, 'sawtooth', -40);
    this.noise(0.24, 0.13, 500);
  }

  enemyShot(): void {
    this.tone(240, 0.12, 0.07, 'sawtooth', -120);
  }

  alert(): void {
    this.tone(740, 0.18, 0.05, 'triangle', -260);
  }

  win(): void {
    [523, 659, 784].forEach((f, i) => {
      window.setTimeout(() => this.tone(f, 0.32, 0.11, 'sine'), i * 140);
    });
  }

  lose(): void {
    this.tone(220, 0.7, 0.14, 'sawtooth', -150);
  }

  dispose(): void {
    if (this.ctx) void this.ctx.close();
    this.ctx = null;
  }
}
