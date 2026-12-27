export class AudioSynth {
  constructor(pack = 'arcade') {
    this.pack = pack;
    this.pitchOffset = 0;
    this.muted = false;
    this.ctx = null;
  }
  _ensure() {
    if (!this.ctx && typeof AudioContext !== 'undefined') this.ctx = new AudioContext();
    if (this.ctx && (this.ctx.state === 'suspended' || this.ctx.state === 'interrupted')) {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }
  play(hook = 'click') {
    if (this.muted) return;
    const c = this._ensure();
    if (!c) return;
    const map = { click: [520, 180, 0.055], hover: [860, 1120, 0.03], error: [150, 95, 0.18], coin: [988, 1568, 0.14], victory: [523, 1046, 0.25], defeat: [392, 261, 0.25] };
    const [f1, f2, dur] = map[hook] || map.click;
    const shift = Math.pow(2, this.pitchOffset / 12);
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = this.pack === 'arcade' ? 'square' : this.pack === 'casual' ? 'sine' : this.pack === 'scifi' ? 'sawtooth' : 'triangle';
    const now = c.currentTime;
    osc.frequency.setValueAtTime(f1 * shift, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, f2 * shift), now + dur);
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.0008, now + dur);
    osc.connect(g);
    g.connect(c.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }
}
