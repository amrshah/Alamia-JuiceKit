import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { FONT_PACKS, listFontPacks, ThemeEngine } from '@alamiasoft/juicekit';
import { planGameFromPrompt } from '@alamiasoft/juicekit-registry/blueprint';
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
  GameBlueprintSchema,
  generateExperienceTestPlan,
  JuiceKitConfigSchema,
  THEME_PRESETS,
  type ComponentManifest,
  type ExperienceContract,
  type ExperienceTestPlan,
  type FontPackDefinition,
  type GameBlueprint,
  type GamePlanResult,
  type GecProfile,
  type JuiceKitConfig,
  type RegistryIndexEntry,
  type SupportedEngine,
  type TemplateIndexEntry,
  type TemplateKind,
  type ThemePresetName,
} from '@alamiasoft/juicekit-schema';
import {
  fetchComponentManifest,
  fetchRegistryIndex,
  fetchTemplateIndex,
  fetchTemplateManifest,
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

export async function templateListCommand(
  opts: RegistryClientOptions & {
    kind?: string;
    category?: string;
    engine?: string;
    tier?: string;
  }
): Promise<TemplateIndexEntry[]> {
  const idx = await fetchTemplateIndex(opts);
  return idx.templates.filter((t) => {
    if (opts.kind && t.kind !== opts.kind) return false;
    if (opts.category && t.category !== opts.category) return false;
    if (opts.tier && t.tier !== opts.tier) return false;
    if (opts.engine && !t.engines.includes(opts.engine as SupportedEngine)) return false;
    return true;
  });
}

function applyTemplateOverrides(
  filePath: string,
  content: string,
  opts: { gameId?: string; title?: string; theme?: ThemePresetName }
): string {
  if (filePath === 'package.json' && opts.gameId) {
    const pkg = JSON.parse(content) as Record<string, unknown>;
    pkg.name = opts.gameId;
    return `${JSON.stringify(pkg, null, 2)}\n`;
  }
  if (filePath === 'experience-contract.json') {
    const gec = JSON.parse(content) as Record<string, unknown>;
    if (opts.gameId) {
      gec.gameId = opts.gameId;
      const persistence = (gec.persistence ?? {}) as Record<string, unknown>;
      persistence.storageKey = `jk_${opts.gameId}_v1`;
      gec.persistence = persistence;
    }
    if (opts.title) gec.title = opts.title;
    return `${JSON.stringify(gec, null, 2)}\n`;
  }
  if (filePath === 'src/config.json' && opts.theme) {
    const cfg = JSON.parse(content) as Record<string, unknown>;
    cfg.theme = opts.theme;
    return `${JSON.stringify(cfg, null, 2)}\n`;
  }
  if (filePath === 'index.html' && opts.title) {
    return content.replace(/<title>[\s\S]*?<\/title>/i, `<title>${opts.title}</title>`);
  }
  if (filePath === 'src/main.ts') {
    let out = content;
    if (opts.gameId) {
      out = out.replace(
        /(createExperienceContract\([\s\S]*?\bgameId:\s*)(['"])[^'"]*\2/,
        `$1'${opts.gameId.replaceAll("'", '')}'`
      );
    }
    if (opts.title) {
      const safeTitle = opts.title.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
      out = out.replace(
        /(createExperienceContract\([\s\S]*?\btitle:\s*)(['"])[^'"]*\2/,
        `$1'${safeTitle}'`
      );
      out = out.replace(
        /(mount(?:Pro)?ExperienceShell\([\s\S]*?\btitle:\s*)(['"])[^'"]*\2/,
        `$1'${safeTitle}'`
      );
      out = out.replace(
        /(mountArcadeShell\([\s\S]*?\btitle:\s*)(['"])[^'"]*\2/,
        `$1'${safeTitle}'`
      );
    }
    return out;
  }
  return content;
}

function buildSystemsBarrel(systemIds: string[]): string {
  const unique = Array.from(new Set(systemIds));
  const exports: string[] = [];
  const imports: string[] = [];
  const body: string[] = [];

  if (unique.includes('stage-progression')) {
    imports.push(
      "import { createStageProgression, type StageDefinition } from './stage-progression.js';"
    );
    exports.push("export * from './stage-progression.js';");
    body.push(
      '  stageProgression: createStageProgression((ctx.stages ?? []) as StageDefinition[], { bus: ctx.bus }),'
    );
  }
  if (unique.includes('difficulty-curve')) {
    imports.push("import { createDifficultyCurve } from './difficulty-curve.js';");
    exports.push("export * from './difficulty-curve.js';");
    body.push("  difficultyCurve: createDifficultyCurve({ mode: 'logarithmic', stepSize: 18 }),");
  }
  if (unique.includes('collectibles-powerups')) {
    imports.push("import { createPowerupManager } from './collectibles-powerups.js';");
    exports.push("export * from './collectibles-powerups.js';");
    body.push('  powerups: createPowerupManager([], { audio: ctx.audio, bus: ctx.bus }),');
  }
  if (unique.includes('wave-director')) {
    imports.push("import { createWaveDirector } from './wave-director.js';");
    exports.push("export * from './wave-director.js';");
    body.push('  waveDirector: createWaveDirector([]),');
  }
  if (unique.includes('economy-rewards')) {
    imports.push("import { createEconomyManager } from './economy-rewards.js';");
    exports.push("export * from './economy-rewards.js';");
    body.push('  economy: createEconomyManager({}, { audio: ctx.audio, bus: ctx.bus }),');
  }

  for (const id of unique) {
    const exp = `export * from './${id}.js';`;
    if (!exports.includes(exp)) exports.push(exp);
  }

  return `${imports.join('\n')}${imports.length ? '\n\n' : ''}${exports.join('\n')}

export interface BlueprintSystemsContext {
  stages?: unknown[];
  bus?: { emit(event: string, payload?: unknown): void };
  audio?: { play(hook: string, opts?: Record<string, unknown>): void };
}

export function createBlueprintSystems(ctx: BlueprintSystemsContext = {}) {
  return {
${body.join('\n')}
  };
}
`;
}

function emitProjectToolingAndSystemsBarrel(
  outDir: string,
  filesWritten: string[],
  rootKind: TemplateKind,
  bundledSystemIds: string[]
): void {
  if (rootKind !== 'game' && rootKind !== 'starter') return;

  const tsconfigPath = join(outDir, 'tsconfig.json');
  if (!existsSync(tsconfigPath)) {
    const tsconfig = {
      compilerOptions: {
        target: 'ES2022',
        module: 'ESNext',
        moduleResolution: 'bundler',
        resolveJsonModule: true,
        strict: true,
        noEmit: true,
        skipLibCheck: true,
        esModuleInterop: true,
      },
      include: ['src'],
    };
    writeFileSync(tsconfigPath, `${JSON.stringify(tsconfig, null, 2)}\n`, 'utf8');
    filesWritten.push('tsconfig.json');
  }

  const viteConfigPath = join(outDir, 'vite.config.ts');
  if (!existsSync(viteConfigPath)) {
    const viteConfig = `import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  build: {
    sourcemap: false,
  },
});
`;
    writeFileSync(viteConfigPath, viteConfig, 'utf8');
    filesWritten.push('vite.config.ts');
  }

  const sysIds = bundledSystemIds.filter((id) =>
    existsSync(join(outDir, 'src/systems', `${id}.ts`))
  );
  if (sysIds.length > 0) {
    const barrelPath = join(outDir, 'src/systems/index.ts');
    writeFileSync(barrelPath, buildSystemsBarrel(sysIds), 'utf8');
    filesWritten.push('src/systems/index.ts');

    const mainPath = join(outDir, 'src/main.ts');
    if (existsSync(mainPath)) {
      let mainSrc = readFileSync(mainPath, 'utf8');
      if (!mainSrc.includes('./systems/index.js')) {
        mainSrc = `import { createBlueprintSystems } from './systems/index.js';\n${mainSrc}`;
        const wireRe = /(JuiceUI\.wire\([^;\n]*\);)/;
        const stagesArg = mainSrc.includes('stagesData') ? 'stages: stagesData, ' : '';
        const initSnippet = `$1\nconst blueprintSystems = createBlueprintSystems({ ${stagesArg}bus: Juice.bus as { emit(event: string, payload?: unknown): void }, audio: Juice.audio });\n(gWin as unknown as Record<string, unknown>).__JUICEKIT_SYSTEMS__ = blueprintSystems;`;
        if (wireRe.test(mainSrc)) {
          mainSrc = mainSrc.replace(wireRe, initSnippet);
        } else {
          mainSrc += `\nconst blueprintSystems = createBlueprintSystems({ ${stagesArg}bus: Juice.bus as { emit(event: string, payload?: unknown): void }, audio: Juice.audio });\n(gWin as unknown as Record<string, unknown>).__JUICEKIT_SYSTEMS__ = blueprintSystems;\n`;
        }
        writeFileSync(mainPath, mainSrc, 'utf8');
      }
    }
  }
}

export async function templateCreateCommand(
  opts: RegistryClientOptions & {
    id: string;
    outDir: string;
    gameId?: string;
    title?: string;
    theme?: ThemePresetName;
  }
): Promise<{
  outDir: string;
  id: string;
  name: string;
  kind: TemplateKind;
  tier: 'free' | 'pro';
  resolvedDependencies: string[];
  registryDependencies: string[];
  filesWritten: string[];
  aiInstructions: string;
}> {
  const apiKey = opts.apiKey ?? readSavedApiKey();
  const clientOpts: RegistryClientOptions = {
    registry: opts.registry,
    apiKey,
    allowLocalPro: opts.allowLocalPro,
  };
  const idx = await fetchTemplateIndex(clientOpts);
  const byId = new Map(idx.templates.map((t) => [t.id, t]));
  const rootEntry = byId.get(opts.id);
  if (!rootEntry) {
    throw new Error(`Unknown template "${opts.id}". Run "juicekit template list" to view options.`);
  }

  // DFS dependency resolution (dependencies written first)
  const visited = new Set<string>();
  const visiting = new Set<string>();
  const orderedIds: string[] = [];
  const visit = (id: string): void => {
    if (visited.has(id)) return;
    if (visiting.has(id)) throw new Error(`Circular template dependency involving "${id}".`);
    const entry = byId.get(id);
    if (!entry) throw new Error(`Missing template dependency "${id}".`);
    visiting.add(id);
    for (const dep of entry.templateDependencies) visit(dep);
    visiting.delete(id);
    visited.add(id);
    orderedIds.push(id);
  };
  visit(rootEntry.id);

  const manifests = await Promise.all(
    orderedIds.map((id) => {
      const entry = byId.get(id)!;
      return fetchTemplateManifest(id, entry.tier, clientOpts);
    })
  );

  const gameId = opts.gameId
    ? opts.gameId
        .toLowerCase()
        .replace(/[^a-z0-9-]+/g, '-')
        .replace(/^-+|-+$/g, '')
    : undefined;
  const outDir = resolve(opts.outDir);
  mkdirSync(outDir, { recursive: true });

  const filesWritten: string[] = [];
  const regDepsSet = new Set<string>();
  for (const m of manifests) {
    for (const dep of m.registryDependencies) regDepsSet.add(dep);
    for (const f of m.files) {
      const content =
        m.id === rootEntry.id
          ? applyTemplateOverrides(f.path, f.content, {
              gameId,
              title: opts.title,
              theme: opts.theme,
            })
          : f.content;
      const dest = join(outDir, f.path);
      mkdirSync(dirname(dest), { recursive: true });
      writeFileSync(dest, content, 'utf8');
      filesWritten.push(f.path);
    }
  }

  const bundledSystemIds = manifests.filter((m) => m.kind === 'system').map((m) => m.id);
  emitProjectToolingAndSystemsBarrel(outDir, filesWritten, rootEntry.kind, bundledSystemIds);

  return {
    outDir,
    id: rootEntry.id,
    name: rootEntry.name,
    kind: rootEntry.kind,
    tier: rootEntry.tier,
    resolvedDependencies: orderedIds.filter((id) => id !== rootEntry.id),
    registryDependencies: Array.from(regDepsSet),
    filesWritten,
    aiInstructions: rootEntry.aiInstructions,
  };
}

export function planCommand(opts: {
  prompt: string;
  title?: string;
  gameId?: string;
  freeOnly?: boolean;
  outPath?: string;
}): GamePlanResult & { writtenPath?: string } {
  const result = planGameFromPrompt({
    prompt: opts.prompt,
    title: opts.title,
    gameId: opts.gameId,
    freeOnly: opts.freeOnly,
  });
  let writtenPath: string | undefined;
  if (opts.outPath) {
    writtenPath = resolve(opts.outPath);
    mkdirSync(dirname(writtenPath), { recursive: true });
    writeFileSync(writtenPath, `${JSON.stringify(result.blueprint, null, 2)}\n`, 'utf8');
  }
  return { ...result, ...(writtenPath ? { writtenPath } : {}) };
}

export async function blueprintCreateCommand(
  opts: RegistryClientOptions & {
    blueprint: GameBlueprint | string;
    outDir: string;
  }
): Promise<{
  outDir: string;
  blueprint: GameBlueprint;
  resolvedDependencies: string[];
  filesWritten: string[];
}> {
  const raw =
    typeof opts.blueprint === 'string'
      ? JSON.parse(readFileSync(resolve(opts.blueprint), 'utf8'))
      : opts.blueprint;
  const blueprint = GameBlueprintSchema.parse(raw);

  const apiKey = opts.apiKey ?? readSavedApiKey();
  const clientOpts: RegistryClientOptions = {
    registry: opts.registry,
    apiKey,
    allowLocalPro: opts.allowLocalPro,
  };

  const idx = await fetchTemplateIndex(clientOpts);
  const byId = new Map(idx.templates.map((t) => [t.id, t]));
  const rootEntry = byId.get(blueprint.templateId);
  if (!rootEntry) {
    throw new Error(`Blueprint references unknown template "${blueprint.templateId}".`);
  }

  // Resolve base template + any extra approved gameplay systems
  const visited = new Set<string>();
  const visiting = new Set<string>();
  const orderedIds: string[] = [];
  const visit = (id: string): void => {
    if (visited.has(id)) return;
    if (visiting.has(id)) throw new Error(`Circular template dependency involving "${id}".`);
    const entry = byId.get(id);
    if (!entry) throw new Error(`Missing template dependency "${id}".`);
    visiting.add(id);
    for (const dep of entry.templateDependencies) visit(dep);
    visiting.delete(id);
    visited.add(id);
    orderedIds.push(id);
  };
  for (const sysId of blueprint.systems) {
    if (byId.has(sysId)) visit(sysId);
  }
  visit(rootEntry.id);

  const manifests = await Promise.all(
    orderedIds.map((id) => fetchTemplateManifest(id, byId.get(id)!.tier, clientOpts))
  );

  const outDir = resolve(opts.outDir);
  mkdirSync(outDir, { recursive: true });
  const filesWritten: string[] = [];

  for (const m of manifests) {
    for (const f of m.files) {
      let content =
        m.id === rootEntry.id
          ? applyTemplateOverrides(f.path, f.content, {
              gameId: blueprint.gameId,
              title: blueprint.title,
              theme: blueprint.theme,
            })
          : f.content;

      if (m.id === rootEntry.id && f.path === 'src/config.json') {
        const baseCfg = JSON.parse(content) as Record<string, unknown>;
        content = `${JSON.stringify(
          {
            ...baseCfg,
            ...blueprint.config,
            theme: blueprint.theme,
            ...(blueprint.themeState ? { themeState: blueprint.themeState } : {}),
            audioPack: blueprint.audioPack,
            inputProfile: blueprint.inputProfile,
            edition: blueprint.edition,
          },
          null,
          2
        )}\n`;
      }
      if (m.id === rootEntry.id && f.path === 'src/stages.json' && blueprint.stages.length > 0) {
        content = `${JSON.stringify(blueprint.stages, null, 2)}\n`;
      }

      const dest = join(outDir, f.path);
      mkdirSync(dirname(dest), { recursive: true });
      writeFileSync(dest, content, 'utf8');
      filesWritten.push(f.path);
    }
  }

  // Write portable game-blueprint.json & CUSTOM_DELTA.md
  const bpFile = join(outDir, 'game-blueprint.json');
  writeFileSync(bpFile, `${JSON.stringify(blueprint, null, 2)}\n`, 'utf8');
  filesWritten.push('game-blueprint.json');

  const deltaLines = [
    `# ${blueprint.title} — Custom Gameplay Delta`,
    '',
    `> Generated from approved \`game-blueprint.json\` (\`${blueprint.templateId}\` · \`${blueprint.edition}\` · \`${blueprint.theme}\`).`,
    '',
    '## Original Pitch',
    blueprint.prompt,
    '',
    '## Already Wired (Zero Extra Plumbing Needed)',
    `- **Base Template:** \`${blueprint.templateId}\` (${blueprint.engine})`,
    `- **Bundled Systems:** ${blueprint.systems.map((s) => `\`${s}\``).join(', ') || 'none'}`,
    `- **Approved UI Components:** ${blueprint.components.map((c) => `\`${c}\``).join(', ') || 'none'}`,
    `- **Stages:** ${blueprint.stages.map((s) => s.name).join(' → ')}`,
    '',
    '## Unique Mechanics To Implement Next',
    ...(blueprint.customMechanics.length > 0
      ? blueprint.customMechanics.map((m) => `- [ ] ${m}`)
      : ['- [ ] Customize core visuals, audio cues, and win/loss feel inside `src/main.ts`.']),
    '',
  ];
  writeFileSync(join(outDir, 'CUSTOM_DELTA.md'), deltaLines.join('\n'), 'utf8');
  filesWritten.push('CUSTOM_DELTA.md');

  const bundledSystemIds = manifests.filter((m) => m.kind === 'system').map((m) => m.id);
  emitProjectToolingAndSystemsBarrel(outDir, filesWritten, rootEntry.kind, bundledSystemIds);

  return {
    outDir,
    blueprint,
    resolvedDependencies: orderedIds.filter((id) => id !== rootEntry.id),
    filesWritten,
  };
}
