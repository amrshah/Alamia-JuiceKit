import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  GamepadNavigator,
  JuiceBus,
  SafeStore,
  captureShareCard,
  createJuiceKit,
  installWebMcpBridge,
  type GamepadLike,
} from '../src/index.js';

describe('SafeStore', () => {
  it('falls back to memory when storage throws SecurityError', () => {
    const broken = {
      length: 0,
      clear: () => {
        throw new Error('blocked');
      },
      getItem: () => {
        throw new Error('blocked');
      },
      key: () => null,
      removeItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
    } as Storage;

    const store = new SafeStore(broken);
    expect(store.isPersistent()).toBe(false);
    store.set('best', '999');
    expect(store.get('best')).toBe('999');
    store.setJSON('meta', { coins: 42 });
    expect(store.getJSON('meta', { coins: 0 })).toEqual({ coins: 42 });
    store.remove('best');
    expect(store.get('best')).toBeNull();
  });
});

describe('JuiceBus', () => {
  it('supports on, once, off, emit, and clear', () => {
    const bus = new JuiceBus();
    const seen: number[] = [];
    const onScore = (p: { points: number; total: number }) => seen.push(p.total);
    const onceFn = vi.fn();

    bus.on('score:add', onScore);
    bus.once('score:add', onceFn);
    bus.emit('score:add', { points: 100, total: 100 });
    bus.emit('score:add', { points: 50, total: 150 });
    expect(seen).toEqual([100, 150]);
    expect(onceFn).toHaveBeenCalledTimes(1);

    bus.off('score:add', onScore);
    bus.emit('score:add', { points: 25, total: 175 });
    expect(seen).toEqual([100, 150]);

    bus.clear();
  });
});

describe('GamepadNavigator', () => {
  it('emits directional nav, confirm, cancel, pause, and shoulder tab actions', () => {
    const bus = new JuiceBus();
    const actions: Array<{ action: string; dir?: string }> = [];
    bus.on('gamepad:action', (p) => actions.push(p));

    const pad: GamepadLike = {
      index: 0,
      id: 'Mock Controller',
      connected: true,
      axes: [0, 0.9], // Down beyond deadzone
      buttons: Array.from({ length: 16 }, (_, i) => ({
        pressed: i === 0 || i === 1 || i === 9 || i === 5,
      })),
    };

    const nav = new GamepadNavigator({ bus, getGamepads: () => [pad], repeatMs: 100 });
    nav.pollOnce(500);
    expect(actions).toEqual([
      { action: 'nav', dir: 'down' },
      { action: 'confirm' },
      { action: 'cancel' },
      { action: 'pause' },
      { action: 'tab-next' },
    ]);

    // Holding buttons does not re-fire edge actions
    nav.pollOnce(550);
    expect(actions).toHaveLength(5);
  });
});

describe('WebMCP Bridge & Declarative Juice API', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    delete (globalThis as Record<string, unknown>).__JUICEKIT_WEBMCP__;
  });

  it('installs and uninstalls WebMCP bridge cleanly', () => {
    const bridge = {
      getState: () => ({ ok: true }),
      getHudSnapshot: () => ({ score: 10 }),
      getActiveModal: () => null,
      getSafeArea: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
      dispatchAction: () => true,
      triggerReviveChoice: () => false,
      closeModal: () => false,
    };
    const uninstall = installWebMcpBridge({ bridge });
    expect((globalThis as Record<string, unknown>).__JUICEKIT_WEBMCP__).toBe(bridge);
    uninstall();
    expect((globalThis as Record<string, unknown>).__JUICEKIT_WEBMCP__).toBeUndefined();
  });

  it('wires Juice.init, hud, fx, transition, revive, and WebMCP end-to-end', () => {
    const kit = createJuiceKit();
    kit.init({ theme: 'scifi', audioPack: 'scifi', dir: 'rtl', enableWebMcp: true });
    expect(kit.theme.getState().preset).toBe('scifi');
    expect(kit.theme.getDirection()).toBe('rtl');
    expect(kit.audio.getConfig().pack).toBe('scifi');

    expect(kit.hud.score.add(250, { crit: true })).toBe(250);
    kit.hud.hp.set(60, 100);
    expect(kit.getHudSnapshot()).toEqual({ score: 250, hp: 60, maxHp: 100, combo: 0 });

    const revived = vi.fn();
    kit.revive.show({ countdownSec: 5, onRevive: revived });
    expect(kit.getActiveModal()).toBe('revive');

    const webmcp = (globalThis as Record<string, unknown>).__JUICEKIT_WEBMCP__ as {
      triggerReviveChoice(c: 'revive' | 'give-up'): boolean;
    };
    expect(webmcp.triggerReviveChoice('revive')).toBe(true);
    expect(revived).toHaveBeenCalledTimes(1);
    expect(kit.getActiveModal()).toBeNull();

    const mid = vi.fn();
    kit.transition('iris', mid);
    expect(mid).toHaveBeenCalledTimes(1);

    kit.destroy();
    expect((globalThis as Record<string, unknown>).__JUICEKIT_WEBMCP__).toBeUndefined();
  });

  it('composites a Share-Card canvas with banner height', async () => {
    const ctxMock = {
      fillStyle: '',
      font: '',
      fillRect: vi.fn(),
      drawImage: vi.fn(),
      fillText: vi.fn(),
      measureText: () => ({ width: 80 }),
    };
    const fakeOutCanvas = {
      width: 0,
      height: 0,
      getContext: () => ctxMock,
      toDataURL: () => 'data:image/png;base64,MOCK',
      toBlob: (cb: (b: Blob | null) => void) => cb(null),
    };
    vi.stubGlobal('document', {
      createElement: () => fakeOutCanvas,
    });

    const source = { width: 400, height: 300 } as HTMLCanvasElement;
    const card = captureShareCard(source, {
      title: 'Aegis Drift',
      score: 12500,
      stars: 3,
      subtitle: 'JuiceKit',
    });

    expect(card.width).toBe(400);
    expect(card.height).toBeGreaterThan(300);
    expect(card.toDataURL()).toBe('data:image/png;base64,MOCK');
    expect(await card.toBlob()).toBeNull();
    expect(ctxMock.drawImage).toHaveBeenCalledTimes(1);
    expect(ctxMock.fillText).toHaveBeenCalledTimes(3);
  });

  it('supports fontMode alias and single-arg captureCard(meta) canvas auto-discovery', () => {
    const ctxMock = {
      fillStyle: '',
      font: '',
      fillRect: vi.fn(),
      drawImage: vi.fn(),
      fillText: vi.fn(),
      measureText: () => ({ width: 50 }),
    };
    const fakeCanvas = {
      width: 320,
      height: 240,
      getContext: () => ctxMock,
      toDataURL: () => 'data:image/png;base64,AUTO',
      toBlob: (cb: (b: Blob | null) => void) => cb(null),
    };
    vi.stubGlobal('document', {
      createElement: () => fakeCanvas,
      getElementById: () => null,
      querySelector: (sel: string) => (sel === 'canvas' ? fakeCanvas : null),
      addEventListener: () => {},
      removeEventListener: () => {},
    });

    const kit = createJuiceKit();
    kit.init({ theme: 'cyber', fontMode: 'system', autoFx: false });
    expect(kit.theme.getState().fontMode).toBe('system');

    const card = kit.share.captureCard({ title: 'Auto Canvas', score: 900 });
    expect(card.toDataURL()).toBe('data:image/png;base64,AUTO');
    kit.destroy();
  });

  it('mounts built-in fx.flash, fx.coins, and revive.show into #juice-overlay', () => {
    const created: Array<{
      tagName: string;
      className: string;
      textContent: string;
      style: Record<string, string>;
      children: unknown[];
      isConnected: boolean;
      classList: { add: () => void; remove: () => void };
      appendChild: (c: unknown) => unknown;
      append: (...cs: unknown[]) => void;
      remove: () => void;
      addEventListener: () => void;
      setAttribute: () => void;
    }> = [];
    const makeEl = (tag: string) => {
      const el = {
        tagName: tag.toUpperCase(),
        id: '',
        className: '',
        textContent: '',
        style: { setProperty: () => {} } as Record<string, string>,
        children: [] as unknown[],
        isConnected: true,
        dataset: {} as Record<string, string>,
        classList: { add: () => {}, remove: () => {} },
        appendChild(c: unknown) {
          this.children.push(c);
          return c;
        },
        append(...cs: unknown[]) {
          this.children.push(...cs);
        },
        remove() {
          this.isConnected = false;
        },
        addEventListener: () => {},
        setAttribute: () => {},
      };
      created.push(el);
      return el;
    };
    const overlay = makeEl('div');
    vi.stubGlobal('document', {
      getElementById: (id: string) => (id === 'juice-overlay' ? overlay : null),
      createElement: makeEl,
      querySelector: () => null,
      head: makeEl('head'),
      body: makeEl('body'),
      documentElement: makeEl('html'),
      addEventListener: () => {},
      removeEventListener: () => {},
    });

    const kit = createJuiceKit();
    kit.init({ theme: 'cyber' });
    kit.fx.flash('#ff00ff', 80);
    kit.fx.flyCoins(100, 120, 3);
    kit.revive.show({ countdownSec: 5 });

    expect(created.some((e) => e.className.includes('jui-core-flash'))).toBe(true);
    expect(created.filter((e) => e.className.includes('jui-core-coin')).length).toBe(3);
    expect(created.some((e) => e.className.includes('jui-core-revive'))).toBe(true);
    kit.destroy();
  });
});
