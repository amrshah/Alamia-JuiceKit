export class VirtualThumbstick {
  constructor(opts = {}) {
    this.maxR = opts.maxRadius ?? 38;
    this.deadzone = opts.deadzone ?? 0.12;
    this.onChange = opts.onChange;
    this.pointerId = null;
    this.vec = { x: 0, y: 0 };
  }
  mount(container) {
    this.el = document.createElement('div');
    this.el.className = 'jui-stick-wrap jui-interactive';
    this.el.innerHTML = `
      <div class="jui-stick-base jui-touch"><div class="jui-stick-knob"></div></div>
      <div class="jui-stick-readout">x: 0.00 · y: 0.00</div>`;
    container.appendChild(this.el);
    this._base = this.el.querySelector('.jui-stick-base');
    this._knob = this.el.querySelector('.jui-stick-knob');
    this._out = this.el.querySelector('.jui-stick-readout');

    const update = (clientX, clientY) => {
      const r = this._base.getBoundingClientRect();
      const dx = clientX - (r.left + r.width / 2);
      const dy = clientY - (r.top + r.height / 2);
      const dist = Math.hypot(dx, dy);
      const clamped = Math.min(this.maxR, dist);
      const ang = Math.atan2(dy, dx);
      const kx = Math.cos(ang) * clamped;
      const ky = Math.sin(ang) * clamped;
      const norm = clamped / this.maxR;
      const mag = norm < this.deadzone ? 0 : (norm - this.deadzone) / (1 - this.deadzone);
      this.vec = { x: Math.cos(ang) * mag, y: Math.sin(ang) * mag };
      this._knob.style.transform = `translate(${kx}px, ${ky}px)`;
      this._out.textContent = `x: ${this.vec.x.toFixed(2)} · y: ${this.vec.y.toFixed(2)}`;
      this.onChange?.(this.vec);
    };

    this._base.addEventListener('pointerdown', (e) => {
      this.pointerId = e.pointerId;
      this._base.setPointerCapture?.(e.pointerId);
      update(e.clientX, e.clientY);
    });
    this._base.addEventListener('pointermove', (e) => {
      if (this.pointerId !== e.pointerId) return;
      update(e.clientX, e.clientY);
    });
    const end = (e) => {
      if (this.pointerId !== e.pointerId) return;
      this.pointerId = null;
      this.vec = { x: 0, y: 0 };
      this._knob.style.transform = 'translate(0px, 0px)';
      this._out.textContent = 'x: 0.00 · y: 0.00';
      this.onChange?.(this.vec);
    };
    this._base.addEventListener('pointerup', end);
    this._base.addEventListener('pointercancel', end);
    return this;
  }
  destroy() { this.el?.remove(); }
}
