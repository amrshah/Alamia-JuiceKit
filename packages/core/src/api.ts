import type {
  AudioPack,
  FontMode,
  PortalDriver,
  SkinPack,
  ThemePresetName,
  ThemeState,
} from '@alamiasoft/juicekit-schema';
import { AudioEngine } from './audio/audio-engine.js';
import { JuiceBus, type EventHandler, type JuiceEvents } from './bus/juice-bus.js';
import { GamepadNavigator } from './gamepad/gamepad-navigator.js';
import { installBuiltinFx, runBuiltinTransition } from './overlay/builtin-fx.js';
import {
  injectBaseStyles,
  isReducedMotion,
  mountOverlay,
  readSafeArea,
} from './overlay/overlay.js';
import {
  captureShareCard,
  type ShareCardMeta,
  type ShareCardResult,
} from './overlay/share-card.js';
import { SafeStore } from './storage/safe-store.js';
import { waitForFonts } from './theme/fonts.js';
import { ThemeEngine, type LocaleDict, type TextDirection } from './theme/theme-engine.js';
import { installWebMcpBridge } from './webmcp/webmcp-bridge.js';

export interface JuiceInitOptions {
  theme?: ThemePresetName | Partial<ThemeState>;
  audioPack?: AudioPack;
  fonts?: FontMode;
  fontMode?: FontMode;
  locale?: LocaleDict;
  dir?: TextDirection;
  portal?: 'auto' | PortalDriver;
  enableWebMcp?: boolean;
  enableGamepad?: boolean;
  autoFx?: boolean;
  baseCss?: string;
}

export interface ReviveShowOptions {
  countdownSec?: number;
  onRevive?: () => void;
  onGiveUp?: () => void;
}

export interface JuiceKitInstance {
  readonly theme: ThemeEngine;
  readonly audio: AudioEngine;
  readonly store: SafeStore;
  readonly bus: JuiceBus;
  readonly gamepad: GamepadNavigator;
  init(opts?: JuiceInitOptions): JuiceKitInstance;
  emit<K extends keyof JuiceEvents & string>(event: K, payload: JuiceEvents[K]): void;
  on<K extends keyof JuiceEvents & string>(
    event: K,
    handler: EventHandler<JuiceEvents[K]>
  ): () => void;
  readonly hud: {
    score: {
      add(points: number, opts?: { x?: number; y?: number; crit?: boolean }): number;
      get(): number;
      reset(): void;
    };
    hp: {
      set(current: number, max?: number): void;
      get(): { current: number; max: number };
    };
  };
  readonly fx: {
    flyCoins(x: number, y: number, count?: number): void;
    flash(color?: string, durationMs?: number): void;
    shake(intensity?: number): void;
  };
  transition(style: string, onMidpoint?: () => void): void;
  readonly revive: {
    show(opts?: ReviveShowOptions): void;
  };
  readonly share: {
    captureCard(canvas: HTMLCanvasElement, meta: ShareCardMeta): ShareCardResult;
    captureCard(meta: ShareCardMeta): ShareCardResult;
  };
  setLocale(dict: LocaleDict, dir?: TextDirection): void;
  t(key: string, fallback?: string): string;
  waitForFonts(timeoutMs?: number): Promise<boolean>;
  applySkinPack(skin: SkinPack): void;
  getHudSnapshot(): { score: number; hp: number; maxHp: number; combo: number };
  getActiveModal(): string | null;
  destroy(): void;
}

export function createJuiceKit(defaultBaseCss = ''): JuiceKitInstance {
  const bus = new JuiceBus();
  const theme = new ThemeEngine();
  const audio = new AudioEngine();
  const store = new SafeStore();
  const gamepad = new GamepadNavigator({ bus });

  let overlay: HTMLElement | null = null;
  let score = 0;
  let hp = 100;
  let maxHp = 100;
  let combo = 0;
  let activeModal: string | null = null;
  let lastReviveOpts: ReviveShowOptions | null = null;
  let uninstallWebMcp: (() => void) | null = null;
  let uninstallFx: (() => void) | null = null;

  bus.on('modal:open', ({ id }) => {
    activeModal = id;
  });
  bus.on('modal:close', () => {
    activeModal = null;
  });
  bus.on('combo:hit', ({ step }) => {
    combo = step;
    audio.play('combo', { step });
  });
  bus.on('hp:change', (p) => {
    hp = p.current;
    maxHp = p.max;
  });
  theme.onChange((palette) => bus.emit('theme:change', palette));

  const api: JuiceKitInstance = {
    theme,
    audio,
    store,
    bus,
    gamepad,
    init(opts?: JuiceInitOptions) {
      const css = opts?.baseCss ?? defaultBaseCss;
      try {
        if (css) injectBaseStyles(css);
        overlay = mountOverlay();
        gamepad.setOverlay(overlay);
      } catch {
        overlay = null;
      }

      if (opts?.theme) {
        if (typeof opts.theme === 'string') theme.setPreset(opts.theme);
        else theme.update(opts.theme);
      }
      const fm = opts?.fonts ?? opts?.fontMode;
      if (fm) theme.update({ fontMode: fm });
      if (opts?.dir) theme.setDirection(opts.dir);
      if (opts?.locale) theme.setLocale(opts.locale);
      if (opts?.audioPack) audio.setPack(opts.audioPack);
      try {
        theme.applyToDOM(overlay);
      } catch {
        // Ignore DOM restrictions in sandboxed environments
      }

      uninstallFx?.();
      uninstallFx = null;
      if (overlay && opts?.autoFx !== false) {
        uninstallFx = installBuiltinFx({
          overlay,
          bus,
          getReducedMotion: () => isReducedMotion(theme.getState()),
        });
      }

      if (opts?.enableGamepad) gamepad.start();
      if (opts?.enableWebMcp && !uninstallWebMcp) {
        uninstallWebMcp = installWebMcpBridge({
          bridge: {
            getState: () => ({
              theme: theme.getState(),
              audio: audio.getConfig(),
              hud: api.getHudSnapshot(),
              modal: activeModal,
            }),
            getHudSnapshot: () => api.getHudSnapshot(),
            getActiveModal: () => activeModal,
            getSafeArea: () => readSafeArea(overlay),
            dispatchAction: (action, payload) => {
              bus.emit(action, payload);
              return true;
            },
            triggerReviveChoice: (choice) => {
              if (activeModal !== 'revive' || !lastReviveOpts) return false;
              const cb = choice === 'revive' ? lastReviveOpts.onRevive : lastReviveOpts.onGiveUp;
              lastReviveOpts = null;
              bus.emit('modal:close', { id: 'revive' });
              cb?.();
              return true;
            },
            closeModal: () => {
              if (!activeModal) return false;
              bus.emit('modal:close', { id: activeModal });
              return true;
            },
          },
        });
      }
      return api;
    },
    emit: (event, payload) => bus.emit(event, payload),
    on: (event, handler) => bus.on(event, handler),
    hud: {
      score: {
        add(points, opts) {
          score += points;
          if (opts?.crit) audio.play('crit');
          bus.emit('score:add', { points, total: score, x: opts?.x, y: opts?.y, crit: opts?.crit });
          return score;
        },
        get: () => score,
        reset: () => {
          score = 0;
          combo = 0;
          bus.emit('score:reset', { total: 0 });
        },
      },
      hp: {
        set(current, nextMax) {
          if (nextMax !== undefined) maxHp = Math.max(1, nextMax);
          const clamped = Math.max(0, Math.min(maxHp, current));
          const delta = clamped - hp;
          hp = clamped;
          bus.emit('hp:change', { current: hp, max: maxHp, delta });
        },
        get: () => ({ current: hp, max: maxHp }),
      },
    },
    fx: {
      flyCoins(x, y, count = 5) {
        audio.play('coin');
        bus.emit('fx:coins', { x, y, count });
      },
      flash(color, durationMs = 160) {
        bus.emit('fx:flash', { color, durationMs });
      },
      shake(intensity = 1) {
        bus.emit('fx:shake', { intensity });
      },
    },
    transition(style, onMidpoint) {
      bus.emit('transition:start', { style });
      runBuiltinTransition(overlay, style, isReducedMotion(theme.getState()), onMidpoint);
    },
    revive: {
      show(opts) {
        lastReviveOpts = opts ?? {};
        activeModal = 'revive';
        bus.emit('modal:open', { id: 'revive' });
        bus.emit('revive:show', {
          countdownSec: opts?.countdownSec ?? 5,
          onRevive: opts?.onRevive,
          onGiveUp: opts?.onGiveUp,
        });
      },
    },
    share: {
      captureCard(canvasOrMeta: HTMLCanvasElement | ShareCardMeta, maybeMeta?: ShareCardMeta) {
        const isMetaOnly =
          maybeMeta === undefined &&
          !(canvasOrMeta && typeof (canvasOrMeta as HTMLCanvasElement).getContext === 'function');
        const resolvedCanvas = isMetaOnly
          ? typeof document !== 'undefined'
            ? document.querySelector('canvas')
            : null
          : (canvasOrMeta as HTMLCanvasElement);
        const meta = (isMetaOnly ? canvasOrMeta : maybeMeta) as ShareCardMeta;
        if (!resolvedCanvas) {
          throw new Error('Juice.share.captureCard: no <canvas> element found.');
        }
        return captureShareCard(resolvedCanvas, {
          palette: meta.palette ?? theme.getPalette(),
          ...meta,
        });
      },
    },
    setLocale(dict, dir) {
      theme.setLocale(dict);
      if (dir) theme.setDirection(dir);
    },
    t: (key, fallback) => theme.t(key, fallback),
    waitForFonts: (timeoutMs) => waitForFonts(timeoutMs),
    applySkinPack: (skin) => theme.applySkinPack(skin, overlay),
    getHudSnapshot: () => ({ score, hp, maxHp, combo }),
    getActiveModal: () => activeModal,
    destroy() {
      gamepad.stop();
      audio.destroy();
      uninstallFx?.();
      uninstallFx = null;
      uninstallWebMcp?.();
      uninstallWebMcp = null;
      bus.clear();
    },
  };

  return api;
}

export const Juice = createJuiceKit();
