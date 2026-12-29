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
  destroy(): void;
  onCollide(tag: string, cb: (other: KObj) => void): void;
  move(vx: number, vy: number): void;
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
  onKeyPress(key: string, cb: () => void): void;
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
const curve = createDifficultyCurve({ mode: 'logarithmic', stepSize: 18 });
const powerups = createPowerupManager(
  [
    { id: 'shield', label: 'Shield', durationSec: config.shieldDurationSec, audioHook: 'unlock' },
    {
      id: 'magnet',
      label: 'Magnet',
      durationSec: config.magnetDurationSec,
      scoreMultiplier: 2,
      audioHook: 'super',
    },
  ],
  { audio: Juice.audio, bus: Juice.bus }
);

const gec = JuiceUI.createExperienceContract({
  gameId: 'endless-runner',
  title: 'Endless Runner',
  profile: 'arcade-meta',
  totalLevels: stagesData.length,
});
const { flow } = JuiceUI.createExperience(gec, {
  bus: Juice.bus,
  audio: Juice.audio,
  music: { style: 'arcade' },
});
gWin.__JUICEKIT_WEBMCP__ = flow.createWebMcpAdapter();

const WIDTH = 480;
const HEIGHT = 720;
const laneXs = Array.from({ length: config.lanes }, (_, i) =>
  Math.round(((i + 0.5) / config.lanes) * WIDTH)
);

let running = false;
let lane = Math.floor(config.lanes / 2);
let lives = config.lives;
let score = 0;
let elapsed = 0;
let spawnTimer = 0.6;
let swipeStartX = 0;

const shell = mountArcadeShell({
  title: 'Endless Runner',
  subtitle: 'Swipe or press Left/Right to dodge & grab power-ups',
  inputProfile: config.inputProfile as ShellInputProfile,
  audio: Juice.audio,
  onPlay: (levelId) => {
    Juice.audio.resume();
    running = true;
    lane = Math.floor(config.lanes / 2);
    lives = config.lives;
    score = 0;
    elapsed = 0;
    spawnTimer = 0.5;
    powerups.clear();
    Juice.hud.score.reset();
    Juice.hud.hp.set(lives, config.lives);
    if (progression.isUnlocked(levelId)) progression.selectStage(levelId);
    flow.startLevel(progression.getCurrentStage().id);
    shell.hideOverlays();
  },
});

const canvas = document.getElementById('game') as HTMLCanvasElement;
canvas.addEventListener('pointerdown', (e) => {
  Juice.audio.resume();
  swipeStartX = e.clientX;
});
canvas.addEventListener('pointerup', (e) => {
  if (!running) return;
  const dx = e.clientX - swipeStartX;
  if (Math.abs(dx) > 28) {
    lane = Math.max(0, Math.min(config.lanes - 1, lane + (dx > 0 ? 1 : -1)));
  } else {
    lane = Math.max(
      0,
      Math.min(config.lanes - 1, e.clientX < window.innerWidth * 0.5 ? lane - 1 : lane + 1)
    );
  }
});

const dpr = Math.min(window.devicePixelRatio || 1, 2);
canvas.dataset.dpr = String(dpr);

const k = kaplay({
  canvas,
  global: false,
  width: WIDTH,
  height: HEIGHT,
  letterbox: true,
  pixelDensity: dpr,
  background: [8, 13, 30],
  plugins: [createKaplayJuicePlugin({ juice: Juice, flow, width: WIDTH, height: HEIGHT })],
}) as unknown as KApi;

const bgObj = k.add([
  k.rect(WIDTH, HEIGHT),
  k.pos(0, 0),
  k.color(8, 13, 30),
  k.z(-100),
]) as unknown as { color: unknown };

const player = k.add([
  k.rect(48, 56, { radius: 12 }),
  k.pos(laneXs[lane]!, HEIGHT - 120),
  k.anchor('center'),
  k.color(56, 189, 248),
  k.area(),
  'player',
]);

const syncPalette = (pal?: JuicePalette): void => {
  if (!pal) return;
  document.body.style.background = pal.bg;
  bgObj.color = k.rgb(...hexRgb(pal.bg, [8, 13, 30]));
  (player as unknown as { color: unknown }).color = k.rgb(...hexRgb(pal.primary, [56, 189, 248]));
};
syncPalette(Juice.theme?.getPalette());
Juice.theme?.onChange(syncPalette);

k.onKeyPress('left', () => {
  if (running) lane = Math.max(0, lane - 1);
});
k.onKeyPress('right', () => {
  if (running) lane = Math.min(config.lanes - 1, lane + 1);
});

player.onCollide('coin', (c) => {
  c.destroy();
  const pts = Math.round(config.coinValue * powerups.getScoreMultiplier());
  score += pts;
  k.juice.score(pts, player.pos);
  Juice.audio.play('coin');
  if (score >= progression.getCurrentStage().targetScore) {
    const res = progression.completeStage(score);
    flow.completeLevel({ won: true, score, stars: res.stars });
    Juice.transition('iris', () => {
      running = false;
      shell.showHome();
    });
  }
});

player.onCollide('powerup', (p) => {
  p.destroy();
  const kind = Math.random() < 0.5 ? 'shield' : 'magnet';
  powerups.activate(kind);
  k.juice.burst(player.pos, { color: [250, 204, 21], count: 10 });
});

player.onCollide('obstacle', (obs) => {
  obs.destroy();
  if (powerups.isActive('shield')) {
    Juice.audio.play('emp');
    k.juice.burst(player.pos, { color: [56, 189, 248], count: 12 });
    return;
  }
  lives = Math.max(0, lives - 1);
  Juice.hud.hp.set(lives, config.lives);
  Juice.audio.play('hit');
  Juice.fx.flash('#f43f5e', 140);
  k.juice.shake(8);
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
  const scrollSpeed = config.baseScrollSpeed * diff.speedMultiplier;

  player.pos.x += (laneXs[lane]! - player.pos.x) * Math.min(1, dt * 14);

  spawnTimer -= dt;
  if (spawnTimer <= 0) {
    spawnTimer = diff.spawnIntervalSec;
    const laneIdx = Math.floor(Math.random() * config.lanes);
    const x = laneXs[laneIdx]!;
    const roll = Math.random();
    if (roll < 0.14) {
      k.add([
        k.circle(16),
        k.pos(x, -24),
        k.anchor('center'),
        k.color(250, 204, 21),
        k.area(),
        'powerup',
      ]);
    } else if (roll < 0.52) {
      k.add([
        k.circle(13),
        k.pos(x, -24),
        k.anchor('center'),
        k.color(251, 191, 36),
        k.area(),
        'coin',
      ]);
    } else {
      k.add([
        k.rect(52, 34, { radius: 8 }),
        k.pos(x, -24),
        k.anchor('center'),
        k.color(244, 63, 94),
        k.area(),
        'obstacle',
      ]);
    }
  }

  for (const tag of ['coin', 'powerup', 'obstacle']) {
    for (const obj of k.get(tag)) {
      obj.move(0, scrollSpeed);
      if (tag === 'coin' && powerups.isActive('magnet')) {
        obj.pos.x += (player.pos.x - obj.pos.x) * Math.min(1, dt * 8);
      }
      if (obj.pos.y > HEIGHT + 60) obj.destroy();
    }
  }
});

shell.showSplash();
flow.finishLaunch();
