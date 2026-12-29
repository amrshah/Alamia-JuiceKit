import type {
  AudioPack,
  BlueprintEdition,
  BlueprintInputProfile,
  BlueprintQuestion,
  BlueprintStageSpec,
  ComponentTier,
  GameBlueprint,
  GamePlanResult,
  GecProfile,
  SupportedEngine,
  ThemePresetName,
} from '@alamiasoft/juicekit-schema';

export const PRO_TEMPLATE_IDS = new Set<string>([
  'economy-rewards',
  'platformer',
  'arcade-shooter',
  'idle-clicker',
  'tower-defense',
  'slingshot-climber',
  'drift-racer',
  'bullet-time-slasher',
]);

export const PRO_COMPONENT_NAMES = new Set<string>([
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
]);

interface TemplatePresetSpec {
  id: string;
  engine: SupportedEngine;
  tier: ComponentTier;
  freeFallbackId: string;
  baseSystems: string[];
  baseComponents: string[];
  baseConfig: Record<string, unknown>;
  defaultTheme: ThemePresetName;
  defaultAudio: AudioPack;
  defaultInput: BlueprintInputProfile;
  defaultStages: BlueprintStageSpec[];
  keywords: string[];
}

const BASE_FREE_COMPONENTS = [
  'theme-tokens',
  'audio-synth',
  'score-combo-hud',
  'health-stamina-bar',
  'pause-overlay',
  'settings-drawer',
  'victory-modal',
  'smart-preloader',
  'scene-transitions',
];

const TEMPLATE_PRESETS: TemplatePresetSpec[] = [
  {
    id: 'endless-runner',
    engine: 'kaplay',
    tier: 'free',
    freeFallbackId: 'endless-runner',
    baseSystems: ['stage-progression', 'difficulty-curve', 'collectibles-powerups'],
    baseComponents: [...BASE_FREE_COMPONENTS, 'touch-gesture-pad'],
    baseConfig: {
      lanes: 3,
      baseScrollSpeed: 280,
      lives: 3,
      coinValue: 15,
      shieldDurationSec: 6,
      magnetDurationSec: 7,
    },
    defaultTheme: 'cyber',
    defaultAudio: 'arcade',
    defaultInput: 'direct-touch',
    defaultStages: [
      { id: 1, name: 'Zone 1', targetScore: 250, starThresholds: [100, 250, 450] },
      { id: 2, name: 'Zone 2', targetScore: 500, starThresholds: [250, 500, 800] },
      { id: 3, name: 'Zone 3', targetScore: 850, starThresholds: [450, 850, 1300] },
    ],
    keywords: [
      'runner',
      'endless',
      'dash',
      'sonic',
      'sprint',
      'lane',
      'lanes',
      'rings',
      'obstacle',
      'dodge',
      'run',
    ],
  },
  {
    id: 'side-scroller-runner',
    engine: 'kaplay',
    tier: 'free',
    freeFallbackId: 'side-scroller-runner',
    baseSystems: ['stage-progression', 'difficulty-curve', 'collectibles-powerups'],
    baseComponents: [...BASE_FREE_COMPONENTS, 'touch-gesture-pad'],
    baseConfig: {
      orientation: 'landscape',
      width: 800,
      height: 480,
      routes: ['high', 'mid', 'low'],
      baseScrollSpeed: 310,
      lives: 3,
      gravity: 1550,
      jumpVelocity: -620,
      orbValue: 15,
      shieldDurationSec: 6,
      magnetDurationSec: 7,
    },
    defaultTheme: 'sunset',
    defaultAudio: 'arcade',
    defaultInput: 'direct-touch',
    defaultStages: [
      {
        id: 1,
        name: 'Emerald Coast',
        targetScore: 280,
        starThresholds: [140, 280, 460],
        boss: true,
      },
      {
        id: 2,
        name: 'Neon Foundry',
        targetScore: 560,
        starThresholds: [280, 560, 880],
        boss: true,
      },
      {
        id: 3,
        name: 'Sky Citadel',
        targetScore: 900,
        starThresholds: [450, 900, 1400],
        boss: true,
      },
    ],
    keywords: [
      'side-scrolling',
      'side scrolling',
      'side-scroller',
      'side scroller',
      'auto-runner',
      'auto runner',
      'multi-tier',
      'high/mid/low',
      'sky rails',
      'homing dash',
      'dive slam',
      'double-jump',
      'double jump',
      'horizontal runner',
      'landscape runner',
    ],
  },
  {
    id: 'catcher',
    engine: 'kaplay',
    tier: 'free',
    freeFallbackId: 'catcher',
    baseSystems: ['wave-director', 'difficulty-curve', 'collectibles-powerups'],
    baseComponents: [...BASE_FREE_COMPONENTS],
    baseConfig: { lives: 3, baseFallSpeed: 210, itemScore: 25, goldenScore: 75 },
    defaultTheme: 'sunset',
    defaultAudio: 'casual',
    defaultInput: 'direct-touch',
    defaultStages: [
      { id: 1, name: 'Morning Harvest', targetScore: 200, starThresholds: [80, 200, 350] },
      { id: 2, name: 'Golden Rush', targetScore: 420, starThresholds: [200, 420, 650] },
    ],
    keywords: ['catcher', 'catch', 'falling', 'basket', 'collect', 'rain', 'harvest', 'drop'],
  },
  {
    id: 'puzzle-grid',
    engine: 'kaplay',
    tier: 'free',
    freeFallbackId: 'puzzle-grid',
    baseSystems: ['stage-progression'],
    baseComponents: [...BASE_FREE_COMPONENTS],
    baseConfig: { rows: 6, cols: 6, tileTypes: 5, pointsPerTile: 20 },
    defaultTheme: 'clay',
    defaultAudio: 'casual',
    defaultInput: 'direct-touch',
    defaultStages: [
      {
        id: 1,
        name: 'Berry Garden',
        targetScore: 240,
        starThresholds: [120, 240, 380],
        data: { moves: 14 },
      },
      {
        id: 2,
        name: 'Honey Hive',
        targetScore: 360,
        starThresholds: [180, 360, 520],
        data: { moves: 16 },
      },
      {
        id: 3,
        name: 'Crystal Cavern',
        targetScore: 500,
        starThresholds: [250, 500, 750],
        data: { moves: 18 },
      },
    ],
    keywords: ['puzzle', 'match-3', 'match 3', 'match', 'grid', 'tiles', 'swap', 'candy', 'board'],
  },
  {
    id: 'platformer',
    engine: 'kaplay',
    tier: 'pro',
    freeFallbackId: 'kaplay-arcade',
    baseSystems: ['stage-progression', 'collectibles-powerups', 'economy-rewards'],
    baseComponents: [...BASE_FREE_COMPONENTS, 'touch-gesture-pad'],
    baseConfig: { gravity: 1250, moveSpeed: 250, jumpForce: 580, startingCoins: 25, lives: 3 },
    defaultTheme: 'nordic',
    defaultAudio: 'arcade',
    defaultInput: 'dpad-action',
    defaultStages: [
      { id: 1, name: 'Frost Ridge', targetScore: 150, starThresholds: [60, 150, 260] },
      { id: 2, name: 'Cloud Spire', targetScore: 250, starThresholds: [120, 250, 380] },
    ],
    keywords: ['platformer', 'platform', 'mario', 'jump', 'jumps', 'side-scroller', 'snow bros'],
  },
  {
    id: 'arcade-shooter',
    engine: 'kaplay',
    tier: 'pro',
    freeFallbackId: 'catcher',
    baseSystems: ['wave-director', 'difficulty-curve', 'collectibles-powerups', 'economy-rewards'],
    baseComponents: [...BASE_FREE_COMPONENTS],
    baseConfig: { fireIntervalSec: 0.22, bulletSpeed: 560, enemySpeed: 130, playerHp: 5 },
    defaultTheme: 'scifi',
    defaultAudio: 'scifi',
    defaultInput: 'direct-touch',
    defaultStages: [
      { id: 1, name: 'Scout Wing', targetScore: 300, starThresholds: [150, 300, 500] },
      {
        id: 2,
        name: 'Dreadnought Boss',
        targetScore: 600,
        starThresholds: [300, 600, 900],
        boss: true,
      },
    ],
    keywords: [
      'shooter',
      'shoot',
      'bullet',
      'bullets',
      'laser',
      'spaceship',
      'space',
      'shmup',
      'galaga',
      'starfighter',
    ],
  },
  {
    id: 'idle-clicker',
    engine: 'kaplay',
    tier: 'pro',
    freeFallbackId: 'vanilla-canvas',
    baseSystems: ['stage-progression', 'economy-rewards'],
    baseComponents: [...BASE_FREE_COMPONENTS],
    baseConfig: { baseClickValue: 5 },
    defaultTheme: 'acid',
    defaultAudio: 'casual',
    defaultInput: 'direct-touch',
    defaultStages: [
      { id: 1, name: 'Starter Vault', targetScore: 200, starThresholds: [80, 200, 400] },
      { id: 2, name: 'Solar Mint', targetScore: 600, starThresholds: [300, 600, 1000] },
      { id: 3, name: 'Quantum Treasury', targetScore: 1500, starThresholds: [800, 1500, 2500] },
    ],
    keywords: [
      'idle',
      'clicker',
      'tycoon',
      'tapper',
      'incremental',
      'prestige',
      'miner',
      'tap-to-earn',
    ],
  },
  {
    id: 'tower-defense',
    engine: 'kaplay',
    tier: 'pro',
    freeFallbackId: 'puzzle-grid',
    baseSystems: ['stage-progression', 'wave-director', 'economy-rewards'],
    baseComponents: [...BASE_FREE_COMPONENTS],
    baseConfig: { startingGold: 120, baseLives: 10 },
    defaultTheme: 'tabletop',
    defaultAudio: 'tabletop',
    defaultInput: 'direct-touch',
    defaultStages: [
      { id: 1, name: 'River Bend', targetScore: 250, starThresholds: [100, 250, 400] },
      { id: 2, name: 'Iron Gate', targetScore: 450, starThresholds: [200, 450, 650], boss: true },
    ],
    keywords: ['tower defense', 'tower', 'towers', 'turret', 'defense', 'td', 'waypoint', 'castle'],
  },
  {
    id: 'slingshot-climber',
    engine: 'kaplay',
    tier: 'pro',
    freeFallbackId: 'vertical-climber',
    baseSystems: ['stage-progression', 'wave-director', 'economy-rewards'],
    baseComponents: [
      ...BASE_FREE_COMPONENTS,
      'touch-gesture-pad',
      'level-select-grid',
      'daily-streak-wheel',
      'shop-upgrade-grid',
    ],
    baseConfig: { slingPower: 6.4, gravity: 1150, startingCoins: 50, lives: 3 },
    defaultTheme: 'tabletop',
    defaultAudio: 'tabletop',
    defaultInput: 'direct-touch',
    defaultStages: [
      { id: 1, name: 'Outer Bailey', targetScore: 240, starThresholds: [120, 240, 400] },
      { id: 2, name: 'Iron Ram Keep', targetScore: 440, starThresholds: [220, 440, 700] },
      {
        id: 3,
        name: 'Imperial Throne',
        targetScore: 680,
        starThresholds: [340, 680, 1020],
        boss: true,
      },
    ],
    keywords: [
      'slingshot',
      'sling knight',
      'drag-to-aim',
      'fortress tower',
      'meteor slam',
      'bumper',
      'armory relic',
    ],
  },
  {
    id: 'vertical-climber',
    engine: 'kaplay',
    tier: 'free',
    freeFallbackId: 'vertical-climber',
    baseSystems: ['stage-progression', 'difficulty-curve', 'collectibles-powerups'],
    baseComponents: [...BASE_FREE_COMPONENTS, 'touch-gesture-pad'],
    baseConfig: { lavaSpeed: 34, gravity: 1220, jumpForce: -560, moveSpeed: 280, lives: 3 },
    defaultTheme: 'cyber',
    defaultAudio: 'arcade',
    defaultInput: 'direct-touch',
    defaultStages: [
      { id: 1, name: 'Ember Foothills', targetScore: 220, starThresholds: [100, 220, 380] },
      { id: 2, name: 'Obsidian Shaft', targetScore: 420, starThresholds: [210, 420, 680] },
      {
        id: 3,
        name: 'Caldera Crown',
        targetScore: 650,
        starThresholds: [340, 650, 980],
        boss: true,
      },
    ],
    keywords: [
      'rising lava',
      'rising magma',
      'crumble climb',
      'crumbling ledge',
      'wall-jump',
      'vertical climber',
      'volcanic spire',
      'magma climber',
    ],
  },
  {
    id: 'drift-glider',
    engine: 'kaplay',
    tier: 'free',
    freeFallbackId: 'drift-glider',
    baseSystems: ['stage-progression', 'difficulty-curve', 'collectibles-powerups'],
    baseComponents: [...BASE_FREE_COMPONENTS, 'touch-gesture-pad'],
    baseConfig: { glideSpeed: 240, windForce: 70, lives: 3, pollenValue: 20 },
    defaultTheme: 'nordic',
    defaultAudio: 'casual',
    defaultInput: 'direct-touch',
    defaultStages: [
      { id: 1, name: 'Sunlit Canopy', targetScore: 200, starThresholds: [90, 200, 340] },
      { id: 2, name: 'Whispering Glade', targetScore: 380, starThresholds: [190, 380, 580] },
      {
        id: 3,
        name: 'Monarch Conservatory',
        targetScore: 600,
        starThresholds: [300, 600, 920],
        boss: true,
      },
    ],
    keywords: [
      'sunbeam',
      'solar glider',
      'botanical grove',
      'pollen',
      'wind current',
      'solar burst',
      'glider',
    ],
  },
  {
    id: 'drift-racer',
    engine: 'kaplay',
    tier: 'pro',
    freeFallbackId: 'drift-glider',
    baseSystems: ['stage-progression', 'difficulty-curve', 'economy-rewards'],
    baseComponents: [
      ...BASE_FREE_COMPONENTS,
      'touch-gesture-pad',
      'level-select-grid',
      'daily-streak-wheel',
      'shop-upgrade-grid',
    ],
    baseConfig: { baseSpeed: 2.1, nitroBoost: 1.65, startingCoins: 60, lives: 3 },
    defaultTheme: 'scifi',
    defaultAudio: 'scifi',
    defaultInput: 'direct-touch',
    defaultStages: [
      { id: 1, name: 'Synth Oval', targetScore: 220, starThresholds: [110, 220, 360] },
      { id: 2, name: 'Apex Hairpin', targetScore: 420, starThresholds: [210, 420, 660] },
      {
        id: 3,
        name: 'Rival Showdown',
        targetScore: 650,
        starThresholds: [330, 650, 980],
        boss: true,
      },
    ],
    keywords: [
      'drift racer',
      'neon drift',
      'apex drift',
      'synthwave circuit',
      'nitro boost',
      'racing',
      'racer',
      'circuit',
      'pit-stop',
    ],
  },
  {
    id: 'bullet-time-slasher',
    engine: 'kaplay',
    tier: 'pro',
    freeFallbackId: 'kaplay-arcade',
    baseSystems: ['stage-progression', 'wave-director', 'economy-rewards'],
    baseComponents: [
      ...BASE_FREE_COMPONENTS,
      'touch-gesture-pad',
      'level-select-grid',
      'daily-streak-wheel',
      'shop-upgrade-grid',
    ],
    baseConfig: { slowMoScale: 0.22, enemySpeed: 110, startingCoins: 50, lives: 3 },
    defaultTheme: 'cyber',
    defaultAudio: 'arcade',
    defaultInput: 'direct-touch',
    defaultStages: [
      { id: 1, name: 'Bamboo Courtyard', targetScore: 240, starThresholds: [120, 240, 400] },
      { id: 2, name: 'Lantern Bridge', targetScore: 440, starThresholds: [220, 440, 700] },
      {
        id: 3,
        name: 'Shogun Citadel',
        targetScore: 700,
        starThresholds: [350, 700, 1050],
        boss: true,
      },
    ],
    keywords: [
      'katana',
      'samurai',
      'z-slash',
      'blink slash',
      'bullet-time slash',
      'reflect parry',
      'slasher',
      'sword dash',
    ],
  },
  {
    id: 'rhythm-breaker',
    engine: 'kaplay',
    tier: 'free',
    freeFallbackId: 'rhythm-breaker',
    baseSystems: ['stage-progression', 'wave-director', 'difficulty-curve'],
    baseComponents: [...BASE_FREE_COMPONENTS, 'touch-gesture-pad'],
    baseConfig: { bpm: 116, blockValue: 25, lives: 3 },
    defaultTheme: 'vapor',
    defaultAudio: 'arcade',
    defaultInput: 'direct-touch',
    defaultStages: [
      { id: 1, name: 'Harmonic Gate', targetScore: 250, starThresholds: [120, 250, 420] },
      { id: 2, name: 'Pulse Corridor', targetScore: 450, starThresholds: [220, 450, 720] },
      {
        id: 3,
        name: 'Bassline Boss',
        targetScore: 700,
        starThresholds: [350, 700, 1100],
        boss: true,
      },
    ],
    keywords: [
      'rhythm',
      'beat-synced',
      'pulse sweep',
      'block boss',
      'tempo',
      'bpm',
      'music breaker',
    ],
  },
  {
    id: 'kaplay-arcade',
    engine: 'kaplay',
    tier: 'free',
    freeFallbackId: 'kaplay-arcade',
    baseSystems: ['stage-progression'],
    baseComponents: [...BASE_FREE_COMPONENTS, 'touch-gesture-pad'],
    baseConfig: { moveSpeed: 260, jumpForce: 540, gravity: 1200 },
    defaultTheme: 'cyber',
    defaultAudio: 'arcade',
    defaultInput: 'direct-touch',
    defaultStages: [
      { id: 1, name: 'Warmup Sector', targetScore: 150, starThresholds: [50, 150, 300] },
      { id: 2, name: 'Neon Pulse', targetScore: 300, starThresholds: [120, 300, 500] },
      { id: 3, name: 'Hyper Core', targetScore: 500, starThresholds: [250, 500, 800] },
    ],
    keywords: ['arcade'],
  },
];

function slugifyId(input: string): string {
  return (
    input
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 36) || 'my-juicekit-game'
  );
}

function dedupe(items: string[]): string[] {
  return Array.from(new Set(items));
}

function inferTitle(prompt: string, fallbackId: string): string {
  const clean = prompt.trim();
  const likeMatch = /like\s+([A-Z][A-Za-z0-9\s]{1,24})/i.exec(clean);
  if (likeMatch?.[1]) {
    const base = likeMatch[1].split(/[,—\-–.(]/)[0]?.trim();
    if (base) return `${base} Remix`.slice(0, 48);
  }
  const words = fallbackId
    .split('-')
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1));
  return words.join(' ') || 'My JuiceKit Game';
}

function inferThemeAndAudio(
  lower: string,
  preset: TemplatePresetSpec
): {
  theme: ThemePresetName;
  audioPack: AudioPack;
  explicit: boolean;
} {
  if (/(sunset|tropical|coast|beach|island|canyon|desert|summer|coral)/.test(lower)) {
    return { theme: 'sunset', audioPack: 'arcade', explicit: true };
  }
  if (/(space|sci-fi|scifi|galaxy|alien|mech|starship|orbital)/.test(lower)) {
    return { theme: 'scifi', audioPack: 'scifi', explicit: true };
  }
  if (/(cute|cozy|candy|sweet|clay|toy|garden|kids|child|cartoon)/.test(lower)) {
    return { theme: 'clay', audioPack: 'casual', explicit: true };
  }
  if (/(ice|frost|snow|winter|nordic|arctic|glacier)/.test(lower)) {
    return { theme: 'nordic', audioPack: 'arcade', explicit: true };
  }
  if (/(medieval|fantasy|castle|dungeon|tabletop|rpg|knight)/.test(lower)) {
    return { theme: 'tabletop', audioPack: 'tabletop', explicit: true };
  }
  if (/(vapor|synthwave|retro|80s|miami)/.test(lower)) {
    return { theme: 'vapor', audioPack: 'arcade', explicit: true };
  }
  if (/(toxic|acid|slime|radioactive|neon green)/.test(lower)) {
    return { theme: 'acid', audioPack: 'arcade', explicit: true };
  }
  if (/(cyber|neon|hacker|tron|futuristic)/.test(lower)) {
    return { theme: 'cyber', audioPack: 'arcade', explicit: true };
  }
  return { theme: preset.defaultTheme, audioPack: preset.defaultAudio, explicit: false };
}

function inferEdition(lower: string): { edition: BlueprintEdition; explicit: boolean } {
  if (/(kids|child|children|toddler|family-friendly|kid-safe|kids-safe)/.test(lower)) {
    return { edition: 'kids-safe', explicit: true };
  }
  if (
    /(no ads|no-ads|ad-free|clean edition|without ads|apple arcade|netflix|premium clean|no iap)/.test(
      lower
    )
  ) {
    return { edition: 'premium-clean', explicit: true };
  }
  if (/(f2p|free-to-play|with ads|rewarded ad|monetiz|iap|revive ad)/.test(lower)) {
    return { edition: 'f2p-ads', explicit: true };
  }
  return { edition: 'premium-clean', explicit: false };
}

function inferInputProfile(
  lower: string,
  preset: TemplatePresetSpec
): { inputProfile: BlueprintInputProfile; explicit: boolean } {
  if (/(d-pad|dpad|virtual joystick|buttons|arrow pad)/.test(lower)) {
    return { inputProfile: 'dpad-action', explicit: true };
  }
  if (/(swipe|drag|one-finger|tap|direct touch)/.test(lower)) {
    return { inputProfile: 'direct-touch', explicit: true };
  }
  return { inputProfile: preset.defaultInput, explicit: false };
}

function parseStagesFromPrompt(
  prompt: string,
  lower: string,
  preset: TemplatePresetSpec,
  hasBoss: boolean
): BlueprintStageSpec[] {
  const listMatch = /\b(?:zones|worlds|levels|stages|biomes|tracks)\s*\(([^)]+)\)/i.exec(prompt);
  if (listMatch?.[1]) {
    const names = listMatch[1]
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s.length >= 2 && s.length <= 40);
    if (names.length > 0) {
      return names.map((name, i) => {
        const target = Math.round(250 * (i + 1) * 1.15);
        return {
          id: i + 1,
          name,
          targetScore: target,
          starThresholds: [Math.round(target * 0.5), target, Math.round(target * 1.5)] as [
            number,
            number,
            number,
          ],
          ...(hasBoss ? { boss: true } : {}),
        };
      });
    }
  }

  const countMatch = /\b(\d+)\s+(?:zones|worlds|levels|stages|biomes)\b/.exec(lower);
  const count = countMatch?.[1] ? Math.max(1, Math.min(10, Number(countMatch[1]))) : 0;
  if (count > 0) {
    return Array.from({ length: count }, (_, i) => {
      const target = Math.round(250 * (i + 1));
      return {
        id: i + 1,
        name: `Stage ${i + 1}`,
        targetScore: target,
        starThresholds: [Math.round(target * 0.5), target, Math.round(target * 1.5)] as [
          number,
          number,
          number,
        ],
        ...(hasBoss && i === count - 1 ? { boss: true } : {}),
      };
    });
  }

  return preset.defaultStages.map((s) => ({ ...s }));
}

function extractCustomMechanics(lower: string): string[] {
  const mechanics: string[] = [];
  if (/spin[- ]?dash|spin roll|smash drone|badnik/.test(lower)) {
    mechanics.push('Spin-dash roll attack to smash ground enemies and clear obstacles');
  }
  if (/dash meter|speed burst|hyper dash|boost meter/.test(lower)) {
    mechanics.push('Dash meter that fills on pickups and triggers an invincible speed burst');
  }
  if (/ring/.test(lower) && /(runner|dash|sonic|dodge)/.test(lower)) {
    mechanics.push('Ring-shield damage rule: scatter rings on hit instead of instant defeat');
  }
  const bossDist = /boss[^.,;]*?\b(\d{2,4})\s*m\b/.exec(lower);
  if (bossDist?.[1]) {
    mechanics.push(
      `Boss encounter every ${bossDist[1]}m with telegraphed attacks and weak-point hits`
    );
  } else if (/boss/.test(lower)) {
    mechanics.push('Boss encounter phase with telegraphed attack waves and bonus reward');
  }
  const rosterMatch = /unlock\s+(\d+)\s+(?:runners|characters|heroes|skins)/.exec(lower);
  if (rosterMatch?.[1]) {
    mechanics.push(`Playable roster of ${rosterMatch[1]} unlockable characters with passive perks`);
  } else if (/(character|runner|hero)\s+unlock|roster/.test(lower)) {
    mechanics.push('Unlockable character roster tied to collected currency');
  }
  if (/daily|streak|wheel/.test(lower)) {
    mechanics.push('Daily login streak reward flow with UTC duplicate-claim guard');
  }
  if (/leaderboard|high score|ranking/.test(lower)) {
    mechanics.push('Global/local leaderboard ranking submission at stage clear');
  }
  if (/speed tier|hyper blaze/.test(lower)) {
    mechanics.push('Multi-tier speed ramp (Jog → Sprint → Hyper Blaze) with ring/orb safety net');
  }
  if (/homing dash|homing attack/.test(lower)) {
    mechanics.push('Mid-air Homing Dash that locks onto nearby targets and preserves momentum');
  }
  if (/dive slam/.test(lower)) {
    mechanics.push('Mid-air Dive Slam onto spring pads and enemies for high rebounds');
  }
  if (/overdrive/.test(lower)) {
    mechanics.push('Overdrive Dash gauge granting temporary invincibility and orb magnetism');
  }
  if (/multi-tier|high\/mid\/low|sky rails/.test(lower)) {
    mechanics.push('Multi-tier High / Mid / Low track chunks with sky rails and recovery springs');
  }
  if (/archetype|speedster|glider|brawler/.test(lower)) {
    mechanics.push('Unlockable runner archetypes with distinct passive perks');
  }
  return mechanics;
}

export function recomputeBlueprintTier(
  blueprint: Pick<GameBlueprint, 'templateId' | 'systems' | 'components'>
): ComponentTier {
  if (PRO_TEMPLATE_IDS.has(blueprint.templateId)) return 'pro';
  if (blueprint.systems.some((s) => PRO_TEMPLATE_IDS.has(s))) return 'pro';
  if (blueprint.components.some((c) => PRO_COMPONENT_NAMES.has(c))) return 'pro';
  return 'free';
}

export function buildBlueprintPreviewUrl(
  blueprint: Pick<GameBlueprint, 'templateId' | 'config'>
): string {
  const encoded = encodeURIComponent(JSON.stringify(blueprint.config));
  return `/kit/template-previews/${blueprint.templateId}/index.html?config=${encoded}`;
}

export function buildBlueprintCliCommand(
  blueprint: Pick<GameBlueprint, 'gameId' | 'title' | 'templateId' | 'theme'>
): string {
  return `npx @alamiasoft/juicekit-cli template create ${blueprint.templateId} --name ${blueprint.gameId} --title "${blueprint.title}" --theme ${blueprint.theme}`;
}

export function applyBlueprintAnswers(
  blueprint: GameBlueprint,
  answers: Record<string, string | string[]>,
  opts: { freeOnly?: boolean } = {}
): GameBlueprint {
  const freeOnly = Boolean(opts.freeOnly);
  const next: GameBlueprint = {
    ...blueprint,
    systems: [...blueprint.systems],
    components: [...blueprint.components],
    config: { ...blueprint.config },
    stages: blueprint.stages.map((s) => ({ ...s })),
    customMechanics: [...blueprint.customMechanics],
  };

  const vibe = answers.vibe;
  if (typeof vibe === 'string') {
    const vibeMap: Record<string, { theme: ThemePresetName; audioPack: AudioPack }> = {
      sunset: { theme: 'sunset', audioPack: 'arcade' },
      cyber: { theme: 'cyber', audioPack: 'arcade' },
      clay: { theme: 'clay', audioPack: 'casual' },
      nordic: { theme: 'nordic', audioPack: 'arcade' },
      scifi: { theme: 'scifi', audioPack: 'scifi' },
      tabletop: { theme: 'tabletop', audioPack: 'tabletop' },
    };
    const chosen = vibeMap[vibe];
    if (chosen) {
      next.theme = chosen.theme;
      next.audioPack = chosen.audioPack;
      next.config.theme = chosen.theme;
      next.config.audioPack = chosen.audioPack;
    }
  }

  const edition = answers.edition;
  if (edition === 'premium-clean' || edition === 'f2p-ads' || edition === 'kids-safe') {
    next.edition = edition;
    next.config.edition = edition;
    if (edition === 'kids-safe') {
      next.gecProfile = 'kids-safe';
      next.components = next.components.filter(
        (c) => c !== 'revive-ad-gate' && c !== 'daily-streak-wheel'
      );
    } else if (edition === 'premium-clean') {
      next.components = next.components.filter((c) => c !== 'revive-ad-gate');
    } else if (edition === 'f2p-ads' && !freeOnly) {
      next.components = dedupe([...next.components, 'revive-ad-gate']);
    }
  }

  const controls = answers.controls;
  if (controls === 'direct-touch' || controls === 'dpad-action' || controls === 'hybrid') {
    next.inputProfile = controls;
    next.config.inputProfile = controls;
    if (controls === 'dpad-action') {
      next.components = dedupe([...next.components, 'touch-gesture-pad']);
    }
  }

  const meta = answers.meta;
  const metaList = Array.isArray(meta) ? meta : typeof meta === 'string' ? [meta] : [];
  if (metaList.length > 0 && !freeOnly) {
    if (metaList.includes('shop') && next.edition !== 'kids-safe') {
      next.components = dedupe([...next.components, 'shop-upgrade-grid']);
      next.systems = dedupe([...next.systems, 'economy-rewards']);
    }
    if (metaList.includes('levels')) {
      next.components = dedupe([...next.components, 'level-select-grid']);
      next.systems = dedupe([...next.systems, 'stage-progression']);
    }
    if (metaList.includes('daily') && next.edition !== 'kids-safe') {
      next.components = dedupe([...next.components, 'daily-streak-wheel']);
    }
    if (metaList.includes('leaderboard')) {
      next.components = dedupe([...next.components, 'leaderboard-table']);
    }
  }

  if (freeOnly) {
    next.systems = next.systems.filter((s) => !PRO_TEMPLATE_IDS.has(s));
    next.components = next.components.filter((c) => !PRO_COMPONENT_NAMES.has(c));
  }

  next.tierRequired = recomputeBlueprintTier(next);
  return next;
}

export function planGameFromPrompt(opts: {
  prompt: string;
  title?: string;
  gameId?: string;
  freeOnly?: boolean;
  answers?: Record<string, string | string[]>;
}): GamePlanResult {
  const prompt = opts.prompt.trim();
  const lower = prompt.toLowerCase();
  const freeOnly = Boolean(opts.freeOnly);
  const rationale: string[] = [];

  // 1. Score matching base template
  let best = TEMPLATE_PRESETS[TEMPLATE_PRESETS.length - 1]!;
  let bestScore = 0;
  for (const preset of TEMPLATE_PRESETS) {
    let score = 0;
    for (const kw of preset.keywords) {
      if (lower.includes(kw)) score += kw.includes(' ') ? 3 : 2;
    }
    if (score > bestScore) {
      bestScore = score;
      best = preset;
    }
  }
  rationale.push(`Matched base template "${best.id}" from genre cues.`);

  if (freeOnly && best.tier === 'pro') {
    const fallback =
      TEMPLATE_PRESETS.find((t) => t.id === best.freeFallbackId) ?? TEMPLATE_PRESETS[0]!;
    rationale.push(
      `Free-only mode enabled: substituted "${best.id}" (Pro) with "${fallback.id}" (Free MIT).`
    );
    best = fallback;
  }

  // 2. Infer theme, audio, edition & controls
  const themeInfo = inferThemeAndAudio(lower, best);
  const editionInfo = inferEdition(lower);
  const inputInfo = inferInputProfile(lower, best);

  // 3. Infer gameplay systems
  const systems = [...best.baseSystems];
  const hasBoss = /(boss|eggman|dreadnought|mini-boss)/.test(lower);
  const hasUnlocks =
    /(unlock|character|runner|hero|roster|upgrade|shop|store|coin|ring|gold|currency)/.test(lower);
  const hasSpeedRamp = /(endless|faster|speed|ramp|difficulty|wave)/.test(lower);
  const hasPowerups = /(power[- ]?up|shield|magnet|dash meter|burst|boost|invincible)/.test(lower);
  const hasZones = /(zone|world|level|stage|checkpoint|biome)/.test(lower);

  if (hasBoss || /wave/.test(lower)) {
    systems.push('wave-director');
    rationale.push('Added "wave-director" for boss/wave encounters.');
  }
  if (hasSpeedRamp) systems.push('difficulty-curve');
  if (hasPowerups) systems.push('collectibles-powerups');
  if (hasZones) systems.push('stage-progression');
  if (hasUnlocks && !freeOnly) {
    systems.push('economy-rewards');
    rationale.push('Added "economy-rewards" for currency, unlocks, or upgrades.');
  } else if (hasUnlocks && freeOnly) {
    rationale.push('Skipped Pro system "economy-rewards" due to free-only mode.');
  }

  // 4. Infer UI components
  const components = [...best.baseComponents];
  if (/(achievement|trophy|badge|unlock)/.test(lower)) {
    components.push('achievement-toast');
  }
  if (/(timer|countdown|time limit|time attack)/.test(lower)) {
    components.push('countdown-timer');
  }
  if (!freeOnly) {
    if (hasZones) components.push('level-select-grid');
    if (hasUnlocks && editionInfo.edition !== 'kids-safe') components.push('shop-upgrade-grid');
    if (/(daily|streak|wheel)/.test(lower) && editionInfo.edition !== 'kids-safe') {
      components.push('daily-streak-wheel');
    }
    if (/(leaderboard|high score|ranking)/.test(lower)) {
      components.push('leaderboard-table');
    }
    if (editionInfo.edition === 'f2p-ads') {
      components.push('revive-ad-gate');
    }
  }

  // 5. Build config, stages & custom mechanics
  const bossDistMatch = /boss[^.,;]*?\b(\d{2,4})\s*m\b/.exec(lower);
  const rosterMatch = /unlock\s+(\d+)\s+(?:runners|characters|heroes|skins)/.exec(lower);
  const config: Record<string, unknown> = {
    ...best.baseConfig,
    theme: themeInfo.theme,
    audioPack: themeInfo.audioPack,
    inputProfile: inputInfo.inputProfile,
    edition: editionInfo.edition,
    ...(bossDistMatch?.[1] ? { bossDistanceM: Number(bossDistMatch[1]) } : {}),
    ...(rosterMatch?.[1] ? { rosterCount: Number(rosterMatch[1]) } : {}),
  };

  const stages = parseStagesFromPrompt(prompt, lower, best, hasBoss);
  const customMechanics = extractCustomMechanics(lower);

  const gecProfile: GecProfile =
    editionInfo.edition === 'kids-safe'
      ? 'kids-safe'
      : best.id === 'puzzle-grid'
        ? 'daily-puzzle'
        : 'arcade-meta';

  const derivedId = opts.gameId
    ? slugifyId(opts.gameId)
    : slugifyId(best.id === 'kaplay-arcade' ? prompt : `${themeInfo.theme}-${best.id}`);
  const title = opts.title?.trim() || inferTitle(prompt, derivedId);

  let blueprint: GameBlueprint = {
    version: '1.0.0',
    gameId: derivedId,
    title,
    prompt,
    templateId: best.id,
    engine: best.engine,
    edition: editionInfo.edition,
    tierRequired: 'free',
    theme: themeInfo.theme,
    audioPack: themeInfo.audioPack,
    inputProfile: inputInfo.inputProfile,
    gecProfile,
    systems: dedupe(systems),
    components: dedupe(components),
    config,
    stages,
    customMechanics,
    approved: false,
  };
  blueprint.tierRequired = recomputeBlueprintTier(blueprint);

  // 6. Generate concise visual clarifying questions for non-locked decisions
  const questions: BlueprintQuestion[] = [];
  if (!themeInfo.explicit) {
    questions.push({
      id: 'vibe',
      question: 'Pick a visual vibe & sound pack',
      reason: 'No specific art mood was detected in your pitch.',
      multiSelect: false,
      recommendedOptionIds: [blueprint.theme],
      options: [
        {
          id: 'sunset',
          label: 'Sunset Coast',
          description: 'Warm tropical orange & upbeat arcade SFX',
          badge: 'Arcade',
          previewPatch: { theme: 'sunset', audioPack: 'arcade' },
        },
        {
          id: 'cyber',
          label: 'Cyber Neon',
          description: 'High-contrast cyan/magenta futuristic glow',
          badge: 'Arcade',
          previewPatch: { theme: 'cyber', audioPack: 'arcade' },
        },
        {
          id: 'clay',
          label: 'Clay Toy',
          description: 'Soft rounded casual style & gentle SFX',
          badge: 'Casual',
          previewPatch: { theme: 'clay', audioPack: 'casual' },
        },
        {
          id: 'scifi',
          label: 'Sci-Fi Deck',
          description: 'Crisp tactical blues & synth effects',
          badge: 'Sci-Fi',
          previewPatch: { theme: 'scifi', audioPack: 'scifi' },
        },
      ],
    });
  }

  if (!editionInfo.explicit) {
    questions.push({
      id: 'edition',
      question: 'Choose a release edition',
      reason: 'Controls whether rewarded ad revives and daily rewards are enabled.',
      multiSelect: false,
      recommendedOptionIds: ['premium-clean'],
      options: [
        {
          id: 'premium-clean',
          label: 'Clean / No Ads',
          description: 'Apple Arcade / Netflix style with zero ad prompts',
          badge: 'Recommended',
          previewPatch: { edition: 'premium-clean' },
        },
        {
          id: 'f2p-ads',
          label: 'Free-to-Play + Revives',
          description: 'Adds optional rewarded-ad Continue? gate',
          badge: 'Pro',
          previewPatch: { edition: 'f2p-ads' },
        },
        {
          id: 'kids-safe',
          label: 'Kids-Safe',
          description: 'No ads, no daily streak traps, clean progression',
          badge: 'Free',
          previewPatch: { edition: 'kids-safe' },
        },
      ],
    });
  }

  if (!inputInfo.explicit) {
    questions.push({
      id: 'controls',
      question: 'How should players control it on mobile?',
      reason: 'Selects touch layout and keeps playfield uncluttered.',
      multiSelect: false,
      recommendedOptionIds: [blueprint.inputProfile],
      options: [
        {
          id: 'direct-touch',
          label: 'Swipe / Direct Touch',
          description: 'Swipe or drag directly on canvas with zero button clutter',
          previewPatch: { inputProfile: 'direct-touch' },
        },
        {
          id: 'dpad-action',
          label: 'On-Screen D-Pad & Action',
          description: 'Classic tactile left/right + jump/action buttons',
          previewPatch: { inputProfile: 'dpad-action' },
        },
      ],
    });
  }

  if (!freeOnly && editionInfo.edition !== 'kids-safe') {
    questions.push({
      id: 'meta',
      question: 'Which extra retention screens do you want?',
      reason: 'Toggle optional Pro screens to preview and approve before scaffolding.',
      multiSelect: true,
      recommendedOptionIds: [
        ...(components.includes('shop-upgrade-grid') ? ['shop'] : []),
        ...(components.includes('level-select-grid') ? ['levels'] : []),
      ],
      options: [
        {
          id: 'levels',
          label: 'Level / Zone Select',
          description: 'Visual stage map with star ratings & unlock locks',
          badge: 'Pro',
          previewPatch: { component: 'level-select-grid' },
        },
        {
          id: 'shop',
          label: 'Shop & Character Unlocks',
          description: 'Upgrade grid & unlockable runners/items',
          badge: 'Pro',
          previewPatch: { component: 'shop-upgrade-grid' },
        },
        {
          id: 'daily',
          label: 'Daily Streak Wheel',
          description: 'Daily reward spinner with UTC claim guard',
          badge: 'Pro',
          previewPatch: { component: 'daily-streak-wheel' },
        },
        {
          id: 'leaderboard',
          label: 'Leaderboard Table',
          description: 'High-score ranking board on post-game screen',
          badge: 'Pro',
          previewPatch: { component: 'leaderboard-table' },
        },
      ],
    });
  }

  if (opts.answers) {
    blueprint = applyBlueprintAnswers(blueprint, opts.answers, { freeOnly });
  }

  return {
    blueprint,
    questions,
    rationale,
    previewUrl: buildBlueprintPreviewUrl(blueprint),
    cliCommand: buildBlueprintCliCommand(blueprint),
  };
}
