import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  addCommand,
  artPromptCommand,
  auditCommand,
  createCommand,
  diffCommand,
  exportCommand,
  fontAddCommand,
  fontListCommand,
  gecInitCommand,
  gecVerifyCommand,
  initCommand,
  listCommand,
  loginCommand,
  skinImportCommand,
  skinListCommand,
  STARTER_IDS,
  themeCommand,
  verifyCommand,
} from '../src/index.js';
import { auditGame } from '@alamiasoft/juicekit-qa';

const registryDist = resolve(dirname(fileURLToPath(import.meta.url)), '../../registry/dist');
const binPath = resolve(dirname(fileURLToPath(import.meta.url)), '../dist/bin.js');

describe('@alamiasoft/juicekit-cli', () => {
  it('runs init, list, transitive add, theme, diff, login, and audit against local registry', async () => {
    const cwd = mkdtempSync(join(tmpdir(), 'juicekit-cli-'));
    try {
      const authPath = join(cwd, 'auth.json');
      loginCommand({ apiKey: 'jk_test_123', authPath });
      expect(readFileSync(authPath, 'utf8')).toContain('jk_test_123');

      const all = await listCommand({ registry: registryDist });
      expect(all).toHaveLength(19);
      const freeOnly = await listCommand({ registry: registryDist, tier: 'free' });
      expect(freeOnly).toHaveLength(19);

      const initRes = await initCommand({
        cwd,
        engine: 'vanilla',
        outDir: 'src/game-ui',
        theme: 'cyber',
        registry: registryDist,
      });
      expect(initRes.installed).toEqual(['theme-tokens', 'audio-synth']);

      // Resolves and installs Free MIT components cleanly
      const added = await addCommand({
        cwd,
        names: ['arcade-button', 'score-combo-hud'],
        registry: registryDist,
      });
      expect(added.installed).toContain('arcade-button');
      expect(added.installed).toContain('score-combo-hud');

      // Theme override
      const themeRes = themeCommand({ cwd, presetOrFile: 'sunset' });
      expect(themeRes.preset).toBe('sunset');
      expect(readFileSync(themeRes.cssPath, 'utf8')).toContain('--j-primary: #FF5E3A;');

      // Diff detects unchanged then modified
      const before = await diffCommand({ cwd, name: 'arcade-button', registry: registryDist });
      expect(before.every((r) => r.status === 'unchanged')).toBe(true);

      writeFileSync(join(cwd, 'src/game-ui/components/arcade-button.js'), '// custom edit\n');
      const after = await diffCommand({ cwd, name: 'arcade-button', registry: registryDist });
      expect(after.some((r) => r.status === 'modified')).toBe(true);

      // Audit command
      const htmlPath = join(cwd, 'game.html');
      writeFileSync(
        htmlPath,
        '<meta name="viewport" content="width=device-width, viewport-fit=cover" /><div id="juice-overlay"></div><script src="juicekit.min.js"></script><script>Juice.init();</script>'
      );
      expect(auditCommand(htmlPath).passed).toBe(true);

      // Audit command follows local relative CSS/JS assets (Vite multi-file build)
      const distDir = join(cwd, 'dist');
      mkdirSync(distDir, { recursive: true });
      writeFileSync(
        join(distDir, 'index.html'),
        '<meta name="viewport" content="width=device-width, viewport-fit=cover" /><div id="juice-overlay"></div><link rel="stylesheet" href="./app.css" /><script type="module" src="./app.js"></script>'
      );
      writeFileSync(join(distDir, 'app.css'), '.jui-touch { touch-action: none; }');
      writeFileSync(
        join(distDir, 'app.js'),
        "import { Juice } from '@alamiasoft/juicekit'; Juice.init();"
      );
      expect(auditCommand(distDir).passed).toBe(true);
      expect(auditCommand(join(distDir, 'index.html')).passed).toBe(true);
    } finally {
      rmSync(cwd, { recursive: true, force: true });
    }
  });

  it('parses valued flags cleanly in subprocess CLI invocation', () => {
    const cwd = mkdtempSync(join(tmpdir(), 'juicekit-cli-bin-'));
    try {
      execFileSync(
        process.execPath,
        [binPath, 'init', '--engine', 'vanilla', '--out', 'src/ui', '--registry', registryDist],
        { cwd, encoding: 'utf8' }
      );
      const out = execFileSync(
        process.execPath,
        [binPath, 'add', 'arcade-button', '--registry', registryDist],
        { cwd, encoding: 'utf8' }
      );
      expect(out).toContain('arcade-button');
    } finally {
      rmSync(cwd, { recursive: true, force: true });
    }
  });

  it('lists 16+ font packs and writes default + mocked self-hosted .woff2 font CSS', async () => {
    const packs = fontListCommand();
    expect(packs.length).toBeGreaterThanOrEqual(16);

    const cwd = mkdtempSync(join(tmpdir(), 'juicekit-cli-font-'));
    try {
      const def = await fontAddCommand({ cwd, packId: 'pixel', outDir: 'assets/ui' });
      expect(def.selfHosted).toBe(false);
      expect(readFileSync(def.cssPath, 'utf8')).toContain('--j-font-display:');
      expect(readFileSync(def.cssPath, 'utf8')).toContain('Press Start 2P');

      const mockFetch = (async (url: string) => {
        if (String(url).includes('fonts.googleapis.com')) {
          return new Response(
            "@font-face { font-family: 'Silkscreen'; src: url(https://fonts.gstatic.com/s/silkscreen/v1/test.woff2) format('woff2'); }",
            { status: 200 }
          );
        }
        return new Response(new Uint8Array([1, 2, 3, 4]), { status: 200 });
      }) as typeof fetch;

      const hosted = await fontAddCommand({
        cwd,
        packId: 'retro-16bit',
        outDir: 'assets/ui',
        selfHost: true,
        fetchImpl: mockFetch,
      });
      expect(hosted.selfHosted).toBe(true);
      expect(hosted.fontFiles).toHaveLength(1);
      const hostedCss = readFileSync(hosted.cssPath, 'utf8');
      expect(hostedCss).toContain('./retro-16bit/retro-16bit-1.woff2');
      expect(hostedCss).not.toContain('fonts.gstatic.com');
    } finally {
      rmSync(cwd, { recursive: true, force: true });
    }
  });

  it('lists reference skins, imports Figma tokens folder, and compiles art prompt', () => {
    expect(skinListCommand().length).toBeGreaterThanOrEqual(4);
    const cwd = mkdtempSync(join(tmpdir(), 'juicekit-cli-skin-'));
    try {
      const figDir = join(cwd, 'figma');
      writeFileSync(
        join(cwd, 'tokens.json'),
        JSON.stringify({ color: { primary: { $value: '#0F766E' } } })
      );
      const res = skinImportCommand({ inputPath: cwd, outDir: join(figDir, 'out') });
      expect(res.skin.tokens['--j-primary']).toBe('#0F766E');

      const prompt = artPromptCommand({
        style: 'pixel',
        recipe: 'ui_badge_sheet',
        subject: 'Loot icons',
        provider: 'manual',
      });
      expect(prompt.ready).toBe(true);
      expect(prompt.compiled.grid).toEqual({ cols: 4, rows: 2 });
    } finally {
      rmSync(cwd, { recursive: true, force: true });
    }
  });

  it('initializes and verifies a GEC v1.0 contract + test plan', () => {
    const cwd = mkdtempSync(join(tmpdir(), 'juicekit-cli-gec-'));
    try {
      const init = gecInitCommand({
        cwd,
        gameId: 'stack-pop',
        title: 'Stack Pop',
        profile: 'arcade-meta',
        totalLevels: 6,
      });
      expect(init.contract.profile).toBe('arcade-meta');
      expect(init.testPlan.steps.length).toBeGreaterThanOrEqual(6);

      const verified = gecVerifyCommand(init.contractPath);
      expect(verified.report.passed).toBe(true);
      expect(verified.report.scorePct).toBe(100);
    } finally {
      rmSync(cwd, { recursive: true, force: true });
    }
  });

  it('exports local PWA bundle (MIT) and mocked remote Poki bundle (Pro Studio)', async () => {
    const cwd = mkdtempSync(join(tmpdir(), 'juicekit-cli-export-'));
    try {
      const inDir = join(cwd, 'in');
      mkdirSync(inDir, { recursive: true });
      writeFileSync(
        join(inDir, 'index.html'),
        '<!doctype html><html><head><meta name="viewport" content="width=device-width, viewport-fit=cover"></head><body><div id="juice-overlay"></div><script src="juicekit.min.js"></script><script>Juice.init();</script></body></html>'
      );

      const pwaOut = join(cwd, 'dist-pwa');
      const pwaRes = await exportCommand({
        inputDir: inDir,
        outputDir: pwaOut,
        target: 'pwa',
        gameId: 'sky-hop',
        title: 'Sky Hop',
      });
      expect(pwaRes.filesWritten).toContain('manifest.webmanifest');
      expect(pwaRes.filesWritten).toContain('sw.js');
      expect(readFileSync(join(pwaOut, 'index.html'), 'utf8')).toContain('manifest.webmanifest');
      expect(readFileSync(join(pwaOut, 'export-report.json'), 'utf8')).toContain('not a guarantee');

      // Remote Poki scaffold with mocked fetch
      const pokiOut = join(cwd, 'dist-poki');
      const mockFetch: typeof fetch = async (_url, init) => {
        const hdrs = init?.headers as Record<string, string>;
        expect(hdrs.Authorization).toBe('Bearer jk_studio_mock');
        return new Response(
          JSON.stringify({
            target: 'poki',
            scopeNotice: 'Generated wrapper only — not a guarantee.',
            headInjections: [
              '<script src="https://game-cdn.poki.com/scripts/v2/poki-sdk.js"></script>',
            ],
            bodyInjections: ['<script src="./juicekit-poki-bridge.js"></script>'],
            files: [{ path: 'juicekit-poki-bridge.js', content: '// mock poki bridge\n' }],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      };
      const pokiRes = await exportCommand({
        inputDir: inDir,
        outputDir: pokiOut,
        target: 'poki',
        gameId: 'sky-hop',
        title: 'Sky Hop',
        apiKey: 'jk_studio_mock',
        fetchImpl: mockFetch,
      });
      expect(pokiRes.filesWritten).toContain('juicekit-poki-bridge.js');
      expect(readFileSync(join(pokiOut, 'index.html'), 'utf8')).toContain('poki-sdk.js');
    } finally {
      rmSync(cwd, { recursive: true, force: true });
    }
  });

  it('creates all 4 editable genre starter kits and each passes auditGame()', () => {
    const cwd = mkdtempSync(join(tmpdir(), 'juicekit-cli-starters-'));
    try {
      for (const starter of STARTER_IDS) {
        const outDir = join(cwd, starter);
        const res = createCommand({ starter, outDir, gameId: `demo-${starter}`, title: starter });
        expect(res.filesWritten).toContain('index.html');
        expect(res.filesWritten).toContain('src/main.ts');
        expect(res.filesWritten).toContain('experience-contract.json');
        const combined =
          readFileSync(join(outDir, 'index.html'), 'utf8') +
          '\n' +
          readFileSync(join(outDir, 'src/main.ts'), 'utf8');
        const audit = auditGame(combined);
        expect(audit.passed).toBe(true);
      }
    } finally {
      rmSync(cwd, { recursive: true, force: true });
    }
  });

  it('runs verifyCommand with auto-detected experience-contract.json and writes verify-report.json', async () => {
    const cwd = mkdtempSync(join(tmpdir(), 'juicekit-cli-verify-'));
    try {
      const gameDir = join(cwd, 'game');
      createCommand({
        starter: 'arcade-canvas',
        outDir: gameDir,
        gameId: 'verify-demo',
        title: 'Verify Demo',
      });
      const outReportPath = join(cwd, 'verify-report.json');
      const report = await verifyCommand({
        dir: gameDir,
        browser: 'never',
        outReportPath,
      });
      expect(report.mode).toBe('static-only');
      expect(report.journey?.passed).toBe(true);
      expect(report.certification.gates).toHaveLength(9);
      const saved = JSON.parse(readFileSync(outReportPath, 'utf8')) as {
        journey?: { passed: boolean };
      };
      expect(saved.journey?.passed).toBe(true);

      const cliOut = execFileSync(
        process.execPath,
        [binPath, 'verify', '--dir', gameDir, '--no-browser'],
        { cwd, encoding: 'utf8' }
      );
      expect(cliOut).toContain('Verify PASS [static-only]');
      expect(cliOut).toContain('Journey: PASS (100%)');
    } finally {
      rmSync(cwd, { recursive: true, force: true });
    }
  });
});
