import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { compileRegistry, compileTemplates, generateAiDocs } from '../dist-lib/index.js';

const pkgRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const componentsDir = resolve(pkgRoot, 'src/components');
const templatesDir = resolve(pkgRoot, 'src/templates');
const outDir = resolve(pkgRoot, 'dist');
const coreTokensPath = resolve(pkgRoot, '../core/dist/tokens.css');

const result = compileRegistry({ componentsDir, outDir, coreTokensPath });
const componentNames = new Set(result.manifests.map((m) => m.name));
const templateResult = existsSync(templatesDir)
  ? compileTemplates({ templatesDir, outDir, componentNames })
  : undefined;
const aiDocs = generateAiDocs(result.index, result.manifests, outDir, templateResult?.index);

console.log(
  `Compiled ${result.index.components.length} registry entries (${result.freeCount} free, ${result.proCount} pro).`
);
if (templateResult) {
  console.log(
    `Compiled ${templateResult.index.templates.length} templates (${templateResult.freeCount} free, ${templateResult.proCount} pro).`
  );
}
console.log(
  `Generated AI docs: llms.txt=${aiDocs.llmsTxtBytes} B (<4096 B), llms-full.txt=${aiDocs.llmsFullBytes} B, SKILL.md, AGENTS.md.`
);
