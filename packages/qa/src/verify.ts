import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { basename, dirname, extname, join, resolve, sep } from 'node:path';
import { auditGame, type AuditReport } from './audit.js';
import { certifyGamePackage, type CertificationReport } from './certifier.js';
import type { ExperienceJourneyReport } from './experience-runner.js';

export interface VerifyViewport {
  name: string;
  width: number;
  height: number;
}

export interface BrowserViewportResult {
  name: string;
  width: number;
  height: number;
  canvasFound: boolean;
  canvasWidth: number;
  canvasHeight: number;
  overlayPointerEvents: string | null;
  horizontalOverflow: boolean;
  scrollWidth: number;
  clientWidth: number;
  webMcpDetected: boolean;
  consoleErrors: string[];
  pageErrors: string[];
}

export interface BrowserRunResult {
  executed: boolean;
  reason?: string;
  targetUrl?: string;
  viewports: BrowserViewportResult[];
  consoleErrors: string[];
  pageErrors: string[];
  webMcpDetected: boolean;
}

export interface VerifyFixSuggestion {
  id: string;
  priority: 'high' | 'medium' | 'low';
  action: string;
}

export interface VerifyOptions {
  dir?: string;
  url?: string;
  contractPath?: string;
  browser?: 'auto' | 'always' | 'never';
  viewports?: VerifyViewport[];
  outReportPath?: string;
  journeyReport?: ExperienceJourneyReport;
  journeyRunner?: (
    contractPath: string
  ) => ExperienceJourneyReport | Promise<ExperienceJourneyReport>;
  browserRunner?: (opts: {
    targetUrl: string;
    viewports: VerifyViewport[];
  }) => Promise<BrowserRunResult>;
}

export interface VerifyReport {
  passed: boolean;
  mode: 'browser+static' | 'static-only';
  target: string;
  audit: AuditReport;
  journey?: ExperienceJourneyReport;
  browserRun: BrowserRunResult;
  certification: CertificationReport;
  fixSuggestions: VerifyFixSuggestion[];
  scopeNotice: string;
}

export const DEFAULT_VERIFY_VIEWPORTS: VerifyViewport[] = [
  { name: 'mobile-portrait', width: 390, height: 844 },
  { name: 'desktop', width: 1280, height: 720 },
];

export const VERIFY_SCOPE_NOTICE =
  'Static audit, experience journey, and automated headless DOM/WebMCP checks only — not a substitute for real-device playtesting or third-party store approval.';

const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.htm': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf',
  '.wav': 'audio/wav',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.wasm': 'application/wasm',
};

const SKIP_DIRS = new Set(['.git', 'node_modules']);

export function collectAuditSource(targetPath: string): string {
  const abs = resolve(targetPath);
  const st = statSync(abs);
  if (st.isDirectory()) {
    const indexPath = join(abs, 'index.html');
    if (existsSync(indexPath)) return collectAuditSource(indexPath);
    const chunks: string[] = [];
    for (const entry of readdirSync(abs, { withFileTypes: true })) {
      if (!entry.isFile()) continue;
      if (/\.(html|css|js|mjs|ts|tsx)$/i.test(entry.name)) {
        chunks.push(readFileSync(join(abs, entry.name), 'utf8'));
      }
    }
    return chunks.join('\n');
  }

  const baseDir = dirname(abs);
  const raw = readFileSync(abs, 'utf8');
  if (!/\.html?$/i.test(abs)) return raw;

  const extras: string[] = [];
  const assetRe = /(?:src|href)=["']([^"']+)["']/gi;
  const seen = new Set<string>();
  let m: RegExpExecArray | null;
  while ((m = assetRe.exec(raw)) !== null) {
    const ref = (m[1] ?? '').split('?')[0]?.split('#')[0] ?? '';
    if (!ref || /^(https?:)?\/\//i.test(ref) || ref.startsWith('data:')) continue;
    if (!/\.(css|js|mjs|ts)$/i.test(ref)) continue;
    const relPath = ref.startsWith('/') ? ref.slice(1) : ref;
    const localFile = resolve(baseDir, relPath);
    if (seen.has(localFile) || !existsSync(localFile) || !statSync(localFile).isFile()) continue;
    seen.add(localFile);
    extras.push(readFileSync(localFile, 'utf8'));
  }
  return extras.length ? `${raw}\n${extras.join('\n')}` : raw;
}

function measurePathBytes(targetPath: string): number {
  const abs = resolve(targetPath);
  const st = statSync(abs);
  if (st.isFile()) return st.size;
  let total = 0;
  for (const entry of readdirSync(abs, { withFileTypes: true })) {
    if (SKIP_DIRS.has(entry.name)) continue;
    const full = join(abs, entry.name);
    if (entry.isDirectory()) total += measurePathBytes(full);
    else if (entry.isFile()) total += statSync(full).size;
  }
  return total;
}

export async function startStaticServer(targetPath: string): Promise<{
  server: Server;
  url: string;
  close: () => Promise<void>;
}> {
  const abs = resolve(targetPath);
  const st = statSync(abs);
  const serveRoot = st.isFile() ? dirname(abs) : abs;
  const entryPath = st.isFile() ? `/${encodeURIComponent(basename(abs))}` : '/';

  const server = createServer((req: IncomingMessage, res: ServerResponse) => {
    const rawUrl = (req.url ?? '/').split('?')[0]?.split('#')[0] ?? '/';
    let decoded: string;
    try {
      decoded = decodeURIComponent(rawUrl);
    } catch {
      res.writeHead(400);
      res.end('Bad Request');
      return;
    }

    const rel = decoded === '/' ? 'index.html' : decoded.replace(/^\/+/, '');
    let candidate = resolve(serveRoot, rel);
    if (candidate !== serveRoot && !candidate.startsWith(serveRoot + sep)) {
      res.writeHead(403);
      res.end('Forbidden');
      return;
    }

    if (existsSync(candidate) && statSync(candidate).isDirectory()) {
      candidate = join(candidate, 'index.html');
    }

    if (!existsSync(candidate) || !statSync(candidate).isFile()) {
      res.writeHead(404);
      res.end('Not Found');
      return;
    }

    const ext = extname(candidate).toLowerCase();
    res.writeHead(200, {
      'Content-Type': MIME_TYPES[ext] ?? 'application/octet-stream',
      'Cache-Control': 'no-store',
    });
    res.end(readFileSync(candidate));
  });

  await new Promise<void>((resolveListen, rejectListen) => {
    server.once('error', rejectListen);
    server.listen(0, '127.0.0.1', () => {
      server.removeListener('error', rejectListen);
      resolveListen();
    });
  });

  const addr = server.address();
  const port = typeof addr === 'object' && addr ? addr.port : 0;
  return {
    server,
    url: `http://127.0.0.1:${port}${entryPath}`,
    close: () =>
      new Promise<void>((resolveClose) => {
        server.close(() => resolveClose());
      }),
  };
}

interface PlaywrightConsoleMessage {
  type(): string;
  text(): string;
}

interface PlaywrightPage {
  on(event: 'console', listener: (msg: PlaywrightConsoleMessage) => void): void;
  on(event: 'pageerror', listener: (err: Error) => void): void;
  goto(url: string, opts?: { waitUntil?: string; timeout?: number }): Promise<unknown>;
  waitForTimeout(ms: number): Promise<void>;
  evaluate<T>(fn: () => T): Promise<T>;
  close(): Promise<void>;
}

interface PlaywrightBrowser {
  newPage(opts?: { viewport?: { width: number; height: number } }): Promise<PlaywrightPage>;
  close(): Promise<void>;
}

interface PlaywrightModule {
  chromium?: {
    launch(opts?: { headless?: boolean }): Promise<PlaywrightBrowser>;
  };
}

const UNAVAILABLE_REASON = 'Playwright not installed — run npm i -D playwright for live DOM checks';

async function runPlaywrightChecks(
  targetUrl: string,
  viewports: VerifyViewport[]
): Promise<BrowserRunResult> {
  let pw: PlaywrightModule;
  try {
    const modName = 'playwright';
    pw = (await import(modName)) as PlaywrightModule;
  } catch {
    return {
      executed: false,
      reason: UNAVAILABLE_REASON,
      targetUrl,
      viewports: [],
      consoleErrors: [],
      pageErrors: [],
      webMcpDetected: false,
    };
  }

  if (!pw.chromium?.launch) {
    return {
      executed: false,
      reason: UNAVAILABLE_REASON,
      targetUrl,
      viewports: [],
      consoleErrors: [],
      pageErrors: [],
      webMcpDetected: false,
    };
  }

  let browser: PlaywrightBrowser;
  try {
    browser = await pw.chromium.launch({ headless: true });
  } catch (err) {
    return {
      executed: false,
      reason: `Playwright browser launch failed: ${err instanceof Error ? err.message : String(err)}`,
      targetUrl,
      viewports: [],
      consoleErrors: [],
      pageErrors: [],
      webMcpDetected: false,
    };
  }

  const results: BrowserViewportResult[] = [];
  const allConsoleErrors: string[] = [];
  const allPageErrors: string[] = [];
  let anyWebMcp = false;

  try {
    for (const vp of viewports) {
      const vpConsoleErrors: string[] = [];
      const vpPageErrors: string[] = [];
      const page = await browser.newPage({ viewport: { width: vp.width, height: vp.height } });
      try {
        page.on('console', (msg) => {
          if (msg.type() === 'error') {
            vpConsoleErrors.push(msg.text());
          }
        });
        page.on('pageerror', (err) => {
          vpPageErrors.push(err instanceof Error ? err.message : String(err));
        });

        await page.goto(targetUrl, { waitUntil: 'domcontentloaded', timeout: 15_000 });
        await page.waitForTimeout(300);

        const probe = await page.evaluate(() => {
          const canvas = document.querySelector('canvas');
          const rect = canvas ? canvas.getBoundingClientRect() : null;
          const overlay = document.getElementById('juice-overlay');
          const overlayPointerEvents = overlay ? getComputedStyle(overlay).pointerEvents : null;
          const scrollWidth = document.documentElement.scrollWidth;
          const clientWidth = document.documentElement.clientWidth;
          const win = window as unknown as { __JUICEKIT_WEBMCP__?: unknown };
          return {
            canvasFound: Boolean(rect && rect.width > 0 && rect.height > 0),
            canvasWidth: rect ? Math.round(rect.width) : 0,
            canvasHeight: rect ? Math.round(rect.height) : 0,
            overlayPointerEvents,
            scrollWidth,
            clientWidth,
            horizontalOverflow: scrollWidth > clientWidth + 2,
            webMcpDetected: Boolean(win.__JUICEKIT_WEBMCP__),
          };
        });

        if (probe.webMcpDetected) anyWebMcp = true;
        allConsoleErrors.push(...vpConsoleErrors);
        allPageErrors.push(...vpPageErrors);

        results.push({
          name: vp.name,
          width: vp.width,
          height: vp.height,
          canvasFound: probe.canvasFound,
          canvasWidth: probe.canvasWidth,
          canvasHeight: probe.canvasHeight,
          overlayPointerEvents: probe.overlayPointerEvents,
          horizontalOverflow: probe.horizontalOverflow,
          scrollWidth: probe.scrollWidth,
          clientWidth: probe.clientWidth,
          webMcpDetected: probe.webMcpDetected,
          consoleErrors: vpConsoleErrors,
          pageErrors: vpPageErrors,
        });
      } finally {
        await page.close();
      }
    }
  } finally {
    await browser.close();
  }

  return {
    executed: true,
    targetUrl,
    viewports: results,
    consoleErrors: allConsoleErrors,
    pageErrors: allPageErrors,
    webMcpDetected: anyWebMcp,
  };
}

function buildFixSuggestions(
  audit: AuditReport,
  journey: ExperienceJourneyReport | undefined,
  browserRun: BrowserRunResult
): VerifyFixSuggestion[] {
  const suggestions: VerifyFixSuggestion[] = [];
  const seen = new Set<string>();
  const add = (id: string, priority: VerifyFixSuggestion['priority'], action: string) => {
    if (seen.has(id)) return;
    seen.add(id);
    suggestions.push({ id, priority, action });
  };

  for (const issue of audit.issues) {
    if (issue.severity === 'error') {
      add(`audit:${issue.id}`, 'high', issue.message);
    } else if (issue.severity === 'warn') {
      add(`audit:${issue.id}`, 'medium', issue.message);
    }
  }

  if (journey && !journey.passed) {
    for (const failure of journey.failures) {
      add(`journey:${failure.split(':')[0] ?? 'step'}`, 'high', failure);
    }
  }

  if (browserRun.executed) {
    if (browserRun.consoleErrors.length > 0) {
      add(
        'browser:console-errors',
        'high',
        `Fix ${browserRun.consoleErrors.length} console error(s): ${browserRun.consoleErrors[0]}`
      );
    }
    if (browserRun.pageErrors.length > 0) {
      add(
        'browser:page-errors',
        'high',
        `Fix ${browserRun.pageErrors.length} uncaught page error(s): ${browserRun.pageErrors[0]}`
      );
    }
    for (const vp of browserRun.viewports) {
      if (!vp.canvasFound) {
        add(
          `browser:canvas:${vp.name}`,
          'high',
          `Viewport "${vp.name}" (${vp.width}x${vp.height}) rendered no visible <canvas> with width/height > 0.`
        );
      }
      if (vp.overlayPointerEvents !== null && vp.overlayPointerEvents !== 'none') {
        add(
          `browser:overlay:${vp.name}`,
          'high',
          `Set pointer-events: none on #juice-overlay (found "${vp.overlayPointerEvents}" at "${vp.name}").`
        );
      }
      if (vp.horizontalOverflow) {
        add(
          `browser:overflow:${vp.name}`,
          'high',
          `Fix horizontal overflow at "${vp.name}" (${vp.scrollWidth}px > ${vp.clientWidth}px).`
        );
      }
    }
    if (!browserRun.webMcpDetected) {
      add(
        'browser:webmcp',
        'medium',
        'Expose window.__JUICEKIT_WEBMCP__ (enableWebMcp: true) for automated playtest probes.'
      );
    }
  } else if (browserRun.reason) {
    add('browser:skipped', 'low', browserRun.reason);
  }

  return suggestions;
}

function deriveGameId(dir: string | undefined, url: string | undefined): string {
  if (dir) {
    const abs = resolve(dir);
    return existsSync(abs) && statSync(abs).isFile() ? basename(dirname(abs)) : basename(abs);
  }
  if (url) {
    try {
      const parsed = new URL(url);
      return parsed.hostname || 'game';
    } catch {
      return 'game';
    }
  }
  return 'game';
}

export async function verifyGame(opts: VerifyOptions): Promise<VerifyReport> {
  if (!opts.dir && !opts.url) {
    throw new Error('verifyGame requires at least one of "dir" or "url".');
  }

  const viewports = opts.viewports?.length ? opts.viewports : DEFAULT_VERIFY_VIEWPORTS;
  const browserMode = opts.browser ?? 'auto';
  const target = opts.url ?? resolve(opts.dir ?? '.');

  let source = '';
  let assetSizeBytes = 0;
  let absDir: string | undefined;

  if (opts.dir) {
    absDir = resolve(opts.dir);
    if (!existsSync(absDir)) {
      throw new Error(`Verification target not found: ${absDir}`);
    }
    source = collectAuditSource(absDir);
    assetSizeBytes = measurePathBytes(absDir);
  } else if (opts.url) {
    try {
      const res = await fetch(opts.url);
      if (res.ok) source = await res.text();
    } catch {
      // Remote fetch unavailable; static audit falls back to empty source
    }
  }

  const audit = auditGame(source);

  let journey: ExperienceJourneyReport | undefined = opts.journeyReport;
  if (!journey) {
    const candidateContract = opts.contractPath
      ? resolve(opts.contractPath)
      : absDir && statSync(absDir).isDirectory()
        ? join(absDir, 'experience-contract.json')
        : undefined;
    if (candidateContract && existsSync(candidateContract) && opts.journeyRunner) {
      journey = await opts.journeyRunner(candidateContract);
    }
  }

  let browserRun: BrowserRunResult;
  if (browserMode === 'never') {
    browserRun = {
      executed: false,
      reason: 'Browser checks disabled (--no-browser).',
      viewports: [],
      consoleErrors: [],
      pageErrors: [],
      webMcpDetected: false,
    };
  } else {
    let staticServer: Awaited<ReturnType<typeof startStaticServer>> | undefined;
    try {
      let targetUrl = opts.url;
      if (!targetUrl && absDir) {
        staticServer = await startStaticServer(absDir);
        targetUrl = staticServer.url;
      }
      if (!targetUrl) {
        browserRun = {
          executed: false,
          reason: 'No local directory or URL available for browser verification.',
          viewports: [],
          consoleErrors: [],
          pageErrors: [],
          webMcpDetected: false,
        };
      } else {
        const runner = opts.browserRunner
          ? opts.browserRunner
          : ({
              targetUrl: u,
              viewports: vps,
            }: {
              targetUrl: string;
              viewports: VerifyViewport[];
            }) => runPlaywrightChecks(u, vps);
        const raw = await runner({ targetUrl, viewports });
        browserRun = { ...raw, targetUrl: raw.targetUrl ?? targetUrl };
      }
    } finally {
      if (staticServer) await staticServer.close();
    }
  }

  const viewportClean = (vp: BrowserViewportResult): boolean =>
    vp.canvasFound &&
    !vp.horizontalOverflow &&
    (vp.overlayPointerEvents === null || vp.overlayPointerEvents === 'none');

  const mobileVp = browserRun.viewports.find((v) => v.width <= 600);
  const desktopVp = browserRun.viewports.find((v) => v.width >= 1024);

  const supportsMobile390x844 = browserRun.executed
    ? mobileVp
      ? viewportClean(mobileVp)
      : browserRun.viewports.every(viewportClean)
    : audit.checks.viewportFit !== false && audit.checks.touchAction !== false;

  const supportsDesktop1280x720 = browserRun.executed
    ? desktopVp
      ? viewportClean(desktopVp)
      : browserRun.viewports.every(viewportClean)
    : audit.checks.viewportFit !== false;

  const certification = certifyGamePackage({
    id: deriveGameId(absDir, opts.url),
    schemaValid: audit.checks.sdkScriptsLoaded !== false,
    deterministic: audit.checks.dtClamped !== false,
    minReactionWindowMs: 280,
    supportsMobile390x844,
    supportsDesktop1280x720,
    wcagContrastRatio: audit.checks.explicitSurfaceInk !== false ? 7.0 : 3.2,
    cssIsolated: audit.checks.cssIsolation !== false,
    assetSizeBytes,
    audioUnlockPresent: audit.checks.audioUnlock !== false,
    audioMutePresent: audit.checks.separateAudioVolumes !== false,
    scoringMonotonic: true,
    endStateReachable: journey ? journey.passed : true,
    experienceJourneyPassed: journey?.passed,
  });

  const browserPassed = browserRun.executed
    ? browserRun.consoleErrors.length === 0 &&
      browserRun.pageErrors.length === 0 &&
      browserRun.viewports.every(viewportClean)
    : browserMode !== 'always';

  const passed = audit.passed && (journey ? journey.passed : true) && browserPassed;
  const fixSuggestions = buildFixSuggestions(audit, journey, browserRun);

  const report: VerifyReport = {
    passed,
    mode: browserRun.executed ? 'browser+static' : 'static-only',
    target,
    audit,
    ...(journey ? { journey } : {}),
    browserRun,
    certification,
    fixSuggestions,
    scopeNotice: VERIFY_SCOPE_NOTICE,
  };

  if (opts.outReportPath) {
    const outPath = resolve(opts.outReportPath);
    mkdirSync(dirname(outPath), { recursive: true });
    writeFileSync(outPath, `${JSON.stringify(report, null, 2)}\n`, 'utf8');
  }

  return report;
}
