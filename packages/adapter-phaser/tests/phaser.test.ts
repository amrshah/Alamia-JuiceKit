import { describe, expect, it, vi } from 'vitest';
import { attachJuiceToPhaserScene } from '../src/index.js';

describe('@alamiasoft/juicekit-phaser', () => {
  it('projects camera world coords and bridges score/damage/pause', () => {
    const pause = vi.fn();
    const resume = vi.fn();
    const camShake = vi.fn();
    const scene = {
      sys: {
        game: {
          canvas: {
            getBoundingClientRect: () => ({ left: 50, top: 20, width: 800, height: 600 }),
          } as HTMLCanvasElement,
        },
      },
      cameras: {
        main: { scrollX: 100, scrollY: 50, zoom: 1, width: 800, height: 600, shake: camShake },
      },
      scene: { pause, resume },
    };
    const juice = {
      hud: {
        score: { add: vi.fn((n: number) => n) },
        hp: { set: vi.fn() },
      },
      audio: { play: vi.fn() },
      fx: { flyCoins: vi.fn(), flash: vi.fn(), shake: vi.fn() },
      on: vi.fn(() => () => {}),
    };

    const bridge = attachJuiceToPhaserScene(scene, { juice, maxHp: 80 });
    expect(bridge.toScreen(300, 250)).toEqual({ x: 250, y: 220 });
    expect(bridge.score(120, 300, 250, { coins: 2 })).toBe(120);
    expect(juice.fx.flyCoins).toHaveBeenCalledWith(250, 220, 2);
    expect(bridge.damage(30)).toBe(50);
    expect(camShake).toHaveBeenCalled();
    bridge.pause(true);
    expect(pause).toHaveBeenCalled();
    bridge.pause(false);
    expect(resume).toHaveBeenCalled();
    bridge.destroy();
  });

  it('auto-pauses and resumes on vertical feed events while honoring modal precedence', () => {
    const pause = vi.fn();
    const resume = vi.fn();
    const handlers = new Map<string, Array<(p: unknown) => void>>();
    const emit = (ev: string) => {
      for (const fn of handlers.get(ev) ?? []) fn(undefined);
    };
    const scene = { scene: { pause, resume } };
    const juice = {
      hud: { score: { add: vi.fn((n: number) => n) }, hp: { set: vi.fn() } },
      audio: { play: vi.fn() },
      fx: { flyCoins: vi.fn(), flash: vi.fn(), shake: vi.fn() },
      on: vi.fn((ev: string, fn: (p: unknown) => void) => {
        handlers.set(ev, [...(handlers.get(ev) ?? []), fn]);
        return () => {};
      }),
    };

    const bridge = attachJuiceToPhaserScene(scene, { juice });
    emit('feed:disengage');
    expect(pause).toHaveBeenCalledTimes(1);

    emit('modal:open');
    emit('feed:engage');
    expect(resume).toHaveBeenCalledTimes(0);

    emit('modal:close');
    expect(resume).toHaveBeenCalledTimes(1);

    emit('feed:pause');
    expect(pause).toHaveBeenCalledTimes(2);
    emit('feed:resume');
    expect(resume).toHaveBeenCalledTimes(2);
    bridge.destroy();
  });
});
