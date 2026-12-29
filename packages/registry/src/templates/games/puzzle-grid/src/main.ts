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
  wire(
    j: JuiceRuntime,
    slot?: HTMLElement | null,
    opts?: { docked?: boolean; hpLabel?: string; silentHp?: boolean }
  ): void;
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
interface KApi {
  juice: {
    score(pts: number, pos?: { x: number; y: number }): void;
    burst(
      pos: { x: number; y: number },
      opts?: { color?: [number, number, number]; count?: number }
    ): void;
  };
  onDraw(cb: () => void): void;
  onClick(cb: () => void): void;
  mousePos(): { x: number; y: number };
  drawRect(opts: Record<string, unknown>): void;
  vec2(x: number, y: number): unknown;
  rgb(r: number, g: number, b: number): unknown;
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
let themeBg: [number, number, number] = [20, 22, 37];
let themeSel: [number, number, number] = [255, 255, 255];
const syncPalette = (pal?: JuicePalette): void => {
  if (!pal) return;
  document.body.style.background = pal.bg;
  themeBg = hexRgb(pal.bg, [20, 22, 37]);
  themeSel = hexRgb(pal.accent, [255, 255, 255]);
};
syncPalette(Juice.theme?.getPalette());
Juice.theme?.onChange(syncPalette);
JuiceUI.wire(Juice, document.getElementById('jk-hud-slot'), {
  docked: true,
  hpLabel: 'Moves',
  silentHp: true,
});

const progression = createStageProgression(stagesData as StageDefinition[], { bus: Juice.bus });
const gec = JuiceUI.createExperienceContract({
  gameId: 'puzzle-grid',
  title: 'Match-3 Puzzle Grid',
  profile: 'daily-puzzle',
  totalLevels: stagesData.length,
});
const { flow } = JuiceUI.createExperience(gec, {
  bus: Juice.bus,
  audio: Juice.audio,
  music: { style: 'zen' },
});
gWin.__JUICEKIT_WEBMCP__ = flow.createWebMcpAdapter();

const PALETTE: [number, number, number][] = [
  [244, 63, 94],
  [251, 191, 36],
  [52, 211, 153],
  [56, 189, 248],
  [167, 139, 250],
  [251, 146, 60],
];

const ROWS = config.rows;
const COLS = config.cols;
const CELL = 64;
const OX = Math.round((480 - COLS * CELL) / 2);
const OY = 160;

let board: number[][] = [];
let selected: { r: number; c: number } | null = null;
let running = false;
let score = 0;
let movesLeft = 14;
let maxMoves = 14;

const randTile = (): number => Math.floor(Math.random() * config.tileTypes);

function initBoard(): void {
  board = Array.from({ length: ROWS }, () => Array.from({ length: COLS }, randTile));
}

function findMatches(): Array<{ r: number; c: number }> {
  const hit = new Set<string>();
  for (let r = 0; r < ROWS; r++) {
    let run = 1;
    for (let c = 1; c <= COLS; c++) {
      if (c < COLS && board[r]![c] === board[r]![c - 1]) run++;
      else {
        if (run >= 3) for (let i = c - run; i < c; i++) hit.add(`${r},${i}`);
        run = 1;
      }
    }
  }
  for (let c = 0; c < COLS; c++) {
    let run = 1;
    for (let r = 1; r <= ROWS; r++) {
      if (r < ROWS && board[r]![c] === board[r - 1]![c]) run++;
      else {
        if (run >= 3) for (let i = r - run; i < r; i++) hit.add(`${i},${c}`);
        run = 1;
      }
    }
  }
  return Array.from(hit).map((s) => {
    const [r, c] = s.split(',').map(Number);
    return { r: r!, c: c! };
  });
}

function clearAndRefill(): number {
  let total = 0;
  for (let pass = 0; pass < 8; pass++) {
    const matches = findMatches();
    if (matches.length === 0) break;
    total += matches.length;
    for (const m of matches) board[m.r]![m.c] = -1;
    for (let c = 0; c < COLS; c++) {
      const col = board.map((row) => row[c]!).filter((v) => v >= 0);
      while (col.length < ROWS) col.unshift(randTile());
      for (let r = 0; r < ROWS; r++) board[r]![c] = col[r]!;
    }
  }
  return total;
}

const shell = mountArcadeShell({
  title: 'Match-3 Puzzle Grid',
  subtitle: 'Tap adjacent tiles to swap and match 3+',
  inputProfile: config.inputProfile as ShellInputProfile,
  audio: Juice.audio,
  onPlay: (levelId) => {
    Juice.audio.resume();
    if (progression.isUnlocked(levelId)) progression.selectStage(levelId);
    const stage = progression.getCurrentStage();
    maxMoves = typeof stage.data?.moves === 'number' ? stage.data.moves : 14;
    movesLeft = maxMoves;
    score = 0;
    selected = null;
    initBoard();
    clearAndRefill();
    Juice.hud.score.reset();
    Juice.hud.hp.set(movesLeft, maxMoves);
    flow.startLevel(stage.id);
    running = true;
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
  background: [20, 22, 37],
  plugins: [createKaplayJuicePlugin({ juice: Juice, flow, width: 480, height: 720 })],
}) as unknown as KApi;

initBoard();

k.onClick(() => {
  if (!running) return;
  Juice.audio.resume();
  const mp = k.mousePos();
  const c = Math.floor((mp.x - OX) / CELL);
  const r = Math.floor((mp.y - OY) / CELL);
  if (r < 0 || r >= ROWS || c < 0 || c >= COLS) return;

  if (!selected) {
    selected = { r, c };
    Juice.audio.play('click');
    return;
  }

  const dist = Math.abs(selected.r - r) + Math.abs(selected.c - c);
  if (dist !== 1) {
    selected = { r, c };
    return;
  }

  const a = board[selected.r]![selected.c]!;
  board[selected.r]![selected.c] = board[r]![c]!;
  board[r]![c] = a;
  const cleared = clearAndRefill();
  if (cleared === 0) {
    board[r]![c] = board[selected.r]![selected.c]!;
    board[selected.r]![selected.c] = a;
    Juice.audio.play('error');
  } else {
    movesLeft = Math.max(0, movesLeft - 1);
    const pts = cleared * config.pointsPerTile;
    score += pts;
    Juice.hud.hp.set(movesLeft, maxMoves);
    k.juice.score(pts, { x: OX + c * CELL + CELL / 2, y: OY + r * CELL + CELL / 2 });
    k.juice.burst(
      { x: OX + c * CELL + CELL / 2, y: OY + r * CELL + CELL / 2 },
      { color: [251, 191, 36], count: 10 }
    );
    Juice.audio.play('coin');
    if (score >= progression.getCurrentStage().targetScore) {
      const res = progression.completeStage(score);
      flow.completeLevel({ won: true, score, stars: res.stars });
      Juice.transition('iris', () => {
        running = false;
        shell.showHome();
      });
    } else if (movesLeft <= 0) {
      flow.completeLevel({ won: false, score, stars: 0 });
      running = false;
      shell.showHome();
    }
  }
  selected = null;
});

k.onDraw(() => {
  k.drawRect({
    pos: k.vec2(0, 0),
    width: 480,
    height: 720,
    color: k.rgb(...themeBg),
  });
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const t = board[r]?.[c] ?? 0;
      const col = PALETTE[t % PALETTE.length]!;
      const isSel = selected?.r === r && selected?.c === c;
      k.drawRect({
        pos: k.vec2(OX + c * CELL + 4, OY + r * CELL + 4),
        width: CELL - 8,
        height: CELL - 8,
        radius: 12,
        color: k.rgb(col[0], col[1], col[2]),
        outline: isSel ? { width: 4, color: k.rgb(...themeSel) } : undefined,
      });
    }
  }
});

shell.showSplash();
flow.finishLaunch();
