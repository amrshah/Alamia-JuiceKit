import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { FONT_PACKS, listFontPacks, ThemeEngine } from '@alamiasoft/juicekit';
import { createExperience, ProgressStore } from '@alamiasoft/juicekit/gec';
import {
  REFERENCE_SKIN_PACKS,
  compileArtPrompt,
  createArtProvider,
  importSkinPack,
  type ArtProviderDriver,
  type ArtRecipe,
  type SkinImportFormat,
  type SkinImportResult,
} from '@alamiasoft/juicekit-art';
import {
  auditGame,
  runExperienceJourney,
  type AuditReport,
  type ExperienceJourneyReport,
} from '@alamiasoft/juicekit-qa';
import {
  collectAuditSource,
  verifyGame,
  type VerifyOptions,
  type VerifyReport,
} from '@alamiasoft/juicekit-qa/node';
import {
  createExperienceContract,
  ExperienceContractSchema,
  generateExperienceTestPlan,
  JuiceKitConfigSchema,
  THEME_PRESETS,
  type ComponentManifest,
  type ExperienceContract,
  type ExperienceTestPlan,
  type FontPackDefinition,
  type GecProfile,
  type JuiceKitConfig,
  type RegistryIndexEntry,
  type SupportedEngine,
  type ThemePresetName,
} from '@alamiasoft/juicekit-schema';
import {
  fetchComponentManifest,
  fetchRegistryIndex,
  type RegistryClientOptions,
} from './registry-client.js';
import { buildStarterTemplate, STARTER_IDS, type StarterId } from './starters.js';

export { STARTER_IDS, type StarterId };

export const DEFAULT_AUTH_PATH = join(homedir(), '.juicekit', 'auth.json');

function readConfig(cwd: string): JuiceKitConfig {
  const cfgPath = join(resolve(cwd), 'juicekit.json');
  if (!existsSync(cfgPath)) {
    throw new Error(`juicekit.json not found in ${cwd}. Run "juicekit init" first.`);
  }
  return JuiceKitConfigSchema.parse(JSON.parse(readFileSync(cfgPath, 'utf8')));
}

function writeConfig(cwd: string, cfg: JuiceKitConfig): string {
  const cfgPath = join(resolve(cwd), 'juicekit.json');
  writeFileSync(cfgPath, JSON.stringify(cfg, null, 2) + '\n', 'utf8');
  return cfgPath;
}

export function readSavedApiKey(authPath = DEFAULT_AUTH_PATH): string | undefined {
  if (process.env.JUICEKIT_API_KEY) return process.env.JUICEKIT_API_KEY;
  if (!existsSync(authPath)) return undefined;
  try {
    const parsed = JSON.parse(readFileSync(authPath, 'utf8')) as { apiKey?: string };
    return parsed.apiKey;
  } catch {
    return undefined;
  }
}

export function loginCommand(opts: { apiKey: string; authPath?: string }): string {
  const target = opts.authPath ?? DEFAULT_AUTH_PATH;
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(
    target,
    JSON.stringify({ apiKey: opts.apiKey.trim(), savedAt: new Date().toISOString() }, null, 2) +
      '\n',
    'utf8'
  );
  return target;
}

export async function listCommand(
  opts: RegistryClientOptions & { pack?: string; tier?: string }
): Promise<RegistryIndexEntry[]> {
  const idx = await fetchRegistryIndex(opts);
  return idx.components.filter((c) => {
    if (opts.pack && c.pack !== opts.pack) return false;
    if (opts.tier && c.tier !== opts.tier) return false;
    return true;
  });
}

export async function addCommand(opts: {
  cwd: string;
  names: string[];
  registry?: string;
  apiKey?: string;
  allowLocalPro?: boolean;
}): Promise<{ installed: string[]; filesWritten: string[] }> {
  const cfg = readConfig(opts.cwd);
  const clientOpts: RegistryClientOptions = {
    registry: opts.registry ?? cfg.registryUrl,
    apiKey: opts.apiKey ?? readSavedApiKey(),
    allowLocalPro: opts.allowLocalPro,
  };
  const index = await fetchRegistryIndex(clientOpts);
  const byName = new Map(index.components.map((c) => [c.name, c]));

  const resolvedOrder: ComponentManifest[] = [];
  const visited = new Set<string>();

  const resolveDeps = async (name: string): Promise<void> => {
    if (visited.has(name)) return;
    const entry = byName.get(name);
    if (!entry) throw new Error(`Component "${name}" not found in registry.`);
    visited.add(name);
    const manifest = await fetchComponentManifest(name, entry.tier, clientOpts);
    for (const dep of manifest.registryDependencies) {
      await resolveDeps(dep);
    }
    resolvedOrder.push(manifest);
  };

  for (const name of opts.names) await resolveDeps(name);

  const outBase = resolve(opts.cwd, cfg.outDir);
  const filesWritten: string[] = [];
  for (const manifest of resolvedOrder) {
    for (const file of manifest.files) {
      const dest = join(outBase, file.path);
      mkdirSync(dirname(dest), { recursive: true });
      writeFileSync(dest, file.content, 'utf8');
      filesWritten.push(dest);
    }
    cfg.installed[manifest.name] = manifest.version;
  }

  writeConfig(opts.cwd, cfg);
  return { installed: resolvedOrder.map((m) => m.name), filesWritten };
}

export async function initCommand(opts: {
  cwd: string;
  engine?: SupportedEngine;
  outDir?: string;
  theme?: ThemePresetName;
  registry: string;
  allowLocalPro?: boolean;
}): Promise<{ configPath: string; installed: string[] }> {
  mkdirSync(resolve(opts.cwd), { recursive: true });
  const cfg: JuiceKitConfig = {
    $schema: 'https://juicekit.gamepad.win/schema/config.json',
    engine: opts.engine ?? 'vanilla',
    outDir: opts.outDir ?? 'src/game-ui',
    theme: opts.theme ?? 'cyber',
    fonts: 'system',
    locale: 'en',
    registryUrl: opts.registry.startsWith('http')
      ? opts.registry
      : 'https://juicekit.gamepad.win/api/registry',
    installed: {},
  };
  const configPath = writeConfig(opts.cwd, cfg);
  const added = await addCommand({
    cwd: opts.cwd,
    names: ['theme-tokens', 'audio-synth'],
    registry: opts.registry,
    allowLocalPro: opts.allowLocalPro,
  });
  return { configPath, installed: added.installed };
}

export function themeCommand(opts: { cwd: string; presetOrFile: string }): {
  cssPath: string;
  preset: string;
} {
  const cfg = readConfig(opts.cwd);
  const engine = new ThemeEngine();
  if ((THEME_PRESETS as readonly string[]).includes(opts.presetOrFile)) {
    engine.setPreset(opts.presetOrFile as ThemePresetName);
    cfg.theme = opts.presetOrFile as ThemePresetName;
  } else {
    const filePath = resolve(opts.cwd, opts.presetOrFile);
    const raw = JSON.parse(readFileSync(filePath, 'utf8')) as {
      theme?: Parameters<ThemeEngine['update']>[0];
    };
    engine.update(raw.theme ?? (raw as Parameters<ThemeEngine['update']>[0]));
    cfg.theme = 'custom';
  }
  const cssPath = join(resolve(opts.cwd, cfg.outDir), 'theme-override.css');
  mkdirSync(dirname(cssPath), { recursive: true });
  writeFileSync(cssPath, engine.exportCSS() + '\n', 'utf8');
  writeConfig(opts.cwd, cfg);
  return { cssPath, preset: cfg.theme };
}

export type FileDiffStatus = 'unchanged' | 'modified' | 'missing';

export async function diffCommand(opts: {
  cwd: string;
  name: string;
  registry?: string;
  apiKey?: string;
  allowLocalPro?: boolean;
}): Promise<Array<{ path: string; status: FileDiffStatus }>> {
  const cfg = readConfig(opts.cwd);
  const clientOpts: RegistryClientOptions = {
    registry: opts.registry ?? cfg.registryUrl,
    apiKey: opts.apiKey ?? readSavedApiKey(),
    allowLocalPro: opts.allowLocalPro,
  };
  const index = await fetchRegistryIndex(clientOpts);
  const entry = index.components.find((c) => c.name === opts.name);
  if (!entry) throw new Error(`Component "${opts.name}" not found in registry.`);
  const manifest = await fetchComponentManifest(opts.name, entry.tier, clientOpts);
  const outBase = resolve(opts.cwd, cfg.outDir);

  return manifest.files.map((f) => {
    const localPath = join(outBase, f.path);
    if (!existsSync(localPath)) return { path: f.path, status: 'missing' as const };
    const local = readFileSync(localPath, 'utf8');
    return { path: f.path, status: local === f.content ? 'unchanged' : 'modified' };
  });
}

export function fontListCommand(): FontPackDefinition[] {
  return listFontPacks();
}

export async function fontAddCommand(opts: {
  cwd: string;
  packId: string;
  outDir?: string;
  selfHost?: boolean;
  fetchImpl?: typeof fetch;
}): Promise<{
  cssPath: string;
  fontFiles: string[];
  pack: FontPackDefinition;
  selfHosted: boolean;
}> {
  const pack = (FONT_PACKS as Record<string, FontPackDefinition>)[opts.packId];
  if (!pack) {
    const valid = Object.keys(FONT_PACKS).join(', ');
    throw new Error(`Unknown font pack "${opts.packId}". Valid packs: ${valid}`);
  }

  let baseOut = opts.outDir;
  if (!baseOut) {
    const cfgPath = join(resolve(opts.cwd), 'juicekit.json');
    if (existsSync(cfgPath)) {
      baseOut = readConfig(opts.cwd).outDir;
    } else {
      baseOut = 'src/game-ui';
    }
  }

  const fontsRoot = join(resolve(opts.cwd), baseOut, 'fonts');
  mkdirSync(fontsRoot, { recursive: true });
  const fontFiles: string[] = [];
  let fontFaceCss = '';
  let selfHosted = false;

  if (opts.selfHost && pack.googleCss) {
    const doFetch = opts.fetchImpl ?? fetch;
    const cssRes = await doFetch(pack.googleCss, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
      },
    });
    if (!cssRes.ok) {
      throw new Error(`Failed to fetch font stylesheet (${cssRes.status}) for "${pack.id}".`);
    }
    let remoteCss = await cssRes.text();
    const packDir = join(fontsRoot, pack.id);
    mkdirSync(packDir, { recursive: true });

    const urlMatches = [
      ...new Set(remoteCss.match(/https:\/\/[^)'"]+\.woff2(?:\?[^)'"]*)?/g) ?? []),
    ];
    for (let i = 0; i < urlMatches.length; i++) {
      const url = urlMatches[i];
      if (!url) continue;
      const binRes = await doFetch(url);
      if (!binRes.ok) {
        throw new Error(`Failed to download font binary (${binRes.status}): ${url}`);
      }
      const fileName = `${pack.id}-${i + 1}.woff2`;
      const filePath = join(packDir, fileName);
      writeFileSync(filePath, Buffer.from(await binRes.arrayBuffer()));
      fontFiles.push(filePath);
      remoteCss = remoteCss.split(url).join(`./${pack.id}/${fileName}`);
    }
    fontFaceCss = `${remoteCss.trim()}\n\n`;
    selfHosted = fontFiles.length > 0;
  } else {
    fontFaceCss = `/* Font pack: ${pack.name} (${pack.genre}) — SIL OFL / Apache-2.0
 * Optional Google Fonts URL (opt-in): ${pack.googleCss ?? 'N/A'}
 * For 100% offline builds, run: npx juicekit font add ${pack.id} --self-host
 */\n\n`;
  }

  const css = `${fontFaceCss}@layer juicekit {
  :root,
  #juice-overlay {
    --j-font-display: ${pack.display};
    --j-font-body: ${pack.body};
    --j-font-mono: ${pack.mono};
  }
  .jui-tabular {
    font-variant-numeric: tabular-nums;
  }
}
`;
  const cssPath = join(fontsRoot, `${pack.id}.css`);
  writeFileSync(cssPath, css, 'utf8');
  return { cssPath, fontFiles, pack, selfHosted };
}

export function skinListCommand() {
  return REFERENCE_SKIN_PACKS;
}

export function skinImportCommand(opts: {
  inputPath: string;
  outDir: string;
  id?: string;
  name?: string;
  format?: SkinImportFormat;
  chromaHex?: string;
  grid?: { cols: number; rows: number };
  fontPack?: string;
}): SkinImportResult {
  return importSkinPack(opts);
}

export function artPromptCommand(opts: {
  style?: string;
  recipe: ArtRecipe;
  subject: string;
  provider?: ArtProviderDriver;
}) {
  const compiled = compileArtPrompt({
    style: opts.style,
    recipe: opts.recipe,
    subject: opts.subject,
  });
  return createArtProvider(opts.provider ?? 'manual').prepare(compiled);
}

export function gecInitCommand(opts: {
  cwd: string;
  gameId?: string;
  title?: string;
  profile?: GecProfile;
  totalLevels?: number;
  outDir?: string;
}): {
  contractPath: string;
  testPlanPath: string;
  contract: ExperienceContract;
  testPlan: ExperienceTestPlan;
} {
  const dir = resolve(opts.cwd, opts.outDir ?? '.');
  mkdirSync(dir, { recursive: true });
  const contract = createExperienceContract({
    gameId: opts.gameId ?? 'my-juicekit-game',
    title: opts.title ?? 'My JuiceKit Game',
    profile: opts.profile ?? 'arcade-meta',
    totalLevels: opts.totalLevels,
  });
  const testPlan = generateExperienceTestPlan(contract);
  const contractPath = join(dir, 'experience-contract.json');
  const testPlanPath = join(dir, 'experience-test-plan.json');
  writeFileSync(contractPath, JSON.stringify(contract, null, 2) + '\n', 'utf8');
  writeFileSync(testPlanPath, JSON.stringify(testPlan, null, 2) + '\n', 'utf8');
  return { contractPath, testPlanPath, contract, testPlan };
}

export function gecVerifyCommand(contractPath: string): {
  contract: ExperienceContract;
  report: ExperienceJourneyReport;
} {
  const contract = ExperienceContractSchema.parse(
    JSON.parse(readFileSync(resolve(contractPath), 'utf8'))
  );
  const store = new ProgressStore({ storageKey: contract.persistence.storageKey });
  const { flow } = createExperience(contract, { store });
  const report = runExperienceJourney(flow.createWebMcpAdapter(), contract);
  return { contract, report };
}

export function auditCommand(filePath: string): AuditReport {
  return auditGame(collectAuditSource(filePath));
}

export async function verifyCommand(
  opts: Omit<VerifyOptions, 'journeyRunner'>
): Promise<VerifyReport> {
  return verifyGame({
    ...opts,
    journeyRunner: (contractPath) => gecVerifyCommand(contractPath).report,
  });
}

export type CliExportTarget = 'pwa' | 'poki' | 'crazygames' | 'android-twa' | 'gamepad-win';

const EXPORT_SCOPE_NOTICE =
  'Generated wrapper and pre-flight checks only — not a guarantee of third-party store or portal approval.';

interface RemoteScaffoldPayload {
  target: CliExportTarget;
  scopeNotice?: string;
  headInjections?: string[];
  bodyInjections?: string[];
  files?: Array<{ path: string; content: string }>;
}

function buildMitPwaScaffold(opts: {
  gameId: string;
  title: string;
  version: string;
  orientation: 'portrait' | 'landscape' | 'any';
  themeColor: string;
  backgroundColor: string;
}): Required<RemoteScaffoldPayload> {
  const safeId =
    opts.gameId
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'juicekit-game';
  const initials = (opts.title.trim().slice(0, 2) || 'JK').toUpperCase().replace(/[<>&"]/g, '');
  const manifest = {
    name: opts.title,
    short_name: opts.title.slice(0, 12),
    id: `/${safeId}`,
    start_url: './index.html',
    display: 'standalone',
    orientation: opts.orientation,
    theme_color: opts.themeColor,
    background_color: opts.backgroundColor,
    icons: [
      { src: './icons/icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any maskable' },
    ],
  };
  const sw = `const CACHE_NAME = 'jk-${safeId}-v${opts.version}';
const CORE_ASSETS = ['./', './index.html', './manifest.webmanifest', './icons/icon.svg'];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE_NAME).then((c) => c.addAll(CORE_ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.match(e.request).then((hit) => hit || fetch(e.request)));
});
`;
  const iconSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" rx="96" fill="${opts.backgroundColor}"/><rect x="36" y="36" width="440" height="440" rx="72" fill="none" stroke="${opts.themeColor}" stroke-width="18"/><text x="256" y="308" text-anchor="middle" font-family="system-ui,sans-serif" font-size="180" font-weight="900" fill="${opts.themeColor}">${initials}</text></svg>\n`;
  const checklist = `# ${opts.title} — PWA Export Checklist\n\n> ${EXPORT_SCOPE_NOTICE}\n\n- [ ] Serve over HTTPS for Service Worker install.\n- [ ] Replace \`icons/icon.svg\` with custom PNG icons if needed for app stores.\n- [ ] Verify offline load and mobile safe areas on device.\n`;

  return {
    target: 'pwa',
    scopeNotice: EXPORT_SCOPE_NOTICE,
    headInjections: [
      '<link rel="manifest" href="./manifest.webmanifest" />',
      `<meta name="theme-color" content="${opts.themeColor}" />`,
      '<link rel="icon" type="image/svg+xml" href="./icons/icon.svg" />',
    ],
    bodyInjections: [
      "<script>if('serviceWorker' in navigator){window.addEventListener('load',function(){navigator.serviceWorker.register('./sw.js').catch(function(){});});}</script>",
    ],
    files: [
      { path: 'manifest.webmanifest', content: `${JSON.stringify(manifest, null, 2)}\n` },
      { path: 'sw.js', content: sw },
      { path: 'icons/icon.svg', content: iconSvg },
      { path: 'EXPORT-CHECKLIST.md', content: checklist },
    ],
  };
}

function injectExportTags(html: string, scaffold: RemoteScaffoldPayload): string {
  const headMarker = `<!-- juicekit-export:${scaffold.target}:head -->`;
  const bodyMarker = `<!-- juicekit-export:${scaffold.target}:body -->`;
  let out = html;
  if (scaffold.headInjections?.length && !out.includes(headMarker)) {
    const block = `${headMarker}\n  ${scaffold.headInjections.join('\n  ')}\n`;
    out = /<\/head>/i.test(out) ? out.replace(/<\/head>/i, `  ${block}</head>`) : `${block}${out}`;
  }
  if (scaffold.bodyInjections?.length && !out.includes(bodyMarker)) {
    const block = `${bodyMarker}\n  ${scaffold.bodyInjections.join('\n  ')}\n`;
    out = /<\/body>/i.test(out)
      ? out.replace(/<\/body>/i, `  ${block}</body>`)
      : `${out}\n${block}`;
  }
  return out;
}

export async function exportCommand(opts: {
  inputDir: string;
  outputDir: string;
  target: CliExportTarget;
  gameId?: string;
  title?: string;
  version?: string;
  orientation?: 'portrait' | 'landscape' | 'any';
  themeColor?: string;
  backgroundColor?: string;
  host?: string;
  packageId?: string;
  apiBase?: string;
  apiKey?: string;
  fetchImpl?: typeof fetch;
}): Promise<{
  outputDir: string;
  target: CliExportTarget;
  filesWritten: string[];
  scopeNotice: string;
  report: AuditReport;
}> {
  const inputDir = resolve(opts.inputDir);
  const outputDir = resolve(opts.outputDir);
  if (!existsSync(inputDir)) {
    throw new Error(`Input game directory not found: ${inputDir}`);
  }
  const gameId = opts.gameId ?? 'juicekit-game';
  const title = opts.title ?? 'JuiceKit Game';
  const version = opts.version ?? '1.0.0';
  const orientation = opts.orientation ?? 'any';
  const themeColor = opts.themeColor ?? '#00f0ff';
  const backgroundColor = opts.backgroundColor ?? '#050811';

  let scaffold: RemoteScaffoldPayload;
  if (opts.target === 'pwa') {
    scaffold = buildMitPwaScaffold({
      gameId,
      title,
      version,
      orientation,
      themeColor,
      backgroundColor,
    });
  } else {
    const apiKey = opts.apiKey ?? readSavedApiKey();
    if (!apiKey) {
      throw new Error(
        `Export target "${opts.target}" requires a Pro Studio API key. Run "juicekit login --key <PRO_STUDIO_KEY>" or set JUICEKIT_API_KEY.`
      );
    }
    const apiBase = (opts.apiBase ?? 'https://juicekit.gamepad.win').replace(/\/$/, '');
    const doFetch = opts.fetchImpl ?? fetch;
    const res = await doFetch(`${apiBase}/api/export/scaffold`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        target: opts.target,
        gameId,
        title,
        version,
        orientation,
        themeColor,
        backgroundColor,
        host: opts.host,
        packageId: opts.packageId,
      }),
    });
    if (!res.ok) {
      let msg = `HTTP ${res.status}`;
      try {
        const err = (await res.json()) as { error?: string };
        if (err.error) msg = `${err.error} (HTTP ${res.status})`;
      } catch {
        // Keep HTTP status message
      }
      throw new Error(`Export scaffold request failed for "${opts.target}": ${msg}`);
    }
    scaffold = (await res.json()) as RemoteScaffoldPayload;
  }

  mkdirSync(outputDir, { recursive: true });
  cpSync(inputDir, outputDir, { recursive: true });

  const filesWritten: string[] = [];
  for (const f of scaffold.files ?? []) {
    const dest = join(outputDir, f.path);
    mkdirSync(dirname(dest), { recursive: true });
    writeFileSync(dest, f.content, 'utf8');
    filesWritten.push(f.path);
  }

  const indexPath = join(outputDir, 'index.html');
  if (existsSync(indexPath)) {
    const html = readFileSync(indexPath, 'utf8');
    writeFileSync(indexPath, injectExportTags(html, scaffold), 'utf8');
  }

  const report = auditGame(collectAuditSource(outputDir));
  const scopeNotice = scaffold.scopeNotice ?? EXPORT_SCOPE_NOTICE;
  writeFileSync(
    join(outputDir, 'export-report.json'),
    `${JSON.stringify({ target: opts.target, gameId, title, scopeNotice, filesWritten, audit: report }, null, 2)}\n`,
    'utf8'
  );
  return { outputDir, target: opts.target, filesWritten, scopeNotice, report };
}

export function createCommand(opts: {
  starter: StarterId;
  outDir: string;
  gameId?: string;
  title?: string;
}): { outDir: string; starter: StarterId; filesWritten: string[]; title: string } {
  if (!(STARTER_IDS as readonly string[]).includes(opts.starter)) {
    throw new Error(`Unknown starter "${opts.starter}". Available: ${STARTER_IDS.join(', ')}.`);
  }
  const tpl = buildStarterTemplate(opts.starter, {
    gameId: opts.gameId,
    title: opts.title,
  });
  const outDir = resolve(opts.outDir);
  mkdirSync(outDir, { recursive: true });
  const filesWritten: string[] = [];
  for (const f of tpl.files) {
    const dest = join(outDir, f.path);
    mkdirSync(dirname(dest), { recursive: true });
    writeFileSync(dest, f.content, 'utf8');
    filesWritten.push(f.path);
  }
  return { outDir, starter: tpl.id, filesWritten, title: tpl.title };
}
