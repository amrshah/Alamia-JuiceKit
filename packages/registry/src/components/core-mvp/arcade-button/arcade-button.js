export class ArcadeButton {
  constructor(opts = {}) {
    this.label = opts.label ?? 'STRIKE';
    this.cooldownMs = opts.cooldownMs ?? 1800;
    this.audio = opts.audio;
    this.onPress = opts.onPress;
    this.unstyled = Boolean(opts.unstyled);
    this.slots = opts.slots || opts.classNames || {};
    this.renderLabel = opts.renderLabel;
    this.cooling = false;
    this._timer = null;
  }
  _cls(slot, def) {
    const out = [];
    if (!this.unstyled && def) out.push(def);
    if (this.slots[slot]) out.push(this.slots[slot]);
    return out.join(' ').trim();
  }
  _apply(el, slot, def) {
    el.setAttribute('data-slot', slot);
    const cls = this._cls(slot, def);
    if (cls) el.className = cls;
    else el.removeAttribute('class');
    return el;
  }
  mount(container) {
    this.el = document.createElement('button');
    this.el.type = 'button';
    this._apply(this.el, 'root', 'jui-btn jui-arcade-btn jui-touch jui-focusable');
    this.el.setAttribute('data-cooling', 'false');

    const labelEl = this._apply(document.createElement('span'), 'label', '');
    if (typeof this.renderLabel === 'function') {
      const rendered = this.renderLabel(this.label, this);
      if (typeof rendered === 'string') labelEl.innerHTML = rendered;
      else if (rendered) labelEl.appendChild(rendered);
    } else {
      labelEl.textContent = this.label;
    }

    const glyphEl = this._apply(document.createElement('span'), 'glyph', 'jui-gamepad-glyph');
    glyphEl.textContent = 'A';

    this._mask = this._apply(document.createElement('span'), 'cooldown', 'jui-cd-mask');

    this.el.appendChild(labelEl);
    this.el.appendChild(glyphEl);
    this.el.appendChild(this._mask);
    this.el.addEventListener('click', () => this.trigger());
    container.appendChild(this.el);
    return this;
  }
  trigger() {
    if (this.cooling) {
      this.audio?.play?.('locked');
      return false;
    }
    this.audio?.play?.('super');
    navigator.vibrate?.(18);
    this.onPress?.();
    if (this.cooldownMs > 0) {
      this.cooling = true;
      this.el?.setAttribute('data-cooling', 'true');
      if (!this.unstyled) this.el?.classList.add('jui-cooling');
      if (this._mask?.style) {
        this._mask.style.transition = `clip-path ${this.cooldownMs}ms linear`;
        this._mask.style.transform = 'scaleX(1)';
      }
      this._timer = setTimeout(() => {
        this.cooling = false;
        this.el?.setAttribute('data-cooling', 'false');
        if (!this.unstyled) this.el?.classList.remove('jui-cooling');
        if (this._mask?.style) this._mask.style.transform = 'scaleX(0)';
      }, this.cooldownMs);
    }
    return true;
  }
  destroy() {
    if (this._timer) clearTimeout(this._timer);
    this.el?.remove();
  }
}
