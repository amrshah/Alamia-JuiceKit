export class TouchGesturePad {
  constructor(opts = {}) {
    this.mode = opts.mode || 'platformer';
    this.deadzone = opts.deadzone ?? 14;
    this.maxRadius = opts.maxRadius ?? 54;
    this.swipeThreshold = opts.swipeThreshold ?? 36;
    this.showHints = opts.showHints ?? true;
    this.enabled = opts.enabled ?? true;
    this.unstyled = Boolean(opts.unstyled);
    this.slots = opts.slots || opts.classNames || {};
    this.onMove = opts.onMove;
    this.onJumpStart = opts.onJumpStart;
    this.onJumpEnd = opts.onJumpEnd;
    this.onSwipe = opts.onSwipe;

    this._moveId = null;
    this._moveOriginX = 0;
    this._moveOriginY = 0;
    this._jumpId = null;
    this._jumpOriginX = 0;
    this._jumpOriginY = 0;
    this._jumpActive = false;
    this._swiped = false;
    this._oneSwipeDir = null;
    this._listeners = [];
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

  _hintText() {
    if (this.mode === 'one-finger') return 'Drag ← → · Flick ↑ Jump';
    if (this.mode === 'swipe-4way') return 'Swipe ↑ ↓ ← →';
    return 'Left: Drag ← → · Right: Tap/Hold Jump';
  }

  mount(container) {
    this.el = this._apply(document.createElement('div'), 'root', 'jui-gesture-pad jui-touch');
    this.el.setAttribute('data-mode', this.mode);
    this.el.setAttribute('data-enabled', String(this.enabled));

    this._moveRing = this._apply(document.createElement('div'), 'move-ring', 'jui-gp-ring');
    this._moveRing.setAttribute('data-active', 'false');
    this._moveKnob = this._apply(document.createElement('div'), 'move-knob', 'jui-gp-knob');
    this._moveRing.appendChild(this._moveKnob);

    this._jumpRing = this._apply(document.createElement('div'), 'jump-ring', 'jui-gp-jump-ring');
    this._jumpRing.setAttribute('data-active', 'false');

    this.el.appendChild(this._moveRing);
    this.el.appendChild(this._jumpRing);

    if (this.showHints) {
      this._hint = this._apply(document.createElement('div'), 'hint', 'jui-gp-hint');
      this._hint.textContent = this._hintText();
      this.el.appendChild(this._hint);
    }

    const bind = (type, fn) => {
      this.el.addEventListener(type, fn);
      this._listeners.push([type, fn]);
    };

    const getRect = () =>
      this.el.getBoundingClientRect?.() || { left: 0, top: 0, width: 390, height: 600 };

    const showRing = (ring, x, y, r) => {
      if (!ring?.style) return;
      ring.setAttribute('data-active', 'true');
      ring.style.left = `${x - r.left}px`;
      ring.style.top = `${y - r.top}px`;
    };

    const hideRing = (ring) => {
      if (!ring) return;
      ring.setAttribute('data-active', 'false');
    };

    const resetMove = () => {
      if (this._moveId === null) return;
      this._moveId = null;
      this._swiped = false;
      this._oneSwipeDir = null;
      hideRing(this._moveRing);
      if (this._moveKnob?.style) this._moveKnob.style.transform = 'translate(0px, 0px)';
      this.onMove?.({ x: 0, y: 0 });
      if (this._jumpActive && this.mode === 'one-finger') {
        this._jumpActive = false;
        hideRing(this._jumpRing);
        this.onJumpEnd?.();
      }
    };

    const resetJump = () => {
      if (this._jumpId === null && !this._jumpActive) return;
      this._jumpId = null;
      if (this._jumpActive) {
        this._jumpActive = false;
        hideRing(this._jumpRing);
        this.onJumpEnd?.();
      }
    };

    const emitSwipe = (dir) => {
      this.onSwipe?.(dir);
    };

    bind('pointerdown', (e) => {
      if (!this.enabled) return;
      e.preventDefault?.();
      try {
        this.el.setPointerCapture?.(e.pointerId);
      } catch {
        // Safe in synthetic/emulated touch environments
      }
      const r = getRect();
      const relX = e.clientX - r.left;

      if (this.mode === 'platformer') {
        if (relX < r.width / 2) {
          this._moveId = e.pointerId;
          this._moveOriginX = e.clientX;
          this._moveOriginY = e.clientY;
          showRing(this._moveRing, e.clientX, e.clientY, r);
          this.onMove?.({ x: 0, y: 0 });
        } else {
          this._jumpId = e.pointerId;
          this._jumpOriginX = e.clientX;
          this._jumpOriginY = e.clientY;
          this._jumpActive = true;
          this._swiped = false;
          showRing(this._jumpRing, e.clientX, e.clientY, r);
          this.onJumpStart?.();
        }
      } else {
        this._moveId = e.pointerId;
        this._moveOriginX = e.clientX;
        this._moveOriginY = e.clientY;
        this._swiped = false;
        this._oneSwipeDir = null;
        showRing(this._moveRing, e.clientX, e.clientY, r);
      }
    });

    bind('pointermove', (e) => {
      if (!this.enabled) return;
      const dx = e.clientX - this._moveOriginX;
      const dy = e.clientY - this._moveOriginY;

      if (this.mode === 'platformer') {
        if (this._moveId === e.pointerId) {
          const absX = Math.abs(dx);
          const clampedX = Math.max(-this.maxRadius, Math.min(this.maxRadius, dx));
          if (this._moveKnob?.style) {
            this._moveKnob.style.transform = `translate(${clampedX}px, 0px)`;
          }
          if (absX < this.deadzone) {
            this.onMove?.({ x: 0, y: 0 });
          } else {
            const norm =
              (absX - this.deadzone) / Math.max(1, this.maxRadius - this.deadzone);
            this.onMove?.({ x: Math.sign(dx) * Math.min(1, norm), y: 0 });
          }
        } else if (this._jumpId === e.pointerId && !this._swiped) {
          const jdy = e.clientY - this._jumpOriginY;
          if (jdy <= -this.swipeThreshold) {
            this._swiped = true;
            emitSwipe('up');
          } else if (jdy >= this.swipeThreshold) {
            this._swiped = true;
            emitSwipe('down');
          }
        }
        return;
      }

      if (this._moveId !== e.pointerId) return;

      if (this.mode === 'one-finger') {
        const absX = Math.abs(dx);
        const clampedX = Math.max(-this.maxRadius, Math.min(this.maxRadius, dx));
        const clampedY = Math.max(-this.maxRadius, Math.min(this.maxRadius, dy));
        if (this._moveKnob?.style) {
          this._moveKnob.style.transform = `translate(${clampedX}px, ${clampedY}px)`;
        }
        const nx =
          absX < this.deadzone
            ? 0
            : Math.sign(dx) * Math.min(1, (absX - this.deadzone) / Math.max(1, this.maxRadius - this.deadzone));
        const ny = Math.max(-1, Math.min(1, dy / Math.max(1, this.maxRadius)));
        this.onMove?.({ x: nx, y: ny });

        if (dy <= -this.swipeThreshold && !this._jumpActive) {
          this._jumpActive = true;
          this._oneSwipeDir = 'up';
          this.onJumpStart?.();
          emitSwipe('up');
        } else if (dy >= this.swipeThreshold && this._oneSwipeDir !== 'down') {
          this._oneSwipeDir = 'down';
          if (this._jumpActive) {
            this._jumpActive = false;
            this.onJumpEnd?.();
          }
          emitSwipe('down');
        } else if (dy > -this.deadzone && this._jumpActive) {
          this._jumpActive = false;
          this.onJumpEnd?.();
        }
        return;
      }

      if (this.mode === 'swipe-4way' && !this._swiped) {
        const ax = Math.abs(dx);
        const ay = Math.abs(dy);
        if (Math.max(ax, ay) >= this.swipeThreshold) {
          this._swiped = true;
          if (ax >= ay) emitSwipe(dx > 0 ? 'right' : 'left');
          else emitSwipe(dy > 0 ? 'down' : 'up');
        }
      }
    });

    const onEnd = (e) => {
      if (this._moveId === e.pointerId) resetMove();
      if (this._jumpId === e.pointerId) resetJump();
    };
    bind('pointerup', onEnd);
    bind('pointercancel', onEnd);
    bind('lostpointercapture', onEnd);
    bind('contextmenu', (e) => e.preventDefault?.());

    container.appendChild(this.el);
    return this;
  }

  getMode() {
    return this.mode;
  }

  setMode(mode) {
    if (!['platformer', 'one-finger', 'swipe-4way'].includes(mode)) return this.mode;
    this.mode = mode;
    this._moveId = null;
    this._jumpId = null;
    this._jumpActive = false;
    this._swiped = false;
    this._oneSwipeDir = null;
    this.onMove?.({ x: 0, y: 0 });
    this.el?.setAttribute('data-mode', mode);
    if (this._hint) this._hint.textContent = this._hintText();
    return this.mode;
  }

  setEnabled(enabled) {
    this.enabled = Boolean(enabled);
    this.el?.setAttribute('data-enabled', String(this.enabled));
    if (!this.enabled) {
      this._moveId = null;
      this._jumpId = null;
      this._jumpActive = false;
      this._moveRing?.setAttribute('data-active', 'false');
      this._jumpRing?.setAttribute('data-active', 'false');
      this.onMove?.({ x: 0, y: 0 });
      this.onJumpEnd?.();
    }
    return this.enabled;
  }

  destroy() {
    if (this.el) {
      for (const [type, fn] of this._listeners) {
        this.el.removeEventListener?.(type, fn);
      }
      this._listeners = [];
      this.el.remove();
    }
  }
}
