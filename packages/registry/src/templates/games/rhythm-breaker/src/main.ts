import kaplay from 'kaplay';
import { createKaplayJuicePlugin } from '@alamiasoft/juicekit-kaplay';
import { mountArcadeShell, type ShellInputProfile } from '@alamiasoft/juicekit-shell-core';
import config from './config.json';
import stagesData from './stages.json';
import { createStageProgression, type StageDefinition } from './systems/stage-progression.js';
import { createWaveDirector } from './systems/wave-director.js';
import { createDifficultyCurve } from './systems/difficulty-curve.js';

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
  scale?: { x: number; y: number };
  color?: unknown;
  destroy(): void;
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
  };
  add(comps: unknown[]): KObj;
  rect(w: number, h: number, opts?: { radius?: number }): unknown;
  pos(x: number, y: number): unknown;
  anchor(a: string): unknown;
  color(r: number, g: number, b: number): unknown;
  rgb(r: number, g: number, b: number): unknown;
  z(layer: number): unknown;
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
const curve = createDifficultyCurve({ mode: 'logarithmic', stepSize: 25 });
const waves = createWaveDirector([
  { id: 1, entries: [{ kind: 'row', count: 4, intervalSec: 1.5 }] },
  {
    id: 2,
    isBossWave: true,
    entries: [{ kind: 'boss-row', count: 1, intervalSec: 2, boss: true }],
  },
]);

const gec = JuiceUI.createExperienceContract({
  gameId: 'rhythm-breaker',
  title: 'Rhythm Breaker',
  profile: 'arcade-meta',
  orientation: 'portrait',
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
const COLS = 5;
const BLOCK_W = 76;
const BLOCK_H = 44;
const BLOCK_GAP = 10;
const START_X = (WIDTH - (COLS * BLOCK_W + (COLS - 1) * BLOCK_GAP)) * 0.5 + BLOCK_W * 0.5;
const COLORS: Array<[number, number, number]> = [
  [56, 189, 248],
  [244, 63, 94],
  [250, 204, 21],
  [168, 85, 247],
];

let running = false;
let lives = config.lives;
let score = 0;
let elapsed = 0;
let beatTimer = 0;
let combo = 0;
let activeBlocks: Array<{ obj: KObj; col: number; colorIdx: number }> = [];

const shell = mountArcadeShell({
  title: 'Rhythm Breaker',
  subtitle: 'Tap blocks on the beat pulse for combo bonus & clear boss rows',
  inputProfile: config.inputProfile as ShellInputProfile,
  audio: Juice.audio,
  onPlay: (levelId) => {
    Juice.audio.resume();
    running = true;
    lives = config.lives;
    score = 0;
    elapsed = 0;
    beatTimer = 0;
    combo = 0;
    waves.reset();
    waves.start();
    for (const o of activeBlocks) o.obj.destroy();
    activeBlocks = [];
    spawnRow(false);
    spawnRow(false);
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

const k = kaplay({
  canvas,
  global: false,
  width: WIDTH,
  height: HEIGHT,
  letterbox: true,
  pixelDensity: dpr,
  background: [20, 15, 36],
  plugins: [createKaplayJuicePlugin({ juice: Juice, flow, width: WIDTH, height: HEIGHT })],
}) as unknown as KApi;

const bgObj = k.add([k.rect(WIDTH, HEIGHT), k.pos(0, 0), k.color(20, 15, 36), k.z(-100)]);
const beatBar = k.add([
  k.rect(WIDTH - 48, 18, { radius: 9 }),
  k.pos(WIDTH * 0.5, HEIGHT - 76),
  k.anchor('center'),
  k.color(56, 189, 248),
  k.z(8),
]);

const spawnRow = (isBoss: boolean): void => {
  for (const b of activeBlocks) b.obj.pos.y += 58;
  for (let c = 0; c < COLS; c++) {
    const colorIdx = isBoss ? 1 : Math.floor(Math.random() * COLORS.length);
    const rgb = COLORS[colorIdx]!;
    const obj = k.add([
      k.rect(BLOCK_W, BLOCK_H, { radius: 8 }),
      k.pos(START_X + c * (BLOCK_W + BLOCK_GAP), 120),
      k.anchor('center'),
      k.color(rgb[0], rgb[1], rgb[2]),
      k.z(4),
      'block',
    ]);
    activeBlocks.push({ obj, col: c, colorIdx });
  }
};

const sweepBlockAt = (wx: number, wy: number): void => {
  const beatSec = 60 / config.bpm;
  const phase = (beatTimer % beatSec) / beatSec;
  const onBeat = phase < 0.25 || phase > 0.75;
  const idx = activeBlocks.findIndex(
    (b) => Math.abs(b.obj.pos.x - wx) < BLOCK_W * 0.6 && Math.abs(b.obj.pos.y - wy) < BLOCK_H * 0.7
  );
  if (idx === -1) return;
  const hit = activeBlocks.splice(idx, 1)[0]!;
  combo = onBeat ? combo + 1 : 1;
  const pts = Math.round(config.blockValue * (onBeat ? 1.5 : 1) * (1 + Math.min(combo, 8) * 0.1));
  score += pts;
  k.juice.score(pts, hit.obj.pos, {
    crit: onBeat,
    hook: 'coin',
    pitchStep: Math.min(combo, 12),
  });
  k.juice.burst(hit.obj.pos, { color: COLORS[hit.colorIdx], count: onBeat ? 12 : 6 });
  hit.obj.destroy();
  waves.notifyDefeated(1);

  if (score >= progression.getCurrentStage().targetScore) {
    const res = progression.completeStage(score);
    flow.completeLevel({ won: true, score, stars: res.stars });
    Juice.transition('iris', () => {
      running = false;
      shell.showHome();
    });
  }
};

canvas.addEventListener('pointerdown', (e) => {
  Juice.audio.resume();
  if (!running) return;
  const r = canvas.getBoundingClientRect();
  const wx = ((e.clientX - r.left) / Math.max(1, r.width)) * WIDTH;
  const wy = ((e.clientY - r.top) / Math.max(1, r.height)) * HEIGHT;
  sweepBlockAt(wx, wy);
});

const syncPalette = (pal?: JuicePalette): void => {
  if (!pal) return;
  document.body.style.background = pal.bg;
  bgObj.color = k.rgb(...hexRgb(pal.bg, [20, 15, 36]));
  beatBar.color = k.rgb(...hexRgb(pal.primary, [56, 189, 248]));
};
syncPalette(Juice.theme?.getPalette());
Juice.theme?.onChange(syncPalette);

k.onUpdate(() => {
  if (!running) return;
  const dt = k.juice.stepDt();
  if (dt === 0) return;

  elapsed += dt;
  beatTimer += dt;
  const beatSec = 60 / config.bpm;
  const prevBeat = Math.floor((beatTimer - dt) / beatSec);
  const curBeat = Math.floor(beatTimer / beatSec);
  const pulse = Math.abs(Math.sin((beatTimer / beatSec) * Math.PI));
  beatBar.color = pulse > 0.7 ? k.rgb(250, 204, 21) : k.rgb(56, 189, 248);

  if (curBeat > prevBeat && curBeat % 4 === 0) {
    const diff = curve.sample(elapsed);
    const spawned = waves.update(diff.speedMultiplier);
    spawnRow(spawned.some((s) => s.boss));
  }

  for (const b of [...activeBlocks]) {
    if (b.obj.pos.y > HEIGHT - 120) {
      b.obj.destroy();
      activeBlocks = activeBlocks.filter((x) => x !== b);
      lives = Math.max(0, lives - 1);
      combo = 0;
      Juice.hud.hp.set(lives, config.lives);
      Juice.audio.play('hit');
      k.juice.shake(7);
      if (lives <= 0) {
        flow.completeLevel({ won: false, score, stars: 0 });
        running = false;
        shell.showHome();
        break;
      }
    }
  }
});

shell.showSplash();
flow.finishLaunch();
