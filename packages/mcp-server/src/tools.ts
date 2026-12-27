import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { ThemeEngine } from '@alamiasoft/juicekit';
import { createExperience, ProgressStore } from '@alamiasoft/juicekit/gec';
import { auditGame, runExperienceJourney } from '@alamiasoft/juicekit-qa';
import {
  ComponentManifestSchema,
  createExperienceContract,
  ExperienceContractSchema,
  GEC_PROFILES,
  generateExperienceTestPlan,
  RegistryIndexSchema,
  THEME_PRESETS,
  type AudioPack,
  type ComponentManifest,
  type GecProfile,
  type RegistryIndex,
  type ThemePresetName,
} from '@alamiasoft/juicekit-schema';

export interface McpRuntimeOptions {
  registryDir: string;
  apiKey?: string;
  allowLocalPro?: boolean;
}

export const MCP_TOOL_DEFINITIONS = [
  {
    name: 'list_components',
    description: 'List JuiceKit components by optional pack/category, engine, or tier.',
    inputSchema: {
      type: 'object',
      properties: {
        category: { type: 'string' },
        engine: { type: 'string' },
        tier: { type: 'string', enum: ['free', 'pro'] },
      },
    },
  },
  {
    name: 'get_component',
    description: 'Fetch exact JS/CSS source, tokens, and audio hooks for a JuiceKit component.',
    inputSchema: {
      type: 'object',
      required: ['name'],
      properties: {
        name: { type: 'string' },
        engine: { type: 'string' },
        apiKey: { type: 'string' },
      },
    },
  },
  {
    name: 'get_theme_tokens',
    description: 'Generate :root CSS variables and Canvas palette JSON for a preset or hex trio.',
    inputSchema: {
      type: 'object',
      properties: {
        preset: { type: 'string' },
        primary: { type: 'string' },
        secondary: { type: 'string' },
        accent: { type: 'string' },
        surface: { type: 'string', enum: ['dark', 'light'] },
      },
    },
  },
  {
    name: 'scaffold_game_shell',
    description: 'Return an audit_game-passing HTML5 game starter wired to JuiceKit.',
    inputSchema: {
      type: 'object',
      required: ['genre'],
      properties: {
        genre: { type: 'string' },
        stages: { type: 'number' },
        driver: { type: 'string' },
        theme: { type: 'string' },
      },
    },
  },
  {
    name: 'generate_audio_hook',
    description: 'Generate a zero-dependency Web Audio API synth snippet for an event and mood.',
    inputSchema: {
      type: 'object',
      required: ['event_name'],
      properties: {
        event_name: { type: 'string' },
        mood: { type: 'string', enum: ['arcade', 'casual', 'scifi', 'tabletop'] },
      },
    },
  },
  {
    name: 'audit_game',
    description:
      'Audit generated HTML/JS game code for mobile, touch, audio, overlay, and CSS safety.',
    inputSchema: {
      type: 'object',
      required: ['html_or_source'],
      properties: {
        html_or_source: { type: 'string' },
      },
    },
  },
  {
    name: 'generate_experience_contract',
    description:
      'Generate a versioned GEC v1.0 experience-contract.json and experience-test-plan.json for a game profile.',
    inputSchema: {
      type: 'object',
      required: ['game_id', 'title'],
      properties: {
        game_id: { type: 'string' },
        title: { type: 'string' },
        profile: { type: 'string', enum: [...GEC_PROFILES] },
        total_levels: { type: 'number' },
        orientation: { type: 'string', enum: ['portrait', 'landscape', 'any'] },
      },
    },
  },
  {
    name: 'verify_experience_journey',
    description:
      'Validate a GEC v1.0 contract, run the automated player-journey harness, and optionally run audit_game.',
    inputSchema: {
      type: 'object',
      required: ['contract'],
      properties: {
        contract: { type: 'object' },
        html_or_source: { type: 'string' },
      },
    },
  },
] as const;

function loadIndex(registryDir: string): RegistryIndex {
  const path = join(resolve(registryDir), 'index.json');
  if (!existsSync(path)) throw new Error(`Registry index not found at ${path}`);
  return RegistryIndexSchema.parse(JSON.parse(readFileSync(path, 'utf8')));
}

function loadManifest(registryDir: string, name: string, tier: 'free' | 'pro'): ComponentManifest {
  const path = join(resolve(registryDir), tier, `${name}.json`);
  if (!existsSync(path)) throw new Error(`Component manifest not found at ${path}`);
  return ComponentManifestSchema.parse(JSON.parse(readFileSync(path, 'utf8')));
}

export function executeMcpTool(
  toolName: string,
  args: Record<string, unknown>,
  opts: McpRuntimeOptions
): unknown {
  switch (toolName) {
    case 'list_components': {
      const idx = loadIndex(opts.registryDir);
      const category = typeof args.category === 'string' ? args.category : undefined;
      const engine = typeof args.engine === 'string' ? args.engine : undefined;
      const tier = args.tier === 'free' || args.tier === 'pro' ? args.tier : undefined;
      return idx.components.filter((c) => {
        if (category && c.pack !== category) return false;
        if (engine && !c.engines.includes(engine as 'vanilla')) return false;
        if (tier && c.tier !== tier) return false;
        return true;
      });
    }
    case 'get_component': {
      const name = String(args.name ?? '');
      const idx = loadIndex(opts.registryDir);
      const entry = idx.components.find((c) => c.name === name);
      if (!entry) throw new Error(`Unknown component: "${name}"`);
      const key =
        (typeof args.apiKey === 'string' && args.apiKey) ||
        opts.apiKey ||
        process.env.JUICEKIT_API_KEY;
      if (entry.tier === 'pro' && !key && !opts.allowLocalPro) {
        throw new Error(`Unauthorized: "${name}" is a Pro component. Provide JUICEKIT_API_KEY.`);
      }
      return loadManifest(opts.registryDir, name, entry.tier);
    }
    case 'get_theme_tokens': {
      const engine = new ThemeEngine();
      const preset = typeof args.preset === 'string' ? args.preset : undefined;
      if (preset && (THEME_PRESETS as readonly string[]).includes(preset)) {
        engine.setPreset(preset as ThemePresetName);
      } else {
        engine.update({
          ...(typeof args.primary === 'string' ? { primary: args.primary } : {}),
          ...(typeof args.secondary === 'string' ? { secondary: args.secondary } : {}),
          ...(typeof args.accent === 'string' ? { accent: args.accent } : {}),
          ...(args.surface === 'dark' || args.surface === 'light' ? { surface: args.surface } : {}),
        });
      }
      return {
        css: engine.exportCSS(),
        palette: engine.getPalette(),
        state: engine.getState(),
      };
    }
    case 'scaffold_game_shell': {
      const genre = String(args.genre ?? 'arcade');
      const stages = Number(args.stages ?? 3);
      const driver = String(args.driver ?? 'standalone');
      const theme = String(args.theme ?? 'cyber');
      return {
        genre,
        stages,
        driver,
        html: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
  <title>${genre} — JuiceKit Game</title>
  <script src="https://cdn.juicekit.dev/v1/juicekit.min.js"></script>
</head>
<body style="margin:0;background:#070a14;overflow:hidden;">
  <canvas id="game" style="width:100vw;height:100vh;display:block;touch-action:none;"></canvas>
  <div id="juice-overlay"></div>
  <script>
    Juice.init({ theme: '${theme}', audioPack: 'arcade', portal: '${driver}', enableWebMcp: true, enableGamepad: true });
    // Core loop for ${genre} (${stages} stages)
    Juice.hud.score.add(0);
  </script>
</body>
</html>`,
      };
    }
    case 'generate_audio_hook': {
      const eventName = String(args.event_name ?? 'click');
      const mood: AudioPack =
        args.mood === 'casual' || args.mood === 'scifi' || args.mood === 'tabletop'
          ? args.mood
          : 'arcade';
      const wave =
        mood === 'arcade'
          ? 'square'
          : mood === 'casual'
            ? 'sine'
            : mood === 'scifi'
              ? 'sawtooth'
              : 'triangle';
      return {
        eventName,
        mood,
        code: `export function play_${eventName.replace(/[^a-zA-Z0-9_]/g, '_')}(ctx) {\n  const now = ctx.currentTime;\n  const osc = ctx.createOscillator();\n  const gain = ctx.createGain();\n  osc.type = '${wave}';\n  osc.frequency.setValueAtTime(520, now);\n  osc.frequency.exponentialRampToValueAtTime(220, now + 0.12);\n  gain.gain.setValueAtTime(0.18, now);\n  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);\n  osc.connect(gain); gain.connect(ctx.destination);\n  osc.start(now); osc.stop(now + 0.14);\n}`,
      };
    }
    case 'audit_game': {
      return auditGame(String(args.html_or_source ?? ''));
    }
    case 'generate_experience_contract': {
      const profile = (
        typeof args.profile === 'string' &&
        (GEC_PROFILES as readonly string[]).includes(args.profile)
          ? args.profile
          : 'arcade-meta'
      ) as GecProfile;
      const orientation =
        args.orientation === 'portrait' || args.orientation === 'landscape'
          ? args.orientation
          : 'any';
      const contract = createExperienceContract({
        gameId: String(args.game_id ?? 'juicekit-game'),
        title: String(args.title ?? 'JuiceKit Game'),
        profile,
        totalLevels: typeof args.total_levels === 'number' ? args.total_levels : undefined,
        orientation,
      });
      const testPlan = generateExperienceTestPlan(contract);
      return { contract, testPlan };
    }
    case 'verify_experience_journey': {
      const parsed = ExperienceContractSchema.safeParse(args.contract);
      if (!parsed.success) {
        return { valid: false, error: parsed.error.message };
      }
      const store = new ProgressStore({ storageKey: parsed.data.persistence.storageKey });
      const { flow } = createExperience(parsed.data, { store });
      const journeyReport = runExperienceJourney(flow.createWebMcpAdapter(), parsed.data);
      const auditReport =
        typeof args.html_or_source === 'string' ? auditGame(args.html_or_source) : undefined;
      return { valid: true, journeyReport, ...(auditReport ? { auditReport } : {}) };
    }
    default:
      throw new Error(`Unknown tool: "${toolName}"`);
  }
}
