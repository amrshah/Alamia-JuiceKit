export class SettingsDrawer {
  constructor(opts = {}) {
    this.audio = opts.audio;
    this.music = opts.music;
    this.musicVolume = opts.musicVolume ?? 1;
    this.sfxVolume = opts.sfxVolume ?? 0.85;
    this.reducedMotion = Boolean(opts.reducedMotion);
    this.showTouchControls = opts.showTouchControls;
    this.controlMode = opts.controlMode;
    this.controlModes = opts.controlModes || [
      { id: 'gestures', label: 'Gestures (Split)' },
      { id: 'one-finger', label: '1-Finger Swipe' },
      { id: 'buttons', label: 'Buttons' },
    ];
    this.onChange = opts.onChange;
    this._modal = null;
  }
  mount(container) {
    if (!container) return this.open();
    this.el = document.createElement('div');
    this.el.className = 'jui-settings jui-panel jui-interactive';
    const mVal = Math.round(this.musicVolume * 100);
    const sVal = Math.round(this.sfxVolume * 100);
    const ctrlRow =
      this.controlMode !== undefined
        ? `<label class="jui-set-row"><span>Controls</span><select class="jui-ctrl-sel">${this.controlModes
            .map(
              (m) =>
                `<option value="${m.id}" ${m.id === this.controlMode ? 'selected' : ''}>${m.label}</option>`
            )
            .join('')}</select></label>`
        : '';
    const touchRow =
      this.showTouchControls !== undefined
        ? `<label class="jui-set-row"><span>On-Screen Controls</span><input type="checkbox" ${this.showTouchControls ? 'checked' : ''} class="jui-touch-ctrl" /></label>`
        : '';
    this.el.innerHTML = `
      <label class="jui-set-row"><span>Music Volume</span><input type="range" min="0" max="100" value="${mVal}" class="jui-music-rng" /></label>
      <label class="jui-set-row"><span>SFX Volume</span><input type="range" min="0" max="100" value="${sVal}" class="jui-sfx-rng" /></label>
      ${ctrlRow}
      ${touchRow}
      <label class="jui-set-row"><span>Haptics</span><input type="checkbox" checked class="jui-hap" /></label>
      <label class="jui-set-row"><span>Reduced Motion</span><input type="checkbox" ${this.reducedMotion ? 'checked' : ''} class="jui-rm" /></label>`;
    this.el.querySelector('.jui-music-rng')?.addEventListener('input', (e) => {
      const v = Number(e.target.value) / 100;
      this.musicVolume = v;
      this.music?.setVolume?.(v);
      this.audio?.setVolume?.('music', v);
      this.onChange?.({ musicVolume: v });
    });
    this.el.querySelector('.jui-sfx-rng')?.addEventListener('input', (e) => {
      const v = Number(e.target.value) / 100;
      this.sfxVolume = v;
      this.audio?.setVolume?.('sfx', v);
      this.audio?.play?.('hover');
      this.onChange?.({ sfxVolume: v });
    });
    this.el.querySelector('.jui-ctrl-sel')?.addEventListener('change', (e) => {
      this.controlMode = e.target.value;
      this.audio?.play?.('click');
      this.onChange?.({ controlMode: this.controlMode });
    });
    this.el.querySelector('.jui-touch-ctrl')?.addEventListener('change', (e) => {
      this.showTouchControls = Boolean(e.target.checked);
      this.audio?.play?.('click');
      this.onChange?.({ showTouchControls: this.showTouchControls });
    });
    this.el.querySelector('.jui-rm')?.addEventListener('change', (e) => {
      this.reducedMotion = Boolean(e.target.checked);
      const ov = document.getElementById?.('juice-overlay');
      if (ov) ov.style.setProperty('--j-juice', this.reducedMotion ? '0' : '1');
      this.audio?.play?.('click');
      this.onChange?.({ reducedMotion: this.reducedMotion });
    });
    container.appendChild(this.el);
    return this;
  }
  open({ onClose } = {}) {
    this.close();
    const ov = document.createElement('div');
    ov.className = 'jui-modal-backdrop jui-interactive';
    const card = document.createElement('div');
    card.className = 'jui-modal-card jui-panel jui-settings-modal';
    card.setAttribute('role', 'dialog');
    card.setAttribute('aria-modal', 'true');
    card.setAttribute('aria-label', 'Settings');
    const title = document.createElement('h2');
    title.textContent = 'SETTINGS';
    card.appendChild(title);
    this.mount(card);
    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'jui-btn jui-settings-close';
    closeBtn.setAttribute('data-a', 'close');
    closeBtn.textContent = 'Close';
    const finish = () => {
      this.audio?.play?.('click');
      this.close();
      onClose?.();
    };
    closeBtn.addEventListener('click', finish);
    ov.addEventListener('click', (e) => {
      if (e.target === ov) finish();
    });
    card.appendChild(closeBtn);
    ov.appendChild(card);
    (document.getElementById?.('juice-overlay') || document.body).appendChild(ov);
    this._modal = ov;
    return ov;
  }
  close() {
    this._modal?.remove();
    this._modal = null;
  }
  destroy() {
    this.close();
    this.el?.remove();
  }
}
