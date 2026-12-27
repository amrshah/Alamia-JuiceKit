export class OrientationLock {
  mount(container) {
    this.el = document.createElement('div');
    this.el.className = 'jui-orient-card jui-panel jui-interactive';
    this.el.innerHTML = `<span class="jui-orient-icon">📱↻</span><div><strong>Rotate Device</strong><div class="jui-orient-sub">Best played in landscape mode</div></div><button type="button" class="jui-btn jui-orient-test">Preview</button>`;
    this.el.querySelector('.jui-orient-test').addEventListener('click', () => this.showOverlay());
    container.appendChild(this.el);
    return this;
  }
  showOverlay() {
    const ov = document.createElement('div');
    ov.className = 'jui-orient-overlay jui-interactive';
    ov.innerHTML = `<div class="jui-orient-icon">📱↻</div><h2>Rotate Device to Landscape</h2><button type="button" class="jui-btn">Dismiss</button>`;
    ov.querySelector('button').addEventListener('click', () => ov.remove());
    (document.getElementById('juice-overlay') || document.body).appendChild(ov);
    return ov;
  }
  destroy() { this.el?.remove(); }
}
