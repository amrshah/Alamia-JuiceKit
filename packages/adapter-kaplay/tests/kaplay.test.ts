import { describe, expect, it, vi } from 'vitest';
import {
  attachOneWayPlatformPhysics,
  computeResponsiveStage,
  createKaplayJuicePlugin,
  type JuiceLike,
  type KaplayContextLike,
} from '../src/index.js';

function makeMocks() {
  const listeners = new Map<string, Array<(p: unknown) => void>>();
  let scoreTotal = 0;
  let hpState = { current: 100, max: 100 };

  const juice: JuiceLike = {
    hud: {
      score: {
        add: vi.fn((pts: number) => {
          scoreTotal += pts;
          return scoreTotal;
        }),
        get: () => scoreTotal,
        reset: () => {
          scoreTotal = 0;
        },
      },
      hp: {
        set: vi.fn((cur: number, max?: number) => {
          hpState = { current: cur, max: max ?? hpState.max };
        }),
        get: () => hpState,
      },
    },
    audio: { play: vi.fn() },
    fx: { flyCoins: vi.fn(), flash: vi.fn(), shake: vi.fn() },
    emit: vi.fn((ev: string, p?: unknown) => {
      for (const fn of listeners.get(ev) ?? []) fn(p);
    }),
    on: vi.fn((ev: string, fn: (p: unknown) => void) => {
      const arr = listeners.get(ev) ?? [];
      arr.push(fn);
      listeners.set(ev, arr);
      return () => {
        const next = (listeners.get(ev) ?? []).filter((x) => x !== fn);
        listeners.set(ev, next);
      };
    }),
  };

  const added: unknown[] = [];
  const k: KaplayContextLike = {
    canvas: {
      getBoundingClientRect: () => ({ left: 100, top: 0, width: 800, height: 600 }),
    } as HTMLCanvasElement,
    dt: () => 0.016,
    shake: vi.fn(),
    add: vi.fn((comps: unknown[]) => added.push(comps)),
    pos: (x, y) => ({ x, y }),
    circle: (r) => ({ r }),
    color: (r, g, b) => ({ r, g, b }),
    opacity: (o) => ({ o }),
    z: (layer) => ({ layer }),
    isKeyDown: (key) => key === 'right',
    isKeyPressed: (key) => key === 'space',
  };

  return { juice, k, added };
}

describe('@alamiasoft/juicekit-kaplay', () => {
  it('maps letterboxed world coordinates to viewport screen coordinates accurately', () => {
    const { juice, k } = makeMocks();
    const { juice: api } = createKaplayJuicePlugin({ juice, width: 400, height: 600 })(k);
    // 800x600 container, 400x600 world (2:3) -> drawH=600, drawW=400, offX=100+(800-400)/2=300
    expect(api.toScreen({ x: 0, y: 0 })).toEqual({ x: 300, y: 0 });
    expect(api.toScreen({ x: 200, y: 300 })).toEqual({ x: 500, y: 300 });
    expect(api.toScreen({ x: 400, y: 600 })).toEqual({ x: 700, y: 600 });
  });

  it('handles score, flyCoins, damage, hitstop, stepDt, and reduced-motion bursts', () => {
    const { juice, k, added } = makeMocks();
    const flow = { completeLevel: vi.fn(), pause: vi.fn(), resume: vi.fn() };
    const { juice: api } = createKaplayJuicePlugin({ juice, flow, width: 480, height: 720 })(k);

    expect(api.score(250, { x: 240, y: 360 }, { crit: true, coins: 4 })).toBe(250);
    expect(juice.fx.flyCoins).toHaveBeenCalledTimes(1);
    expect(juice.audio.play).toHaveBeenCalledWith('crit');

    expect(api.damage(25, { hitstopMs: 50, flash: '#ef4444', shake: 8 })).toBe(75);
    expect(api.stepDt(0.02)).toBe(0); // frozen during hitstop
    expect(api.stepDt(0.04)).toBe(0); // still draining remaining 30ms
    expect(api.stepDt(0.02)).toBeCloseTo(0.02); // resumed

    api.burst({ x: 100, y: 100 }, { count: 12 });
    expect(added).toHaveLength(12);

    api.setReducedMotion(true);
    added.length = 0;
    api.burst({ x: 100, y: 100 }, { count: 12 });
    expect(added).toHaveLength(4); // capped for reduced motion

    api.pause(true);
    expect(api.stepDt(0.02)).toBe(0);
    expect(flow.pause).toHaveBeenCalledTimes(1);

    const inp = api.input();
    expect(inp.moveX).toBe(1);
    expect(inp.shootPressed).toBe(true);

    api.sfx('coin', { pitchStep: 5 });
    expect(juice.audio.play).toHaveBeenCalledWith('coin', { pitchStep: 5 });

    api.score(50, { x: 100, y: 100 }, { hook: 'coin', pitchStep: 3 });
    expect(juice.audio.play).toHaveBeenCalledWith('coin', { pitchStep: 3 });

    api.win({ score: 1200, stars: 3, coinsEarned: 80 });
    expect(flow.completeLevel).toHaveBeenCalledWith({
      won: true,
      score: 1200,
      stars: 3,
      coinsEarned: 80,
    });
    api.destroy();
  });

  it('computes letterbox, expand-safe, and adaptive-grid responsive stage metrics', () => {
    const lb = computeResponsiveStage({
      mode: 'letterbox',
      viewportWidth: 1280,
      viewportHeight: 720,
      baseWidth: 480,
      baseHeight: 720,
    });
    expect(lb.logicalWidth).toBe(480);
    expect(lb.logicalHeight).toBe(720);
    expect(lb.isDesktopWide).toBe(true);
    expect(lb.offsetX).toBe(400);

    const ex = computeResponsiveStage({
      mode: 'expand-safe',
      viewportWidth: 1280,
      viewportHeight: 720,
      baseWidth: 480,
      baseHeight: 720,
    });
    expect(ex.logicalWidth).toBeGreaterThan(480);
    expect(ex.logicalHeight).toBe(720);

    const ag = computeResponsiveStage({
      mode: 'adaptive-grid',
      viewportWidth: 1024,
      viewportHeight: 768,
      baseWidth: 480,
      baseHeight: 720,
    });
    expect(ag.logicalWidth).toBe(1024);
    expect(ag.logicalHeight).toBe(768);
    expect(ag.scale).toBe(1);
  });

  it('passes through one-way platforms jumping up and lands cleanly coming down', () => {
    let handler:
      | ((col: {
          target: { is(t: string): boolean; pos?: { x: number; y: number } };
          normal?: { x: number; y: number };
          preventResolution(): void;
        }) => void)
      | null = null;
    const entity = {
      pos: { x: 100, y: 600 },
      vel: { x: 0, y: -300 },
      onBeforePhysicsResolve: (cb: typeof handler) => {
        handler = cb;
      },
    };
    attachOneWayPlatformPhysics(entity);

    const preventedUp = vi.fn();
    handler!({
      target: { is: (t) => t === 'platform', pos: { x: 50, y: 560 } },
      preventResolution: preventedUp,
    });
    expect(preventedUp).toHaveBeenCalledTimes(1);

    // Coming down above top surface -> resolves normally (lands!)
    entity.vel.y = 200;
    entity.pos.y = 558;
    const preventedLand = vi.fn();
    handler!({
      target: { is: (t) => t === 'platform', pos: { x: 50, y: 560 } },
      normal: { x: 0, y: -1 },
      preventResolution: preventedLand,
    });
    expect(preventedLand).not.toHaveBeenCalled();
  });

  it('reads keyboard input from window listeners even when canvas is unfocused', () => {
    const handlers = new Map<string, Array<(e: unknown) => void>>();
    const prevWindow = (globalThis as Record<string, unknown>).window;
    (globalThis as Record<string, unknown>).window = {
      addEventListener: (ev: string, fn: (e: unknown) => void) => {
        const arr = handlers.get(ev) ?? [];
        arr.push(fn);
        handlers.set(ev, arr);
      },
      removeEventListener: (ev: string, fn: (e: unknown) => void) => {
        handlers.set(
          ev,
          (handlers.get(ev) ?? []).filter((f) => f !== fn)
        );
      },
    };
    try {
      const { juice, k } = makeMocks();
      k.isKeyDown = () => false;
      k.isKeyPressed = () => false;
      const { juice: api } = createKaplayJuicePlugin({ juice, width: 480, height: 720 })(k);

      for (const fn of handlers.get('keydown') ?? []) {
        fn({ code: 'ArrowLeft', key: 'ArrowLeft', preventDefault: vi.fn(), target: null });
        fn({ code: 'Space', key: ' ', preventDefault: vi.fn(), target: null });
      }
      const first = api.input();
      expect(first.moveX).toBe(-1);
      expect(first.shootPressed).toBe(true);

      const second = api.input();
      expect(second.moveX).toBe(-1);
      expect(second.shootPressed).toBe(false); // edge cleared after poll

      // Vertical feed disengage pauses & clears held keys; modal pause takes precedence over feed:engage
      juice.emit('feed:disengage');
      expect(api.isPaused()).toBe(true);
      expect(api.stepDt(0.02)).toBe(0);
      expect(api.input().moveX).toBe(0);

      juice.emit('modal:open');
      juice.emit('feed:engage');
      expect(api.isPaused()).toBe(true); // modal still open

      juice.emit('modal:close');
      expect(api.isPaused()).toBe(false);
      expect(api.stepDt(0.02)).toBeCloseTo(0.02);

      juice.emit('feed:pause');
      expect(api.isPaused()).toBe(true);
      juice.emit('feed:resume');
      expect(api.isPaused()).toBe(false);
      api.destroy();
    } finally {
      (globalThis as Record<string, unknown>).window = prevWindow;
    }
  });
});
