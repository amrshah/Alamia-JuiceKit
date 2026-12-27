export class SafeAreaShell {
  mount(container) {
    this.el = document.createElement('div');
    this.el.className = 'jui-safe-sim jui-panel jui-interactive';
    this.el.innerHTML = `<div class="jui-safe-screen"><div class="jui-notch"></div><span>Safe-Area HUD Content</span></div><div class="jui-safe-btns"><button type="button" data-p="iphone">iPhone Notch</button><button type="button" data-p="android">Android Cutout</button><button type="button" data-p="desktop">Desktop</button></div>`;
    const scr = this.el.querySelector('.jui-safe-screen');
    this.el.querySelectorAll('[data-p]').forEach((b) =>
      b.addEventListener('click', () => { scr.dataset.preset = b.dataset.p; })
    );
    container.appendChild(this.el);
    return this;
  }
  destroy() { this.el?.remove(); }
}
