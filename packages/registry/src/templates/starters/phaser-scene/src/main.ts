import Phaser from 'phaser';
import { attachJuiceToPhaserScene } from '@alamiasoft/juicekit-phaser';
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
  hud: { score: { reset(): void }; hp: { set(cur: number, max?: number): void } };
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
JuiceUI.wire(Juice, document.getElementById('jk-hud-slot'), { docked: true });

const progression = createStageProgression(stagesData as StageDefinition[], {
  bus: Juice.bus as { emit(event: string, payload?: unknown): void },
});
const gec = JuiceUI.createExperienceContract({
  gameId: 'phaser-scene',
  title: 'Phaser 3 Scene Starter',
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
  title: 'Phaser 3 Scene Starter',
  subtitle: 'Tap energy targets using JuiceKit Phaser bridge',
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

class PlayScene extends Phaser.Scene {
  bridge!: ReturnType<typeof attachJuiceToPhaserScene>;
  create(): void {
    this.bridge = attachJuiceToPhaserScene(this as never, { juice: Juice as never });
    const orb = this.add.circle(400, 300, 34, 0x38bdf8).setInteractive();
    const applyPal = (pal?: JuicePalette): void => {
      if (!pal) return;
      document.body.style.background = pal.bg;
      this.cameras.main.setBackgroundColor(pal.bg);
      orb.setFillStyle(parseInt(pal.primary.replace('#', ''), 16));
    };
    applyPal(Juice.theme?.getPalette());
    Juice.theme?.onChange(applyPal);
    orb.on('pointerdown', () => {
      if (!active) return;
      Juice.audio.resume();
      const pts = config.targetPointsPerHit;
      stageScore += pts;
      this.bridge.score(pts, orb.x, orb.y, { coins: 3, crit: stageScore % 100 === 0 });
      this.bridge.shake(0.01);
      orb.setPosition(120 + Math.random() * 560, 110 + Math.random() * 380);
      if (stageScore >= progression.getCurrentStage().targetScore) {
        const res = progression.completeStage(stageScore);
        flow.completeLevel({ won: true, score: stageScore, stars: res.stars });
        Juice.transition('iris', () => {
          active = false;
          shell.showHome();
        });
      }
    });
  }
}

new Phaser.Game({
  type: Phaser.AUTO,
  width: 800,
  height: 600,
  canvas: document.getElementById('game') as HTMLCanvasElement,
  backgroundColor: '#050811',
  scene: [PlayScene],
});

shell.showSplash();
flow.finishLaunch();
