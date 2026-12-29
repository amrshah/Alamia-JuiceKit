import type { AudioConfig, AudioPack, SfxHook } from '@alamiasoft/juicekit-schema';

export type AudioChannel = 'master' | 'sfx' | 'music';

export interface SfxOptions {
  step?: number;
  index?: number;
  pitchStep?: number;
  volume?: number;
  throttle?: boolean;
}

interface AudioNodeLike {
  connect(target: AudioNodeLike): AudioNodeLike;
}

interface AudioParamLike {
  setValueAtTime(value: number, time: number): void;
  exponentialRampToValueAtTime(value: number, endTime: number): void;
}

interface OscillatorLike extends AudioNodeLike {
  type: OscillatorType;
  frequency: AudioParamLike;
  start(when?: number): void;
  stop(when?: number): void;
}

interface GainLike extends AudioNodeLike {
  gain: AudioParamLike;
}

interface FilterLike extends AudioNodeLike {
  type: BiquadFilterType;
  frequency: AudioParamLike;
}

export interface AudioContextLike {
  readonly state: string;
  readonly currentTime: number;
  readonly destination: AudioNodeLike;
  resume(): Promise<void>;
  createOscillator(): OscillatorLike;
  createGain(): GainLike;
  createBiquadFilter(): FilterLike;
  createAnalyser?(): AnalyserNode;
}

export interface AudioEngineOptions {
  initial?: Partial<AudioConfig>;
  createContext?: () => AudioContextLike | null;
}

const PENTA = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];

const DEFAULT_AUDIO: AudioConfig = {
  pack: 'arcade',
  pitchOffset: 0,
  masterVolume: 1,
  sfxVolume: 1,
  musicVolume: 0.85,
  muted: false,
};

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function defaultCreateContext(): AudioContextLike | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    AudioContext?: new () => AudioContextLike;
    webkitAudioContext?: new () => AudioContextLike;
  };
  const Ctor = win.AudioContext ?? win.webkitAudioContext;
  if (!Ctor) return null;
  try {
    return new Ctor();
  } catch {
    return null;
  }
}

export class AudioEngine {
  private config: AudioConfig;
  private ctx: AudioContextLike | null = null;
  private analyser: AnalyserNode | null = null;
  private createCtx: () => AudioContextLike | null;
  private listenersBound = false;
  private gestureBound = false;
  private _lp: Record<string, number> = {};
  private _tm = 60;

  private static readonly NON_ACTIVATING_RE =
    /^(F\d{1,2}|Shift|Control|Alt|Meta|Escape|Tab|CapsLock|NumLock|ScrollLock)$/;

  private readonly onGesture = (ev?: Event): void => {
    if (
      ev &&
      'key' in ev &&
      AudioEngine.NON_ACTIVATING_RE.test(String((ev as KeyboardEvent).key))
    ) {
      return;
    }
    this.unlock();
  };

  private readonly onVisibility = (): void => {
    if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
      this.resumeIfNeeded();
    }
  };

  private readonly onFocus = (): void => {
    this.resumeIfNeeded();
  };

  constructor(opts?: AudioEngineOptions) {
    this.config = { ...DEFAULT_AUDIO, ...opts?.initial };
    this.config.pitchOffset = Math.round(clamp(this.config.pitchOffset, -6, 6));
    this.createCtx = opts?.createContext ?? defaultCreateContext;
    this.bindRecoveryListeners();
  }

  private bindRecoveryListeners(): void {
    if (this.listenersBound || typeof window === 'undefined' || typeof document === 'undefined') {
      return;
    }
    this.listenersBound = true;
    this.gestureBound = true;
    const opts: AddEventListenerOptions = { passive: true };
    document.addEventListener('click', this.onGesture, opts);
    document.addEventListener('pointerup', this.onGesture, opts);
    document.addEventListener('touchend', this.onGesture, opts);
    document.addEventListener('keydown', this.onGesture, opts);
    document.addEventListener('visibilitychange', this.onVisibility);
    window.addEventListener('focus', this.onFocus);
  }

  private unbindGestureListeners(): void {
    if (!this.gestureBound || typeof document === 'undefined') return;
    this.gestureBound = false;
    document.removeEventListener('click', this.onGesture);
    document.removeEventListener('pointerup', this.onGesture);
    document.removeEventListener('touchend', this.onGesture);
    document.removeEventListener('keydown', this.onGesture);
  }

  destroy(): void {
    this.unbindGestureListeners();
    if (!this.listenersBound || typeof window === 'undefined' || typeof document === 'undefined') {
      return;
    }
    this.listenersBound = false;
    document.removeEventListener('visibilitychange', this.onVisibility);
    window.removeEventListener('focus', this.onFocus);
  }

  private ensureContext(): AudioContextLike | null {
    if (!this.ctx) {
      this.ctx = this.createCtx();
      if (this.ctx && typeof this.ctx.createAnalyser === 'function') {
        try {
          this.analyser = this.ctx.createAnalyser();
          this.analyser.fftSize = 256;
          (this.analyser as unknown as AudioNodeLike).connect(this.ctx.destination);
        } catch {
          this.analyser = null;
        }
      }
    }
    this.resumeIfNeeded();
    if (this.ctx?.state === 'running') {
      this.unbindGestureListeners();
    }
    return this.ctx;
  }

  private resumeIfNeeded(): void {
    if (!this.ctx) return;
    if (this.ctx.state === 'running') {
      this.unbindGestureListeners();
      return;
    }
    if (this.ctx.state === 'suspended' || this.ctx.state === 'interrupted') {
      void this.ctx
        .resume()
        .then(() => {
          if (this.ctx?.state === 'running') this.unbindGestureListeners();
        })
        .catch(() => {});
    }
  }

  resume(): void {
    this.resumeIfNeeded();
  }

  unlock(): void {
    this.ensureContext();
  }

  setPack(pack: AudioPack): void {
    this.config.pack = pack;
    this._lp = {};
  }

  setThrottle(ms: number): void {
    this._tm = Math.max(0, ms);
  }

  setPitchOffset(semitones: number): void {
    this.config.pitchOffset = Math.round(clamp(semitones, -6, 6));
  }

  setVolume(channel: AudioChannel, value: number): void {
    this.config[`${channel}Volume` as const] = clamp(value, 0, 1);
  }

  setMuted(muted: boolean): void {
    this.config.muted = muted;
  }

  toggleMute(): boolean {
    this.config.muted = !this.config.muted;
    return this.config.muted;
  }

  configure(partial: Partial<AudioConfig>): void {
    if (partial.pack) this.setPack(partial.pack);
    if (partial.pitchOffset !== undefined) this.setPitchOffset(partial.pitchOffset);
    if (partial.masterVolume !== undefined) this.setVolume('master', partial.masterVolume);
    if (partial.sfxVolume !== undefined) this.setVolume('sfx', partial.sfxVolume);
    if (partial.musicVolume !== undefined) this.setVolume('music', partial.musicVolume);
    if (partial.muted !== undefined) this.setMuted(partial.muted);
  }

  getConfig(): AudioConfig {
    return { ...this.config };
  }

  getAnalyser(): AnalyserNode | null {
    return this.analyser;
  }

  private shift(freq: number): number {
    return Math.max(30, freq * Math.pow(2, this.config.pitchOffset / 12));
  }

  private wave(): OscillatorType {
    return ({ arcade: 'square', casual: 'sine', scifi: 'sawtooth', tabletop: 'triangle' } as const)[
      this.config.pack
    ];
  }

  private tone(
    f1: number,
    f2: number,
    dur: number,
    gain = 0.35,
    delay = 0,
    forceWave?: OscillatorType
  ): void {
    if (this.config.muted) return;
    const c = this.ensureContext();
    if (!c) return;
    const vol = gain * this.config.masterVolume * this.config.sfxVolume;
    if (vol <= 0.0005) return;

    const now = c.currentTime + delay;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = forceWave ?? this.wave();
    osc.frequency.setValueAtTime(this.shift(f1), now);
    if (f2 !== f1) osc.frequency.exponentialRampToValueAtTime(this.shift(f2), now + dur);

    if (this.config.pack === 'tabletop' || this.config.pack === 'scifi') {
      const filt = c.createBiquadFilter();
      filt.type = this.config.pack === 'tabletop' ? 'lowpass' : 'bandpass';
      filt.frequency.setValueAtTime(this.config.pack === 'tabletop' ? 950 : 1400, now);
      osc.connect(filt);
      filt.connect(g);
    } else {
      osc.connect(g);
    }

    g.gain.setValueAtTime(clamp(vol, 0, 0.85), now);
    g.gain.exponentialRampToValueAtTime(0.0008, now + dur);
    g.connect((this.analyser as unknown as AudioNodeLike) ?? c.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  play(hook: SfxHook, opts?: SfxOptions): void {
    if (this._tm > 0 && opts?.throttle !== false) {
      const n = Date.now();
      if (n - (this._lp[hook] ?? 0) < this._tm) return;
      this._lp[hook] = n;
    }
    const step = opts?.step ?? 1;
    const idx = opts?.index ?? 0;
    const v = opts?.volume ?? 1;
    const t = (f1: number, f2: number, dur: number, g = 0.35, d = 0, w?: OscillatorType): void =>
      this.tone(f1, f2, dur, g * v, d, w);
    const seq = (arr: number[], f2Mul: number, dur: number, g: number, gap: number): void =>
      arr.forEach((f, i) => t(f, f * f2Mul, dur, g, i * gap));
    const prevPitch = this.config.pitchOffset;
    if (opts?.pitchStep) this.config.pitchOffset += clamp(opts.pitchStep, -12, 24);
    try {
      switch (hook) {
        case 'click':
          t(520, 180, 0.055);
          break;
        case 'hover':
          t(860, 1120, 0.03, 0.05, 0, 'sine');
          break;
        case 'error':
          t(150, 95, 0.18, 0.24, 0, 'sawtooth');
          break;
        case 'locked':
          t(190, 120, 0.12, 0.18, 0, 'square');
          break;
        case 'unlock':
          t(440, 880, 0.14, 0.18);
          break;
        case 'toast':
          t(587, 880, 0.12, 0.16, 0, 'sine');
          t(880, 1174, 0.16, 0.12, 0.06, 'sine');
          break;
        case 'typeBlip':
          t(620 + Math.random() * 140, 560, 0.028, 0.07);
          break;
        case 'hit':
          t(240, 90, 0.09, 0.22, 0, 'sawtooth');
          break;
        case 'crit':
          t(680, 260, 0.12, 0.24);
          t(1040, 1320, 0.1, 0.14, 0.02, 'triangle');
          break;
        case 'combo': {
          const f = 440 * Math.pow(2, ((PENTA[clamp(step - 1, 0, 10)] ?? 0) - 9) / 12);
          t(f, f * 1.02, 0.2, 0.2);
          t(f * 2, f * 2, 0.12, 0.1, 0, 'sine');
          break;
        }
        case 'super':
          seq([330, 440, 554, 659, 880], 1.06, 0.14, 0.16, 0.045);
          break;
        case 'laser':
          t(1100, 220, 0.09, 0.14, 0, 'sawtooth');
          break;
        case 'emp':
          t(420, 55, 0.36, 0.26, 0, 'sawtooth');
          break;
        case 'smash':
          t(180, 45, 0.18, 0.26, 0, 'square');
          break;
        case 'dash':
          t(360, 960, 0.11, 0.15, 0, 'triangle');
          break;
        case 'jump':
          t(280, 560, 0.11, 0.16);
          break;
        case 'doubleJump':
          t(420, 880, 0.12, 0.16);
          break;
        case 'coin':
          t(988, 1319, 0.09, 0.16, 0, 'sine');
          t(1319, 1568, 0.14, 0.14, 0.055, 'sine');
          break;
        case 'star': {
          const base = ([587, 659, 784] as const)[Math.min(2, Math.max(0, idx))] ?? 587;
          t(base, base, 0.2, 0.2);
          t(base * 1.5, base * 1.5, 0.2, 0.12, 0.05, 'sine');
          break;
        }
        case 'victory':
          seq([523, 659, 784, 1046], 1, 0.22, 0.16, 0.095);
          break;
        case 'defeat':
          seq([392, 349, 311, 261], 0.96, 0.24, 0.18, 0.13);
          break;
        case 'cardFlip':
          t(720, 420, 0.05, 0.12, 0, 'triangle');
          break;
        case 'cardPick':
          t(480, 760, 0.08, 0.15, 0, 'sine');
          break;
        case 'wheelTick':
          t(920, 620, 0.025, 0.1, 0, 'triangle');
          break;
        case 'emote':
          t(540, 780, 0.1, 0.15, 0, 'sine');
          break;
      }
    } finally {
      this.config.pitchOffset = prevPitch;
    }
  }

  click(): void {
    this.play('click');
  }
  hover(): void {
    this.play('hover');
  }
  error(): void {
    this.play('error');
  }
  combo(step = 1): void {
    this.play('combo', { step });
  }
  star(index = 0): void {
    this.play('star', { index });
  }
  victory(): void {
    this.play('victory');
  }
  defeat(): void {
    this.play('defeat');
  }
}
