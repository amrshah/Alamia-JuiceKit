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
    input(): { moveX: number; jumpPressed: boolean };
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
  [{ id: 'ember-shield', label: 'Aegis', durationSec: 5, audioHook: 'unlock' }],
  { audio: Juice.audio, bus: Juice.bus }
);

const gec = JuiceUI.createExperienceContract({
  gameId: 'vertical-climber',
  title: 'Vertical Climber',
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

let running = false;
let lives = config.lives;
let score = 0;
let elapsed = 0;
let vy = 0;
let chain = 0;
let touchDir = 0;
let lavaY = HEIGHT - 28;
let airJumps = 1;
const ledgeTimers = new Map<KObj, number>();

const shell = mountArcadeShell({
  title: 'Vertical Climber',
  subtitle: 'Outrun the rising magma · Wall-jump & dash off crumbling ledges',
  inputProfile: config.inputProfile as ShellInputProfile,
  audio: Juice.audio,
  onPlay: (levelId) => {
    Juice.audio.resume();
    running = true;
    lives = config.lives;
    score = 0;
    elapsed = 0;
    vy = config.jumpForce * 0.6;
    chain = 0;
    lavaY = HEIGHT - 24;
    airJumps = 1;
    player.pos.x = WIDTH * 0.5;
    player.pos.y = HEIGHT - 150;
    buildTower();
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

canvas.addEventListener('pointerdown', (e) => {
  Juice.audio.resume();
  if (!running) return;
  touchDir = e.clientX < window.innerWidth * 0.5 ? -1 : 1;
  if (airJumps > 0) {
    vy = config.jumpForce * 0.88;
    airJumps--;
    Juice.audio.play('doubleJump');
  }
});
canvas.addEventListener('pointerup', () => {
  touchDir = 0;
});

const k = kaplay({
  canvas,
  global: false,
  width: WIDTH,
  height: HEIGHT,
  letterbox: true,
  pixelDensity: dpr,
  background: [15, 10, 24],
  plugins: [createKaplayJuicePlugin({ juice: Juice, flow, width: WIDTH, height: HEIGHT })],
}) as unknown as KApi;

const bgObj = k.add([k.rect(WIDTH, HEIGHT), k.pos(0, 0), k.color(15, 10, 24), k.z(-100)]);
const lava = k.add([k.rect(WIDTH, HEIGHT), k.pos(0, lavaY), k.color(239, 68, 68), k.z(10), 'lava']);
const player = k.add([
  k.circle(16),
  k.pos(WIDTH * 0.5, HEIGHT - 150),
  k.anchor('center'),
  k.color(56, 189, 248),
  k.area(),
  k.z(5),
  'player',
]);

const buildTower = (): void => {
  ledgeTimers.clear();
  for (const tag of ['ledge', 'ember']) {
    for (const o of k.get(tag)) o.destroy();
  }
  for (let i = 0; i < 8; i++) {
    const x = i === 0 ? WIDTH * 0.5 : 80 + Math.random() * (WIDTH - 160);
    const y = HEIGHT - 105 - i * 86;
    const isCrumble = i > 0 && i % 2 === 1;
    k.add([
      k.rect(108, 16, { radius: 6 }),
      k.pos(x, y),
      k.anchor('center'),
      k.color(isCrumble ? 245 : 71, isCrumble ? 158 : 85, isCrumble ? 11 : 105),
      k.area(),
      isCrumble ? 'ledge' : 'ledge',
    ]);
    if (i > 0) {
      k.add([
        k.circle(10),
        k.pos(x, y - 28),
        k.anchor('center'),
        k.color(250, 204, 21),
        k.area(),
        'ember',
      ]);
    }
  }
};

const syncPalette = (pal?: JuicePalette): void => {
  if (!pal) return;
  document.body.style.background = pal.bg;
  bgObj.color = k.rgb(...hexRgb(pal.bg, [15, 10, 24]));
  player.color = k.rgb(...hexRgb(pal.primary, [56, 189, 248]));
};
syncPalette(Juice.theme?.getPalette());
Juice.theme?.onChange(syncPalette);

player.onCollide('ember', (e) => {
  e.destroy();
  chain++;
  const pts = Math.round(config.orbValue * powerups.getScoreMultiplier());
  score += pts;
  k.juice.score(pts, e.pos, { hook: 'coin', pitchStep: Math.min(chain, 12) });
  k.juice.burst(e.pos, { color: [250, 204, 21], count: 8 });
  if (score >= progression.getCurrentStage().targetScore) {
    const res = progression.completeStage(score);
    flow.completeLevel({ won: true, score, stars: res.stars });
    Juice.transition('iris', () => {
      running = false;
      shell.showHome();
    });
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
  const dir = inp.moveX !== 0 ? inp.moveX : touchDir;
  player.pos.x += dir * config.moveSpeed * dt;

  // Wall-jump bounce on left/right edges
  if (player.pos.x < 18) {
    player.pos.x = 18;
    if (inp.jumpPressed) {
      vy = config.jumpForce * 0.92;
      Juice.audio.play('jump');
    }
  } else if (player.pos.x > WIDTH - 18) {
    player.pos.x = WIDTH - 18;
    if (inp.jumpPressed) {
      vy = config.jumpForce * 0.92;
      Juice.audio.play('jump');
    }
  }

  vy += config.gravity * dt;
  player.pos.y += vy * dt;

  if (inp.jumpPressed && airJumps > 0) {
    vy = config.jumpForce * 0.9;
    airJumps--;
    Juice.audio.play('doubleJump');
  }

  if (vy > 0) {
    for (const ledge of k.get('ledge')) {
      if (
        Math.abs(player.pos.x - ledge.pos.x) < 62 &&
        player.pos.y + 16 >= ledge.pos.y - 8 &&
        player.pos.y + 16 <= ledge.pos.y + 18
      ) {
        vy = config.jumpForce;
        airJumps = 1;
        Juice.audio.play('jump');
        k.juice.burst(ledge.pos, { color: [245, 158, 11], count: 6 });
        const count = (ledgeTimers.get(ledge) ?? 0) + 1;
        ledgeTimers.set(ledge, count);
        if (count >= 2) {
          ledge.destroy();
          ledgeTimers.delete(ledge);
        }
        break;
      }
    }
  }

  // Camera scroll upward when player climbs high
  if (player.pos.y < HEIGHT * 0.38) {
    const shift = HEIGHT * 0.38 - player.pos.y;
    player.pos.y = HEIGHT * 0.38;
    lavaY += shift * 0.72;
    score += Math.round(shift * 0.3);
    for (const tag of ['ledge', 'ember']) {
      for (const o of k.get(tag)) {
        o.pos.y += shift;
        if (o.pos.y > HEIGHT + 40) {
          if (tag === 'ledge') {
            o.pos.y = -20;
            o.pos.x = 75 + Math.random() * (WIDTH - 150);
            k.add([
              k.circle(10),
              k.pos(o.pos.x, o.pos.y - 28),
              k.anchor('center'),
              k.color(250, 204, 21),
              k.area(),
              'ember',
            ]);
          } else {
            o.destroy();
          }
        }
      }
    }
  }

  lavaY -= config.lavaSpeed * diff.speedMultiplier * dt;
  lava.pos.y = Math.max(HEIGHT * 0.52, Math.min(HEIGHT + 60, lavaY));

  if (player.pos.y > lava.pos.y - 10 || player.pos.y > HEIGHT + 20) {
    lives = Math.max(0, lives - 1);
    Juice.hud.hp.set(lives, config.lives);
    Juice.audio.play('hit');
    Juice.fx.flash('#ef4444', 140);
    k.juice.shake(8);
    if (lives <= 0) {
      flow.completeLevel({ won: false, score, stars: 0 });
      running = false;
      shell.showHome();
    } else {
      player.pos.y = HEIGHT * 0.45;
      vy = config.jumpForce * 0.9;
      lavaY = HEIGHT - 32;
    }
  }
});

shell.showSplash();
flow.finishLaunch();
