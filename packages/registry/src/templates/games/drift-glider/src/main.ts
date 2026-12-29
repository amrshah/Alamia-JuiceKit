import kaplay from 'kaplay';
import { createKaplayJuicePlugin } from '@alamiasoft/juicekit-kaplay';
import { mountArcadeShell, type ShellInputProfile } from '@alamiasoft/juicekit-shell-core';
import config from './config.json';
import stagesData from './stages.json';
import { createStageProgression, type StageDefinition } from './systems/stage-progression.js';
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
  audio: {
    play(
      hook: string,
      opts?: { volume?: number; step?: number; pitchStep?: number; throttle?: boolean }
    ): void;
    resume(): void;
  };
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
  transition(style: string, cb?: () => void): void;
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
  color?: unknown;
  destroy(): void;
  onCollide(tag: string, cb: (other: KObj) => void): void;
  move(vx: number, vy: number): void;
}
interface KApi {
  juice: {
    stepDt(): number;
    score(
      pts: number,
      pos?: { x: number; y: number },
      opts?: { crit?: boolean; hook?: string; pitchStep?: number }
    ): void;
    burst(
      pos: { x: number; y: number },
      opts?: { color?: [number, number, number]; count?: number }
    ): void;
    shake(intensity?: number): void;
    input(): { moveX: number; moveY: number; shootPressed: boolean };
  };
  add(comps: unknown[]): KObj;
  rect(w: number, h: number, opts?: { radius?: number }): unknown;
  circle(r: number): unknown;
  pos(x: number, y: number): unknown;
  anchor(a: string): unknown;
  color(r: number, g: number, b: number): unknown;
  opacity(v: number): unknown;
  rgb(r: number, g: number, b: number): unknown;
  z(layer: number): unknown;
  area(): unknown;
  onUpdate(cb: () => void): void;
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

const progression = createStageProgression(stagesData as StageDefinition[], { bus: Juice.bus });
const curve = createDifficultyCurve({ mode: 'logarithmic', stepSize: 20 });
const powerups = createPowerupManager(
  [
    {
      id: 'solar-burst',
      label: 'Solar Burst',
      durationSec: 3,
      scoreMultiplier: 2,
      audioHook: 'super',
    },
  ],
  { audio: Juice.audio, bus: Juice.bus }
);

const gec = JuiceUI.createExperienceContract({
  gameId: 'drift-glider',
  title: 'Drift Glider',
  profile: 'arcade-meta',
  orientation: 'portrait',
  totalLevels: stagesData.length,
});
const { flow } = JuiceUI.createExperience(gec, {
  bus: Juice.bus,
  audio: Juice.audio,
  music: { style: 'adventure' },
});
gWin.__JUICEKIT_WEBMCP__ = flow.createWebMcpAdapter();

const WIDTH = 480;
const HEIGHT = 720;

let running = false;
let lives = config.lives;
let score = 0;
let elapsed = 0;
let spawnTimer = 0.6;
let solar = 0;
let chain = 0;
let targetX = WIDTH * 0.5;
let targetY = HEIGHT - 150;

const shell = mountArcadeShell({
  title: 'Drift Glider',
  subtitle: 'Ride sunbeams to charge Solar Burst · Gather pollen & dodge thorns',
  inputProfile: config.inputProfile as ShellInputProfile,
  audio: Juice.audio,
  onPlay: (levelId) => {
    Juice.audio.resume();
    running = true;
    lives = config.lives;
    score = 0;
    elapsed = 0;
    spawnTimer = 0.5;
    solar = 0;
    chain = 0;
    targetX = WIDTH * 0.5;
    targetY = HEIGHT - 150;
    glider.pos.x = targetX;
    glider.pos.y = targetY;
    for (const tag of ['pollen', 'thorn']) {
      for (const o of k.get(tag)) o.destroy();
    }
    powerups.clear();
    Juice.hud.score.reset();
    Juice.hud.hp.set(lives, config.lives);
    if (progression.isUnlocked(levelId)) progression.selectStage(levelId);
    flow.startLevel(progression.getCurrentStage().id);
    shell.hideOverlays();
  },
});

const canvas = document.getElementById('game') as HTMLCanvasElement;
const dpr = Math.min(window.devicePixelRatio || 1, 2);
canvas.dataset.dpr = String(dpr);

canvas.addEventListener('pointermove', (e) => {
  if (!running) return;
  const r = canvas.getBoundingClientRect();
  targetX = ((e.clientX - r.left) / Math.max(1, r.width)) * WIDTH;
  targetY = ((e.clientY - r.top) / Math.max(1, r.height)) * HEIGHT;
});
canvas.addEventListener('pointerdown', (e) => {
  Juice.audio.resume();
  const r = canvas.getBoundingClientRect();
  targetX = ((e.clientX - r.left) / Math.max(1, r.width)) * WIDTH;
  targetY = ((e.clientY - r.top) / Math.max(1, r.height)) * HEIGHT;
  if (running && solar >= 100) {
    solar = 0;
    powerups.activate('solar-burst');
    Juice.fx.flash('#fef08a', 120);
  }
});

const k = kaplay({
  canvas,
  global: false,
  width: WIDTH,
  height: HEIGHT,
  letterbox: true,
  pixelDensity: dpr,
  background: [15, 32, 39],
  plugins: [createKaplayJuicePlugin({ juice: Juice, flow, width: WIDTH, height: HEIGHT })],
}) as unknown as KApi;

const bgObj = k.add([k.rect(WIDTH, HEIGHT), k.pos(0, 0), k.color(15, 32, 39), k.z(-100)]);
const sunbeam = k.add([
  k.rect(110, HEIGHT),
  k.pos(WIDTH * 0.38, 0),
  k.color(250, 204, 21),
  k.opacity(0.22),
  k.z(-20),
]);
const glider = k.add([
  k.circle(18),
  k.pos(targetX, targetY),
  k.anchor('center'),
  k.color(125, 211, 252),
  k.area(),
  k.z(5),
  'glider',
]);

const syncPalette = (pal?: JuicePalette): void => {
  if (!pal) return;
  document.body.style.background = pal.bg;
  bgObj.color = k.rgb(...hexRgb(pal.bg, [15, 32, 39]));
  glider.color = k.rgb(...hexRgb(pal.primary, [125, 211, 252]));
};
syncPalette(Juice.theme?.getPalette());
Juice.theme?.onChange(syncPalette);

glider.onCollide('pollen', (p) => {
  p.destroy();
  chain++;
  solar = Math.min(100, solar + 14);
  const pts = Math.round(config.pollenValue * powerups.getScoreMultiplier());
  score += pts;
  k.juice.score(pts, p.pos, { hook: 'coin', pitchStep: Math.min(chain, 12) });
  if (score >= progression.getCurrentStage().targetScore) {
    const res = progression.completeStage(score);
    flow.completeLevel({ won: true, score, stars: res.stars });
    Juice.transition('iris', () => {
      running = false;
      shell.showHome();
    });
  }
});

glider.onCollide('thorn', (t) => {
  t.destroy();
  if (powerups.isActive('solar-burst')) {
    k.juice.burst(t.pos, { color: [250, 204, 21], count: 10 });
    return;
  }
  lives = Math.max(0, lives - 1);
  chain = 0;
  Juice.hud.hp.set(lives, config.lives);
  Juice.audio.play('hit');
  Juice.fx.flash('#f43f5e', 130);
  k.juice.shake(7);
  if (lives <= 0) {
    flow.completeLevel({ won: false, score, stars: 0 });
    running = false;
    shell.showHome();
  }
});

k.onUpdate(() => {
  if (!running) return;
  const dt = k.juice.stepDt();
  if (dt === 0) return;

  elapsed += dt;
  powerups.update(dt);
  const diff = curve.sample(elapsed);
  const inp = k.juice.input();
  if (inp.moveX !== 0 || inp.moveY !== 0) {
    targetX += inp.moveX * config.glideSpeed * dt;
    targetY += inp.moveY * config.glideSpeed * dt;
  }
  if (inp.shootPressed && solar >= 100) {
    solar = 0;
    powerups.activate('solar-burst');
  }

  // Wind drift + sunbeam sway
  sunbeam.pos.x = WIDTH * 0.5 + Math.sin(elapsed * 0.65) * 140 - 55;
  if (glider.pos.x >= sunbeam.pos.x && glider.pos.x <= sunbeam.pos.x + 110) {
    solar = Math.min(100, solar + 24 * dt);
  }
  const wind = Math.sin(elapsed * 0.9) * config.windForce;
  targetX = Math.max(24, Math.min(WIDTH - 24, targetX + wind * dt * 0.35));
  targetY = Math.max(90, Math.min(HEIGHT - 40, targetY));

  glider.pos.x += (targetX - glider.pos.x) * Math.min(1, dt * 8);
  glider.pos.y += (targetY - glider.pos.y) * Math.min(1, dt * 8);

  spawnTimer -= dt;
  if (spawnTimer <= 0) {
    spawnTimer = diff.spawnIntervalSec * 0.9;
    const x = 40 + Math.random() * (WIDTH - 80);
    if (Math.random() < 0.62) {
      k.add([
        k.circle(11),
        k.pos(x, -20),
        k.anchor('center'),
        k.color(250, 204, 21),
        k.area(),
        'pollen',
      ]);
    } else {
      k.add([
        k.rect(28, 28, { radius: 8 }),
        k.pos(x, -20),
        k.anchor('center'),
        k.color(244, 63, 94),
        k.area(),
        'thorn',
      ]);
    }
  }

  const fall = 180 * diff.speedMultiplier;
  for (const tag of ['pollen', 'thorn']) {
    for (const o of k.get(tag)) {
      o.move(0, fall);
      if (o.pos.y > HEIGHT + 40) o.destroy();
    }
  }
});

shell.showSplash();
flow.finishLaunch();
