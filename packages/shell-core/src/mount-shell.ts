import { BackStackManager, type BackStackKeyTarget } from './back-stack.js';
import { HapticsManager, type HapticsManagerOptions } from './haptics.js';
import { I18nManager, type I18nManagerOptions } from './i18n.js';
import { StageController, type StageControllerOptions } from './stage-controller.js';

export interface ShellAudioAdapter {
  resume?(): void;
  setMuted?(muted: boolean): void;
  mute?(): void;
  unmute?(): void;
}

export interface ShellModalSlot {
  open?(opts?: Record<string, unknown>): void;
  close?(): void;
}

export type FreeModalName = 'settings' | 'pause' | 'victory';

export interface FreeShellOptions {
  stage?: StageControllerOptions;
  haptics?: HapticsManagerOptions;
  i18n?: I18nManagerOptions;
  audio?: ShellAudioAdapter;
  modals?: Partial<Record<FreeModalName, ShellModalSlot>>;
  bindEscapeKey?: boolean;
  keyTarget?: BackStackKeyTarget | null;
  autoPauseOnHide?: boolean;
  onPauseChange?: (paused: boolean) => void;
}

export interface FreeShellHandle {
  stage: StageController;
  haptics: HapticsManager;
  backStack: BackStackManager;
  i18n: I18nManager;
  pause(): void;
  resume(): void;
  isPaused(): boolean;
  openModal(name: FreeModalName, opts?: Record<string, unknown>): boolean;
  closeTopModal(): boolean;
  destroy(): void;
}

export function mountShell(options: FreeShellOptions = {}): FreeShellHandle {
  const stage = new StageController(options.stage);
  const haptics = new HapticsManager(options.haptics);
  const backStack = new BackStackManager();
  const i18n = new I18nManager(options.i18n);
  const modals = options.modals ?? {};
  const autoPauseOnHide = options.autoPauseOnHide ?? true;

  let explicitlyPaused = false;
  let hiddenPaused = false;

  if (options.bindEscapeKey !== false) {
    backStack.bindKeyboard(options.keyTarget);
  }

  const syncPause = () => {
    const shouldPause = explicitlyPaused || hiddenPaused;
    if (shouldPause) stage.pause();
    else stage.resume();
    options.onPauseChange?.(shouldPause);
  };

  let visibilityListener: (() => void) | null = null;
  if (
    autoPauseOnHide &&
    typeof document !== 'undefined' &&
    typeof document.addEventListener === 'function'
  ) {
    visibilityListener = () => {
      if (document.hidden) {
        hiddenPaused = true;
        syncPause();
      } else {
        hiddenPaused = false;
        syncPause();
        if (!explicitlyPaused) {
          options.audio?.resume?.();
        }
      }
    };
    document.addEventListener('visibilitychange', visibilityListener);
  }

  const openModal = (name: FreeModalName, opts?: Record<string, unknown>): boolean => {
    const slot = modals[name];
    if (!slot || typeof slot.open !== 'function') return false;
    backStack.push(`modal:${name}`, () => {
      slot.close?.();
    });
    const userOnClose = typeof opts?.onClose === 'function' ? (opts.onClose as () => void) : null;
    slot.open({
      ...opts,
      onClose: () => {
        backStack.remove(`modal:${name}`);
        userOnClose?.();
      },
    });
    return true;
  };

  return {
    stage,
    haptics,
    backStack,
    i18n,
    pause() {
      explicitlyPaused = true;
      syncPause();
    },
    resume() {
      explicitlyPaused = false;
      syncPause();
      if (!hiddenPaused) {
        options.audio?.resume?.();
      }
    },
    isPaused() {
      return stage.isPaused();
    },
    openModal,
    closeTopModal() {
      return backStack.pop();
    },
    destroy() {
      if (
        visibilityListener &&
        typeof document !== 'undefined' &&
        typeof document.removeEventListener === 'function'
      ) {
        document.removeEventListener('visibilitychange', visibilityListener);
      }
      visibilityListener = null;
      backStack.destroy();
      stage.destroy();
    },
  };
}
