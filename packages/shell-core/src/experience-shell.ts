export type ShellInputProfile = 'direct-touch' | 'dpad-action' | 'hybrid';
export type ShellExperienceMode = 'arcade' | 'arcade-meta' | 'custom';
export type ArcadeScreen = 'launch' | 'home' | 'playing';

export function resolveTouchControlsVisible(
  inputProfile: ShellInputProfile = 'direct-touch',
  userOverride?: boolean
): boolean {
  if (typeof userOverride === 'boolean') return userOverride;
  return inputProfile === 'dpad-action';
}

export interface ArcadeShellOptions {
  title: string;
  subtitle?: string;
  emblem?: string;
  tip?: string;
  minSplashMs?: number;
  tapToSkipAfterMs?: number;
  inputProfile?: ShellInputProfile;
  showTouchControlsOverride?: boolean;
  container?: HTMLElement | null;
  touchBarElement?: HTMLElement | null;
  playLabel?: string;
  settingsLabel?: string;
  extraActions?: Array<{ id: string; label: string; onClick: () => void }>;
  audio?: { resume?(): void; play?(hook: string): void };
  onPlay?: (levelId: number) => void;
  onSettings?: () => void;
  onTouchControlsChange?: (visible: boolean) => void;
  onScreenChange?: (screen: ArcadeScreen) => void;
}

export interface ArcadeShellHandle {
  showSplash(): void;
  showHome(): void;
  hideOverlays(): void;
  getScreen(): ArcadeScreen;
  setTouchControls(visible: boolean): void;
  isTouchControlsVisible(): boolean;
  destroy(): void;
}

const STYLE_ID = 'jk-exp-shell-styles';

export function injectExperienceShellStyles(): void {
  if (typeof document === 'undefined' || !document.head) return;
  if (typeof document.getElementById === 'function' && document.getElementById(STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = `
.jk-exp-layer {
  position: fixed;
  inset: 0;
  z-index: 620;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: calc(var(--j-safe-top, 0px) + 18px) calc(var(--j-safe-right, 0px) + 18px)
    calc(var(--j-safe-bottom, 0px) + 18px) calc(var(--j-safe-left, 0px) + 18px);
  background:
    radial-gradient(circle at 50% 18%, rgba(251, 191, 36, 0.18), transparent 52%),
    radial-gradient(circle at 50% 85%, rgba(56, 189, 248, 0.18), transparent 55%),
    rgba(6, 11, 26, 0.96);
  color: #f8fafc;
  font-family: system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
  text-align: center;
  backdrop-filter: blur(8px);
}
.jk-exp-layer[hidden] { display: none !important; }
.jk-exp-card {
  width: min(420px, 100%);
  max-height: 100%;
  overflow-y: auto;
  touch-action: pan-y;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 14px;
  padding: 26px 22px;
  border-radius: 22px;
  border: 1px solid rgba(251, 191, 36, 0.38);
  background: linear-gradient(180deg, rgba(16, 31, 68, 0.94), rgba(8, 15, 36, 0.98));
  box-shadow: 0 24px 64px rgba(0, 0, 0, 0.62);
}
.jk-exp-emblem {
  width: 72px;
  height: 72px;
  border-radius: 20px;
  display: grid;
  place-items: center;
  font-size: 38px;
  background: linear-gradient(135deg, rgba(251, 191, 36, 0.25), rgba(56, 189, 248, 0.22));
  border: 1px solid rgba(251, 191, 36, 0.45);
}
.jk-exp-title {
  margin: 0;
  font-size: clamp(24px, 6vw, 32px);
  font-weight: 900;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: #fefce8;
}
.jk-exp-subtitle {
  margin: 0;
  font-size: 13px;
  line-height: 1.45;
  color: #cbd5e1;
}
.jk-exp-bar {
  width: 100%;
  height: 10px;
  border-radius: 999px;
  overflow: hidden;
  background: rgba(255, 255, 255, 0.12);
}
.jk-exp-fill {
  width: 0%;
  height: 100%;
  border-radius: 999px;
  background: linear-gradient(90deg, #38bdf8, #fbbf24);
  transition: width 900ms linear;
}
.jk-exp-tip {
  margin: 0;
  font-size: 12px;
  color: #94a3b8;
}
.jk-exp-badges {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 8px;
}
.jk-exp-badge {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 5px 11px;
  border-radius: 999px;
  border: 1px solid rgba(148, 163, 184, 0.3);
  background: rgba(7, 13, 31, 0.72);
  font-size: 12px;
  font-weight: 700;
  color: #fef3c7;
  font-variant-numeric: tabular-nums;
}
.jk-exp-actions {
  width: 100%;
  display: grid;
  gap: 10px;
}
.jk-exp-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  justify-content: center;
  width: 100%;
}
.jk-exp-btn {
  position: relative;
  min-height: 48px;
  padding: 10px 18px;
  border-radius: 14px;
  border: 1px solid rgba(148, 163, 184, 0.35);
  background: rgba(15, 27, 56, 0.92);
  color: #f8fafc;
  font-size: 14px;
  font-weight: 800;
  letter-spacing: 0.02em;
  cursor: pointer;
  touch-action: manipulation;
  white-space: normal;
  flex: 1 1 120px;
}
.jk-exp-btn:disabled { opacity: 0.45; cursor: not-allowed; }
.jk-exp-btn-primary {
  background: linear-gradient(135deg, #f59e0b, #fbbf24);
  color: #0b1120;
  border-color: #fde68a;
  font-size: 16px;
}
.jk-exp-dot {
  position: absolute;
  top: 6px;
  right: 8px;
  width: 10px;
  height: 10px;
  border-radius: 999px;
  background: #f43f5e;
  box-shadow: 0 0 0 2px #0f1b38;
}
.jk-exp-levels {
  width: 100%;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(112px, 1fr));
  gap: 8px;
}
.jk-exp-level-btn {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 3px;
  min-height: 68px;
  padding: 8px;
  border-radius: 12px;
  border: 1px solid rgba(251, 191, 36, 0.36);
  background: rgba(7, 13, 31, 0.85);
  color: #fefce8;
  cursor: pointer;
  touch-action: manipulation;
}
.jk-exp-level-btn.is-locked {
  opacity: 0.45;
  border-color: rgba(148, 163, 184, 0.2);
  cursor: not-allowed;
}
.jk-exp-streak-grid {
  width: 100%;
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(64px, 1fr));
  gap: 6px;
}
.jk-exp-day {
  padding: 8px 4px;
  border-radius: 10px;
  border: 1px solid rgba(148, 163, 184, 0.25);
  background: rgba(7, 13, 31, 0.72);
  font-size: 11px;
  color: #cbd5e1;
}
.jk-exp-day.is-claimed { border-color: #22c55e; color: #bbf7d0; }
.jk-exp-day.is-today { border-color: #fbbf24; color: #fef08a; }
.jk-telemetry-strip {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  justify-content: center;
  gap: 6px;
  width: 100%;
  padding: 4px 8px;
  overflow-x: auto;
  scrollbar-width: none;
}
.jk-telemetry-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 6px 10px;
  border-radius: 999px;
  border: 1px solid rgba(251, 191, 36, 0.3);
  background: rgba(15, 27, 56, 0.9);
  color: #f8fafc;
  font-size: 11px;
  font-weight: 700;
  white-space: nowrap;
  flex-shrink: 0;
  font-variant-numeric: tabular-nums;
}
button.jk-telemetry-pill {
  min-height: 44px;
  padding: 6px 12px;
  cursor: pointer;
  touch-action: manipulation;
  border-color: rgba(167, 139, 250, 0.58);
}
@media (prefers-reduced-motion: reduce) {
  .jk-exp-fill { transition: none !important; }
}
`;
  document.head.appendChild(style);
}

function defaultHost(container?: HTMLElement | null): HTMLElement | null {
  if (container) return container;
  if (typeof document === 'undefined') return null;
  return document.body ?? null;
}

export function mountArcadeShell(opts: ArcadeShellOptions): ArcadeShellHandle {
  injectExperienceShellStyles();
  const host = defaultHost(opts.container);
  let screen: ArcadeScreen = 'launch';
  let touchVisible = resolveTouchControlsVisible(
    opts.inputProfile ?? 'direct-touch',
    opts.showTouchControlsOverride
  );
  let splashTimer: ReturnType<typeof setTimeout> | null = null;
  let splashShownAt = 0;

  const setScreen = (next: ArcadeScreen) => {
    screen = next;
    opts.onScreenChange?.(next);
  };

  const applyTouchVisibility = (visible: boolean) => {
    touchVisible = visible;
    if (opts.touchBarElement) {
      opts.touchBarElement.hidden = !visible;
      opts.touchBarElement.setAttribute?.('data-touch-visible', String(visible));
    }
    opts.onTouchControlsChange?.(visible);
  };

  const root = typeof document !== 'undefined' && host ? document.createElement('div') : null;
  if (root && host) {
    root.className = 'jk-exp-layer';
    root.setAttribute('data-gec-shell', 'arcade');
    root.setAttribute('data-gec-screen', 'launch');
    host.appendChild(root);
  }

  const clearSplashTimer = () => {
    if (splashTimer !== null) {
      clearTimeout(splashTimer);
      splashTimer = null;
    }
  };

  const showHome = () => {
    clearSplashTimer();
    setScreen('home');
    if (!root) return;
    root.hidden = false;
    root.setAttribute('data-gec-screen', 'home');
    root.innerHTML = '';

    const card = document.createElement('div');
    card.className = 'jk-exp-card';

    if (opts.emblem) {
      const emb = document.createElement('div');
      emb.className = 'jk-exp-emblem';
      emb.textContent = opts.emblem;
      card.appendChild(emb);
    }

    const titleEl = document.createElement('h1');
    titleEl.className = 'jk-exp-title';
    titleEl.textContent = opts.title;
    card.appendChild(titleEl);

    if (opts.subtitle) {
      const sub = document.createElement('p');
      sub.className = 'jk-exp-subtitle';
      sub.textContent = opts.subtitle;
      card.appendChild(sub);
    }

    const actions = document.createElement('div');
    actions.className = 'jk-exp-actions';

    const playBtn = document.createElement('button');
    playBtn.type = 'button';
    playBtn.className = 'jk-exp-btn jk-exp-btn-primary';
    playBtn.setAttribute('data-gec-action', 'play');
    playBtn.textContent = opts.playLabel ?? 'Play';
    playBtn.addEventListener('click', () => {
      opts.audio?.resume?.();
      opts.audio?.play?.('click');
      hideOverlays();
      opts.onPlay?.(1);
    });
    actions.appendChild(playBtn);

    for (const action of opts.extraActions ?? []) {
      const extraBtn = document.createElement('button');
      extraBtn.type = 'button';
      extraBtn.className = 'jk-exp-btn';
      extraBtn.setAttribute('data-gec-action', action.id);
      extraBtn.textContent = action.label;
      extraBtn.addEventListener('click', () => {
        opts.audio?.resume?.();
        opts.audio?.play?.('click');
        action.onClick();
      });
      actions.appendChild(extraBtn);
    }

    if (opts.onSettings) {
      const setBtn = document.createElement('button');
      setBtn.type = 'button';
      setBtn.className = 'jk-exp-btn';
      setBtn.setAttribute('data-gec-action', 'settings');
      setBtn.textContent = opts.settingsLabel ?? 'Settings';
      setBtn.addEventListener('click', () => {
        opts.audio?.resume?.();
        opts.audio?.play?.('click');
        opts.onSettings?.();
      });
      actions.appendChild(setBtn);
    }

    card.appendChild(actions);
    root.appendChild(card);
  };

  const hideOverlays = () => {
    clearSplashTimer();
    setScreen('playing');
    if (root) {
      root.hidden = true;
      root.setAttribute('data-gec-screen', 'playing');
    }
  };

  const showSplash = () => {
    clearSplashTimer();
    setScreen('launch');
    splashShownAt = Date.now();
    const minMs = Math.max(0, opts.minSplashMs ?? 1200);
    const skipAfterMs = Math.max(0, opts.tapToSkipAfterMs ?? 250);

    if (!root) {
      splashTimer = setTimeout(showHome, minMs);
      return;
    }

    root.hidden = false;
    root.setAttribute('data-gec-screen', 'launch');
    root.innerHTML = '';

    const card = document.createElement('div');
    card.className = 'jk-exp-card';

    if (opts.emblem) {
      const emb = document.createElement('div');
      emb.className = 'jk-exp-emblem';
      emb.textContent = opts.emblem;
      card.appendChild(emb);
    }

    const titleEl = document.createElement('h1');
    titleEl.className = 'jk-exp-title';
    titleEl.textContent = opts.title;
    card.appendChild(titleEl);

    if (opts.subtitle) {
      const sub = document.createElement('p');
      sub.className = 'jk-exp-subtitle';
      sub.textContent = opts.subtitle;
      card.appendChild(sub);
    }

    const bar = document.createElement('div');
    bar.className = 'jk-exp-bar';
    const fill = document.createElement('div');
    fill.className = 'jk-exp-fill';
    if (fill.style) fill.style.transition = `width ${Math.max(120, minMs)}ms linear`;
    bar.appendChild(fill);
    card.appendChild(bar);

    if (opts.tip) {
      const tip = document.createElement('p');
      tip.className = 'jk-exp-tip';
      tip.textContent = opts.tip;
      card.appendChild(tip);
    }

    root.appendChild(card);

    const onTapSkip = () => {
      if (Date.now() - splashShownAt >= skipAfterMs && screen === 'launch') {
        root.removeEventListener('click', onTapSkip);
        showHome();
      }
    };
    root.addEventListener('click', onTapSkip);

    const startHold = () => {
      if (fill.style) fill.style.width = '100%';
      splashTimer = setTimeout(() => {
        root.removeEventListener('click', onTapSkip);
        if (screen === 'launch') showHome();
      }, minMs);
    };

    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => requestAnimationFrame(startHold));
    } else {
      startHold();
    }
  };

  applyTouchVisibility(touchVisible);
  showSplash();

  return {
    showSplash,
    showHome,
    hideOverlays,
    getScreen: () => screen,
    setTouchControls: applyTouchVisibility,
    isTouchControlsVisible: () => touchVisible,
    destroy() {
      clearSplashTimer();
      root?.remove();
    },
  };
}
