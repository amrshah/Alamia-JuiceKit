import { describe, expect, it, vi } from 'vitest';
import { attachJuiceToThree } from '../src/index.js';

describe('@alamiasoft/juicekit-three', () => {
  it('projects 3D NDC coords to screen coords, guards behind-camera, and handles resize/HUD', () => {
    const renderer = {
      domElement: {
        getBoundingClientRect: () => ({ left: 0, top: 0, width: 1000, height: 500 }),
      } as HTMLCanvasElement,
      setPixelRatio: vi.fn(),
      setSize: vi.fn(),
    };
    const camera = { aspect: 1, updateProjectionMatrix: vi.fn() };
    const juice = {
      hud: {
        score: { add: vi.fn((n: number) => n) },
        hp: { set: vi.fn() },
      },
      audio: { play: vi.fn() },
      fx: { flyCoins: vi.fn(), flash: vi.fn(), shake: vi.fn() },
      on: vi.fn(() => () => {}),
    };

    const bridge = attachJuiceToThree({ renderer, camera, juice });
    expect(bridge.projectToScreen({ x: 0, y: 0, z: 0 })).toEqual({
      x: 500,
      y: 250,
      visible: true,
    });
    expect(bridge.projectToScreen({ x: 0, y: 0, z: 1.5 }).visible).toBe(false);

    bridge.score(300, { x: 0.5, y: -0.5, z: 0 }, { coins: 3 });
    expect(juice.fx.flyCoins).toHaveBeenCalledWith(750, 375, 3);

    bridge.resize(1280, 720);
    expect(camera.aspect).toBeCloseTo(1280 / 720);
    expect(camera.updateProjectionMatrix).toHaveBeenCalled();
    bridge.destroy();
  });

  it('auto-pauses and resumes on vertical feed events while honoring modal precedence', () => {
    const handlers = new Map<string, Array<(p: unknown) => void>>();
    const emit = (ev: string) => {
      for (const fn of handlers.get(ev) ?? []) fn(undefined);
    };
    const renderer = { domElement: {} as HTMLCanvasElement };
    const camera = {};
    const juice = {
      hud: { score: { add: vi.fn((n: number) => n) }, hp: { set: vi.fn() } },
      audio: { play: vi.fn() },
      fx: { flyCoins: vi.fn(), flash: vi.fn(), shake: vi.fn() },
      on: vi.fn((ev: string, fn: (p: unknown) => void) => {
        handlers.set(ev, [...(handlers.get(ev) ?? []), fn]);
        return () => {};
      }),
    };

    const bridge = attachJuiceToThree({ renderer, camera, juice });
    expect(bridge.isPaused()).toBe(false);

    emit('feed:disengage');
    expect(bridge.isPaused()).toBe(true);

    emit('modal:open');
    emit('feed:engage');
    expect(bridge.isPaused()).toBe(true);

    emit('modal:close');
    expect(bridge.isPaused()).toBe(false);

    emit('feed:pause');
    expect(bridge.isPaused()).toBe(true);
    emit('feed:resume');
    expect(bridge.isPaused()).toBe(false);
    bridge.destroy();
  });
});
