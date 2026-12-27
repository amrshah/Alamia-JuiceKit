export class ScoreComboHud {
  constructor(opts = {}) {
    this.audio = opts.audio;
    this.score = 0;
    this.displayScore = 0;
    this.combo = 0;
    this.timer = 0;
    this.duration = opts.comboDuration || 3200;
    this.raf = null;
    this.el = null;
  }
  mount(container) {
    this.el = document.createElement('div');
    this.el.className = 'jui-score-hud jui-panel jui-interactive';
    this.el.innerHTML = `
      <div class="jui-score-meta">
        <span class="jui-score-label">SCORE</span>
        <strong class="jui-score-val">0</strong>
      </div>
      <div class="jui-combo-wrap">
        <svg viewBox="0 0 44 44" class="jui-combo-ring">
          <circle cx="22" cy="22" r="18" class="jui-combo-track" />
          <circle cx="22" cy="22" r="18" class="jui-combo-fill" stroke-dasharray="113.1" stroke-dashoffset="113.1" />
        </svg>
        <span class="jui-combo-text">x1</span>
      </div>`;
    container.appendChild(this.el);
    this._val = this.el.querySelector('.jui-score-val');
    this._ring = this.el.querySelector('.jui-combo-fill');
    this._combo = this.el.querySelector('.jui-combo-text');
    this._last = performance.now();
    const tick = (now) => {
      const dt = Math.min(100, now - this._last);
      this._last = now;
      if (this.displayScore !== this.score) {
        const diff = this.score - this.displayScore;
        this.displayScore += Math.sign(diff) * Math.max(1, Math.round(Math.abs(diff) * 0.22));
        this._val.textContent = this.displayScore.toLocaleString();
      }
      if (this.timer > 0) {
        this.timer = Math.max(0, this.timer - dt);
        const pct = this.timer / this.duration;
        this._ring.style.strokeDashoffset = String(113.1 * (1 - pct));
        if (this.timer === 0) {
          this.combo = 0;
          this._combo.textContent = 'x1';
        }
      }
      this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
    return this;
  }
  addScore(points = 100) {
    this.combo = Math.min(12, this.combo + 1);
    this.timer = this.duration;
    this.score += points * this.combo;
    if (this._combo) this._combo.textContent = `x${this.combo}`;
    if (this.el) {
      this.el.classList.remove('jui-pop');
      void this.el.offsetWidth;
      this.el.classList.add('jui-pop');
    }
    this.audio?.play?.('combo', { step: this.combo });
    return this.score;
  }
  reset() {
    this.score = 0;
    this.displayScore = 0;
    this.combo = 0;
    this.timer = 0;
    if (this._val) this._val.textContent = '0';
    if (this._combo) this._combo.textContent = 'x1';
    if (this._ring) this._ring.style.strokeDashoffset = '113.1';
  }
  destroy() {
    if (this.raf) cancelAnimationFrame(this.raf);
    this.el?.remove();
  }
}
