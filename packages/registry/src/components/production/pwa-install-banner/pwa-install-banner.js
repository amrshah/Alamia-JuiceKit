export class PwaInstallBanner {
  constructor(opts = {}) { this.audio = opts.audio; }
  mount(container) {
    this.el = document.createElement('div');
    this.el.className = 'jui-pwa jui-panel jui-interactive';
    this.el.innerHTML = `<span>📲 <strong>Install Game</strong><br/><small>Play fullscreen offline</small></span><button type="button" class="jui-btn">Install</button>`;
    this.el.querySelector('button').addEventListener('click', () => {
      this.audio?.play?.('click');
      this.el.querySelector('button').textContent = 'Ready';
    });
    container.appendChild(this.el);
    return this;
  }
  destroy() { this.el?.remove(); }
}
