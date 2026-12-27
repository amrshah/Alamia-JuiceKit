#!/usr/bin/env node
import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { createJuiceKitMcpServer } from './server.js';

const pkgRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const monorepoRegistry = resolve(pkgRoot, '../registry/dist');
const bundledRegistry = resolve(pkgRoot, 'dist/registry');
const registryDir =
  process.env.JUICEKIT_REGISTRY_DIR ??
  (existsSync(monorepoRegistry) ? monorepoRegistry : bundledRegistry);

const server = createJuiceKitMcpServer({
  registryDir,
  apiKey: process.env.JUICEKIT_API_KEY,
  allowLocalPro: process.env.JUICEKIT_LOCAL_PRO === '1',
});

const transport = new StdioServerTransport();
await server.connect(transport);
