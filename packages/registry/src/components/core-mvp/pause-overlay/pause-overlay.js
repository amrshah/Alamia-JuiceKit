export class PauseOverlay {
  constructor(opts = {}) {
    this.audio = opts.audio;
  }
  mount(container) {
    this.el = document.createElement('div');
    this.el.className = 'jui-panel jui-interactive jui-row';
    this.el.innerHTML = `<span>Pause Modal</span><button type="button" class="jui-btn">Open Pause</button>`;
    this.el.querySelector('button').addEventListener('click', () => this.open());
    container.appendChild(this.el);
    return this;
  }
  open({ onResume, onRestart, onSettings, onHome } = {}) {
    const ov = document.createElement('div');
    ov.className = 'jui-modal-backdrop jui-interactive';
    ov.innerHTML = `
      <div class="jui-modal-card jui-panel">
        <h2>PAUSED</h2>
        <button type="button" class="jui-btn jui-focusable" data-a="resume">Resume (Esc)</button>
        <button type="button" class="jui-btn jui-focusable" data-a="restart">Restart</button>
        ${onSettings ? '<button type="button" class="jui-btn jui-core-btn-ghost jui-focusable" data-a="settings">Settings</button>' : ''}
        ${onHome ? '<button type="button" class="jui-btn jui-core-btn-ghost jui-focusable" data-a="home">Home</button>' : ''}
      </div>`;
    const close = (cb) => { this.audio?.play?.('click'); ov.remove(); cb?.(); };
    ov.querySelector('[data-a="resume"]').addEventListener('click', () => close(onResume));
    ov.querySelector('[data-a="restart"]').addEventListener('click', () => close(onRestart));
    ov.querySelector('[data-a="settings"]')?.addEventListener('click', () => close(onSettings));
    ov.querySelector('[data-a="home"]')?.addEventListener('click', () => close(onHome));
    (document.getElementById('juice-overlay') || document.body).appendChild(ov);
    return ov;
  }
  destroy() { this.el?.remove(); }
}
