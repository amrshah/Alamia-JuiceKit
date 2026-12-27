import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { compileRegistry, generateAiDocs } from '../dist-lib/index.js';

const pkgRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const componentsDir = resolve(pkgRoot, 'src/components');
const outDir = resolve(pkgRoot, 'dist');
const coreTokensPath = resolve(pkgRoot, '../core/dist/tokens.css');

const result = compileRegistry({ componentsDir, outDir, coreTokensPath });
const aiDocs = generateAiDocs(result.index, result.manifests, outDir);

console.log(
  `Compiled ${result.index.components.length} registry entries (${result.freeCount} free, ${result.proCount} pro).`
);
console.log(
  `Generated AI docs: llms.txt=${aiDocs.llmsTxtBytes} B (<4096 B), llms-full.txt=${aiDocs.llmsFullBytes} B, SKILL.md, AGENTS.md.`
);
