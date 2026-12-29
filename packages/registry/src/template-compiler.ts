import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import {
  TemplateIndexSchema,
  TemplateManifestSchema,
  type TemplateConfigParam,
  type TemplateFile,
  type TemplateFileType,
  type TemplateIndex,
  type TemplateManifest,
} from '@alamiasoft/juicekit-schema';

export interface CompileTemplatesOptions {
  templatesDir: string;
  outDir: string;
  componentNames?: Set<string>;
  version?: string;
}

export interface CompileTemplatesResult {
  index: TemplateIndex;
  manifests: TemplateManifest[];
  freeCount: number;
  proCount: number;
}

interface RawTemplateManifestInput {
  id: string;
  name: string;
  kind: string;
  category: string;
  tier: string;
  version: string;
  description: string;
  engines: string[];
  registryDependencies?: string[];
  templateDependencies?: string[];
  npmDependencies?: Record<string, string>;
  configParams?: TemplateConfigParam[];
  previewPath?: string;
  aiInstructions: string;
  files: Array<{ path: string; type: TemplateFileType; source?: string }>;
}

function assertTemplatesAcyclic(manifests: TemplateManifest[], componentNames?: Set<string>): void {
  const byId = new Map(manifests.map((m) => [m.id, m]));
  const state = new Map<string, 0 | 1 | 2>();

  const visit = (id: string, stack: string[]): void => {
    const curr = state.get(id) ?? 0;
    if (curr === 1) {
      throw new Error(`Circular template dependency detected: ${[...stack, id].join(' -> ')}`);
    }
    if (curr === 2) return;
    state.set(id, 1);
    const manifest = byId.get(id);
    if (manifest) {
      for (const dep of manifest.templateDependencies) {
        if (!byId.has(dep)) {
          throw new Error(`Template "${id}" has dangling templateDependency "${dep}".`);
        }
        visit(dep, [...stack, id]);
      }
      if (componentNames) {
        for (const comp of manifest.registryDependencies) {
          if (!componentNames.has(comp)) {
            throw new Error(`Template "${id}" has dangling registryDependency "${comp}".`);
          }
        }
      }
    }
    state.set(id, 2);
  };

  for (const m of manifests) visit(m.id, []);
}

export function compileTemplates(opts: CompileTemplatesOptions): CompileTemplatesResult {
  const templatesDir = resolve(opts.templatesDir);
  const outDir = resolve(opts.outDir);
  if (!existsSync(templatesDir)) {
    throw new Error(`Templates directory not found: ${templatesDir}`);
  }

  const manifests: TemplateManifest[] = [];
  const seenIds = new Set<string>();
  const groupDirs = readdirSync(templatesDir, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .sort((a, b) => a.name.localeCompare(b.name));

  for (const groupDir of groupDirs) {
    const groupPath = join(templatesDir, groupDir.name);
    const tplDirs = readdirSync(groupPath, { withFileTypes: true })
      .filter((d) => d.isDirectory())
      .sort((a, b) => a.name.localeCompare(b.name));

    for (const tplDir of tplDirs) {
      const tplPath = join(groupPath, tplDir.name);
      const manifestPath = join(tplPath, 'manifest.json');
      if (!existsSync(manifestPath)) continue;

      const raw = JSON.parse(readFileSync(manifestPath, 'utf8')) as RawTemplateManifestInput;
      if (!raw.files || raw.files.length === 0) {
        throw new Error(`Template "${raw.id}" must declare at least one file.`);
      }

      const files: TemplateFile[] = [];
      for (const f of raw.files) {
        const sourceRel = f.source ?? f.path;
        let fullPath = join(tplPath, sourceRel);
        if (!existsSync(fullPath)) {
          fullPath = join(tplPath, sourceRel.split('/').pop() ?? sourceRel);
        }
        if (!existsSync(fullPath)) {
          throw new Error(`Missing file "${sourceRel}" declared by template "${raw.id}".`);
        }
        files.push({
          path: f.path,
          type: f.type,
          content: readFileSync(fullPath, 'utf8'),
        });
      }

      const parsed = TemplateManifestSchema.parse({
        id: raw.id,
        name: raw.name,
        kind: raw.kind,
        category: raw.category,
        tier: raw.tier,
        version: raw.version,
        description: raw.description,
        engines: raw.engines,
        registryDependencies: raw.registryDependencies ?? [],
        templateDependencies: raw.templateDependencies ?? [],
        npmDependencies: raw.npmDependencies ?? {},
        configParams: raw.configParams ?? [],
        previewPath: raw.previewPath,
        aiInstructions: raw.aiInstructions,
        files,
      });

      if (seenIds.has(parsed.id)) {
        throw new Error(`Duplicate template id in registry: "${parsed.id}".`);
      }
      seenIds.add(parsed.id);
      manifests.push(parsed);
    }
  }

  assertTemplatesAcyclic(manifests, opts.componentNames);

  const tplOutDir = join(outDir, 'templates');
  const freeDir = join(tplOutDir, 'free');
  const proDir = join(tplOutDir, 'pro');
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
    writeFileSync(join(targetDir, `${m.id}.json`), JSON.stringify(m, null, 2), 'utf8');
  }

  const index = TemplateIndexSchema.parse({
    version: opts.version ?? '0.1.0',
    generatedAt: new Date().toISOString(),
    templates: manifests.map(({ files, ...rest }) => ({ ...rest, fileCount: files.length })),
  });
  writeFileSync(join(tplOutDir, 'index.json'), JSON.stringify(index, null, 2), 'utf8');

  return { index, manifests, freeCount, proCount };
}
