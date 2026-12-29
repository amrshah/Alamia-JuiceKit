import { describe, expect, it, vi } from 'vitest';
import { AUDIO_PACKS, SFX_HOOKS } from '@alamiasoft/juicekit-schema';
import { AudioEngine, type AudioContextLike } from '../src/index.js';

function createMockContext(initialState = 'running') {
  const resume = vi.fn().mockImplementation(async () => {
    ctx._state = 'running';
  });
  const start = vi.fn();
  const stop = vi.fn();
  const setFreq = vi.fn();
  const setGain = vi.fn();
  const oscTypes: string[] = [];
  const filterTypes: string[] = [];
  const ctx: AudioContextLike & { _state: string } = {
    _state: initialState,
    get state() {
      return this._state;
    },
    currentTime: 1,
    destination: { connect: () => ctx.destination },
    resume,
    createOscillator: () => {
      const osc = {
        type: 'sine' as OscillatorType,
        frequency: { setValueAtTime: setFreq, exponentialRampToValueAtTime: vi.fn() },
        connect: () => {
          oscTypes.push(osc.type);
          return osc;
        },
        start,
        stop,
      };
      return osc;
    },
    createGain: () => {
      const g = {
        gain: { setValueAtTime: setGain, exponentialRampToValueAtTime: vi.fn() },
        connect: () => g,
      };
      return g;
    },
    createBiquadFilter: () => {
      const f = {
        type: 'lowpass' as BiquadFilterType,
        frequency: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() },
        connect: () => {
          filterTypes.push(f.type);
          return f;
        },
      };
      return f;
    },
    createAnalyser: () =>
      ({
        fftSize: 0,
        connect: vi.fn(),
      }) as unknown as AnalyserNode,
  };
  return { ctx, resume, start, stop, setFreq, setGain, oscTypes, filterTypes };
}

describe('AudioEngine', () => {
  it('safely no-ops in headless environments without AudioContext', () => {
    const audio = new AudioEngine({ createContext: () => null });
    expect(() => {
      audio.unlock();
      for (const hook of SFX_HOOKS) audio.play(hook);
    }).not.toThrow();
    expect(audio.getAnalyser()).toBeNull();
  });

  it('plays all 25 semantic hooks across all 4 synth packs', () => {
    const mock = createMockContext('running');
    const audio = new AudioEngine({ createContext: () => mock.ctx });
    for (const pack of AUDIO_PACKS) {
      audio.setPack(pack);
      for (const hook of SFX_HOOKS) {
        audio.play(hook, { step: 4, index: 2 });
      }
    }
    expect(mock.start.mock.calls.length).toBeGreaterThanOrEqual(
      SFX_HOOKS.length * AUDIO_PACKS.length
    );
    expect(mock.filterTypes).toContain('lowpass');
    expect(mock.filterTypes).toContain('bandpass');
    expect(audio.getAnalyser()).not.toBeNull();
  });

  it('clamps pitch offset and volumes, and respects mute', () => {
    const mock = createMockContext('running');
    const audio = new AudioEngine({ createContext: () => mock.ctx });

    audio.setPitchOffset(24);
    expect(audio.getConfig().pitchOffset).toBe(6);
    audio.setPitchOffset(-12);
    expect(audio.getConfig().pitchOffset).toBe(-6);

    audio.setVolume('master', 2);
    audio.setVolume('sfx', -1);
    expect(audio.getConfig().masterVolume).toBe(1);
    expect(audio.getConfig().sfxVolume).toBe(0);

    audio.setVolume('sfx', 1);
    audio.setPitchOffset(0);
    audio.play('click');
    const beforeMuted = mock.start.mock.calls.length;
    expect(beforeMuted).toBe(1);

    expect(audio.toggleMute()).toBe(true);
    audio.click();
    expect(mock.start.mock.calls.length).toBe(beforeMuted);
  });

  it('resumes suspended and iOS interrupted audio contexts on unlock/play and exposes public resume()', () => {
    const mock = createMockContext('interrupted');
    const audio = new AudioEngine({ createContext: () => mock.ctx });
    audio.unlock();
    expect(mock.resume).toHaveBeenCalledTimes(1);

    mock.ctx._state = 'suspended';
    audio.resume();
    expect(mock.resume).toHaveBeenCalledTimes(2);
    mock.ctx._state = 'suspended';
    audio.play('coin');
    expect(mock.resume).toHaveBeenCalledTimes(3);
    audio.destroy();
  });

  it('unbinds gesture listeners once AudioContext is running and ignores non-activating keys', () => {
    const listeners = new Map<string, Set<EventListener>>();
    const doc = {
      addEventListener: (type: string, fn: EventListener) => {
        if (!listeners.has(type)) listeners.set(type, new Set());
        listeners.get(type)!.add(fn);
      },
      removeEventListener: (type: string, fn: EventListener) => {
        listeners.get(type)?.delete(fn);
      },
      visibilityState: 'visible',
    };
    const win = { addEventListener: vi.fn(), removeEventListener: vi.fn() };
    vi.stubGlobal('document', doc);
    vi.stubGlobal('window', win);
    try {
      const mock = createMockContext('running');
      const audio = new AudioEngine({ createContext: () => mock.ctx });
      expect(listeners.get('pointerdown')).toBeUndefined();
      expect(listeners.get('touchstart')).toBeUndefined();
      expect(listeners.get('click')?.size).toBe(1);

      // F12 must NOT trigger AudioContext creation
      for (const fn of listeners.get('keydown') ?? []) fn({ key: 'F12' } as unknown as Event);
      expect(mock.resume).not.toHaveBeenCalled();

      // Activating click unlocks and immediately unbinds all 4 gesture listeners
      for (const fn of listeners.get('click') ?? []) fn({} as Event);
      expect(listeners.get('click')?.size).toBe(0);
      expect(listeners.get('pointerup')?.size).toBe(0);
      expect(listeners.get('touchend')?.size).toBe(0);
      expect(listeners.get('keydown')?.size).toBe(0);
      audio.destroy();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('throttles rapid repeated calls per hook, resets on setPack, and supports throttle: false', () => {
    vi.useFakeTimers();
    try {
      const mock = createMockContext('running');
      const audio = new AudioEngine({ createContext: () => mock.ctx });
      audio.play('coin');
      audio.play('coin');
      expect(mock.start.mock.calls.length).toBe(2); // coin emits 2 tones once, second call throttled

      audio.play('coin', { throttle: false });
      expect(mock.start.mock.calls.length).toBe(4); // bypass works

      vi.advanceTimersByTime(65);
      audio.play('coin');
      expect(mock.start.mock.calls.length).toBe(6);

      audio.setPack('casual');
      audio.play('coin');
      expect(mock.start.mock.calls.length).toBe(8); // pack switch clears throttle map
      audio.destroy();
    } finally {
      vi.useRealTimers();
    }
  });

  it('produces strong audible default SFX gain (>= 0.25) without clipping (> 0.85)', () => {
    const mock = createMockContext('running');
    const audio = new AudioEngine({ createContext: () => mock.ctx });
    audio.play('click');
    const peak = mock.setGain.mock.calls[0]?.[0] as number;
    expect(peak).toBeGreaterThanOrEqual(0.25);
    expect(peak).toBeLessThanOrEqual(0.85);
    audio.destroy();
  });

  it('supports per-call pitchStep in semitones clamped to [-12, 24]', () => {
    const mock = createMockContext('running');
    const audio = new AudioEngine({ createContext: () => mock.ctx });

    audio.play('coin', { pitchStep: 0, throttle: false });
    const baseFreq = mock.setFreq.mock.calls[0]?.[0] as number;

    audio.play('coin', { pitchStep: 12, throttle: false });
    const upOctaveFreq = mock.setFreq.mock.calls[2]?.[0] as number;
    expect(upOctaveFreq).toBeCloseTo(baseFreq * 2, 3);

    // Clamped high at +24 semitones (4x frequency)
    audio.play('coin', { pitchStep: 48, throttle: false });
    const clampedHigh = mock.setFreq.mock.calls[4]?.[0] as number;
    expect(clampedHigh).toBeCloseTo(baseFreq * 4, 3);

    // Clamped low at -12 semitones (0.5x frequency)
    audio.play('coin', { pitchStep: -36, throttle: false });
    const clampedLow = mock.setFreq.mock.calls[6]?.[0] as number;
    expect(clampedLow).toBeCloseTo(baseFreq * 0.5, 3);

    audio.destroy();
  });
});
