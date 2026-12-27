import type { JuiceBus } from '../bus/juice-bus.js';

export interface BuiltinFxOptions {
  overlay: HTMLElement;
  bus: JuiceBus;
  getReducedMotion: () => boolean;
}

export function runBuiltinTransition(
  overlay: HTMLElement | null,
  style: string,
  reduced: boolean,
  onMidpoint?: () => void
): void {
  if (typeof document === 'undefined' || !overlay || reduced) {
    onMidpoint?.();
    return;
  }
  const el = document.createElement('div');
  el.className = 'jui-core-transition';
  el.dataset.style = style || 'iris';
  overlay.appendChild(el);
  void el.offsetWidth;
  el.classList.add('jui-active');

  let called = false;
  const runMid = () => {
    if (called) return;
    called = true;
    try {
      onMidpoint?.();
    } catch {
      // Never allow transition errors to stall game state
    }
  };
  const later = (fn: () => void, ms: number) => {
    const id = setTimeout(fn, ms);
    if (typeof id === 'object' && 'unref' in id) id.unref();
  };
  later(() => {
    runMid();
    el.classList.remove('jui-active');
  }, 180);
  later(() => {
    runMid();
    el.remove();
  }, 420);
}

export function installBuiltinFx({ overlay, bus, getReducedMotion }: BuiltinFxOptions): () => void {
  if (typeof document === 'undefined') return () => {};

  let flashEl: HTMLElement | null = null;
  let flashTimer: ReturnType<typeof setTimeout> | null = null;
  let shakeRaf: number | null = null;
  let reviveEl: HTMLElement | null = null;
  let reviveTimer: ReturnType<typeof setInterval> | null = null;

  const clearRevive = () => {
    if (reviveTimer !== null) {
      clearInterval(reviveTimer);
      reviveTimer = null;
    }
    reviveEl?.remove();
    reviveEl = null;
  };

  const mk = (tag: string, cls: string, text?: string) => {
    const n = document.createElement(tag);
    n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  };
  const unsubs = [
    bus.on('fx:flash', ({ color = '#ffffff', durationMs = 160 }) => {
      if (!flashEl?.isConnected) {
        flashEl = mk('div', 'jui-core-flash');
        overlay.appendChild(flashEl);
      }
      flashEl.style.background = color;
      flashEl.style.opacity = getReducedMotion() ? '0.18' : '0.42';
      if (flashTimer) clearTimeout(flashTimer);
      flashTimer = setTimeout(
        () => {
          if (flashEl) flashEl.style.opacity = '0';
        },
        Math.max(40, durationMs)
      );
    }),

    bus.on('fx:shake', ({ intensity = 1 }) => {
      if (getReducedMotion() || typeof requestAnimationFrame !== 'function') return;
      const target = document.querySelector('canvas') ?? document.body;
      if (!target) return;
      if (shakeRaf !== null) cancelAnimationFrame(shakeRaf);
      const start = performance.now();
      const dur = 220;
      const mag = Math.min(20, Math.max(2, intensity * 7));
      const step = (now: number) => {
        const t = (now - start) / dur;
        if (t >= 1) {
          target.style.transform = '';
          shakeRaf = null;
          return;
        }
        const damp = 1 - t;
        const dx = (Math.random() * 2 - 1) * mag * damp;
        const dy = (Math.random() * 2 - 1) * mag * damp;
        target.style.transform = `translate3d(${dx.toFixed(1)}px,${dy.toFixed(1)}px,0)`;
        shakeRaf = requestAnimationFrame(step);
      };
      shakeRaf = requestAnimationFrame(step);
    }),

    bus.on('fx:coins', ({ x, y, count = 5 }) => {
      const target = document.querySelector(
        '[data-jui-coin-target], .jui-score-hud, .jui-hud-score'
      ) as HTMLElement | null;
      const rect = target?.getBoundingClientRect?.();
      const tx = rect ? rect.left + rect.width * 0.5 : 48;
      const ty = rect ? rect.top + rect.height * 0.5 : 36;
      const n = Math.min(20, Math.max(1, count));
      const reduced = getReducedMotion();
      for (let i = 0; i < n; i++) {
        const coin = mk('div', 'jui-core-coin');
        coin.style.transform = `translate3d(${x}px,${y}px,0)`;
        overlay.appendChild(coin);
        if (reduced || typeof requestAnimationFrame !== 'function') {
          setTimeout(() => coin.remove(), 120);
          continue;
        }
        const delay = i * 35;
        const dur = 520;
        const cx = (x + tx) * 0.5 + (Math.random() - 0.5) * 140;
        const cy = Math.min(y, ty) - 60 - Math.random() * 60;
        const start = performance.now() + delay;
        const fly = (now: number) => {
          if (now < start) {
            requestAnimationFrame(fly);
            return;
          }
          const t = Math.min(1, (now - start) / dur);
          const u = 1 - t;
          const px = u * u * x + 2 * u * t * cx + t * t * tx;
          const py = u * u * y + 2 * u * t * cy + t * t * ty;
          coin.style.transform = `translate3d(${px.toFixed(1)}px,${py.toFixed(1)}px,0) scale(${(1 - t * 0.25).toFixed(2)})`;
          coin.style.opacity = t > 0.85 ? String(((1 - t) / 0.15).toFixed(2)) : '1';
          if (t < 1) requestAnimationFrame(fly);
          else coin.remove();
        };
        requestAnimationFrame(fly);
      }
    }),

    bus.on('score:add', ({ points, x, y, crit }) => {
      if (typeof x !== 'number' || typeof y !== 'number') return;
      const el = mk(
        'div',
        crit ? 'jui-core-popup jui-crit' : 'jui-core-popup',
        crit ? `+${points} CRIT!` : `+${points}`
      );
      el.style.insetInlineStart = `${x}px`;
      el.style.insetBlockStart = `${y}px`;
      overlay.appendChild(el);
      void el.offsetWidth;
      el.classList.add('jui-fly');
      setTimeout(() => el.remove(), 660);
    }),

    bus.on('revive:show', ({ countdownSec = 5, onRevive, onGiveUp }) => {
      clearRevive();
      let left = Math.max(1, Math.round(countdownSec));
      const wrap = mk('div', 'jui-modal-backdrop jui-core-revive jui-interactive');
      const card = mk('div', 'jui-panel jui-modal-card');
      const title = mk('h3', '', 'Continue?');
      title.style.margin = '0';
      const countEl = mk('strong', 'jui-tabular jui-core-revive-count', String(left));
      const row = mk('div', 'jui-row');
      const btnRevive = mk('button', 'jui-btn jui-interactive', 'Continue');
      const btnGiveUp = mk('button', 'jui-btn jui-core-btn-ghost jui-interactive', 'Give Up');
      row.append(btnRevive, btnGiveUp);
      card.append(title, countEl, row);
      wrap.appendChild(card);
      overlay.appendChild(wrap);
      reviveEl = wrap;

      const finish = (cb?: () => void) => {
        clearRevive();
        bus.emit('modal:close', { id: 'revive' });
        cb?.();
      };
      btnRevive.addEventListener('click', () => finish(onRevive));
      btnGiveUp.addEventListener('click', () => finish(onGiveUp));
      reviveTimer = setInterval(() => {
        left -= 1;
        if (left <= 0) finish(onGiveUp);
        else countEl.textContent = String(left);
      }, 1000);
    }),

    bus.on('modal:close', ({ id }) => {
      if (id === 'revive' || id === null) clearRevive();
    }),
  ];

  return () => {
    for (const u of unsubs) u();
    if (flashTimer) clearTimeout(flashTimer);
    if (shakeRaf !== null && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(shakeRaf);
    }
    flashEl?.remove();
    clearRevive();
  };
}
