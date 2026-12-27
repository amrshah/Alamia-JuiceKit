export class VictoryModal {
  constructor(opts = {}) {
    this.audio = opts.audio;
  }
  mount(container) {
    this.el = document.createElement('div');
    this.el.className = 'jui-victory-preview jui-panel jui-interactive';
    this.el.innerHTML = `<div class="jui-v-stars"><span>★</span><span>★</span><span>☆</span></div><strong>Stage Clear!</strong><button type="button" class="jui-btn jui-v-btn">Trigger 3-Star Reveal</button>`;
    this.el.querySelector('.jui-v-btn').addEventListener('click', () => this.open({ stars: 3, score: 12450 }));
    container.appendChild(this.el);
    return this;
  }
  open({ stars = 3, score = 12450, onReplay } = {}) {
    const ov = document.createElement('div');
    ov.className = 'jui-modal-backdrop jui-interactive';
    ov.innerHTML = `
      <div class="jui-modal-card jui-panel">
        <span class="jui-new-best">NEW BEST</span>
        <h2>VICTORY!</h2>
        <div class="jui-v-stars-big">${[0, 1, 2].map((i) => `<span class="jui-star" data-i="${i}">${i < stars ? '★' : '☆'}</span>`).join('')}</div>
        <div class="jui-v-score">${score.toLocaleString()}</div>
        <button type="button" class="jui-btn jui-focusable">Replay</button>
      </div>`;
    (document.getElementById('juice-overlay') || document.body).appendChild(ov);
    this.audio?.play?.('victory');
    ov.querySelectorAll('.jui-star').forEach((s, i) => {
      if (i < stars) setTimeout(() => { s.classList.add('jui-star-pop'); this.audio?.play?.('star', { index: i }); }, 220 + i * 220);
    });
    ov.querySelector('button').addEventListener('click', () => {
      this.audio?.play?.('click');
      ov.remove();
      onReplay?.();
    });
    return ov;
  }
  destroy() { this.el?.remove(); }
}
