export class AchievementToast {
  constructor(opts = {}) {
    this.audio = opts.audio;
    this.queue = [];
    this.showing = false;
  }
  mount(container = document.getElementById('juice-overlay') || document.body) {
    this.el = document.createElement('div');
    this.el.className = 'jui-toast-slot';
    container.appendChild(this.el);
    return this;
  }
  push({ icon = '🏆', title = 'Achievement Unlocked', subtitle = 'Combo Master x5' } = {}) {
    if (!this.el) this.mount();
    this.queue.push({ icon, title, subtitle });
    this._next();
  }
  show(opts) {
    return this.push(opts);
  }
  _next() {
    if (this.showing || !this.queue.length || !this.el) return;
    this.showing = true;
    const item = this.queue.shift();
    const card = document.createElement('div');
    card.className = 'jui-toast jui-panel';
    card.innerHTML = `<span class="jui-toast-icon">${item.icon}</span><div><div class="jui-toast-title">${item.title}</div><div class="jui-toast-sub">${item.subtitle}</div></div>`;
    this.el.innerHTML = '';
    this.el.appendChild(card);
    this.audio?.play?.('toast');
    setTimeout(() => {
      card.classList.add('jui-toast-out');
      setTimeout(() => {
        card.remove();
        this.showing = false;
        this._next();
      }, 220);
    }, 2200);
  }
  destroy() {
    this.queue = [];
    this.el?.remove();
  }
}
