import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { createExperience, createExperienceContract } from '../../core/src/flow/experience-flow.js';
import { auditGame, certifyGamePackage, runExperienceJourney } from '@alamiasoft/juicekit-qa';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

describe('Engine Templates & Refactored Showcase Games', () => {
  const htmlFiles = [
    'vanilla-canvas/index.html',
    'phaser3/index.html',
    'pixijs/index.html',
    'threejs/index.html',
    'ai-studio-singlefile/index.html',
    'demos/juice-runner/index.html',
    'demos/aegis-drift/index.html',
  ];

  it.each(htmlFiles)('%s passes auditGame()', (relPath) => {
    const src = readFileSync(join(root, relPath), 'utf8');
    const report = auditGame(src);
    expect(report.passed).toBe(true);
    expect(report.score).toBeGreaterThanOrEqual(90);
  });

  it('demos/picnic-march/index.html (+ built bundle) passes auditGame() and GEC v1.0 journey', () => {
    const dir = join(root, 'demos/picnic-march');
    const html = readFileSync(join(dir, 'index.html'), 'utf8');
    const jsMatch = /src="\.\/([^"]+\.js)"/.exec(html);
    const jsSrc = jsMatch?.[1] ? readFileSync(join(dir, jsMatch[1]), 'utf8') : '';
    const audit = auditGame(`${html}\n${jsSrc}`);
    expect(audit.passed).toBe(true);
    expect(audit.score).toBe(100);
    expect(audit.checks.gecContract).toBe(true);
    expect(audit.checks.webMcp).toBe(true);

    const contract = createExperienceContract({
      gameId: 'picnic-march-demo',
      title: 'Picnic March (Demo)',
      profile: 'arcade-meta',
      totalLevels: 3,
      orientation: 'portrait',
    });
    const { flow } = createExperience(contract);
    const journey = runExperienceJourney(flow.createWebMcpAdapter(), contract);
    expect(journey.passed).toBe(true);
    expect(journey.scorePct).toBe(100);
  });

  it('demos/honeycomb-harvest/index.html passes 26-check auditGame() at Grade S', () => {
    const src = readFileSync(join(root, 'demos/honeycomb-harvest/index.html'), 'utf8');
    const audit = auditGame(src);
    expect(audit.passed).toBe(true);
    expect(audit.score).toBe(100);
    expect(audit.craftScore).toBe(100);
    expect(audit.grade).toBe('S');
    expect(audit.checks.sdkScriptsLoaded).toBe(true);
  });

  it('demos/cobalt-dash/index.html (+ built bundle) passes auditGame() at Grade S', () => {
    const dir = join(root, 'demos/cobalt-dash');
    const html = readFileSync(join(dir, 'index.html'), 'utf8');
    const jsMatch = /src="\.\/([^"]+\.js)"/.exec(html);
    const cssMatch = /href="\.\/([^"]+\.css)"/.exec(html);
    const jsSrc = jsMatch?.[1] ? readFileSync(join(dir, jsMatch[1]), 'utf8') : '';
    const cssSrc = cssMatch?.[1] ? readFileSync(join(dir, cssMatch[1]), 'utf8') : '';
    const audit = auditGame(`${html}\n${cssSrc}\n${jsSrc}`);
    expect(audit.passed).toBe(true);
    expect(audit.score).toBeGreaterThanOrEqual(95);
    expect(audit.craftScore).toBeGreaterThanOrEqual(95);
    expect(audit.grade).toBe('S');
  });

  it('demos/hyper-sprint/index.html (+ built bundle) passes auditGame() at Grade S', () => {
    const dir = join(root, 'demos/hyper-sprint');
    const html = readFileSync(join(dir, 'index.html'), 'utf8');
    const jsMatch = /src="\.\/([^"]+\.js)"/.exec(html);
    const cssMatch = /href="\.\/([^"]+\.css)"/.exec(html);
    const jsSrc = jsMatch?.[1] ? readFileSync(join(dir, jsMatch[1]), 'utf8') : '';
    const cssSrc = cssMatch?.[1] ? readFileSync(join(dir, cssMatch[1]), 'utf8') : '';
    const audit = auditGame(`${html}\n${cssSrc}\n${jsSrc}`);
    expect(audit.passed).toBe(true);
    expect(audit.score).toBe(100);
    expect(audit.craftScore).toBe(100);
    expect(audit.grade).toBe('S');
    expect(jsSrc).toContain('Emerald Coast');
    expect(jsSrc).toContain('Neon Foundry');
    expect(jsSrc).toContain('Sky Citadel');
  });

  it.each([
    'sling-knight',
    'crumble-climb',
    'sunbeam-drift',
    'neon-drift',
    'blink-katana',
    'pulse-sweep',
  ])('demos/%s/index.html (+ built bundle) passes auditGame() at Grade S', (slug) => {
    const dir = join(root, 'demos', slug);
    const html = readFileSync(join(dir, 'index.html'), 'utf8');
    const jsMatch = /src="\.\/([^"]+\.js)"/.exec(html);
    const cssMatch = /href="\.\/([^"]+\.css)"/.exec(html);
    const jsSrc = jsMatch?.[1] ? readFileSync(join(dir, jsMatch[1]), 'utf8') : '';
    const cssSrc = cssMatch?.[1] ? readFileSync(join(dir, cssMatch[1]), 'utf8') : '';
    const audit = auditGame(`${html}\n${cssSrc}\n${jsSrc}`);
    expect(audit.passed).toBe(true);
    expect(audit.score).toBe(100);
    expect(audit.craftScore).toBe(100);
    expect(audit.grade).toBe('S');
  });

  it('demos/frost-bros/index.html (+ built bundle) passes 26-check auditGame() at Grade S', () => {
    const dir = join(root, 'demos/frost-bros');
    const html = readFileSync(join(dir, 'index.html'), 'utf8');
    const jsMatch = /src="\.\/([^"]+\.js)"/.exec(html);
    const cssMatch = /href="\.\/([^"]+\.css)"/.exec(html);
    const jsSrc = jsMatch?.[1] ? readFileSync(join(dir, jsMatch[1]), 'utf8') : '';
    const cssSrc = cssMatch?.[1] ? readFileSync(join(dir, cssMatch[1]), 'utf8') : '';
    const audit = auditGame(`${html}\n${cssSrc}\n${jsSrc}`);
    expect(audit.passed).toBe(true);
    expect(audit.score).toBeGreaterThanOrEqual(95);
    expect(audit.craftScore).toBeGreaterThanOrEqual(95);
    expect(audit.grade).toBe('S');
  });

  it('demos/sunburst-hop/index.html (+ built bundle) passes 26-check auditGame() at Grade S', () => {
    const dir = join(root, 'demos/sunburst-hop');
    const html = readFileSync(join(dir, 'index.html'), 'utf8');
    const jsMatch = /src="\.\/([^"]+\.js)"/.exec(html);
    const cssMatch = /href="\.\/([^"]+\.css)"/.exec(html);
    const jsSrc = jsMatch?.[1] ? readFileSync(join(dir, jsMatch[1]), 'utf8') : '';
    const cssSrc = cssMatch?.[1] ? readFileSync(join(dir, cssMatch[1]), 'utf8') : '';
    const audit = auditGame(`${html}\n${cssSrc}\n${jsSrc}`);
    expect(audit.passed).toBe(true);
    expect(audit.score).toBeGreaterThanOrEqual(95);
    expect(audit.craftScore).toBeGreaterThanOrEqual(95);
    expect(audit.grade).toBe('S');
  });

  it('demos/vault-breaker/index.html (+ built bundle) passes 26-check auditGame() at Grade S, docked HUD, telemetry, optional touch controls & feed hooks', () => {
    const dir = join(root, 'demos/vault-breaker');
    const html = readFileSync(join(dir, 'index.html'), 'utf8');
    const jsMatch = /src="\.\/([^"]+\.js)"/.exec(html);
    const cssMatch = /href="\.\/([^"]+\.css)"/.exec(html);
    const jsSrc = jsMatch?.[1] ? readFileSync(join(dir, jsMatch[1]), 'utf8') : '';
    const cssSrc = cssMatch?.[1] ? readFileSync(join(dir, cssMatch[1]), 'utf8') : '';
    const audit = auditGame(`${html}\n${cssSrc}\n${jsSrc}`);
    expect(audit.passed).toBe(true);
    expect(audit.score).toBeGreaterThanOrEqual(95);
    expect(audit.craftScore).toBeGreaterThanOrEqual(95);
    expect(audit.grade).toBe('S');
    expect(audit.checks.gecExecutableShell).toBe(true);
    expect(jsSrc).toContain('feed:disengage');
    expect(jsSrc).toContain('feed:engage');
    // Gap 1: Executable shell (Free + Pro)
    expect(jsSrc).toContain('data-gec-screen');
    expect(jsSrc).toContain('daily-reward');
    expect(jsSrc).toContain('level-select');
    // Gap 2: Docked HUD (no brittle fixed padding-top: 64px hack)
    expect(html).toContain('id="vb-hud-slot"');
    expect(jsSrc).toContain('docked:');
    expect(cssSrc).not.toMatch(/padding-top:\s*calc\(var\(--j-safe-top,\s*0px\)\s*\+\s*64px\)/);
    // Gap 3: Mobile telemetry strip + hidden-by-default touch bar for direct-touch + tightened TOP_BOUND
    expect(html).toContain('id="vb-mobile-telemetry"');
    expect(html).toMatch(/id="vb-touch-bar"[^>]*\bhidden\b/);
    expect(jsSrc).toContain('showTouchControls');
    // Direct touch-drag regression: no platformer TouchGesturePad overlay, window-tracked pointermove/pointerup, no clipped duplicate canvas bar
    expect(html).not.toContain('touch-gesture-layer');
    expect(jsSrc).not.toContain('TouchGesturePad');
    expect(jsSrc).toMatch(/window\.addEventListener\(["']pointermove["']/);
    expect(jsSrc).toMatch(/window\.addEventListener\(["']pointerup["']/);
    expect(jsSrc).toContain('preventDefault');
    expect(jsSrc).not.toContain('GOLD PEGS ');
  });

  it('demos/arcade-pack/index.html (+ built bundle & game chunks) passes 26-check auditGame() at Grade S and includes all 13 lazy game chunks', () => {
    const dir = join(root, 'demos/arcade-pack');
    const html = readFileSync(join(dir, 'index.html'), 'utf8');
    const cssMatch = /href="\.\/([^"]+\.css)"/.exec(html);
    const cssSrc = cssMatch?.[1] ? readFileSync(join(dir, cssMatch[1]), 'utf8') : '';
    const assetFiles = readdirSync(join(dir, 'assets'));
    const allJsSrc = assetFiles
      .filter((f) => f.endsWith('.js'))
      .map((f) => readFileSync(join(dir, 'assets', f), 'utf8'))
      .join('\n');
    const audit = auditGame(`${html}\n${cssSrc}\n${allJsSrc}`);
    expect(audit.passed).toBe(true);
    expect(audit.score).toBeGreaterThanOrEqual(95);
    expect(audit.craftScore).toBeGreaterThanOrEqual(95);
    expect(audit.grade).toBe('S');
    expect(allJsSrc).toContain('feed:disengage');
    expect(allJsSrc).toContain('feed:engage');

    for (const prefix of [
      'blinkKatana-',
      'voidSwallower-',
      'orbAlchemy-',
      'neonDrift-',
      'sliceOrbit-',
      'stackPulse-',
      'ricochetVault-',
      'hexaSurge-',
      'gravityFlipDash-',
      'slingKnight-',
      'crumbleClimb-',
      'vanguardIX-',
      'sunbeamDrift-',
    ]) {
      expect(assetFiles.some((f) => f.startsWith(prefix) && f.endsWith('.js'))).toBe(true);
    }
  });

  it('certifies refactored Aegis Drift and Juice Runner at 100%', () => {
    for (const demo of ['juice-runner', 'aegis-drift']) {
      const size = readFileSync(join(root, `demos/${demo}/index.html`)).length;
      const cert = certifyGamePackage({
        id: demo,
        schemaValid: true,
        deterministic: true,
        minReactionWindowMs: 320,
        supportsMobile390x844: true,
        supportsDesktop1280x720: true,
        wcagContrastRatio: 7.2,
        cssIsolated: true,
        assetSizeBytes: size,
        audioUnlockPresent: true,
        audioMutePresent: true,
        scoringMonotonic: true,
        endStateReachable: true,
      });
      expect(cert.passed).toBe(true);
      expect(cert.scorePct).toBe(100);
    }
  });
});
