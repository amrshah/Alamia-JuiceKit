export class ScreenFxLayer {
  constructor(opts = {}) { this.audio = opts.audio; }
  mount(container) {
    this.el = document.createElement('div');
    this.el.className = 'jui-panel jui-interactive jui-trans-row';
    this.el.innerHTML = `<button type="button" class="jui-btn" data-fx="flash">Damage Flash</button><button type="button" class="jui-btn" data-fx="shake">Shake</button>`;
    this.el.querySelector('[data-fx="flash"]').addEventListener('click', () => this.flash());
    this.el.querySelector('[data-fx="shake"]').addEventListener('click', () => this.shake(container));
    container.appendChild(this.el);
    return this;
  }
  flash(color = 'rgba(255,42,133,0.45)') {
    this.audio?.play?.('hit');
    const fx = document.createElement('div');
    fx.className = 'jui-fx-flash';
    fx.style.background = color;
    (document.getElementById('juice-overlay') || document.body).appendChild(fx);
    setTimeout(() => fx.remove(), 220);
  }
  shake(target = document.body) {
    this.audio?.play?.('hit');
    target.classList.remove('jui-shake');
    void target.offsetWidth;
    target.classList.add('jui-shake');
    setTimeout(() => target.classList.remove('jui-shake'), 320);
  }
  destroy() { this.el?.remove(); }
}
