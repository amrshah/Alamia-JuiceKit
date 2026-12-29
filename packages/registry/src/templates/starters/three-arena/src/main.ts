import * as THREE from 'three';
import { attachJuiceToThree } from '@alamiasoft/juicekit-three';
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
  gameId: 'three-arena',
  title: 'Three.js 3D Arena Starter',
  profile: 'arcade-meta',
  totalLevels: stagesData.length,
});
const { flow } = JuiceUI.createExperience(gec, {
  bus: Juice.bus,
  audio: Juice.audio,
  music: { style: 'adventure' },
});
gWin.__JUICEKIT_WEBMCP__ = flow.createWebMcpAdapter();

const canvas = document.getElementById('game') as HTMLCanvasElement;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
const scene = new THREE.Scene();
scene.background = new THREE.Color('#090d1f');
const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 100);
camera.position.set(0, 2.2, 5.5);

scene.add(new THREE.HemisphereLight('#93c5fd', '#1e1b4b', 1.4));
const coreMat = new THREE.MeshStandardMaterial({
  color: '#38bdf8',
  emissive: '#0c4a6e',
  roughness: 0.25,
});
const coreMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.95, 0), coreMat);
scene.add(coreMesh);

const applyPal = (pal?: JuicePalette): void => {
  if (!pal) return;
  document.body.style.background = pal.bg;
  scene.background = new THREE.Color(pal.bg);
  coreMat.color.set(pal.primary);
  coreMat.emissive.set(pal.secondary);
};
applyPal(Juice.theme?.getPalette());
Juice.theme?.onChange(applyPal);

const bridge = attachJuiceToThree({ scene, camera, renderer, juice: Juice } as never);

function resize(): void {
  const rect = canvas.getBoundingClientRect();
  const w = Math.max(1, rect.width);
  const h = Math.max(1, rect.height);
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
resize();

let active = false;
let stageScore = 0;

const shell = mountArcadeShell({
  title: 'Three.js 3D Arena Starter',
  subtitle: 'Tap the crystal core to charge the arena',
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

canvas.addEventListener('pointerdown', () => {
  if (!active) return;
  Juice.audio.resume();
  const pts = config.pointsPerTap;
  stageScore += pts;
  bridge.score(pts, coreMesh.position);
  Juice.audio.play('laser');
  if (stageScore >= progression.getCurrentStage().targetScore) {
    const res = progression.completeStage(stageScore);
    flow.completeLevel({ won: true, score: stageScore, stars: res.stars });
    Juice.transition('iris', () => {
      active = false;
      shell.showHome();
    });
  }
});

let last = performance.now();
function animate(now: number): void {
  const dt = Math.min((now - last) / 1000, 0.05);
  last = now;
  coreMesh.rotation.y += dt * 1.1;
  coreMesh.rotation.x += dt * 0.5;
  renderer.render(scene, camera);
  requestAnimationFrame(animate);
}

shell.showSplash();
flow.finishLaunch();
requestAnimationFrame(animate);
