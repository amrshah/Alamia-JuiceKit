export class SettingsDrawer {
  constructor(opts = {}) {
    this.audio = opts.audio;
    this.music = opts.music;
    this.musicVolume = opts.musicVolume ?? 1;
    this.sfxVolume = opts.sfxVolume ?? 0.35;
    this.onChange = opts.onChange;
  }
  mount(container) {
    this.el = document.createElement('div');
    this.el.className = 'jui-settings jui-panel jui-interactive';
    const mVal = Math.round(this.musicVolume * 100);
    const sVal = Math.round(this.sfxVolume * 100);
    this.el.innerHTML = `
      <label class="jui-set-row"><span>Music Volume</span><input type="range" min="0" max="100" value="${mVal}" class="jui-music-rng" /></label>
      <label class="jui-set-row"><span>SFX Volume</span><input type="range" min="0" max="100" value="${sVal}" class="jui-sfx-rng" /></label>
      <label class="jui-set-row"><span>Haptics</span><input type="checkbox" checked class="jui-hap" /></label>
      <label class="jui-set-row"><span>Reduced Motion</span><input type="checkbox" class="jui-rm" /></label>`;
    this.el.querySelector('.jui-music-rng').addEventListener('input', (e) => {
      const v = Number(e.target.value) / 100;
      this.music?.setVolume?.(v);
      this.audio?.setVolume?.('music', v);
      this.onChange?.({ musicVolume: v });
    });
    this.el.querySelector('.jui-sfx-rng').addEventListener('input', (e) => {
      const v = Number(e.target.value) / 100;
      this.audio?.setVolume?.('sfx', v);
      this.audio?.play?.('hover');
      this.onChange?.({ sfxVolume: v });
    });
    this.el.querySelector('.jui-rm').addEventListener('change', (e) => {
      const ov = document.getElementById('juice-overlay');
      if (ov) ov.style.setProperty('--j-juice', e.target.checked ? '0' : '1');
      this.audio?.play?.('click');
      this.onChange?.({ reducedMotion: e.target.checked });
    });
    container.appendChild(this.el);
    return this;
  }
  destroy() { this.el?.remove(); }
}
