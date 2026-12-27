export class CountdownTimer {
  constructor(opts = {}) {
    this.audio = opts.audio;
    this.remaining = opts.seconds ?? 15;
    this.interval = null;
  }
  mount(container) {
    this.el = document.createElement('div');
    this.el.className = 'jui-timer jui-panel jui-interactive';
    this.el.innerHTML = `<span class="jui-timer-label">TIME</span><strong class="jui-timer-val">00:15</strong>`;
    container.appendChild(this.el);
    this._val = this.el.querySelector('.jui-timer-val');
    this._render();
    return this;
  }
  _render() {
    const s = Math.max(0, Math.ceil(this.remaining));
    const mm = String(Math.floor(s / 60)).padStart(2, '0');
    const ss = String(s % 60).padStart(2, '0');
    if (this._val) this._val.textContent = `${mm}:${ss}`;
    this.el?.classList.toggle('jui-timer-urgent', s <= 10 && s > 0);
  }
  start(sec) {
    if (sec !== undefined) this.remaining = sec;
    this.pause();
    this._render();
    this.interval = setInterval(() => {
      this.remaining -= 1;
      this._render();
      if (this.remaining <= 10 && this.remaining > 0) this.audio?.play?.('wheelTick');
      if (this.remaining <= 0) {
        this.pause();
        this.audio?.play?.('error');
      }
    }, 1000);
  }
  pause() { clearInterval(this.interval); this.interval = null; }
  reset(sec = 15) { this.pause(); this.remaining = sec; this._render(); }
  destroy() { this.pause(); this.el?.remove(); }
}
