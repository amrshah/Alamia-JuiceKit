import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';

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

const PRO_CLASSES = [
  'DragAimGauge',
  'LeaderboardTable',
  'MatchmakingLobby',
  'CardHandFan',
  'RadarMinimap',
  'RadialCommsWheel',
  'TurnTimerSeats',
  'CurrencyFlySpawner',
  'DailyStreakWheel',
  'LevelSelectGrid',
  'ReviveAdGate',
  'ShopUpgradeGrid',
  'SpotlightTutorial',
  'TypewriterDialogue',
  'DevQaHud',
  'PortalStorageAdapter',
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

const SKIP_DIRS = new Set(['.git', 'node_modules']);
const BINARY_EXTS = new Set([
  'png',
  'webp',
  'jpg',
  'jpeg',
  'gif',
  'woff2',
  'woff',
  'wav',
  'mp3',
  'ico',
  'zip',
]);

const rootIdx = process.argv.indexOf('--root');
const targetRoot = resolve(
  rootIdx !== -1 && process.argv[rootIdx + 1] ? process.argv[rootIdx + 1] : process.cwd()
);

const proSlugSet = new Set(PRO_SLUGS);
const proTemplateSlugSet = new Set(PRO_TEMPLATE_SLUGS);
const proClassRe = new RegExp(`\\bexport\\s+class\\s+(${PRO_CLASSES.join('|')})\\b`);
const secretRe = /jk_live_[0-9a-f]{8,}/g;

const violations = [];
let filesScanned = 0;

// 1. No commercial apps/, private packages/, or Wrangler configs
for (const forbidden of ['apps', 'apps/edge', 'apps/docs', 'packages/shell']) {
  if (existsSync(join(targetRoot, forbidden))) {
    violations.push(`Forbidden commercial directory present: ${forbidden}`);
  }
}

// 2. Walk entire tree (excluding .git and node_modules)
function walk(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (SKIP_DIRS.has(entry.name)) continue;
    const full = join(dir, entry.name);
    const rel = relative(targetRoot, full).replace(/\\/g, '/');

    if (entry.isDirectory()) {
      if (
        /^packages\/registry\/src\/components\/[^/]+\/[^/]+$/.test(rel) &&
        proSlugSet.has(entry.name)
      ) {
        violations.push(`Pro registry component directory leaked: ${rel}`);
      }
      if (
        /^packages\/registry\/src\/templates\/[^/]+\/[^/]+$/.test(rel) &&
        proTemplateSlugSet.has(entry.name)
      ) {
        violations.push(`Pro template directory leaked: ${rel}`);
      }
      walk(full);
      continue;
    }

    if (!entry.isFile()) continue;
    filesScanned++;

    // Wrangler config guard
    if (entry.name === 'wrangler.jsonc' || entry.name === 'wrangler.toml') {
      violations.push(`Forbidden Wrangler deployment config leaked: ${rel}`);
    }

    // Pro compiled JSON guard
    if (
      /^packages\/registry\/dist\/pro\/.+\.json$/.test(rel) ||
      /^packages\/registry\/dist\/templates\/pro\/.+\.json$/.test(rel)
    ) {
      violations.push(`Pro compiled registry JSON leaked: ${rel}`);
    }

    const ext = entry.name.split('.').pop()?.toLowerCase() ?? '';
    if (BINARY_EXTS.has(ext)) continue;
    if (statSync(full).size > 2_000_000) continue;

    const text = readFileSync(full, 'utf8');

    // 3. No "tier": "pro" manifests
    if (entry.name === 'manifest.json') {
      try {
        const parsed = JSON.parse(text);
        if (parsed?.tier === 'pro') {
          violations.push(`Pro component manifest ("tier": "pro") leaked: ${rel}`);
        }
      } catch {
        violations.push(`Invalid JSON manifest: ${rel}`);
      }
    }

    // 4. No Pro class source implementations under packages/
    if (rel.startsWith('packages/') && /\.(js|ts|mjs|cjs)$/.test(entry.name)) {
      const match = proClassRe.exec(text);
      if (match?.[1]) {
        violations.push(`Pro class export "${match[1]}" leaked in: ${rel}`);
      }
    }

    // 5. No real jk_live_ API keys
    secretRe.lastIndex = 0;
    if (secretRe.test(text)) {
      violations.push(`Possible live API key (jk_live_*) leaked in: ${rel}`);
    }
  }
}

walk(targetRoot);

if (violations.length > 0) {
  console.error(`OSS PURITY GUARD: FAIL (${violations.length} violation(s) in ${targetRoot})`);
  for (const v of violations) console.error(` - ${v}`);
  process.exit(1);
}

console.log(
  `OSS PURITY GUARD: PASS (${filesScanned} files scanned, 0 Pro leaks, 0 secrets) [${targetRoot}]`
);
