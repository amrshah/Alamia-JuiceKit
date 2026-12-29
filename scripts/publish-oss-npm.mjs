import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ORDERED_PACKAGES = [
  'schema',
  'core',
  'qa',
  'art',
  'shell-core',
  'adapter-kaplay',
  'adapter-phaser',
  'adapter-three',
  'cli',
  'mcp-server',
];

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const skipGuard = args.includes('--skip-guard');

const readFlag = (name) => {
  const idx = args.indexOf(name);
  return idx !== -1 && args[idx + 1] ? args[idx + 1] : undefined;
};

const tag = readFlag('--tag') ?? 'latest';
const otp = readFlag('--otp');

const run = (cmd, cmdArgs, opts = {}) =>
  execFileSync(cmd, cmdArgs, {
    cwd: repoRoot,
    encoding: 'utf8',
    shell: process.platform === 'win32',
    stdio: opts.stdio ?? 'inherit',
  });

const runQuiet = (cmd, cmdArgs) =>
  execFileSync(cmd, cmdArgs, {
    cwd: repoRoot,
    encoding: 'utf8',
    shell: process.platform === 'win32',
    stdio: ['ignore', 'pipe', 'pipe'],
  });

// Safety guard: never accidentally publish from the private commercial monorepo
if (existsSync(join(repoRoot, 'apps'))) {
  console.error(
    'Refusing to publish from the private commercial repo (apps/ exists). Run this inside Alamia-JuiceKit.'
  );
  process.exit(1);
}

// 1. Purity guard
if (!skipGuard && existsSync(join(repoRoot, 'scripts/verify-oss-purity.mjs'))) {
  run('node', ['scripts/verify-oss-purity.mjs']);
}

// 2. Verify npm auth unless dry-run
if (!dryRun) {
  try {
    const user = runQuiet('npm', ['whoami']).trim();
    console.log(`Authenticated to npm as: ${user}`);
  } catch {
    console.error('npm authentication required. Run "npm login" first, then re-run this script.');
    process.exit(1);
  }
} else {
  console.log('Running in --dry-run mode (no packages will be uploaded to npm).');
}

const published = [];
const skipped = [];

for (const dir of ORDERED_PACKAGES) {
  const pkgDir = join(repoRoot, 'packages', dir);
  const pkgJsonPath = join(pkgDir, 'package.json');
  if (!existsSync(pkgJsonPath)) {
    throw new Error(`Missing package.json at ${pkgJsonPath}`);
  }
  const pkg = JSON.parse(readFileSync(pkgJsonPath, 'utf8'));
  if (pkg.private === true) {
    throw new Error(`Package ${pkg.name} (packages/${dir}) is marked private: true`);
  }
  if (pkg.publishConfig?.access !== 'public') {
    throw new Error(`Package ${pkg.name} must declare publishConfig.access="public"`);
  }

  let alreadyPublished = false;
  try {
    const liveVer = runQuiet('npm', ['view', `${pkg.name}@${pkg.version}`, 'version']).trim();
    alreadyPublished = liveVer === pkg.version;
  } catch {
    alreadyPublished = false;
  }

  if (alreadyPublished) {
    console.log(`SKIP    ${pkg.name}@${pkg.version} (already published on npm)`);
    skipped.push(`${pkg.name}@${pkg.version}`);
    continue;
  }

  const pubArgs = [
    '--filter',
    pkg.name,
    'publish',
    '--access',
    'public',
    '--no-git-checks',
    '--tag',
    tag,
  ];
  if (dryRun) pubArgs.push('--dry-run');
  if (otp) pubArgs.push('--otp', otp);

  console.log(`${dryRun ? 'DRY-RUN' : 'PUBLISH'} ${pkg.name}@${pkg.version} (tag: ${tag})`);
  run('pnpm', pubArgs);
  published.push(`${pkg.name}@${pkg.version}`);
}

console.log(
  `\nSummary (${dryRun ? 'dry-run' : 'live'}): ${published.length} ${dryRun ? 'ready' : 'published'}, ${skipped.length} skipped.`
);
if (published.length > 0) console.log(`  ${dryRun ? 'Ready' : 'Published'}: ${published.join(', ')}`);
if (skipped.length > 0) console.log(`  Skipped: ${skipped.join(', ')}`);
