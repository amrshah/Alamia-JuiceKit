import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it, vi } from 'vitest';
import { createExperienceContract, type WebMcpBridge } from '@alamiasoft/juicekit-schema';
import {
  BotPlaytestRunner,
  auditGame,
  auditRuntimeExperience,
  certifyGamePackage,
  detectRectOverlaps,
  runExperienceJourney,
} from '../src/index.js';
import { verifyGame } from '../src/verify.js';

const demosDir = resolve(dirname(fileURLToPath(import.meta.url)), '../../templates/demos');

describe('auditGame', () => {
  it('passes a compliant JuiceKit HTML game', () => {
    const html = `<!DOCTYPE html><html><head>
      <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
      <script src="https://cdn.juicekit.dev/v1/juicekit.min.js"></script>
    </head><body>
      <div id="juice-overlay"></div>
      <script src="https://juicekit.gamepad.win/kit/juicekit.min.js"></script>
      <script>Juice.init({ theme: 'cyber', audioPack: 'arcade', enableWebMcp: true });</script>
    </body></html>`;
    const report = auditGame(html);
    expect(report.passed).toBe(true);
    expect(report.score).toBe(100);
    expect(report.checks.webMcp).toBe(true);
  });

  it('flags missing viewport-fit, audio unlock, overlay, and small targets', () => {
    const badHtml = `<html><head><link href="https://fonts.googleapis.com/css?family=Inter" rel="stylesheet" />
      <style>button { margin: 0; height: 24px; }</style></head><body><canvas></canvas></body></html>`;
    const report = auditGame(badHtml);
    expect(report.passed).toBe(false);
    const ids = report.issues.map((i) => i.id);
    expect(ids).toContain('viewport-fit');
    expect(ids).toContain('touch-action');
    expect(ids).toContain('overlay-passthrough');
    expect(ids).toContain('audio-unlock');
    expect(ids).toContain('touch-target-size');
    expect(ids).toContain('offline-fonts');
  });

  it('warns on unscrollable modals, missing surface ink, and button nowrap', () => {
    const warnHtml = `<!DOCTYPE html><html><head>
      <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
      <style>
        #juice-overlay { pointer-events: none; touch-action: none; }
        .jui-modal-sheet { overflow-y: auto; background: #fffdf9; }
        .jui-clay-btn { white-space: nowrap; }
      </style>
    </head><body>
      <div id="juice-overlay"></div>
      <script src="https://juicekit.gamepad.win/kit/juicekit.min.js"></script>
      <script>Juice.init({ theme: 'cyber', audioPack: 'arcade', enableWebMcp: true });</script>
    </body></html>`;
    const report = auditGame(warnHtml);
    expect(report.passed).toBe(true);
    expect(report.checks.modalScrollSafe).toBe(false);
    expect(report.checks.explicitSurfaceInk).toBe(false);
    expect(report.checks.buttonWrapSafe).toBe(false);
    const ids = report.issues.map((i) => i.id);
    expect(ids).toContain('modal-scroll-safe');
    expect(ids).toContain('explicit-surface-ink');
    expect(ids).toContain('button-wrap-safe');
  });

  it('catches deep runtime warnings and grades flat prototype lower than polished game', () => {
    const flatProto = `<!DOCTYPE html><html><head>
      <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
      <script src="https://juicekit.gamepad.win/kit/juicekit.min.js"></script>
    </head><body>
      <canvas id="c"></canvas>
      <script>
        Juice.init({ enableWebMcp: true });
        const cx = document.getElementById('c').getContext('2d');
        const ac = new AudioContext();
        const mg = ac.createGain();
        mg.gain.value = v * 3;
        music.ctx = ac;
        hud.healthBar.audio = null;
        document.body.lastElementChild;
        localStorage.setItem('k', '1');
        c.addEventListener('pointerdown', (e) => c.setPointerCapture(e.pointerId));
        function loop(t) { const dt = t - 0; cx.fillRect(0, 0, 10, 10); requestAnimationFrame(loop); }
        loop(0);
      </script>
    </body></html>`;
    const bad = auditGame(flatProto);
    const badIds = bad.issues.map((i) => i.id);
    expect(badIds).toContain('unsafe-pointer-capture');
    expect(badIds).toContain('audio-visibility-recovery');
    expect(badIds).toContain('audio-gain-clipping');
    expect(badIds).toContain('sdk-monkey-patch');
    expect(badIds).toContain('uncaught-local-storage');
    expect(badIds).toContain('unclamped-delta-time');
    expect(badIds).toContain('missing-dpr-scaling');
    expect(badIds).toContain('reduced-motion-support');
    expect(badIds).toContain('flat-canvas-primitives');
    expect(badIds).toContain('missing-canvas-particles');
    expect(badIds).toContain('missing-scene-transitions');
    expect(badIds).toContain('single-channel-audio');
    expect(['C', 'D']).toContain(bad.grade);

    const polished = `<!DOCTYPE html><html><head>
      <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
      <style>
        #juice-overlay { pointer-events: none; touch-action: none; padding: env(safe-area-inset-top); }
        @media (prefers-reduced-motion: reduce) { #juice-overlay { --j-juice: 0; } }
      </style>
    </head><body><div id="juice-overlay"></div><canvas id="c"></canvas>
      <script src="https://juicekit.gamepad.win/kit/juicekit.min.js"></script>
      <script src="https://juicekit.gamepad.win/kit/juicekit-ui.min.js"></script>
      <script>
        Juice.init({ theme: 'cyber', audioPack: 'casual', enableWebMcp: true });
        const gec = JuiceUI.createExperienceContract({ gameId: 'pro', title: 'Pro', profile: 'arcade-meta' });
        const { flow, music } = JuiceUI.createExperience(gec, { bus: Juice.bus, audio: Juice.audio });
        new JuiceUI.SettingsDrawer({ audio: Juice.audio, music });
        Juice.transition('iris', () => {});
        const cx = c.getContext('2d');
        const particles = [];
        try { c.setPointerCapture(1); } catch {}
        function loop(t) {
          const d = window.devicePixelRatio || 1;
          const dt = Math.min(0.05, t);
          const g = cx.createLinearGradient(0, 0, 10, 10);
          cx.fillStyle = g; cx.fillRect(0, 0, d, dt);
          particles.length;
          requestAnimationFrame(loop);
        }
        loop(0);
      </script>
    </body></html>`;
    const good = auditGame(polished);
    expect(good.passed).toBe(true);
    expect(good.score).toBe(100);
    expect(good.craftScore).toBe(100);
    expect(good.grade).toBe('S');
    expect(Object.keys(good.checks)).toHaveLength(27);
  });

  it('requires SDK script/import across CDN, local path, ESM, or bundler and ignores decorative .slot heights', () => {
    const missing = `<!doctype html><html><head>
      <meta name="viewport" content="width=device-width, viewport-fit=cover" />
      <style>.slot { height: 34px; } .jui-combo-ring { height: 34px; }</style>
    </head><body><div id="juice-overlay"></div><script>
      Juice.init({ enableWebMcp: true }); JuiceUI.wire(Juice);
    </script></body></html>`;
    const missRep = auditGame(missing);
    expect(missRep.passed).toBe(false);
    expect(missRep.checks.sdkScriptsLoaded).toBe(false);
    expect(missRep.checks.hitTargets).toBe(true);
    expect(missRep.issues.map((i) => i.id)).toContain('missing-sdk-script');

    const localScripts = `<!doctype html><html><head>
      <meta name="viewport" content="width=device-width, viewport-fit=cover" />
    </head><body><div id="juice-overlay"></div>
      <script src="./kit/juicekit.min.js"></script>
      <script src="./kit/juicekit-ui.min.js"></script>
      <script>Juice.init({ enableWebMcp: true }); JuiceUI.wire(Juice);</script>
    </body></html>`;
    expect(auditGame(localScripts).checks.sdkScriptsLoaded).toBe(true);

    const esmImport = `<!doctype html><html><head>
      <meta name="viewport" content="width=device-width, viewport-fit=cover" />
    </head><body><div id="juice-overlay"></div><script type="module">
      import { Juice } from '../../juicekit.esm.min.js';
      import { createExperience } from '@alamiasoft/juicekit/gec';
      Juice.init({ enableWebMcp: true }); JuiceUI.wire(Juice);
    </script></body></html>`;
    expect(auditGame(esmImport).checks.sdkScriptsLoaded).toBe(true);

    const bundlerEntry = `<!doctype html><html><head>
      <meta name="viewport" content="width=device-width, viewport-fit=cover" />
    </head><body><div id="juice-overlay"></div>
      <script type="module" src="./assets/index.js"></script>
      <script>Juice.init({ enableWebMcp: true }); JuiceUI.wire(Juice);</script>
    </body></html>`;
    expect(auditGame(bundlerEntry).checks.sdkScriptsLoaded).toBe(true);
  });
});

describe('certifyGamePackage', () => {
  const base = {
    id: 'aegis-drift',
    schemaValid: true,
    deterministic: true,
    minReactionWindowMs: 280,
    supportsMobile390x844: true,
    supportsDesktop1280x720: true,
    wcagContrastRatio: 7.2,
    cssIsolated: true,
    assetSizeBytes: 38000,
    audioUnlockPresent: true,
    audioMutePresent: true,
    scoringMonotonic: true,
    endStateReachable: true,
  };

  it('certifies a passing package at 100%', () => {
    const rep = certifyGamePackage(base);
    expect(rep.passed).toBe(true);
    expect(rep.scorePct).toBe(100);
    expect(rep.gates).toHaveLength(8);
  });

  it('fails unfair reaction window or oversized assets', () => {
    const rep = certifyGamePackage({ ...base, minReactionWindowMs: 120, assetSizeBytes: 400000 });
    expect(rep.passed).toBe(false);
    expect(rep.scorePct).toBe(75);
  });
});

describe('BotPlaytestRunner', () => {
  it('handles revive/pause modals and passes without soft-locks', () => {
    let modal: string | null = 'revive';
    let score = 0;
    const bridge: WebMcpBridge = {
      getState: () => ({}),
      getHudSnapshot: () => ({ score }),
      getActiveModal: () => modal,
      getSafeArea: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
      dispatchAction: vi.fn(() => {
        score += 100;
        if (score === 300) modal = 'victory';
        return true;
      }),
      triggerReviveChoice: vi.fn(() => {
        modal = null;
        return true;
      }),
      closeModal: vi.fn(() => {
        modal = null;
        return true;
      }),
    };
    const rep = new BotPlaytestRunner().run(bridge, { maxTicks: 10 });
    expect(rep.passed).toBe(true);
    expect(rep.modalsHandled).toBe(2);
    expect(rep.finalHud).toEqual({ score: 800 });
  });

  it('detects stuck modal soft-locks', () => {
    const stuck: WebMcpBridge = {
      getState: () => ({}),
      getHudSnapshot: () => ({}),
      getActiveModal: () => 'shop',
      getSafeArea: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
      dispatchAction: () => false,
      triggerReviveChoice: () => false,
      closeModal: () => false,
    };
    const rep = new BotPlaytestRunner().run(stuck, { maxTicks: 10, softLockThreshold: 3 });
    expect(rep.passed).toBe(false);
    expect(rep.softLocksDetected[0]).toContain('shop');
  });
});

describe('runExperienceJourney & Gate 9 Certifier', () => {
  it('passes compliant arcade-meta and kids-safe WebMcp adapters and catches duplicate claims', () => {
    const mkMockAdapter = (allowDupClaim = false): WebMcpBridge => {
      let stage = 'launch';
      let outcome: 'win' | 'fail' | null = null;
      let unlocked = 1;
      let claimedDate: string | null = null;
      return {
        getState: () => ({}),
        getHudSnapshot: () => ({}),
        getActiveModal: () => null,
        getSafeArea: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
        triggerReviveChoice: () => false,
        closeModal: () => false,
        getFlowState: () => ({ stage, levelId: unlocked, outcome }),
        getProgress: () => ({ highestUnlockedLevel: unlocked, lastRewardClaimDate: claimedDate }),
        canClaimDailyReward: () => !claimedDate,
        simulateReopen: () => {
          stage = 'home';
          return { highestUnlockedLevel: unlocked, lastRewardClaimDate: claimedDate };
        },
        dispatchAction: (action) => {
          if (action === 'gec:launch') stage = 'home';
          else if (action === 'gec:claim-reward') {
            if (claimedDate && !allowDupClaim) return false;
            claimedDate = '2026-12-25';
            return true;
          } else if (action === 'gec:select-level') stage = 'pre-game';
          else if (action === 'gec:start') stage = 'playing';
          else if (action === 'gec:pause') stage = 'paused';
          else if (action === 'gec:resume') stage = 'playing';
          else if (action === 'gec:win') {
            stage = 'result';
            outcome = 'win';
            unlocked = 2;
          } else if (action === 'gec:post-game') stage = 'post-game';
          else if (action === 'gec:reopen') stage = 'home';
          return true;
        },
      };
    };

    const arcade = createExperienceContract({
      gameId: 'orb',
      title: 'Orb',
      profile: 'arcade-meta',
    });
    const ok = runExperienceJourney(mkMockAdapter(false), arcade);
    expect(ok.passed).toBe(true);
    expect(ok.scorePct).toBe(100);

    const dup = runExperienceJourney(mkMockAdapter(true), arcade);
    expect(dup.passed).toBe(false);
    expect(dup.failures[0]).toContain('daily-reward-guard');

    const cert = certifyGamePackage({
      id: 'orb',
      schemaValid: true,
      deterministic: true,
      minReactionWindowMs: 280,
      supportsMobile390x844: true,
      supportsDesktop1280x720: true,
      wcagContrastRatio: 7.2,
      cssIsolated: true,
      assetSizeBytes: 25000,
      audioUnlockPresent: true,
      audioMutePresent: true,
      scoringMonotonic: true,
      endStateReachable: true,
      experienceJourneyPassed: ok.passed,
    });
    expect(cert.gates).toHaveLength(9);
    expect(cert.passed).toBe(true);
  });
});

describe('verifyGame (closed-loop QA)', () => {
  it('runs static-only verification against frost-bros and sunburst-hop demos', async () => {
    for (const demo of ['frost-bros', 'sunburst-hop']) {
      const report = await verifyGame({
        dir: join(demosDir, demo),
        browser: 'never',
      });
      expect(report.mode).toBe('static-only');
      expect(report.browserRun.executed).toBe(false);
      expect(report.certification.gates.length).toBeGreaterThanOrEqual(8);
      expect(report.scopeNotice).toContain('not a substitute');
      expect(report.audit.checks.viewportFit).toBe(true);
      expect(report.audit.checks.overlayPassthrough).toBe(true);
    }
  });

  it('serves local dir over 127.0.0.1 and synthesizes mocked browserRun results', async () => {
    const tmp = mkdtempSync(join(tmpdir(), 'juicekit-verify-'));
    const reportPath = join(tmp, 'verify-report.json');
    try {
      const okReport = await verifyGame({
        dir: join(demosDir, 'sunburst-hop'),
        outReportPath: reportPath,
        browserRunner: async ({ targetUrl, viewports }) => {
          expect(targetUrl).toMatch(/^http:\/\/127\.0\.0\.1:\d+\/$/);
          const res = await fetch(targetUrl);
          expect(res.ok).toBe(true);
          expect(await res.text()).toContain('Sunburst Hop');
          return {
            executed: true,
            viewports: viewports.map((vp) => ({
              name: vp.name,
              width: vp.width,
              height: vp.height,
              canvasFound: true,
              canvasWidth: vp.width,
              canvasHeight: vp.height,
              overlayPointerEvents: 'none',
              horizontalOverflow: false,
              scrollWidth: vp.width,
              clientWidth: vp.width,
              webMcpDetected: true,
              consoleErrors: [],
              pageErrors: [],
            })),
            consoleErrors: [],
            pageErrors: [],
            webMcpDetected: true,
          };
        },
      });
      expect(okReport.mode).toBe('browser+static');
      expect(okReport.browserRun.webMcpDetected).toBe(true);
      const written = JSON.parse(readFileSync(reportPath, 'utf8')) as { mode: string };
      expect(written.mode).toBe('browser+static');

      const badReport = await verifyGame({
        dir: join(demosDir, 'frost-bros'),
        browserRunner: async ({ viewports }) => ({
          executed: true,
          viewports: viewports.map((vp) => ({
            name: vp.name,
            width: vp.width,
            height: vp.height,
            canvasFound: true,
            canvasWidth: vp.width,
            canvasHeight: vp.height,
            overlayPointerEvents: vp.name === 'mobile-portrait' ? 'auto' : 'none',
            horizontalOverflow: vp.name === 'mobile-portrait',
            scrollWidth: vp.name === 'mobile-portrait' ? vp.width + 40 : vp.width,
            clientWidth: vp.width,
            webMcpDetected: false,
            consoleErrors: ['Uncaught ReferenceError: boom is not defined'],
            pageErrors: [],
          })),
          consoleErrors: ['Uncaught ReferenceError: boom is not defined'],
          pageErrors: [],
          webMcpDetected: false,
        }),
      });
      expect(badReport.passed).toBe(false);
      expect(badReport.mode).toBe('browser+static');
      const ids = badReport.fixSuggestions.map((s) => s.id);
      expect(ids).toContain('browser:console-errors');
      expect(ids).toContain('browser:overflow:mobile-portrait');
      expect(ids).toContain('browser:overlay:mobile-portrait');
      expect(ids).toContain('browser:webmcp');
      const respGate = badReport.certification.gates.find((g) => g.id === 'responsive');
      expect(respGate?.passed).toBe(false);
    } finally {
      rmSync(tmp, { recursive: true, force: true });
    }
  });

  it('detects HUD bounding-box overlaps reproduced from Android screenshot and passes docked 2-row layout (Gap 2)', () => {
    // Reproduces the exact Android screenshot collision where fixed SCORE & Orbs cards overlapped Stage chip and Settings/Pause buttons
    const colliding = detectRectOverlaps([
      { id: 'score-hud', x: 12, y: 10, width: 175, height: 76 },
      { id: 'vitals-hud', x: 198, y: 10, width: 180, height: 76 },
      { id: 'stage-chip', x: 64, y: 68, width: 140, height: 34 },
      { id: 'btn-settings', x: 214, y: 68, width: 44, height: 44 },
      { id: 'btn-pause', x: 266, y: 68, width: 44, height: 44 },
    ]);
    expect(colliding.length).toBeGreaterThanOrEqual(3);
    expect(colliding.some((o) => o.a === 'score-hud' && o.b === 'stage-chip')).toBe(true);
    expect(colliding.some((o) => o.a === 'vitals-hud' && o.b === 'btn-settings')).toBe(true);
    expect(colliding.some((o) => o.a === 'vitals-hud' && o.b === 'btn-pause')).toBe(true);

    const badRuntime = auditRuntimeExperience({
      viewport: { width: 390, height: 844 },
      hudBoxes: [
        { id: 'score-hud', x: 12, y: 10, width: 175, height: 76 },
        { id: 'stage-chip', x: 64, y: 68, width: 140, height: 34 },
      ],
      screensVisited: ['playing'],
      mobileTelemetryVisible: false,
      touchBarVisible: true,
      inputProfile: 'direct-touch',
    });
    expect(badRuntime.passed).toBe(false);
    expect(badRuntime.issues.map((i) => i.id)).toEqual(
      expect.arrayContaining([
        'hud-overlap',
        'missing-gec-screen',
        'missing-mobile-telemetry',
        'unexpected-touch-bar-visibility',
      ])
    );

    // Docked 2-row flex header: zero overlaps, all GEC screens visited, mobile telemetry visible, touch bar hidden by default
    const okRuntime = auditRuntimeExperience({
      viewport: { width: 390, height: 844 },
      hudBoxes: [
        { id: 'score-hud', x: 10, y: 6, width: 178, height: 58 },
        { id: 'vitals-hud', x: 196, y: 6, width: 184, height: 58 },
        { id: 'stage-chip', x: 10, y: 70, width: 210, height: 38 },
        { id: 'btn-settings', x: 284, y: 70, width: 44, height: 44 },
        { id: 'btn-pause', x: 336, y: 70, width: 44, height: 44 },
      ],
      screensVisited: ['launch', 'home', 'playing'],
      mobileTelemetryVisible: true,
      touchBarVisible: false,
      inputProfile: 'direct-touch',
    });
    expect(okRuntime.passed).toBe(true);
    expect(okRuntime.overlaps).toHaveLength(0);
    expect(okRuntime.issues).toHaveLength(0);
  });

  it('warns when arcade-meta declares GEC contract without mounting an executable shell (Gap 5)', () => {
    const headlessOnly = `<!DOCTYPE html><html><head>
      <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
      <script src="juicekit.min.js"></script><script src="juicekit-ui.min.js"></script>
    </head><body><div id="juice-overlay"></div><script>
      Juice.init({ enableWebMcp: true });
      const c = JuiceUI.createExperienceContract({ gameId: 'x', title: 'X', profile: 'arcade-meta' });
      JuiceUI.createExperience(c);
    </script></body></html>`;
    const r1 = auditGame(headlessOnly);
    expect(r1.checks.gecExecutableShell).toBe(false);
    expect(r1.issues.some((i) => i.id === 'gec-executable-shell')).toBe(true);

    const executable = headlessOnly.replace(
      'JuiceUI.createExperience(c);',
      'JuiceUI.createExperience(c); mountProExperienceShell({ contract: c });'
    );
    const r2 = auditGame(executable);
    expect(r2.checks.gecExecutableShell).toBe(true);
    expect(r2.issues.some((i) => i.id === 'gec-executable-shell')).toBe(false);
  });
});
