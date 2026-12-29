import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import {
  ComponentManifestSchema,
  RegistryIndexSchema,
  TemplateIndexSchema,
  TemplateManifestSchema,
  type ComponentManifest,
  type RegistryIndex,
  type TemplateIndex,
  type TemplateManifest,
} from '@alamiasoft/juicekit-schema';

export interface RegistryClientOptions {
  registry: string;
  apiKey?: string;
  allowLocalPro?: boolean;
}

function isRemote(loc: string): boolean {
  return loc.startsWith('http://') || loc.startsWith('https://');
}

export async function fetchRegistryIndex(opts: RegistryClientOptions): Promise<RegistryIndex> {
  if (isRemote(opts.registry)) {
    const res = await fetch(`${opts.registry.replace(/\/$/, '')}/index.json`);
    if (!res.ok) throw new Error(`Failed to fetch registry index: HTTP ${res.status}`);
    return RegistryIndexSchema.parse(await res.json());
  }
  const indexPath = join(resolve(opts.registry), 'index.json');
  if (!existsSync(indexPath)) {
    throw new Error(`Registry index not found at ${indexPath}`);
  }
  return RegistryIndexSchema.parse(JSON.parse(readFileSync(indexPath, 'utf8')));
}

export async function fetchComponentManifest(
  name: string,
  tier: 'free' | 'pro',
  opts: RegistryClientOptions
): Promise<ComponentManifest> {
  if (tier === 'pro' && !opts.apiKey && !(opts.allowLocalPro && !isRemote(opts.registry))) {
    throw new Error(
      `Component "${name}" requires a Pro API key. Run "juicekit login --key <key>" or set JUICEKIT_API_KEY.`
    );
  }

  if (isRemote(opts.registry)) {
    const headers: Record<string, string> = {};
    if (opts.apiKey) headers.Authorization = `Bearer ${opts.apiKey}`;
    const res = await fetch(`${opts.registry.replace(/\/$/, '')}/${tier}/${name}.json`, {
      headers,
    });
    if (!res.ok) {
      throw new Error(`Failed to fetch "${name}" (${tier}): HTTP ${res.status}`);
    }
    return ComponentManifestSchema.parse(await res.json());
  }

  const filePath = join(resolve(opts.registry), tier, `${name}.json`);
  if (!existsSync(filePath)) {
    throw new Error(`Manifest not found at ${filePath}`);
  }
  return ComponentManifestSchema.parse(JSON.parse(readFileSync(filePath, 'utf8')));
}

export async function fetchTemplateIndex(opts: RegistryClientOptions): Promise<TemplateIndex> {
  if (isRemote(opts.registry)) {
    const res = await fetch(`${opts.registry.replace(/\/$/, '')}/templates/index.json`);
    if (!res.ok) throw new Error(`Failed to fetch template index: HTTP ${res.status}`);
    return TemplateIndexSchema.parse(await res.json());
  }
  const indexPath = join(resolve(opts.registry), 'templates', 'index.json');
  if (!existsSync(indexPath)) {
    throw new Error(`Template index not found at ${indexPath}`);
  }
  return TemplateIndexSchema.parse(JSON.parse(readFileSync(indexPath, 'utf8')));
}

export async function fetchTemplateManifest(
  id: string,
  tier: 'free' | 'pro',
  opts: RegistryClientOptions
): Promise<TemplateManifest> {
  if (tier === 'pro' && !opts.apiKey && !(opts.allowLocalPro && !isRemote(opts.registry))) {
    throw new Error(
      `Template "${id}" requires a Pro API key. Run "juicekit login --key <key>" or set JUICEKIT_API_KEY.`
    );
  }

  if (isRemote(opts.registry)) {
    const headers: Record<string, string> = {};
    if (opts.apiKey) headers.Authorization = `Bearer ${opts.apiKey}`;
    const res = await fetch(`${opts.registry.replace(/\/$/, '')}/templates/${tier}/${id}.json`, {
      headers,
    });
    if (!res.ok) {
      throw new Error(`Failed to fetch template "${id}" (${tier}): HTTP ${res.status}`);
    }
    return TemplateManifestSchema.parse(await res.json());
  }

  const filePath = join(resolve(opts.registry), 'templates', tier, `${id}.json`);
  if (!existsSync(filePath)) {
    throw new Error(`Template manifest not found at ${filePath}`);
  }
  return TemplateManifestSchema.parse(JSON.parse(readFileSync(filePath, 'utf8')));
}
