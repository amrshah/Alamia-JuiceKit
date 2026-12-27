export class HealthStaminaBar {
  constructor(opts = {}) {
    this.audio = opts.audio;
    this.hp = opts.hp ?? 100;
    this.maxHp = opts.maxHp ?? 100;
    this.stamina = opts.stamina ?? 100;
    this.label = opts.label ?? 'HP';
    this.silent = Boolean(opts.silent);
    this.trailTimer = null;
  }
  mount(container) {
    this.el = document.createElement('div');
    this.el.className = 'jui-vitals jui-panel jui-interactive';
    this.el.innerHTML = `
      <div class="jui-bar-head"><span>${this.label}</span><span class="jui-hp-num">${this.hp}/${this.maxHp}</span></div>
      <div class="jui-bar-track jui-hp-track">
        <div class="jui-bar-trail" style="width:100%"></div>
        <div class="jui-bar-fill jui-hp-fill" style="width:100%"></div>
      </div>
      <div class="jui-bar-track jui-stam-track">
        <div class="jui-bar-fill jui-stam-fill" style="width:${this.stamina}%"></div>
      </div>`;
    container.appendChild(this.el);
    this._hpNum = this.el.querySelector('.jui-hp-num');
    this._hpFill = this.el.querySelector('.jui-hp-fill');
    this._hpTrail = this.el.querySelector('.jui-bar-trail');
    this._stamFill = this.el.querySelector('.jui-stam-fill');
    this.setHealth(this.hp);
    return this;
  }
  setHealth(val) {
    const prev = this.hp;
    this.hp = Math.max(0, Math.min(this.maxHp, val));
    const pct = (this.hp / this.maxHp) * 100;
    if (this._hpFill) this._hpFill.style.width = `${pct}%`;
    if (this._hpNum) this._hpNum.textContent = `${Math.round(this.hp)}/${this.maxHp}`;
    this.el?.classList.toggle('jui-low-hp', pct <= 25);
    clearTimeout(this.trailTimer);
    this.trailTimer = setTimeout(() => {
      if (this._hpTrail) this._hpTrail.style.width = `${pct}%`;
    }, 240);
    if (!this.silent) {
      if (this.hp < prev) this.audio?.play?.('hit');
      else if (this.hp > prev) this.audio?.play?.('unlock');
    }
  }
  damage(amount = 20) { this.setHealth(this.hp - amount); }
  heal(amount = 25) { this.setHealth(this.hp + amount); }
  setStamina(pct) {
    this.stamina = Math.max(0, Math.min(100, pct));
    if (this._stamFill) this._stamFill.style.width = `${this.stamina}%`;
  }
  destroy() {
    clearTimeout(this.trailTimer);
    this.el?.remove();
  }
}
