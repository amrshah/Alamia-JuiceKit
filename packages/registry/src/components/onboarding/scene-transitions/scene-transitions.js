export class SceneTransitions {
  constructor(opts = {}) { this.audio = opts.audio; }
  mount(container) {
    this.el = document.createElement('div');
    this.el.className = 'jui-panel jui-interactive jui-trans-row';
    ['iris', 'curtain', 'flash'].forEach((style) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'jui-btn';
      b.textContent = style;
      b.addEventListener('click', () => this.run(style));
      this.el.appendChild(b);
    });
    container.appendChild(this.el);
    return this;
  }
  run(style = 'iris', onMidpoint) {
    this.audio?.play?.('dash');
    const fx = document.createElement('div');
    fx.className = `jui-trans jui-trans-${style}`;
    (document.getElementById('juice-overlay') || document.body).appendChild(fx);
    setTimeout(() => onMidpoint?.(), 260);
    setTimeout(() => fx.remove(), 560);
  }
  destroy() { this.el?.remove(); }
}
