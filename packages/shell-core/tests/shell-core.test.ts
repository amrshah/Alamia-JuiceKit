import { describe, expect, it, vi } from 'vitest';
import {
  BackStackManager,
  HapticsManager,
  I18nManager,
  mountShell,
  ObjectPool,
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
});
