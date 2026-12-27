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
});
