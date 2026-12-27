export class SmartPreloader {
  constructor(opts = {}) { this.audio = opts.audio; }
  mount(container) {
    this.el = document.createElement('div');
    this.el.className = 'jui-preloader jui-panel jui-interactive';
    this.el.innerHTML = `
      <div class="jui-pre-title">LOADING SHELL</div>
      <div class="jui-pre-bar"><div class="jui-pre-fill" style="width:100%"></div></div>
      <div class="jui-pre-tip">Tip: Tap to unlock Web Audio at 60fps</div>
      <button type="button" class="jui-btn jui-pre-btn">Simulate Load</button>`;
    this.el.querySelector('.jui-pre-btn').addEventListener('click', () => {
      const fill = this.el.querySelector('.jui-pre-fill');
      const btn = this.el.querySelector('.jui-pre-btn');
      let p = 0;
      fill.style.width = '0%';
      btn.disabled = true;
      const t = setInterval(() => {
        p = Math.min(100, p + 12);
        fill.style.width = `${p}%`;
        if (p >= 100) {
          clearInterval(t);
          btn.disabled = false;
          btn.textContent = 'Tap to Play';
          this.audio?.play?.('unlock');
        }
      }, 90);
    });
    container.appendChild(this.el);
    return this;
  }
  showSplash({ title = 'LOADING', subtitle = '', emblem = '', tip = '', durationMs = 900, onDone } = {}) {
    const ov = document.createElement('div');
    ov.className = 'jui-modal-backdrop jui-splash-ov jui-interactive';
    ov.innerHTML = `<div class="jui-panel jui-modal-card jui-splash-card">${emblem ? `<div class="jui-splash-emblem">${emblem}</div>` : ''}<h2 class="jui-pre-title">${title}</h2>${subtitle ? `<p class="jui-pre-tip">${subtitle}</p>` : ''}<div class="jui-pre-bar" style="width:100%"><div class="jui-pre-fill" style="width:0%"></div></div>${tip ? `<div class="jui-pre-tip">${tip}</div>` : ''}</div>`;
    (document.getElementById('juice-overlay') || document.body).appendChild(ov);
    const fill = ov.querySelector('.jui-pre-fill');
    const rm = typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion:reduce)').matches;
    const ms = rm ? Math.min(durationMs, 120) : Math.max(120, durationMs);
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      ov.remove();
      onDone?.();
    };
    requestAnimationFrame(() => { fill.style.transition = `width ${ms}ms linear`; fill.style.width = '100%'; });
    ov.addEventListener('click', finish);
    const timer = setTimeout(finish, ms + 40);
    return ov;
  }
  destroy() { this.el?.remove(); }
}
