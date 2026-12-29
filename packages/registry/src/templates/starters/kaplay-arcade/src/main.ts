import kaplay from 'kaplay';
import { createKaplayJuicePlugin } from '@alamiasoft/juicekit-kaplay';
import { mountArcadeShell, type ShellInputProfile } from '@alamiasoft/juicekit-shell-core';
import config from './config.json';
import stagesData from './stages.json';
import { createStageProgression, type StageDefinition } from './systems/stage-progression.js';

interface JuicePalette {
  primary: string;
  secondary: string;
  accent: string;
  bg: string;
  panel: string;
  text: string;
}

interface JuiceRuntime {
  bus: unknown;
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
    contract: unknown,
    opts: Record<string, unknown>
  ): {
    flow: {
      finishLaunch(): void;
      startLevel(id: number): void;
      completeLevel(res: { won: boolean; score: number; stars?: number }): void;
      createWebMcpAdapter(): unknown;
    };
  };
}

interface KaplayGameObj {
  pos: { x: number; y: number };
  move(vx: number, vy: number): void;
  jump(force: number): void;
  isGrounded(): boolean;
  destroy(): void;
}

interface KaplayApi {
  juice: {
    stepDt(): number;
    input(): { moveX: number; jumpPressed: boolean };
    score(pts: number, pos?: { x: number; y: number }): void;
    burst(
      pos: { x: number; y: number },
      opts?: { color?: [number, number, number]; count?: number }
    ): void;
  };
  setGravity(g: number): void;
  add(comps: unknown[]): KaplayGameObj;
  rect(w: number, h: number, opts?: { radius?: number }): unknown;
  pos(x: number, y: number): unknown;
  color(r: number, g: number, b: number): unknown;
  rgb(r: number, g: number, b: number): unknown;
  area(): unknown;
  body(opts?: { isStatic?: boolean }): unknown;
  z(layer: number): unknown;
  onUpdate(cb: () => void): void;
  onClick(cb: () => void): void;
  mousePos(): { x: number; y: number };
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

function hexRgb(hex: string, fb: [number, number, number]): [number, number, number] {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!m?.[1]) return fb;
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

const hudSlot = document.getElementById('jk-hud-slot');
JuiceUI.wire(Juice, hudSlot, { docked: true });

const progression = createStageProgression(stagesData as StageDefinition[], {
  bus: Juice.bus as { emit(event: string, payload?: unknown): void },
});

const gec = JuiceUI.createExperienceContract({
  gameId: 'kaplay-arcade',
  title: 'KAPLAY Arcade Starter',
  profile: 'arcade-meta',
  totalLevels: stagesData.length,
});
const { flow } = JuiceUI.createExperience(gec, {
  bus: Juice.bus,
  audio: Juice.audio,
  music: { style: 'arcade' },
});
gWin.__JUICEKIT_WEBMCP__ = flow.createWebMcpAdapter();

let active = false;
let stageScore = 0;

const shell = mountArcadeShell({
  title: 'KAPLAY Arcade Starter',
  subtitle: 'Tap to collect energy cores and clear stages',
  inputProfile: config.inputProfile as ShellInputProfile,
  audio: Juice.audio,
  onPlay: (levelId) => {
    Juice.audio.resume();
    active = true;
    stageScore = 0;
    Juice.hud.score.reset();
    Juice.hud.hp.set(100, 100);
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
  width: 480,
  height: 720,
  letterbox: true,
  pixelDensity: dpr,
  background: [9, 20, 40],
  plugins: [createKaplayJuicePlugin({ juice: Juice, flow, width: 480, height: 720 })],
}) as unknown as KaplayApi;

k.setGravity(config.gravity);
const bgObj = k.add([k.rect(480, 720), k.pos(0, 0), k.color(9, 20, 40), k.z(-100)]) as unknown as {
  color: unknown;
};
const groundObj = k.add([
  k.rect(480, 48),
  k.pos(0, 672),
  k.color(30, 58, 138),
  k.area(),
  k.body({ isStatic: true }),
]) as unknown as { color: unknown };
const player = k.add([
  k.rect(36, 36, { radius: 8 }),
  k.pos(222, 610),
  k.color(251, 191, 36),
  k.area(),
  k.body(),
]);

const syncPalette = (pal?: JuicePalette): void => {
  if (!pal) return;
  document.body.style.background = pal.bg;
  bgObj.color = k.rgb(...hexRgb(pal.bg, [9, 20, 40]));
  groundObj.color = k.rgb(...hexRgb(pal.secondary, [30, 58, 138]));
  (player as unknown as { color: unknown }).color = k.rgb(...hexRgb(pal.primary, [251, 191, 36]));
};
syncPalette(Juice.theme?.getPalette());
Juice.theme?.onChange(syncPalette);

k.onClick(() => {
  if (!active) return;
  Juice.audio.resume();
  const pt = k.mousePos();
  k.juice.score(25, pt);
  k.juice.burst(pt, { color: [56, 189, 248], count: 8 });
  stageScore += 25;
  const target = progression.getCurrentStage().targetScore;
  if (stageScore >= target) {
    const res = progression.completeStage(stageScore);
    flow.completeLevel({ won: true, score: stageScore, stars: res.stars });
    Juice.transition('iris', () => {
      active = false;
      shell.showHome();
    });
  }
});

k.onUpdate(() => {
  if (!active) return;
  const dt = k.juice.stepDt();
  if (dt === 0) return;
  const inp = k.juice.input();
  player.move(inp.moveX * config.moveSpeed, 0);
  if (inp.jumpPressed && player.isGrounded()) {
    player.jump(config.jumpForce);
    k.juice.burst(player.pos, { color: [186, 230, 253], count: 6 });
  }
});

shell.showSplash();
flow.finishLaunch();
