import { copyFileSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import esbuild from 'esbuild';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dist = resolve(root, 'dist');
mkdirSync(dist, { recursive: true });

const rawTokensCss = readFileSync(resolve(root, 'src/tokens.css'), 'utf8');
const { code: minifiedTokensCss } = await esbuild.transform(rawTokensCss, {
  loader: 'css',
  minify: true,
});
const inlineTokensCss = minifiedTokensCss
  .replace(/:\s+/g, ':')
  .replace(/,\s+/g, ',')
  .replace(/#([0-9a-f])\1([0-9a-f])\2([0-9a-f])\3\b/gi, '#$1$2$3')
  .replace(/padding-block-start:([^;]+);padding-block-end:([^;]+);/g, 'padding-block:$1 $2;')
  .replace(/padding-inline-start:([^;]+);padding-inline-end:([^;]+);/g, 'padding-inline:$1 $2;')
  .replace(/;\}/g, '}')
  .replace(/\b0\.(\d)/g, '.$1')
  .trim();
copyFileSync(resolve(root, 'src/tokens.css'), resolve(dist, 'tokens.css'));

const inlineMinCssPlugin = {
  name: 'inline-min-css',
  setup(build) {
    build.onLoad({ filter: /tokens\.css$/ }, () => ({
      contents: inlineTokensCss,
      loader: 'text',
    }));
  },
};

await esbuild.build({
  entryPoints: [resolve(root, 'src/global.ts')],
  bundle: true,
  minify: true,
  format: 'iife',
  target: ['es2020'],
  plugins: [inlineMinCssPlugin],
  outfile: resolve(dist, 'juicekit.min.js'),
});

await esbuild.build({
  entryPoints: [resolve(root, 'src/index.ts')],
  bundle: true,
  minify: true,
  format: 'esm',
  target: ['es2020'],
  outfile: resolve(dist, 'juicekit.esm.min.js'),
});

console.log('Built dist/juicekit.min.js, dist/juicekit.esm.min.js, and dist/tokens.css');
