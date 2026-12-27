export class FloatingPopups {
  constructor(opts = {}) {
    this.audio = opts.audio;
  }
  mount(container) {
    this.el = document.createElement('div');
    this.el.className = 'jui-popups-stage';
    container.appendChild(this.el);
    return this;
  }
  spawn(text = '+100', x = 50, y = 55, variant = 'normal') {
    if (!this.el) return;
    const node = document.createElement('span');
    node.className = `jui-popup jui-popup-${variant}`;
    node.textContent = text;
    node.style.insetInlineStart = `${x}%`;
    node.style.insetBlockStart = `${y}%`;
    node.style.setProperty('--j-dx', `${(Math.random() - 0.5) * 44}px`);
    this.el.appendChild(node);
    if (variant === 'crit') this.audio?.play?.('crit');
    else this.audio?.play?.('coin');
    setTimeout(() => node.remove(), 860);
  }
  destroy() {
    this.el?.remove();
  }
}
