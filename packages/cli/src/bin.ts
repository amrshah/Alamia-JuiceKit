#!/usr/bin/env node
import { resolve } from 'node:path';
import {
  addCommand,
  artPromptCommand,
  auditCommand,
  diffCommand,
  fontAddCommand,
  fontListCommand,
  gecInitCommand,
  gecVerifyCommand,
  initCommand,
  listCommand,
  loginCommand,
  skinImportCommand,
  skinListCommand,
  themeCommand,
} from './commands.js';

const VALUED_FLAGS = new Set([
  '--registry',
  '--engine',
  '--out',
  '--theme',
  '--pack',
  '--tier',
  '--key',
  '--format',
  '--name',
  '--chroma',
  '--grid',
  '--recipe',
  '--subject',
  '--style',
  '--provider',
  '--font',
  '--profile',
  '--title',
  '--levels',
  '--dir',
]);

interface ParsedArgs {
  flags: Map<string, string>;
  bools: Set<string>;
  positionals: string[];
}

function parseArgs(argv: string[]): ParsedArgs {
  const flags = new Map<string, string>();
  const bools = new Set<string>();
  const positionals: string[] = [];

  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    if (!token) continue;
    if (VALUED_FLAGS.has(token)) {
      const value = argv[i + 1];
      if (value !== undefined) {
        flags.set(token, value);
        i += 1;
      }
    } else if (token.startsWith('--')) {
      bools.add(token);
    } else {
      positionals.push(token);
    }
  }
  return { flags, bools, positionals };
}

async function main(): Promise<void> {
  const [cmd = 'help', ...rest] = process.argv.slice(2);
  const { flags, bools, positionals } = parseArgs(rest);
  const cwd = process.cwd();
  const registry = flags.get('--registry') ?? 'https://juicekit.gamepad.win/api/registry';
  const allowLocalPro = bools.has('--allow-local-pro');

  if (cmd === 'init') {
    const res = await initCommand({
      cwd,
      engine: flags.get('--engine') as 'vanilla' | 'phaser' | 'pixi' | 'three' | undefined,
      outDir: flags.get('--out'),
      theme: flags.get('--theme') as 'cyber' | undefined,
      registry,
      allowLocalPro,
    });
    console.log(`Initialized ${res.configPath}`);
    console.log(`Installed: ${res.installed.join(', ')}`);
  } else if (cmd === 'login') {
    const key = flags.get('--key') ?? positionals[0];
    if (!key) throw new Error('Usage: juicekit login --key <API_KEY>');
    console.log(`Saved API key to ${loginCommand({ apiKey: key })}`);
  } else if (cmd === 'list') {
    const items = await listCommand({
      registry,
      pack: flags.get('--pack'),
      tier: flags.get('--tier'),
    });
    for (const c of items) {
      console.log(`${c.name.padEnd(24)} ${c.pack.padEnd(14)} ${c.tier.padEnd(5)} ${c.description}`);
    }
  } else if (cmd === 'add') {
    if (positionals.length === 0) throw new Error('Usage: juicekit add <component...>');
    const res = await addCommand({ cwd, names: positionals, registry, allowLocalPro });
    console.log(`Installed (${res.installed.length}): ${res.installed.join(', ')}`);
  } else if (cmd === 'theme') {
    const target = positionals[0] ?? 'cyber';
    const res = themeCommand({ cwd, presetOrFile: target });
    console.log(`Applied theme "${res.preset}" -> ${res.cssPath}`);
  } else if (cmd === 'diff') {
    const name = positionals[0];
    if (!name) throw new Error('Usage: juicekit diff <component>');
    const rows = await diffCommand({ cwd, name, registry, allowLocalPro });
    for (const r of rows) console.log(`${r.status.padEnd(10)} ${r.path}`);
  } else if (cmd === 'font') {
    const sub = positionals[0] ?? 'list';
    if (sub === 'list') {
      for (const f of fontListCommand()) {
        const rtlTag = f.rtl ? ' [RTL]' : '';
        console.log(`${f.id.padEnd(20)} ${f.genre.padEnd(20)} ${f.name}${rtlTag}`);
      }
    } else if (sub === 'add') {
      const packId = positionals[1];
      if (!packId) throw new Error('Usage: juicekit font add <packId> [--self-host] [--out <dir>]');
      const res = await fontAddCommand({
        cwd,
        packId,
        outDir: flags.get('--out'),
        selfHost: bools.has('--self-host'),
      });
      console.log(`Added font pack "${res.pack.id}" -> ${res.cssPath}`);
      if (res.selfHosted) {
        console.log(`Downloaded ${res.fontFiles.length} offline .woff2 file(s).`);
      }
    } else {
      throw new Error(`Unknown font subcommand "${sub}". Use: juicekit font list | add <packId>`);
    }
  } else if (cmd === 'skin') {
    const sub = positionals[0] ?? 'list';
    if (sub === 'list') {
      for (const s of skinListCommand()) {
        console.log(`${s.id.padEnd(20)} ${(s.fontPack ?? '-').padEnd(20)} ${s.name}`);
      }
    } else if (sub === 'import') {
      const inputPath = positionals[1];
      if (!inputPath) {
        throw new Error(
          'Usage: juicekit skin import <inputPath> [--format auto|aseprite|kenney|figma|chroma|folder] [--out <dir>] [--chroma #FF00FF] [--grid CxR]'
        );
      }
      const gridRaw = flags.get('--grid');
      const gm = gridRaw ? /^(\d+)x(\d+)$/i.exec(gridRaw) : null;
      const res = skinImportCommand({
        inputPath: resolve(cwd, inputPath),
        outDir: resolve(cwd, flags.get('--out') ?? 'src/game-ui/skins/custom'),
        name: flags.get('--name'),
        format: (flags.get('--format') ?? 'auto') as
          'auto' | 'aseprite' | 'kenney' | 'figma' | 'chroma' | 'folder',
        chromaHex: flags.get('--chroma'),
        grid: gm ? { cols: Number(gm[1]), rows: Number(gm[2]) } : undefined,
        fontPack: flags.get('--font'),
      });
      console.log(
        `Imported "${res.skin.id}" (${res.format}) — ${res.assets.length} asset(s), budget=${res.budgetPassed ? 'PASS' : 'OVER'}`
      );
      console.log(`  skin.json -> ${res.skinJsonPath}`);
      console.log(`  skin.css  -> ${res.skinCssPath}`);
      console.log(`  QA sheet  -> ${res.qaSheetPath}`);
    } else {
      throw new Error(`Unknown skin subcommand "${sub}". Use: juicekit skin list | import <path>`);
    }
  } else if (cmd === 'art') {
    const sub = positionals[0] ?? 'prompt';
    if (sub === 'prompt') {
      const recipe = (flags.get('--recipe') ?? 'ui_frame_9slice') as
        | 'ui_frame_9slice'
        | 'ui_button_bar'
        | 'ui_card_frame'
        | 'ui_badge_sheet'
        | 'world_backdrop'
        | 'expression_strip'
        | 'environment_tile'
        | 'tileset_modular_platformer';
      const subject = flags.get('--subject') ?? 'Ornate game UI panel';
      const res = artPromptCommand({
        style: flags.get('--style') ?? 'rpg',
        recipe,
        subject,
        provider: (flags.get('--provider') ?? 'manual') as
          'manual' | 'comfyui' | 'gemini' | 'openai' | 'recraft',
      });
      console.log(JSON.stringify(res, null, 2));
    } else {
      throw new Error(`Unknown art subcommand "${sub}". Use: juicekit art prompt`);
    }
  } else if (cmd === 'gec') {
    const sub = positionals[0] ?? 'init';
    if (sub === 'init') {
      const levelsRaw = flags.get('--levels');
      const res = gecInitCommand({
        cwd,
        gameId: flags.get('--name'),
        title: flags.get('--title'),
        profile: flags.get('--profile') as
          'arcade-meta' | 'daily-puzzle' | 'card-table' | 'kids-safe' | 'minimal-ad' | undefined,
        totalLevels: levelsRaw ? Number(levelsRaw) : undefined,
        outDir: flags.get('--out'),
      });
      console.log(`Created GEC v1.0 contract (${res.contract.profile}) -> ${res.contractPath}`);
      console.log(`Created test plan (${res.testPlan.steps.length} steps) -> ${res.testPlanPath}`);
    } else if (sub === 'verify') {
      const target = positionals[1] ?? 'experience-contract.json';
      const { report } = gecVerifyCommand(resolve(cwd, target));
      console.log(`GEC Journey ${report.passed ? 'PASS' : 'FAIL'} (${report.scorePct}%)`);
      for (const s of report.steps) {
        console.log(`  [${s.passed ? 'OK  ' : 'FAIL'}] ${s.id}: ${s.detail}`);
      }
      if (!report.passed) process.exit(1);
    } else {
      throw new Error(`Unknown gec subcommand "${sub}". Use: juicekit gec init | verify <file>`);
    }
  } else if (cmd === 'audit') {
    const target = flags.get('--dir') ?? positionals[0] ?? 'index.html';
    const report = auditCommand(resolve(cwd, target));
    console.log(
      `Audit ${report.passed ? 'PASS' : 'FAIL'} (score ${report.score}/100, craft ${report.craftScore}/100, grade ${report.grade})`
    );
    for (const issue of report.issues) {
      console.log(`  [${issue.severity.toUpperCase()}] ${issue.id}: ${issue.message}`);
    }
    if (!report.passed) process.exit(1);
  } else {
    console.log(
      'JuiceKit CLI — commands: init | login | list | add <names...> | theme <preset|file> | font <list|add> | skin <list|import> | art prompt | gec <init|verify> | diff <name> | audit <file>'
    );
  }
}

main().catch((err) => {
  console.error(`Error: ${err instanceof Error ? err.message : String(err)}`);
  process.exit(1);
});
