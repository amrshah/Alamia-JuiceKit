import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { RegistryIndexSchema } from '@alamiasoft/juicekit-schema';
import { LLMS_TXT_MAX_BYTES, compileRegistry, generateAiDocs } from '../src/index.js';

const pkgRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const componentsDir = resolve(pkgRoot, 'src/components');
const coreTokensPath = resolve(pkgRoot, '../core/dist/tokens.css');

describe('Registry Compiler & AI Docs Generator (MIT OSS)', () => {
  it('compiles all 18 free MIT entries with zero Pro source and llms.txt < 4 KB', () => {
    const outDir = mkdtempSync(join(tmpdir(), 'juicekit-reg-oss-'));
    try {
      const result = compileRegistry({ componentsDir, outDir, coreTokensPath });
      expect(result.index.components).toHaveLength(18);
      expect(result.freeCount).toBe(18);
      expect(result.proCount).toBe(0);

      const indexParsed = RegistryIndexSchema.parse(
        JSON.parse(readFileSync(join(outDir, 'index.json'), 'utf8'))
      );
      expect(indexParsed.components).toHaveLength(18);

      const docs = generateAiDocs(result.index, result.manifests, outDir);
      expect(docs.llmsTxtBytes).toBeLessThan(LLMS_TXT_MAX_BYTES);
      expect(existsSync(join(outDir, 'llms-full.txt'))).toBe(true);
      expect(existsSync(join(outDir, 'SKILL.md'))).toBe(true);
      expect(existsSync(join(outDir, 'AGENTS.md'))).toBe(true);
    } finally {
      rmSync(outDir, { recursive: true, force: true });
    }
  });
});
