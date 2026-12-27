import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

const BUDGET_BYTES = 15 * 1024; // 15 KB gzipped
const dist = resolve(dirname(fileURLToPath(import.meta.url)), '../dist');

const targets = ['juicekit.esm.min.js', 'juicekit.min.js', 'tokens.css'];
let failed = false;

for (const name of targets) {
  const buf = readFileSync(resolve(dist, name));
  const gz = gzipSync(buf).length;
  const over = name !== 'tokens.css' && gz > BUDGET_BYTES;
  if (over) failed = true;
  console.log(
    `${over ? 'FAIL' : 'OK  '} ${name.padEnd(22)} raw=${buf.length.toString().padStart(6)} B  gzip=${gz.toString().padStart(5)} B  (${(gz / 1024).toFixed(2)} KB)`
  );
}

if (failed) {
  console.error(`Bundle exceeded ${BUDGET_BYTES} B (15 KB) gzip budget.`);
  process.exit(1);
}
