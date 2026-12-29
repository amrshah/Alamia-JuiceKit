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
      reset(): void;
    };
    hp: { set(cur: number, max?: number): void };
  };
  fx: { flyCoins(x: number, y: number, count?: number): void };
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
let livePalette: JuicePalette = Juice.theme?.getPalette() ?? {
  primary: '#f97316',
  secondary: '#1e1b4b',
  accent: '#fde047',
  bg: '#090d16',
  panel: '#0f172a',
  text: '#f8fafc',
};
document.body.style.background = livePalette.bg;
Juice.theme?.onChange((pal) => {
  livePalette = pal;
  document.body.style.background = pal.bg;
});
JuiceUI.wire(Juice, document.getElementById('jk-hud-slot'), { docked: true });

const progression = createStageProgression(stagesData as StageDefinition[], {
  bus: Juice.bus as { emit(event: string, payload?: unknown): void },
});
const gec = JuiceUI.createExperienceContract({
  gameId: 'vanilla-canvas',
  title: 'Vanilla Canvas 2D Starter',
  profile: 'arcade-meta',
  totalLevels: stagesData.length,
});
const { flow } = JuiceUI.createExperience(gec, {
  bus: Juice.bus,
  audio: Juice.audio,
  music: { style: 'cozy' },
});
gWin.__JUICEKIT_WEBMCP__ = flow.createWebMcpAdapter();

const canvas = document.getElementById('game') as HTMLCanvasElement;
const ctx = canvas.getContext('2d')!;
let w = 1;
let h = 1;
let px = 0.5;
let py = 0.65;
let active = false;
let stageScore = 0;
let last = performance.now();

function resize(): void {
  const rect = canvas.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  w = Math.max(1, rect.width);
  h = Math.max(1, rect.height);
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();

const shell = mountArcadeShell({
  title: 'Vanilla Canvas 2D Starter',
  subtitle: 'HiDPI Canvas 2D loop with zero external engine dependencies',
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

canvas.addEventListener('pointermove', (e) => {
  const rect = canvas.getBoundingClientRect();
  px = Math.max(0.08, Math.min(0.92, (e.clientX - rect.left) / Math.max(1, rect.width)));
  py = Math.max(0.12, Math.min(0.88, (e.clientY - rect.top) / Math.max(1, rect.height)));
});

canvas.addEventListener('pointerdown', (e) => {
  if (!active) return;
  Juice.audio.resume();
  const pts = config.pointsPerTap;
  stageScore += pts;
  Juice.hud.score.add(pts, { x: e.clientX, y: e.clientY });
  Juice.fx.flyCoins(e.clientX, e.clientY, 2);
  Juice.audio.play('coin');
  if (stageScore >= progression.getCurrentStage().targetScore) {
    const res = progression.completeStage(stageScore);
    flow.completeLevel({ won: true, score: stageScore, stars: res.stars });
    Juice.transition('iris', () => {
      active = false;
      shell.showHome();
    });
  }
});

function frame(now: number): void {
  const dt = Math.min((now - last) / 1000, 0.05);
  last = now;
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, livePalette.secondary);
  grad.addColorStop(1, livePalette.bg);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  const r = config.playerRadius;
  const cx = px * w;
  const cy = py * h + Math.sin(now * 0.004 + dt) * 6;
  const glow = ctx.createRadialGradient(cx, cy, r * 0.2, cx, cy, r * 1.4);
  glow.addColorStop(0, livePalette.accent);
  glow.addColorStop(0.6, livePalette.primary);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 1.4, 0, Math.PI * 2);
  ctx.fill();

  requestAnimationFrame(frame);
}

shell.showSplash();
flow.finishLaunch();
requestAnimationFrame(frame);
