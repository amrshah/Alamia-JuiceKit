import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import {
  ComponentManifestSchema,
  RegistryIndexSchema,
  type ComponentManifest,
  type RegistryFile,
  type RegistryIndex,
} from '@alamiasoft/juicekit-schema';

export interface CompileRegistryOptions {
  componentsDir: string;
  outDir: string;
  coreTokensPath?: string;
  version?: string;
}

export interface CompileRegistryResult {
  index: RegistryIndex;
  manifests: ComponentManifest[];
  freeCount: number;
  proCount: number;
}

interface RawManifestInput {
  name: string;
  pack: string;
  tier: string;
  version: string;
  description: string;
  registryDependencies?: string[];
  engines: string[];
  cssTokens?: string[];
  audioHooks?: string[];
  files?: Array<{ path: string; type: 'script' | 'style' | 'asset'; source?: string }>;
}

const IMPORT_RE =
  /(?:^|\n)\s*(?:import|export)\s+(?:[\s\S]*?\s+from\s+)?['"]([^'"]+)['"]|require\(\s*['"]([^'"]+)['"]\s*\)/g;

function assertNoExternalImports(componentName: string, filePath: string, content: string): void {
  IMPORT_RE.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = IMPORT_RE.exec(content)) !== null) {
    const spec = match[1] ?? match[2] ?? '';
    if (spec && !spec.startsWith('./') && !spec.startsWith('../')) {
      throw new Error(
        `Component "${componentName}" file "${filePath}" contains forbidden external import "${spec}".`
      );
    }
  }
}

function assertAcyclic(manifests: ComponentManifest[]): void {
  const byName = new Map(manifests.map((m) => [m.name, m]));
  const state = new Map<string, 0 | 1 | 2>();

  const visit = (name: string, stack: string[]): void => {
    const curr = state.get(name) ?? 0;
    if (curr === 1) {
      throw new Error(`Circular registry dependency detected: ${[...stack, name].join(' -> ')}`);
    }
    if (curr === 2) return;
    state.set(name, 1);
    const manifest = byName.get(name);
    if (manifest) {
      for (const dep of manifest.registryDependencies) {
        if (!byName.has(dep)) {
          throw new Error(`Component "${name}" has dangling registryDependency "${dep}".`);
        }
        visit(dep, [...stack, name]);
      }
    }
    state.set(name, 2);
  };

  for (const m of manifests) visit(m.name, []);
}

export function compileRegistry(opts: CompileRegistryOptions): CompileRegistryResult {
  const componentsDir = resolve(opts.componentsDir);
  const outDir = resolve(opts.outDir);
  if (!existsSync(componentsDir)) {
    throw new Error(`Components directory not found: ${componentsDir}`);
  }

  const manifests: ComponentManifest[] = [];
  const seenNames = new Set<string>();
  const packDirs = readdirSync(componentsDir, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .sort((a, b) => a.name.localeCompare(b.name));

  for (const packDir of packDirs) {
    const packPath = join(componentsDir, packDir.name);
    const compDirs = readdirSync(packPath, { withFileTypes: true })
      .filter((d) => d.isDirectory())
      .sort((a, b) => a.name.localeCompare(b.name));

    for (const compDir of compDirs) {
      const compPath = join(packPath, compDir.name);
      const manifestPath = join(compPath, 'manifest.json');
      if (!existsSync(manifestPath)) continue;

      const raw = JSON.parse(readFileSync(manifestPath, 'utf8')) as RawManifestInput;
      const files: RegistryFile[] = [];

      if (raw.files && raw.files.length > 0) {
        for (const f of raw.files) {
          const sourceName = f.source ?? f.path.split('/').pop() ?? f.path;
          let fullPath = join(compPath, sourceName);
          if (
            raw.name === 'theme-tokens' &&
            f.type === 'style' &&
            opts.coreTokensPath &&
            existsSync(opts.coreTokensPath)
          ) {
            fullPath = resolve(opts.coreTokensPath);
          }
          if (!existsSync(fullPath)) {
            throw new Error(`Missing file "${fullPath}" declared by "${raw.name}".`);
          }
          const content = readFileSync(fullPath, 'utf8');
          if (f.type === 'script') assertNoExternalImports(raw.name, f.path, content);
          files.push({ path: f.path, type: f.type, content });
        }
      } else {
        const jsFile = `${raw.name}.js`;
        const cssFile = `${raw.name}.css`;
        if (existsSync(join(compPath, jsFile))) {
          const content = readFileSync(join(compPath, jsFile), 'utf8');
          assertNoExternalImports(raw.name, `components/${jsFile}`, content);
          files.push({ path: `components/${jsFile}`, type: 'script', content });
        }
        const cssPath =
          raw.name === 'theme-tokens' && opts.coreTokensPath && existsSync(opts.coreTokensPath)
            ? resolve(opts.coreTokensPath)
            : join(compPath, cssFile);
        if (existsSync(cssPath)) {
          files.push({
            path: `components/${cssFile}`,
            type: 'style',
            content: readFileSync(cssPath, 'utf8'),
          });
        }
      }

      const parsed = ComponentManifestSchema.parse({
        name: raw.name,
        pack: raw.pack,
        tier: raw.tier,
        version: raw.version,
        description: raw.description,
        registryDependencies: raw.registryDependencies ?? [],
        engines: raw.engines,
        cssTokens: raw.cssTokens ?? [],
        audioHooks: raw.audioHooks ?? [],
        files,
      });

      if (seenNames.has(parsed.name)) {
        throw new Error(`Duplicate component name in registry: "${parsed.name}".`);
      }
      seenNames.add(parsed.name);
      manifests.push(parsed);
    }
  }

  assertAcyclic(manifests);

  const freeDir = join(outDir, 'free');
  const proDir = join(outDir, 'pro');
  rmSync(freeDir, { recursive: true, force: true });
  rmSync(proDir, { recursive: true, force: true });
  mkdirSync(freeDir, { recursive: true });
  mkdirSync(proDir, { recursive: true });

  let freeCount = 0;
  let proCount = 0;
  for (const m of manifests) {
    const targetDir = m.tier === 'free' ? freeDir : proDir;
    if (m.tier === 'free') freeCount++;
    else proCount++;
    writeFileSync(join(targetDir, `${m.name}.json`), JSON.stringify(m, null, 2), 'utf8');
  }

  const index = RegistryIndexSchema.parse({
    version: opts.version ?? '0.1.0',
    generatedAt: new Date().toISOString(),
    components: manifests.map(({ files, ...rest }) => ({ ...rest, fileCount: files.length })),
  });
  writeFileSync(join(outDir, 'index.json'), JSON.stringify(index, null, 2), 'utf8');

  return { index, manifests, freeCount, proCount };
}
