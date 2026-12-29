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
  scale?: { x: number; y: number };
  color?: unknown;
  destroy(): void;
  is(tag: string): boolean;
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
    hitstop(ms: number): void;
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
  onKeyDown(key: string, cb: () => void): void;
  onKeyRelease(key: string, cb: () => void): void;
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
const curve = createDifficultyCurve({ mode: 'logarithmic', stepSize: 22 });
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
  gameId: 'side-scroller-runner',
  title: 'Side-Scroller Runner',
  profile: 'arcade-meta',
  orientation: 'landscape',
  totalLevels: stagesData.length,
});
const { flow } = JuiceUI.createExperience(gec, {
  bus: Juice.bus,
  audio: Juice.audio,
  music: { style: 'arcade' },
});
gWin.__JUICEKIT_WEBMCP__ = flow.createWebMcpAdapter();

const WIDTH = config.width;
const HEIGHT = config.height;
const PLAYER_X = 160;
const PLAYER_R = 20;
const HIGH_Y = 175;
const MID_Y = 320;
const LOW_Y = 435;

const elZone = document.getElementById('ssr-zone');
const elTier = document.getElementById('ssr-tier');
const elOd = document.getElementById('ssr-od');
const btnDash = document.getElementById('ssr-dash') as HTMLButtonElement | null;

let running = false;
let lives = config.lives;
let score = 0;
let elapsed = 0;
let spawnTimer = 0.55;
let playerVy = 0;
let grounded = true;
let jumpsUsed = 0;
let rolling = false;
let chain = 0;
let cleanActions = 0;
let speedTier: 1 | 2 | 3 = 1;
let overdrive = 0;
let overdriveTimer = 0;
let swipeStartY = 0;

const syncStrip = (): void => {
  if (elZone) elZone.textContent = progression.getCurrentStage().name;
  if (elTier) {
    elTier.textContent =
      speedTier === 3 ? 'T3 HYPER BLAZE' : speedTier === 2 ? 'T2 SPRINT' : 'T1 JOG';
  }
  const pct = overdriveTimer > 0 ? Math.round((overdriveTimer / 4) * 100) : Math.round(overdrive);
  if (elOd)
    elOd.textContent = overdriveTimer > 0 ? `OD ${overdriveTimer.toFixed(1)}s` : `OD ${pct}%`;
  if (btnDash) btnDash.disabled = !(running && overdriveTimer <= 0 && overdrive >= 100);
};

const activateOverdrive = (): void => {
  if (!running || overdriveTimer > 0 || overdrive < 100) return;
  overdrive = 0;
  overdriveTimer = 4;
  Juice.fx.flash('#facc15', 140);
  Juice.audio.play('super');
  k.juice.shake(8);
  syncStrip();
};
btnDash?.addEventListener('click', activateOverdrive);

const shell = mountArcadeShell({
  title: 'Side-Scroller Runner',
  subtitle: 'Jump / Homing Dash · Spin Roll / Dive Slam · High / Mid / Low Routes',
  inputProfile: config.inputProfile as ShellInputProfile,
  audio: Juice.audio,
  onPlay: (levelId) => {
    Juice.audio.resume();
    running = true;
    lives = config.lives;
    score = 0;
    elapsed = 0;
    spawnTimer = 0.5;
    player.pos.y = MID_Y - PLAYER_R;
    playerVy = 0;
    grounded = true;
    jumpsUsed = 0;
    rolling = false;
    chain = 0;
    cleanActions = 0;
    speedTier = 1;
    overdrive = 0;
    overdriveTimer = 0;
    powerups.clear();
    for (const tag of ['orb', 'bot', 'barrier', 'spring', 'rail']) {
      for (const obj of k.get(tag)) obj.destroy();
    }
    Juice.hud.score.reset();
    Juice.hud.hp.set(lives, config.lives);
    if (progression.isUnlocked(levelId)) progression.selectStage(levelId);
    flow.startLevel(progression.getCurrentStage().id);
    syncStrip();
    shell.hideOverlays();
  },
});

const canvas = document.getElementById('game') as HTMLCanvasElement;
const dpr = Math.min(window.devicePixelRatio || 1, 2);
canvas.dataset.dpr = String(dpr);

const doJumpOrHome = (): void => {
  if (!running) return;
  if (grounded) {
    playerVy = config.jumpVelocity;
    grounded = false;
    jumpsUsed = 1;
    Juice.audio.play('jump');
    return;
  }
  const bot = k.get('bot').find((b) => b.pos.x > PLAYER_X && b.pos.x < PLAYER_X + 260);
  if (bot) {
    bot.destroy();
    playerVy = -500;
    cleanActions += 2;
    overdrive = Math.min(100, overdrive + 12);
    score += 75;
    k.juice.score(75, bot.pos, { crit: true });
    k.juice.hitstop(32);
    k.juice.burst(bot.pos, { color: [250, 204, 21], count: 10 });
    Juice.audio.play('dash');
    return;
  }
  if (jumpsUsed < 2) {
    playerVy = config.jumpVelocity * 0.9;
    jumpsUsed = 2;
    Juice.audio.play('doubleJump');
  }
};

const doRollOrDive = (down: boolean): void => {
  if (!running) return;
  rolling = down;
  if (down && !grounded) {
    playerVy = Math.max(playerVy, 780);
    Juice.audio.play('dash');
  }
};

canvas.addEventListener('pointerdown', (e) => {
  Juice.audio.resume();
  swipeStartY = e.clientY;
});
canvas.addEventListener('pointerup', (e) => {
  if (!running) return;
  const dy = e.clientY - swipeStartY;
  if (dy > 32) {
    doRollOrDive(true);
    window.setTimeout(() => {
      rolling = false;
    }, 320);
  } else {
    doJumpOrHome();
  }
});

const k = kaplay({
  canvas,
  global: false,
  width: WIDTH,
  height: HEIGHT,
  letterbox: true,
  pixelDensity: dpr,
  background: [11, 21, 48],
  plugins: [createKaplayJuicePlugin({ juice: Juice, flow, width: WIDTH, height: HEIGHT })],
}) as unknown as KApi;

const bgObj = k.add([k.rect(WIDTH, HEIGHT), k.pos(0, 0), k.color(11, 21, 48), k.z(-100)]);
k.add([k.rect(WIDTH, 8), k.pos(0, MID_Y), k.color(52, 211, 153), k.z(-20)]);
k.add([k.rect(WIDTH, HEIGHT - LOW_Y), k.pos(0, LOW_Y), k.color(30, 41, 59), k.z(-20)]);

const player = k.add([
  k.circle(PLAYER_R),
  k.pos(PLAYER_X, MID_Y - PLAYER_R),
  k.anchor('center'),
  k.color(56, 189, 248),
  k.area(),
  'player',
]);

const syncPalette = (pal?: JuicePalette): void => {
  if (!pal) return;
  document.body.style.background = pal.bg;
  bgObj.color = k.rgb(...hexRgb(pal.bg, [11, 21, 48]));
  player.color = k.rgb(...hexRgb(pal.primary, [56, 189, 248]));
};
syncPalette(Juice.theme?.getPalette());
Juice.theme?.onChange(syncPalette);

k.onKeyPress('space', doJumpOrHome);
k.onKeyPress('up', doJumpOrHome);
k.onKeyPress('w', doJumpOrHome);
k.onKeyDown('down', () => doRollOrDive(true));
k.onKeyDown('s', () => doRollOrDive(true));
k.onKeyRelease('down', () => doRollOrDive(false));
k.onKeyRelease('s', () => doRollOrDive(false));
k.onKeyPress('shift', activateOverdrive);

const hurtPlayer = (): void => {
  if (overdriveTimer > 0) return;
  if (powerups.isActive('shield')) {
    Juice.audio.play('emp');
    k.juice.burst(player.pos, { color: [56, 189, 248], count: 10 });
    return;
  }
  lives = Math.max(0, lives - 1);
  chain = 0;
  cleanActions = Math.max(0, cleanActions - 6);
  speedTier = cleanActions >= 12 ? 3 : cleanActions >= 5 ? 2 : 1;
  Juice.hud.hp.set(lives, config.lives);
  Juice.audio.play('hit');
  Juice.fx.flash('#f43f5e', 130);
  k.juice.shake(7);
  if (lives <= 0) {
    flow.completeLevel({ won: false, score, stars: 0 });
    running = false;
    shell.showHome();
  }
  syncStrip();
};

player.onCollide('orb', (orb) => {
  orb.destroy();
  chain++;
  cleanActions++;
  speedTier = cleanActions >= 14 ? 3 : cleanActions >= 5 ? 2 : 1;
  overdrive = Math.min(100, overdrive + 5);
  const pts = Math.round(config.orbValue * powerups.getScoreMultiplier());
  score += pts;
  k.juice.score(pts, orb.pos, { hook: 'coin', pitchStep: Math.min(chain, 12) });
  if (score >= progression.getCurrentStage().targetScore) {
    const res = progression.completeStage(score);
    flow.completeLevel({ won: true, score, stars: res.stars });
    Juice.transition('iris', () => {
      running = false;
      shell.showHome();
    });
  }
  syncStrip();
});

player.onCollide('spring', (sp) => {
  playerVy = -760;
  grounded = false;
  jumpsUsed = 1;
  k.juice.burst(sp.pos, { color: [250, 204, 21], count: 8 });
  Juice.audio.play('doubleJump');
});

player.onCollide('bot', (bot) => {
  bot.destroy();
  if (overdriveTimer > 0 || playerVy > 0 || rolling) {
    playerVy = -490;
    cleanActions += 2;
    overdrive = Math.min(100, overdrive + 10);
    score += 65;
    k.juice.score(65, bot.pos, { crit: true });
    k.juice.hitstop(28);
    k.juice.burst(bot.pos, { color: [244, 63, 94], count: 10 });
    Juice.audio.play('smash');
  } else {
    hurtPlayer();
  }
});

player.onCollide('barrier', (bar) => {
  bar.destroy();
  if (overdriveTimer > 0 || rolling) {
    cleanActions += 2;
    overdrive = Math.min(100, overdrive + 8);
    score += 50;
    k.juice.score(50, bar.pos);
    k.juice.burst(bar.pos, { color: [251, 191, 36], count: 8 });
    Juice.audio.play('smash');
  } else {
    hurtPlayer();
  }
});

k.onUpdate(() => {
  if (!running) return;
  const dt = k.juice.stepDt();
  if (dt === 0) return;

  elapsed += dt;
  powerups.update(dt);
  if (overdriveTimer > 0) overdriveTimer = Math.max(0, overdriveTimer - dt);

  const diff = curve.sample(elapsed);
  const tierMult = speedTier === 3 ? 1.28 : speedTier === 2 ? 1.12 : 1;
  const scroll =
    config.baseScrollSpeed * diff.speedMultiplier * tierMult * (overdriveTimer > 0 ? 1.3 : 1);

  playerVy += config.gravity * dt;
  player.pos.y += playerVy * dt;

  // High rail & mid/low ground clamping
  if (playerVy >= 0) {
    for (const rail of k.get('rail')) {
      if (
        Math.abs(rail.pos.x - player.pos.x) < 90 &&
        player.pos.y >= HIGH_Y - PLAYER_R - 8 &&
        player.pos.y <= HIGH_Y - PLAYER_R + 18
      ) {
        player.pos.y = HIGH_Y - PLAYER_R;
        playerVy = 0;
        grounded = true;
        jumpsUsed = 0;
      }
    }
  }
  if (player.pos.y >= MID_Y - PLAYER_R) {
    player.pos.y = MID_Y - PLAYER_R;
    playerVy = 0;
    grounded = true;
    jumpsUsed = 0;
  }

  spawnTimer -= dt;
  if (spawnTimer <= 0) {
    spawnTimer = diff.spawnIntervalSec * 0.85;
    const roll = Math.random();
    if (roll < 0.25) {
      k.add([
        k.rect(160, 10, { radius: 5 }),
        k.pos(WIDTH + 90, HIGH_Y),
        k.anchor('center'),
        k.color(250, 204, 21),
        'rail',
      ]);
      for (let i = -1; i <= 1; i++) {
        k.add([
          k.circle(11),
          k.pos(WIDTH + 90 + i * 38, HIGH_Y - 30),
          k.anchor('center'),
          k.color(56, 189, 248),
          k.area(),
          'orb',
        ]);
      }
    } else if (roll < 0.5) {
      k.add([
        k.circle(12),
        k.pos(WIDTH + 40, MID_Y - 26),
        k.anchor('center'),
        k.color(250, 204, 21),
        k.area(),
        'orb',
      ]);
      k.add([
        k.circle(12),
        k.pos(WIDTH + 80, MID_Y - 52),
        k.anchor('center'),
        k.color(250, 204, 21),
        k.area(),
        'orb',
      ]);
    } else if (roll < 0.65) {
      k.add([
        k.rect(42, 12, { radius: 4 }),
        k.pos(WIDTH + 40, MID_Y - 6),
        k.anchor('center'),
        k.color(251, 146, 60),
        k.area(),
        'spring',
      ]);
    } else if (roll < 0.82) {
      k.add([
        k.circle(16),
        k.pos(WIDTH + 40, MID_Y - 22),
        k.anchor('center'),
        k.color(244, 63, 94),
        k.area(),
        'bot',
      ]);
    } else {
      k.add([
        k.rect(28, 38, { radius: 6 }),
        k.pos(WIDTH + 40, MID_Y - 19),
        k.anchor('center'),
        k.color(245, 158, 11),
        k.area(),
        'barrier',
      ]);
    }
  }

  for (const tag of ['orb', 'bot', 'barrier', 'spring', 'rail']) {
    for (const obj of k.get(tag)) {
      obj.move(-scroll, 0);
      if (
        tag === 'orb' &&
        (overdriveTimer > 0 || powerups.isActive('magnet')) &&
        Math.abs(obj.pos.x - player.pos.x) < 200
      ) {
        obj.pos.y += (player.pos.y - obj.pos.y) * Math.min(1, dt * 8);
      }
      if (obj.pos.x < -120) obj.destroy();
    }
  }
  syncStrip();
});

shell.showSplash();
flow.finishLaunch();
