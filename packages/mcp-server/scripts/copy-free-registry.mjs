import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const pkgRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const srcRegistry = resolve(pkgRoot, '../registry/dist');
const outRegistry = resolve(pkgRoot, 'dist/registry');

if (!existsSync(resolve(srcRegistry, 'index.json'))) {
  throw new Error(`Compiled registry not found at ${srcRegistry}. Build @alamiasoft/juicekit-registry first.`);
}

rmSync(outRegistry, { recursive: true, force: true });
mkdirSync(resolve(outRegistry, 'free'), { recursive: true });

// Bundle ONLY Free MIT entries (ZERO pro/*.json inside the npm tarball!)
const fullIndex = JSON.parse(readFileSync(resolve(srcRegistry, 'index.json'), 'utf8'));
const freeComponents = fullIndex.components.filter((c) => c.tier === 'free');
const freeIndex = { ...fullIndex, components: freeComponents };

writeFileSync(resolve(outRegistry, 'index.json'), `${JSON.stringify(freeIndex, null, 2)}\n`, 'utf8');
cpSync(resolve(srcRegistry, 'free'), resolve(outRegistry, 'free'), { recursive: true });

let freeTplCount = 0;
const srcTplIndex = resolve(srcRegistry, 'templates/index.json');
if (existsSync(srcTplIndex)) {
  const fullTplIdx = JSON.parse(readFileSync(srcTplIndex, 'utf8'));
  const freeTemplates = fullTplIdx.templates.filter((t) => t.tier === 'free');
  freeTplCount = freeTemplates.length;
  mkdirSync(resolve(outRegistry, 'templates/free'), { recursive: true });
  writeFileSync(
    resolve(outRegistry, 'templates/index.json'),
    `${JSON.stringify({ ...fullTplIdx, templates: freeTemplates }, null, 2)}\n`,
    'utf8'
  );
  if (existsSync(resolve(srcRegistry, 'templates/free'))) {
    cpSync(resolve(srcRegistry, 'templates/free'), resolve(outRegistry, 'templates/free'), {
      recursive: true,
    });
  }
}

console.log(
  `Bundled offline Free MIT registry for MCP (${freeComponents.length} free components, ${freeTplCount} free templates, 0 pro) -> ${outRegistry}`
);
