import kaplay from 'kaplay';
import { createKaplayJuicePlugin } from '@alamiasoft/juicekit-kaplay';
import { mountArcadeShell, type ShellInputProfile } from '@alamiasoft/juicekit-shell-core';
import config from './config.json';
import wavesData from './stages.json';
import { createWaveDirector, type WaveDefinition } from './systems/wave-director.js';
import { createDifficultyCurve } from './systems/difficulty-curve.js';
import { createPowerupManager } from './systems/collectibles-powerups.js';

interface JuicePalette {
  primary: string;
  secondary: string;
  accent: string;
  bg: string;
  panel: string;
  text: string;
}
interface JuiceRuntime {
  bus: { emit(ev: string, data?: unknown): void };
  audio: { play(hook: string): void; resume(): void };
  init(opts: Record<string, unknown>): void;
  theme?: {
    update(s: Record<string, unknown>): void;
    getPalette(): JuicePalette;
    onChange(cb: (p: JuicePalette) => void): () => void;
  };
  hud: {
    score: {
      add(pts: number, opts?: { x?: number; y?: number; crit?: boolean }): number;
      get(): number;
      reset(): void;
    };
    hp: { set(cur: number, max?: number): void; get(): { current: number; max: number } };
  };
  fx: {
    flyCoins(x: number, y: number, count?: number): void;
    flash(color?: string, ms?: number): void;
    shake(intensity?: number): void;
  };
  emit(ev: string, data?: unknown): void;
  on(ev: string, cb: (data: unknown) => void): () => void;
}
interface JuiceUiRuntime {
  wire(j: JuiceRuntime, slot?: HTMLElement | null, opts?: { docked?: boolean }): void;
  createExperienceContract(opts: Record<string, unknown>): unknown;
  createExperience(
    c: unknown,
    opts: Record<string, unknown>
  ): {
    flow: {
      finishLaunch(): void;
      startLevel(id: number): void;
      completeLevel(r: { won: boolean; score: number; stars?: number }): void;
      createWebMcpAdapter(): unknown;
    };
  };
}
interface KObj {
  pos: { x: number; y: number };
  destroy(): void;
  move(vx: number, vy: number): void;
  onCollide(tag: string, cb: (other: KObj) => void): void;
}
interface KApi {
  juice: {
    stepDt(): number;
    score(pts: number, pos?: { x: number; y: number }): void;
    burst(
      pos: { x: number; y: number },
      opts?: { color?: [number, number, number]; count?: number }
    ): void;
    shake(intensity?: number): void;
  };
  add(comps: unknown[]): KObj;
  rect(w: number, h: number, opts?: { radius?: number }): unknown;
  circle(r: number): unknown;
  pos(x: number, y: number): unknown;
  anchor(a: string): unknown;
  color(r: number, g: number, b: number): unknown;
  rgb(r: number, g: number, b: number): unknown;
  z(layer: number): unknown;
  area(): unknown;
  onUpdate(cb: () => void): void;
  isKeyDown(key: string): boolean;
  get(tag: string): KObj[];
}

const gWin = window as unknown as {
  Juice: JuiceRuntime;
  JuiceUI: JuiceUiRuntime;
  __JUICEKIT_WEBMCP__: unknown;
};
const Juice = gWin.Juice;
const JuiceUI = gWin.JuiceUI;

Juice.init({
  theme: config.theme,
  audioPack: config.audioPack,
  enableWebMcp: true,
  enableGamepad: true,
  autoFx: true,
});
const initThemeState = (config as { themeState?: Record<string, unknown> }).themeState;
if (initThemeState) Juice.theme?.update(initThemeState);
const hexRgb = (hex: string, fb: [number, number, number]): [number, number, number] => {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!m?.[1]) return fb;
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
JuiceUI.wire(Juice, document.getElementById('jk-hud-slot'), { docked: true });

const curve = createDifficultyCurve({ mode: 'linear', stepSize: 20 });
const powerups = createPowerupManager(
  [{ id: 'double', label: '2x Score', durationSec: 6, scoreMultiplier: 2, audioHook: 'super' }],
  { audio: Juice.audio, bus: Juice.bus }
);

let running = false;
let targetX = 240;
let score = 0;
let streak = 0;
let lives = config.lives;
let elapsed = 0;

const gec = JuiceUI.createExperienceContract({
  gameId: 'catcher',
  title: 'Arcade Catcher',
  profile: 'arcade-meta',
  totalLevels: wavesData.length,
});
const { flow } = JuiceUI.createExperience(gec, {
  bus: Juice.bus,
  audio: Juice.audio,
  music: { style: 'cozy' },
});
gWin.__JUICEKIT_WEBMCP__ = flow.createWebMcpAdapter();

const shell = mountArcadeShell({
  title: 'Arcade Catcher',
  subtitle: 'Drag to catch gems and dodge hazards',
  inputProfile: config.inputProfile as ShellInputProfile,
  audio: Juice.audio,
  onPlay: () => {
    Juice.audio.resume();
    running = true;
    score = 0;
    streak = 0;
    lives = config.lives;
    elapsed = 0;
    powerups.clear();
    director.reset();
    director.start();
    Juice.hud.score.reset();
    Juice.hud.hp.set(lives, config.lives);
    flow.startLevel(1);
    shell.hideOverlays();
  },
});

const director = createWaveDirector(wavesData as WaveDefinition[], {
  onAllClear: () => {
    running = false;
    flow.completeLevel({ won: true, score, stars: lives === config.lives ? 3 : 2 });
    shell.showHome();
  },
});

const canvas = document.getElementById('game') as HTMLCanvasElement;
canvas.addEventListener('pointermove', (e) => {
  const rect = canvas.getBoundingClientRect();
  targetX = Math.max(44, Math.min(436, ((e.clientX - rect.left) / Math.max(1, rect.width)) * 480));
});
canvas.addEventListener('pointerdown', () => Juice.audio.resume());

const dpr = Math.min(window.devicePixelRatio || 1, 2);
canvas.dataset.dpr = String(dpr);

const k = kaplay({
  canvas,
  global: false,
  width: 480,
  height: 720,
  letterbox: true,
  pixelDensity: dpr,
  background: [15, 23, 42],
  plugins: [createKaplayJuicePlugin({ juice: Juice, flow, width: 480, height: 720 })],
}) as unknown as KApi;

const bgObj = k.add([k.rect(480, 720), k.pos(0, 0), k.color(15, 23, 42), k.z(-100)]) as unknown as {
  color: unknown;
};

const basket = k.add([
  k.rect(86, 28, { radius: 10 }),
  k.pos(240, 640),
  k.anchor('center'),
  k.color(251, 191, 36),
  k.area(),
  'basket',
]);

const syncPalette = (pal?: JuicePalette): void => {
  if (!pal) return;
  document.body.style.background = pal.bg;
  bgObj.color = k.rgb(...hexRgb(pal.bg, [15, 23, 42]));
  (basket as unknown as { color: unknown }).color = k.rgb(...hexRgb(pal.primary, [251, 191, 36]));
};
syncPalette(Juice.theme?.getPalette());
Juice.theme?.onChange(syncPalette);

basket.onCollide('gem', (obj) => {
  obj.destroy();
  director.notifyDefeated(1);
  streak += 1;
  const pts = Math.round((config.itemScore + streak * 3) * powerups.getScoreMultiplier());
  score += pts;
  k.juice.score(pts, basket.pos);
  Juice.audio.play('coin');
});

basket.onCollide('golden', (obj) => {
  obj.destroy();
  director.notifyDefeated(1);
  powerups.activate('double');
  const pts = Math.round(config.goldenScore * powerups.getScoreMultiplier());
  score += pts;
  k.juice.score(pts, basket.pos);
  k.juice.burst(basket.pos, { color: [250, 204, 21], count: 12 });
});

basket.onCollide('hazard', (obj) => {
  obj.destroy();
  director.notifyDefeated(1);
  streak = 0;
  lives = Math.max(0, lives - 1);
  Juice.hud.hp.set(lives, config.lives);
  Juice.audio.play('hit');
  Juice.fx.flash('#f43f5e', 140);
  k.juice.shake(7);
  if (lives <= 0) {
    running = false;
    flow.completeLevel({ won: false, score, stars: 0 });
    shell.showHome();
  }
});

k.onUpdate(() => {
  if (!running) return;
  const dt = k.juice.stepDt();
  if (dt === 0) return;

  elapsed += dt;
  powerups.update(dt);
  if (k.isKeyDown('left')) targetX = Math.max(44, targetX - 360 * dt);
  if (k.isKeyDown('right')) targetX = Math.min(436, targetX + 360 * dt);
  basket.pos.x += (targetX - basket.pos.x) * Math.min(1, dt * 15);

  const diff = curve.sample(elapsed);
  for (const ev of director.update(dt)) {
    const x = 44 + Math.random() * 392;
    const color: [number, number, number] =
      ev.kind === 'hazard' ? [244, 63, 94] : ev.kind === 'golden' ? [250, 204, 21] : [56, 189, 248];
    k.add([
      k.circle(ev.kind === 'golden' ? 17 : 14),
      k.pos(x, -20),
      k.anchor('center'),
      k.color(...color),
      k.area(),
      ev.kind,
    ]);
  }

  const fallSpeed = config.baseFallSpeed * diff.speedMultiplier;
  for (const tag of ['gem', 'golden', 'hazard']) {
    for (const obj of k.get(tag)) {
      obj.move(0, fallSpeed);
      if (obj.pos.y > 750) {
        obj.destroy();
        director.notifyDefeated(1);
      }
    }
  }
});

shell.showSplash();
flow.finishLaunch();
