export type HapticsPattern = 'tap' | 'impact' | 'heavy' | 'success' | 'error' | 'combo';

const PATTERN_MS: Record<HapticsPattern, number | number[]> = {
  tap: 10,
  impact: 20,
  heavy: [32, 18, 22],
  success: [15, 25, 30],
  error: [40, 30, 40],
  combo: [12, 16, 18],
};

export interface HapticsManagerOptions {
  enabled?: boolean;
  respectReducedMotion?: boolean;
  vibrateFn?: (pattern: number | number[]) => boolean;
}

export class HapticsManager {
  private enabled: boolean;
  private readonly respectReducedMotion: boolean;
  private readonly vibrateFn?: (pattern: number | number[]) => boolean;

  constructor(options: HapticsManagerOptions = {}) {
    this.enabled = options.enabled ?? true;
    this.respectReducedMotion = options.respectReducedMotion ?? true;
    this.vibrateFn = options.vibrateFn;
  }

  private prefersReducedMotion(): boolean {
    if (!this.respectReducedMotion) return false;
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
    try {
      return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    } catch {
      return false;
    }
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  setEnabled(enabled: boolean): void {
    this.enabled = Boolean(enabled);
  }

  trigger(pattern: HapticsPattern): boolean {
    if (!this.enabled || this.prefersReducedMotion()) return false;
    const ms = PATTERN_MS[pattern];
    if (this.vibrateFn) {
      return Boolean(this.vibrateFn(ms));
    }
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        return navigator.vibrate(ms);
      } catch {
        return false;
      }
    }
    return false;
  }
}
