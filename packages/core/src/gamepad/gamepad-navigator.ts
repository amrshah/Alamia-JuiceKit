import type { JuiceBus } from '../bus/juice-bus.js';

export interface GamepadLike {
  readonly index: number;
  readonly id: string;
  readonly connected: boolean;
  readonly buttons: ReadonlyArray<{ readonly pressed: boolean; readonly value?: number }>;
  readonly axes: ReadonlyArray<number>;
}

export interface GamepadNavigatorOptions {
  bus?: JuiceBus;
  overlay?: HTMLElement | null;
  deadzone?: number;
  repeatMs?: number;
  getGamepads?: () => ReadonlyArray<GamepadLike | null>;
}

export class GamepadNavigator {
  private bus?: JuiceBus;
  private overlay: HTMLElement | null;
  private deadzone: number;
  private repeatMs: number;
  private getPads: () => ReadonlyArray<GamepadLike | null>;
  private rafId: number | null = null;
  private running = false;
  private prevButtons = new Map<number, boolean[]>();
  private lastNavAt = 0;

  private readonly onConnect = (e: Event): void => {
    const gp = (e as GamepadEvent).gamepad;
    if (gp) this.bus?.emit('gamepad:connect', { index: gp.index, id: gp.id });
  };

  private readonly onDisconnect = (e: Event): void => {
    const gp = (e as GamepadEvent).gamepad;
    if (gp) {
      this.prevButtons.delete(gp.index);
      this.bus?.emit('gamepad:disconnect', { index: gp.index });
    }
  };

  private readonly onPointer = (): void => {
    this.setInputMode('pointer');
  };

  constructor(opts?: GamepadNavigatorOptions) {
    this.bus = opts?.bus;
    this.overlay = opts?.overlay ?? null;
    this.deadzone = opts?.deadzone ?? 0.45;
    this.repeatMs = opts?.repeatMs ?? 180;
    this.getPads =
      opts?.getGamepads ??
      (() => {
        if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') {
          return [];
        }
        return navigator.getGamepads();
      });
  }

  setOverlay(el: HTMLElement | null): void {
    this.overlay = el;
  }

  setInputMode(mode: 'gamepad' | 'pointer'): void {
    const el =
      this.overlay ??
      (typeof document !== 'undefined' ? document.getElementById('juice-overlay') : null);
    if (el) el.setAttribute('data-input-mode', mode);
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    if (typeof window !== 'undefined') {
      window.addEventListener('gamepadconnected', this.onConnect);
      window.addEventListener('gamepaddisconnected', this.onDisconnect);
      window.addEventListener('pointerdown', this.onPointer, { passive: true });
      const loop = (t: number): void => {
        if (!this.running) return;
        this.pollOnce(t);
        this.rafId = window.requestAnimationFrame(loop);
      };
      this.rafId = window.requestAnimationFrame(loop);
    }
  }

  stop(): void {
    this.running = false;
    if (typeof window !== 'undefined') {
      window.removeEventListener('gamepadconnected', this.onConnect);
      window.removeEventListener('gamepaddisconnected', this.onDisconnect);
      window.removeEventListener('pointerdown', this.onPointer);
      if (this.rafId !== null) {
        window.cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
    }
  }

  private getFocusable(): HTMLElement[] {
    if (typeof document === 'undefined') return [];
    const root = this.overlay ?? document.getElementById('juice-overlay') ?? document.body;
    return Array.from(root.querySelectorAll<HTMLElement>('.jui-focusable:not([disabled])'));
  }

  private moveFocus(delta: 1 | -1): void {
    const items = this.getFocusable();
    if (items.length === 0) return;
    const active = typeof document !== 'undefined' ? document.activeElement : null;
    const idx = items.findIndex((el) => el === active);
    const nextIdx = idx < 0 ? 0 : (idx + delta + items.length) % items.length;
    items[nextIdx]?.focus();
  }

  private activateFocused(): void {
    if (typeof document === 'undefined') return;
    const el = document.activeElement as HTMLElement | null;
    if (el && typeof el.click === 'function' && el.classList.contains('jui-focusable')) {
      el.click();
    }
  }

  pollOnce(now = Date.now()): void {
    const pads = this.getPads();
    for (const pad of pads) {
      if (!pad || !pad.connected) continue;
      const prev = this.prevButtons.get(pad.index) ?? [];
      const curr = pad.buttons.map((b) => Boolean(b.pressed || (b.value ?? 0) > 0.5));
      const justPressed = (i: number): boolean => Boolean(curr[i] && !prev[i]);

      const axX = pad.axes[0] ?? 0;
      const axY = pad.axes[1] ?? 0;
      const up = Boolean(curr[12]) || axY < -this.deadzone;
      const down = Boolean(curr[13]) || axY > this.deadzone;
      const left = Boolean(curr[14]) || axX < -this.deadzone;
      const right = Boolean(curr[15]) || axX > this.deadzone;

      if ((up || down || left || right) && now - this.lastNavAt >= this.repeatMs) {
        this.lastNavAt = now;
        this.setInputMode('gamepad');
        const dir = up ? 'up' : down ? 'down' : left ? 'left' : 'right';
        this.moveFocus(down || right ? 1 : -1);
        this.bus?.emit('gamepad:action', { action: 'nav', dir });
      }

      if (justPressed(0)) {
        this.setInputMode('gamepad');
        this.activateFocused();
        this.bus?.emit('gamepad:action', { action: 'confirm' });
      }
      if (justPressed(1)) {
        this.setInputMode('gamepad');
        this.bus?.emit('gamepad:action', { action: 'cancel' });
      }
      if (justPressed(9)) {
        this.setInputMode('gamepad');
        this.bus?.emit('gamepad:action', { action: 'pause' });
      }
      if (justPressed(4)) {
        this.setInputMode('gamepad');
        this.bus?.emit('gamepad:action', { action: 'tab-prev' });
      }
      if (justPressed(5)) {
        this.setInputMode('gamepad');
        this.bus?.emit('gamepad:action', { action: 'tab-next' });
      }

      this.prevButtons.set(pad.index, curr);
    }
  }
}
