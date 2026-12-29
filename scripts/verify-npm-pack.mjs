import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const PACKAGES = [
  'schema',
  'core',
  'qa',
  'art',
  'shell-core',
  'cli',
  'mcp-server',
  'adapter-kaplay',
  'adapter-phaser',
  'adapter-three',
];
const PRO_TEMPLATE_SLUGS = [
  'economy-rewards',
  'platformer',
  'arcade-shooter',
  'idle-clicker',
  'tower-defense',
  'slingshot-climber',
  'drift-racer',
  'bullet-time-slasher',
];
const PRO_SLUGS = [
  'drag-aim-gauge',
  'leaderboard-table',
  'matchmaking-lobby',
  'card-hand-fan',
  'radar-minimap',
  'radial-comms-wheel',
  'turn-timer-seats',
  'currency-fly-spawner',
  'daily-streak-wheel',
  'level-select-grid',
  'revive-ad-gate',
  'shop-upgrade-grid',
  'spotlight-tutorial',
  'typewriter-dialogue',
  'dev-qa-hud',
  'portal-storage-adapter',
];

const workDir = mkdtempSync(join(tmpdir(), 'juicekit-npm-verify-'));
const tarballDir = join(workDir, 'tarballs');
const consumerDir = join(workDir, 'consumer');
mkdirSync(tarballDir, { recursive: true });
mkdirSync(consumerDir, { recursive: true });

const run = (cmd, args, cwd) =>
  execFileSync(cmd, args, {
    cwd,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    shell: process.platform === 'win32',
  });

try {
  // 1. Pack all 10 Free MIT packages via pnpm pack (resolves workspace:* -> published semver)
  const tarballs = [];
  for (const pkg of PACKAGES) {
    const pkgDir = resolve(repoRoot, 'packages', pkg);
    const out = run('pnpm', ['pack', '--pack-destination', tarballDir], pkgDir).trim();
    const tgzName = readdirSync(tarballDir).find(
      (f) => f.endsWith('.tgz') && !tarballs.includes(join(tarballDir, f))
    );
    if (!tgzName) throw new Error(`Missing tarball after packing packages/${pkg}: ${out}`);
    const tgzPath = join(tarballDir, tgzName);
    tarballs.push(tgzPath);

    // 2. Inspect tarball contents & package.json
    const listing = run('tar', ['-tzf', tgzPath], workDir).split(/\r?\n/).filter(Boolean);
    if (!listing.includes('package/LICENSE')) {
      throw new Error(`Tarball ${tgzName} is missing package/LICENSE`);
    }
    if (!listing.includes('package/README.md')) {
      throw new Error(`Tarball ${tgzName} is missing package/README.md`);
    }
    for (const file of listing) {
      if (file.includes('/pro/') || file.endsWith('/pro.json')) {
        throw new Error(`Tarball ${tgzName} leaked Pro registry file: ${file}`);
      }
      for (const slug of [...PRO_SLUGS, ...PRO_TEMPLATE_SLUGS]) {
        if (file.includes(`/${slug}.`) || file.includes(`/${slug}/`)) {
          throw new Error(`Tarball ${tgzName} leaked Pro component/template: ${file}`);
        }
      }
    }
    const pkgJsonRaw = run('tar', ['-xOzf', tgzPath, 'package/package.json'], workDir);
    const pkgJson = JSON.parse(pkgJsonRaw);
    if (pkgJson.license !== 'MIT') {
      throw new Error(`Tarball ${tgzName} license must be MIT, got ${pkgJson.license}`);
    }
    if (pkgJson.publishConfig?.access !== 'public') {
      throw new Error(`Tarball ${tgzName} must declare publishConfig.access="public"`);
    }
    for (const [depName, depVer] of Object.entries(pkgJson.dependencies ?? {})) {
      if (String(depVer).startsWith('workspace:')) {
        throw new Error(`Tarball ${tgzName} has unresolved workspace dep ${depName}@${depVer}`);
      }
    }
    console.log(`PACK OK  ${tgzName} (${listing.length} files, 0 Pro leaks, 0 workspace:* deps)`);
  }

  // 3. Clean-room external install in isolated consumer folder
  writeFileSync(
    join(consumerDir, 'package.json'),
    JSON.stringify({ name: 'juicekit-consumer-smoke', private: true, type: 'module' }, null, 2),
    'utf8'
  );
  run('npm', ['install', '--no-audit', '--no-fund', ...tarballs], consumerDir);
  console.log('INSTALL OK  All 10 packed tarballs installed in isolated clean-room consumer.');

  // 4. ESM import smoke test for every library entrypoint
  const smokePath = join(consumerDir, 'smoke.mjs');
  writeFileSync(
    smokePath,
    `const core = await import('@alamiasoft/juicekit');
const gec = await import('@alamiasoft/juicekit/gec');
const qa = await import('@alamiasoft/juicekit-qa');
const art = await import('@alamiasoft/juicekit-art');
const schema = await import('@alamiasoft/juicekit-schema');
const blueprint = await import('@alamiasoft/juicekit-schema/blueprint');
const shellCore = await import('@alamiasoft/juicekit-shell-core');
const mcp = await import('@alamiasoft/juicekit-mcp');
if (typeof core.ThemeEngine !== 'function') throw new Error('Missing ThemeEngine');
if (typeof gec.ExperienceFlow !== 'function') throw new Error('Missing ExperienceFlow');
if (typeof qa.auditGame !== 'function') throw new Error('Missing auditGame');
if (typeof art.importSkinPack !== 'function') throw new Error('Missing importSkinPack');
if (typeof schema.createExperienceContract !== 'function') throw new Error('Missing createExperienceContract');
if (typeof blueprint.planGameFromPrompt !== 'function') throw new Error('Missing planGameFromPrompt');
if (typeof shellCore.mountArcadeShell !== 'function') throw new Error('Missing mountArcadeShell');
if (typeof mcp.handleMcpJsonRpc !== 'function') throw new Error('Missing handleMcpJsonRpc');
console.log('ESM IMPORTS OK');
`,
    'utf8'
  );
  const esmOut = execFileSync(process.execPath, [smokePath], {
    cwd: consumerDir,
    encoding: 'utf8',
  }).trim();
  console.log(esmOut);

  // 5. CLI smoke test (live registry + GEC init)
  const cliBin = join(consumerDir, 'node_modules/.bin/juicekit');
  const cliCmd = process.platform === 'win32' ? `${cliBin}.cmd` : cliBin;
  const listOut = run(cliCmd, ['list', '--tier', 'free'], consumerDir);
  if (!listOut.includes('arcade-button'))
    throw new Error('CLI list --tier free missing arcade-button');
  run(cliCmd, ['init', '--engine', 'vanilla', '--theme', 'cyber'], consumerDir);
  run(cliCmd, ['add', 'arcade-button'], consumerDir);
  run(cliCmd, ['gec', 'init', '--profile', 'arcade-meta'], consumerDir);
  if (!existsSync(join(consumerDir, 'experience-contract.json'))) {
    throw new Error('CLI gec init did not create experience-contract.json');
  }
  console.log('CLI SMOKE OK  (list, init, add arcade-button, gec init)');

  // 6. Offline standalone MCP stdio smoke test (NO JUICEKIT_REGISTRY_DIR env!)
  const mcpBin = join(consumerDir, 'node_modules/@alamiasoft/juicekit-mcp/dist/stdio.js');
  const mcpResult = await new Promise((resolvePromise, rejectPromise) => {
    const cleanEnv = { ...process.env };
    delete cleanEnv.JUICEKIT_REGISTRY_DIR;
    const child = spawn(process.execPath, [mcpBin], {
      cwd: consumerDir,
      env: cleanEnv,
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    let stdout = '';
    let stderr = '';
    const timer = setTimeout(() => {
      child.kill();
      rejectPromise(new Error(`MCP stdio timeout. stderr=${stderr}`));
    }, 8000);
    child.stdout.on('data', (chunk) => {
      stdout += chunk.toString('utf8');
      const lines = stdout.split(/\r?\n/).filter(Boolean);
      if (lines.length >= 3) {
        clearTimeout(timer);
        child.kill();
        resolvePromise(lines.map((l) => JSON.parse(l)));
      }
    });
    child.stderr.on('data', (chunk) => {
      stderr += chunk.toString('utf8');
    });
    child.stdin.write(
      `${JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2024-11-05', capabilities: {}, clientInfo: { name: 'smoke', version: '0.1.2' } } })}\n`
    );
    child.stdin.write(
      `${JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: 'list_components', arguments: { tier: 'free' } } })}\n`
    );
    child.stdin.write(
      `${JSON.stringify({ jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'list_templates', arguments: { tier: 'free' } } })}\n`
    );
  });
  const listResp = mcpResult.find((r) => r.id === 2);
  const items = JSON.parse(listResp?.result?.content?.[0]?.text ?? '[]');
  if (items.length !== 19) {
    throw new Error(`Standalone MCP offline registry expected 19 free items, got ${items.length}`);
  }
  const tplResp = mcpResult.find((r) => r.id === 3);
  const tplItems = JSON.parse(tplResp?.result?.content?.[0]?.text ?? '[]');
  if (tplItems.length !== 15) {
    throw new Error(
      `Standalone MCP offline registry expected 15 free templates, got ${tplItems.length}`
    );
  }
  console.log(
    'MCP STDIO OFFLINE OK  (19 free components, 15 free templates served from bundled dist/registry, 0 env vars)'
  );
} finally {
  rmSync(workDir, { recursive: true, force: true });
}
