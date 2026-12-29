import { describe, expect, it, vi } from 'vitest';
import {
  BackStackManager,
  HapticsManager,
  I18nManager,
  mountArcadeShell,
  mountShell,
  ObjectPool,
  resolveTouchControlsVisible,
  StageController,
} from '../src/index.js';

describe('@alamiasoft/juicekit-shell-core (Free MIT runtime primitives)', () => {
  it('clamps dt, honors hit-stop & pause, and pools objects cleanly', () => {
    const updates: number[] = [];
    const stage = new StageController({
      width: 480,
      height: 720,
      maxDt: 0.05,
      onUpdate: (dt) => updates.push(dt),
    });

    expect(stage.step(0.25)).toBe(0.05);
    expect(updates).toEqual([0.05]);

    stage.hitstop(40);
    expect(stage.step(0.02)).toBe(0);
    expect(stage.step(0.03)).toBe(0);
    expect(stage.step(0.016)).toBe(0.016);

    stage.pause();
    expect(stage.isPaused()).toBe(true);
    expect(stage.step(0.016)).toBe(0);
    stage.resume();
    expect(stage.isPaused()).toBe(false);
    expect(stage.step(0.016)).toBe(0.016);
    stage.destroy();

    const pool = new ObjectPool(
      () => ({ active: true }),
      (item) => {
        item.active = false;
      },
      2
    );
    expect(pool.size()).toBe(2);
    const a = pool.acquire();
    expect(pool.size()).toBe(1);
    pool.release(a);
    expect(a.active).toBe(false);
    expect(pool.size()).toBe(2);
  });

  it('triggers haptic patterns and honors disabled toggle', () => {
    const vibrateFn = vi.fn(() => true);
    const haptics = new HapticsManager({ respectReducedMotion: false, vibrateFn });
    expect(haptics.trigger('tap')).toBe(true);
    expect(vibrateFn).toHaveBeenCalledWith(10);
    expect(haptics.trigger('combo')).toBe(true);
    expect(vibrateFn).toHaveBeenCalledWith([12, 16, 18]);

    haptics.setEnabled(false);
    expect(haptics.trigger('heavy')).toBe(false);
    expect(vibrateFn).toHaveBeenCalledTimes(2);
  });

  it('handles LIFO back-stack navigation and Escape key binding', () => {
    const closed: string[] = [];
    let listener: ((ev: { key?: string; preventDefault?: () => void }) => void) | null = null;
    const keyTarget = {
      addEventListener: (_type: string, fn: typeof listener) => {
        listener = fn;
      },
      removeEventListener: () => {
        listener = null;
      },
    };

    const stack = new BackStackManager();
    stack.bindKeyboard(keyTarget);
    stack.push('pause', () => closed.push('pause'));
    stack.push('settings', () => closed.push('settings'));
    expect(stack.depth()).toBe(2);
    expect(stack.peek()).toBe('settings');

    const preventDefault = vi.fn();
    listener?.({ key: 'Escape', preventDefault });
    expect(preventDefault).toHaveBeenCalledTimes(1);
    expect(closed).toEqual(['settings']);
    expect(stack.pop()).toBe(true);
    expect(closed).toEqual(['settings', 'pause']);
    expect(stack.pop()).toBe(false);
    stack.destroy();
    expect(listener).toBeNull();
  });

  it('interpolates translations and sets dir="rtl" for Arabic/Urdu', () => {
    const attrs = new Map<string, string>();
    const rootEl = {
      setAttribute: (k: string, v: string) => attrs.set(k, v),
    } as unknown as HTMLElement;

    const i18n = new I18nManager({
      locale: 'en',
      rootElement: rootEl,
      dictionaries: {
        en: { score: 'Score: {{n}}' },
        ar: { score: 'النتيجة: {{n}}' },
        ur: { score: 'اسکور: {{n}}' },
      },
    });
    expect(i18n.t('score', { n: 42 })).toBe('Score: 42');
    expect(attrs.get('dir')).toBe('ltr');

    i18n.setLocale('ar');
    expect(i18n.isRtl()).toBe(true);
    expect(attrs.get('dir')).toBe('rtl');
    expect(i18n.t('score', { n: 7 })).toBe('النتيجة: 7');

    i18n.setLocale('ur-PK');
    expect(i18n.isRtl()).toBe(true);
    expect(i18n.t('score', { n: 9 })).toBe('اسکور: 9');
  });

  it('mounts Free shell with modal routing and audio resume hook', () => {
    const audio = { resume: vi.fn() };
    const closeSpy = vi.fn();
    const openSpy = vi.fn();
    const shell = mountShell({
      audio,
      bindEscapeKey: false,
      modals: {
        settings: { open: openSpy, close: closeSpy },
      },
    });

    shell.pause();
    expect(shell.isPaused()).toBe(true);
    shell.resume();
    expect(shell.isPaused()).toBe(false);
    expect(audio.resume).toHaveBeenCalledTimes(1);

    expect(shell.openModal('settings', { tab: 'audio' })).toBe(true);
    expect(openSpy).toHaveBeenCalledTimes(1);
    expect(shell.closeTopModal()).toBe(true);
    expect(closeSpy).toHaveBeenCalledTimes(1);
    shell.destroy();
  });

  it('resolves touch controls visibility per inputProfile and explicit override', () => {
    expect(resolveTouchControlsVisible('direct-touch')).toBe(false);
    expect(resolveTouchControlsVisible('direct-touch', true)).toBe(true);
    expect(resolveTouchControlsVisible('hybrid')).toBe(false);
    expect(resolveTouchControlsVisible('hybrid', true)).toBe(true);
    expect(resolveTouchControlsVisible('dpad-action')).toBe(true);
    expect(resolveTouchControlsVisible('dpad-action', false)).toBe(false);
  });

  it('holds Splash screen on launch, transitions to Home, and unlocks audio on Play (Gap 1)', () => {
    vi.useFakeTimers();
    const makeEl = (tag: string) => {
      const listeners = new Map<string, Array<() => void>>();
      const attrs = new Map<string, string>();
      const children: ReturnType<typeof makeEl>[] = [];
      const el = {
        tagName: tag.toUpperCase(),
        className: '',
        textContent: '',
        id: '',
        type: '',
        hidden: false,
        disabled: false,
        style: {} as Record<string, string>,
        children,
        get childNodes() {
          return children;
        },
        set innerHTML(_v: string) {
          children.length = 0;
        },
        setAttribute: (k: string, v: string) => attrs.set(k, v),
        getAttribute: (k: string) => attrs.get(k) ?? null,
        appendChild: (c: ReturnType<typeof makeEl>) => {
          children.push(c);
          return c;
        },
        addEventListener: (ev: string, fn: () => void) => {
          if (!listeners.has(ev)) listeners.set(ev, []);
          listeners.get(ev)!.push(fn);
        },
        removeEventListener: (ev: string, fn: () => void) => {
          const arr = listeners.get(ev);
          if (arr) {
            const idx = arr.indexOf(fn);
            if (idx >= 0) arr.splice(idx, 1);
          }
        },
        click: () => {
          for (const fn of [...(listeners.get('click') ?? [])]) fn();
        },
        remove: vi.fn(),
        findByAttr(name: string, value: string): ReturnType<typeof makeEl> | null {
          if (attrs.get(name) === value) return el;
          for (const c of children) {
            const hit = c.findByAttr(name, value);
            if (hit) return hit;
          }
          return null;
        },
      };
      return el;
    };

    const head = makeEl('head');
    const body = makeEl('body');
    const touchBar = makeEl('div');
    vi.stubGlobal('document', {
      head,
      body,
      createElement: (tag: string) => makeEl(tag),
      getElementById: () => null,
    });
    vi.stubGlobal('requestAnimationFrame', (cb: () => void) => {
      cb();
      return 1;
    });

    try {
      const audio = { resume: vi.fn(), play: vi.fn() };
      const onPlay = vi.fn();
      const onArchetypes = vi.fn();
      const onSettings = vi.fn();
      const shell = mountArcadeShell({
        title: 'Test Arcade',
        minSplashMs: 1000,
        inputProfile: 'direct-touch',
        touchBarElement: touchBar as unknown as HTMLElement,
        extraActions: [{ id: 'archetypes', label: 'Archetypes', onClick: onArchetypes }],
        audio,
        onPlay,
        onSettings,
      });

      expect(shell.getScreen()).toBe('launch');
      expect(onPlay).not.toHaveBeenCalled();
      expect(touchBar.hidden).toBe(true);
      expect(shell.isTouchControlsVisible()).toBe(false);

      // Must NOT jump straight to playing after 500ms
      vi.advanceTimersByTime(500);
      expect(shell.getScreen()).toBe('launch');

      // After hold expires -> lands on Home, still waiting for user Play
      vi.advanceTimersByTime(600);
      expect(shell.getScreen()).toBe('home');
      expect(onPlay).not.toHaveBeenCalled();

      const layer = body.children[0]!;
      expect(layer.getAttribute('data-gec-screen')).toBe('home');
      layer.findByAttr('data-gec-action', 'archetypes')?.click();
      expect(onArchetypes).toHaveBeenCalledTimes(1);
      layer.findByAttr('data-gec-action', 'settings')?.click();
      expect(onSettings).toHaveBeenCalledTimes(1);

      layer.findByAttr('data-gec-action', 'play')?.click();
      expect(audio.resume).toHaveBeenCalled();
      expect(onPlay).toHaveBeenCalledWith(1);
      expect(shell.getScreen()).toBe('playing');

      shell.setTouchControls(true);
      expect(touchBar.hidden).toBe(false);
      shell.destroy();
    } finally {
      vi.unstubAllGlobals();
      vi.useRealTimers();
    }
  });
});
