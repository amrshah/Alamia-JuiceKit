import { createExperienceContract, type GecProfile } from '@alamiasoft/juicekit-schema';

export const STARTER_IDS = [
  'arcade-canvas',
  'platformer-kaplay',
  'phaser-scene',
  'three-arena',
] as const;

export type StarterId = (typeof STARTER_IDS)[number];

export interface StarterFile {
  path: string;
  content: string;
}

export interface StarterTemplate {
  id: StarterId;
  title: string;
  description: string;
  files: StarterFile[];
}

function makeContract(gameId: string, title: string, profile: GecProfile = 'arcade-meta'): string {
  return `${JSON.stringify(
    createExperienceContract({
      gameId,
      title,
      profile,
      totalLevels: 5,
    }),
    null,
    2
  )}\n`;
}

function makeHtml(title: string): string {
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
    <title>${title}</title>
    <link rel="stylesheet" href="https://juicekit.gamepad.win/kit/tokens.css" />
    <link rel="stylesheet" href="https://juicekit.gamepad.win/kit/juicekit-ui.css" />
    <script src="https://juicekit.gamepad.win/kit/juicekit.min.js"></script>
    <script src="https://juicekit.gamepad.win/kit/juicekit-ui.min.js"></script>
  </head>
  <body style="margin:0;overflow:hidden;background:#070a14;touch-action:none;">
    <canvas id="game" aria-label="${title} canvas"></canvas>
    <div id="juice-overlay" style="pointer-events:none;"></div>
    <script type="module" src="/src/main.ts"></script>
  </body>
</html>
`;
}

export function buildStarterTemplate(
  starter: StarterId,
  opts: { gameId?: string; title?: string } = {}
): StarterTemplate {
  const gameId =
    (opts.gameId ?? starter)
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, '-')
      .replace(/^-+|-+$/g, '') || starter;
  const title = opts.title?.trim() || `JuiceKit ${starter}`;

  const baseDeps = {
    '@alamiasoft/juicekit': '^0.1.0',
  };

  if (starter === 'arcade-canvas') {
    return {
      id: starter,
      title: 'Arcade Canvas 2D Starter',
      description:
        'Editable zero-dependency Canvas 2D game loop with JuiceKit HUD, GEC, and touch controls.',
      files: [
        {
          path: 'package.json',
          content: `${JSON.stringify({ name: gameId, private: true, type: 'module', scripts: { dev: 'vite', build: 'vite build' }, dependencies: baseDeps, devDependencies: { vite: '^6.0.0', typescript: '^5.7.0' } }, null, 2)}\n`,
        },
        { path: 'index.html', content: makeHtml(title) },
        { path: 'experience-contract.json', content: makeContract(gameId, title) },
        {
          path: 'src/main.ts',
          content: `declare const Juice: any;
declare const JuiceUI: any;

const canvas = document.getElementById('game') as HTMLCanvasElement;
const ctx = canvas.getContext('2d')!;
const dpr = Math.min(window.devicePixelRatio || 1, 2);
let w = 0, h = 0, score = 0, px = 0.5, py = 0.78, last = performance.now();

function resize() {
  w = window.innerWidth; h = window.innerHeight;
  canvas.width = w * dpr; canvas.height = h * dpr;
  canvas.style.width = w + 'px'; canvas.style.height = h + 'px';
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();

Juice.init({ theme: 'cyber', audioPack: 'arcade', enableWebMcp: true, enableGamepad: true, autoFx: true });
JuiceUI.wire(Juice);
const gec = JuiceUI.createExperienceContract({ gameId: ${JSON.stringify(gameId)}, title: ${JSON.stringify(title)}, profile: 'arcade-meta', totalLevels: 5 });
const { flow } = JuiceUI.createExperience(gec, { bus: Juice.bus, audio: Juice.audio, music: { style: 'arcade' } });
(window as any).__JUICEKIT_WEBMCP__ = flow.createWebMcpAdapter();

try {
  window.addEventListener('pointermove', (e) => { px = Math.max(0.08, Math.min(0.92, e.clientX / w)); });
} catch {}
window.addEventListener('pointerdown', (e) => {
  Juice.audio.resume();
  score = Juice.hud.score.add(50, { x: e.clientX, y: e.clientY });
  Juice.fx.flyCoins(e.clientX, e.clientY, 2);
  Juice.audio.play('coin');
});

function loop(now: number) {
  const dt = Math.min((now - last) / 1000, 0.05);
  last = now;
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#0f172a'); g.addColorStop(1, '#020617');
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#38bdf8';
  ctx.beginPath(); ctx.arc(px * w, py * h + Math.sin(now * 0.004 + dt) * 4, 22, 0, Math.PI * 2); ctx.fill();
  requestAnimationFrame(loop);
}
flow.finishLaunch();
flow.startLevel(1);
requestAnimationFrame(loop);
`,
        },
        {
          path: 'README.md',
          content: `# ${title}\n\nEditable JuiceKit **arcade-canvas** starter.\n\n\`\`\`bash\nnpm install\nnpm run dev\nnpx @alamiasoft/juicekit-cli audit --dir .\n\`\`\`\n`,
        },
      ],
    };
  }

  if (starter === 'platformer-kaplay') {
    return {
      id: starter,
      title: 'KAPLAY.js Platformer Starter',
      description:
        'KAPLAY v3001 starter wired to @alamiasoft/juicekit-kaplay plugin, HUD, particles, hitstop, and GEC v1.0.',
      files: [
        {
          path: 'package.json',
          content: `${JSON.stringify({ name: gameId, private: true, type: 'module', scripts: { dev: 'vite', build: 'vite build' }, dependencies: { ...baseDeps, '@alamiasoft/juicekit-kaplay': '^0.1.0', kaplay: '^3001.0.19' }, devDependencies: { vite: '^6.0.0', typescript: '^5.7.0' } }, null, 2)}\n`,
        },
        { path: 'index.html', content: makeHtml(title) },
        { path: 'experience-contract.json', content: makeContract(gameId, title) },
        {
          path: 'src/main.ts',
          content: `import kaplay from 'kaplay';
import { createKaplayJuicePlugin } from '@alamiasoft/juicekit-kaplay';

declare const Juice: any;
declare const JuiceUI: any;

Juice.init({ theme: 'scifi', audioPack: 'arcade', enableWebMcp: true, enableGamepad: true, autoFx: true });
JuiceUI.wire(Juice);
const gec = JuiceUI.createExperienceContract({ gameId: ${JSON.stringify(gameId)}, title: ${JSON.stringify(title)}, profile: 'arcade-meta', totalLevels: 5 });
const { flow } = JuiceUI.createExperience(gec, { bus: Juice.bus, audio: Juice.audio, music: { style: 'arcade' } });
(window as any).__JUICEKIT_WEBMCP__ = flow.createWebMcpAdapter();

const canvas = document.getElementById('game') as HTMLCanvasElement;
const k = kaplay({
  canvas,
  global: false,
  width: 480,
  height: 720,
  letterbox: true,
  background: [9, 20, 40],
  plugins: [createKaplayJuicePlugin({ juice: Juice, flow, width: 480, height: 720 }) as any],
}) as any;

k.setGravity(1200);
k.add([k.rect(480, 40), k.pos(0, 680), k.color(56, 189, 248), k.area(), k.body({ isStatic: true })]);
const player = k.add([k.rect(32, 32, { radius: 8 }), k.pos(240, 600), k.color(251, 191, 36), k.area(), k.body()]);
k.onUpdate(() => {
  const dt = k.juice.stepDt();
  if (dt === 0) return;
  const inp = k.juice.input();
  player.move(inp.moveX * 220, 0);
  if (inp.jumpPressed && player.isGrounded()) {
    player.jump(560);
    k.juice.score(10, player.pos);
    k.juice.burst(player.pos, { color: [186, 230, 253], count: 8 });
  }
});
flow.finishLaunch();
flow.startLevel(1);
`,
        },
        {
          path: 'README.md',
          content: `# ${title}\n\nEditable JuiceKit **platformer-kaplay** starter powered by \`@alamiasoft/juicekit-kaplay\`.\n\n\`\`\`bash\nnpm install\nnpm run dev\n\`\`\`\n`,
        },
      ],
    };
  }

  if (starter === 'phaser-scene') {
    return {
      id: starter,
      title: 'Phaser 3 Scene Starter',
      description:
        'Phaser 3 starter wired to @alamiasoft/juicekit-phaser camera projection, pause sync, HUD, and GEC v1.0.',
      files: [
        {
          path: 'package.json',
          content: `${JSON.stringify({ name: gameId, private: true, type: 'module', scripts: { dev: 'vite', build: 'vite build' }, dependencies: { ...baseDeps, '@alamiasoft/juicekit-phaser': '^0.1.0', phaser: '^3.80.0' }, devDependencies: { vite: '^6.0.0', typescript: '^5.7.0' } }, null, 2)}\n`,
        },
        { path: 'index.html', content: makeHtml(title) },
        { path: 'experience-contract.json', content: makeContract(gameId, title) },
        {
          path: 'src/main.ts',
          content: `import Phaser from 'phaser';
import { attachJuiceToPhaserScene } from '@alamiasoft/juicekit-phaser';

declare const Juice: any;
declare const JuiceUI: any;

Juice.init({ theme: 'cyber', audioPack: 'arcade', enableWebMcp: true, enableGamepad: true, autoFx: true });
JuiceUI.wire(Juice);
const gec = JuiceUI.createExperienceContract({ gameId: ${JSON.stringify(gameId)}, title: ${JSON.stringify(title)}, profile: 'arcade-meta', totalLevels: 5 });
const { flow } = JuiceUI.createExperience(gec, { bus: Juice.bus, audio: Juice.audio, music: { style: 'arcade' } });
(window as any).__JUICEKIT_WEBMCP__ = flow.createWebMcpAdapter();

class PlayScene extends Phaser.Scene {
  bridge!: ReturnType<typeof attachJuiceToPhaserScene>;
  create() {
    this.bridge = attachJuiceToPhaserScene(this as any, { juice: Juice });
    const orb = this.add.circle(400, 300, 28, 0x38bdf8).setInteractive();
    orb.on('pointerdown', () => {
      Juice.audio.resume();
      this.bridge.score(100, orb.x, orb.y, { coins: 3, crit: true });
      this.bridge.shake(0.01);
    });
    flow.finishLaunch();
    flow.startLevel(1);
  }
}

new Phaser.Game({ type: Phaser.AUTO, width: 800, height: 600, canvas: document.getElementById('game') as HTMLCanvasElement, backgroundColor: '#050811', scene: [PlayScene] });
`,
        },
        {
          path: 'README.md',
          content: `# ${title}\n\nEditable JuiceKit **phaser-scene** starter powered by \`@alamiasoft/juicekit-phaser\`.\n\n\`\`\`bash\nnpm install\nnpm run dev\n\`\`\`\n`,
        },
      ],
    };
  }

  // three-arena
  return {
    id: 'three-arena',
    title: 'Three.js 3D Arena Starter',
    description:
      'Three.js starter wired to @alamiasoft/juicekit-three 3D→HUD coordinate projection, resize, and GEC v1.0.',
    files: [
      {
        path: 'package.json',
        content: `${JSON.stringify({ name: gameId, private: true, type: 'module', scripts: { dev: 'vite', build: 'vite build' }, dependencies: { ...baseDeps, '@alamiasoft/juicekit-three': '^0.1.0', three: '^0.170.0' }, devDependencies: { vite: '^6.0.0', typescript: '^5.7.0', '@types/three': '^0.170.0' } }, null, 2)}\n`,
      },
      { path: 'index.html', content: makeHtml(title) },
      { path: 'experience-contract.json', content: makeContract(gameId, title) },
      {
        path: 'src/main.ts',
        content: `import * as THREE from 'three';
import { attachJuiceToThree } from '@alamiasoft/juicekit-three';

declare const Juice: any;
declare const JuiceUI: any;

Juice.init({ theme: 'scifi', audioPack: 'scifi', enableWebMcp: true, enableGamepad: true, autoFx: true });
JuiceUI.wire(Juice);
const gec = JuiceUI.createExperienceContract({ gameId: ${JSON.stringify(gameId)}, title: ${JSON.stringify(title)}, profile: 'arcade-meta', totalLevels: 5 });
const { flow } = JuiceUI.createExperience(gec, { bus: Juice.bus, audio: Juice.audio, music: { style: 'adventure' } });
(window as any).__JUICEKIT_WEBMCP__ = flow.createWebMcpAdapter();

const canvas = document.getElementById('game') as HTMLCanvasElement;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x050811);
const camera = new THREE.PerspectiveCamera(60, window.innerWidth / Math.max(1, window.innerHeight), 0.1, 100);
camera.position.z = 5;

const cube = new THREE.Mesh(
  new THREE.BoxGeometry(1.2, 1.2, 1.2),
  new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.35 })
);
scene.add(cube);
scene.add(new THREE.DirectionalLight(0xffffff, 1.5)).position.set(3, 4, 5);
scene.add(new THREE.AmbientLight(0x334155, 0.8));

const bridge = attachJuiceToThree({ renderer, camera, juice: Juice });
const onResize = () => bridge.resize(window.innerWidth, window.innerHeight);
window.addEventListener('resize', onResize);
onResize();

window.addEventListener('pointerdown', () => {
  Juice.audio.resume();
  bridge.score(150, cube.position, { coins: 3, crit: true });
});

let last = performance.now();
function animate(now: number) {
  const dt = Math.min((now - last) / 1000, 0.05);
  last = now;
  if (!bridge.isPaused()) {
    cube.rotation.x += dt * 0.8;
    cube.rotation.y += dt * 1.1;
  }
  renderer.render(scene, camera);
  requestAnimationFrame(animate);
}
flow.finishLaunch();
flow.startLevel(1);
requestAnimationFrame(animate);
`,
      },
      {
        path: 'README.md',
        content: `# ${title}\n\nEditable JuiceKit **three-arena** starter powered by \`@alamiasoft/juicekit-three\`.\n\n\`\`\`bash\nnpm install\nnpm run dev\n\`\`\`\n`,
      },
    ],
  };
}
