import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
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

function collectAuditSource(targetPath: string): string {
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

export function auditCommand(filePath: string): AuditReport {
  return auditGame(collectAuditSource(filePath));
}
