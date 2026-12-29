export const THEME_PRESETS = [
  'cyber',
  'clay',
  'scifi',
  'tabletop',
  'vapor',
  'nordic',
  'sunset',
  'acid',
] as const;
export type ThemePresetName = (typeof THEME_PRESETS)[number];

export const SURFACE_MODES = ['dark', 'light'] as const;
export type SurfaceMode = (typeof SURFACE_MODES)[number];

export const MATERIAL_PRESETS = ['solid', 'glass', 'wireframe', 'clay'] as const;
export type MaterialPreset = (typeof MATERIAL_PRESETS)[number];

export const FONT_MOODS = ['arcade', 'mono', 'casual', 'serif'] as const;
export type FontMood = (typeof FONT_MOODS)[number];

export const FONT_PACK_IDS = [
  'arcade',
  'mono',
  'casual',
  'serif',
  'pixel',
  'retro-16bit',
  'fantasy-rpg',
  'medieval',
  'comic-action',
  'cartoon-toy',
  'sci-fi-mecha',
  'horror-noir',
  'esports-racing',
  'editorial-minimal',
  'arabic-rtl',
  'urdu-rtl',
] as const;
export type FontPackId = (typeof FONT_PACK_IDS)[number];

export const FONT_MODES = ['system', 'google'] as const;
export type FontMode = (typeof FONT_MODES)[number];

export const AUDIO_PACKS = ['arcade', 'casual', 'scifi', 'tabletop'] as const;
export type AudioPack = (typeof AUDIO_PACKS)[number];

export const SFX_HOOKS = [
  'click',
  'hover',
  'error',
  'locked',
  'unlock',
  'toast',
  'typeBlip',
  'hit',
  'crit',
  'combo',
  'super',
  'laser',
  'emp',
  'smash',
  'dash',
  'jump',
  'doubleJump',
  'coin',
  'star',
  'victory',
  'defeat',
  'cardFlip',
  'cardPick',
  'wheelTick',
  'emote',
] as const;
export type SfxHook = (typeof SFX_HOOKS)[number];

export const COMPONENT_PACKS = [
  'core',
  'core-mvp',
  'onboarding',
  'meta',
  'genre-social',
  'production',
  'webgl-3d',
] as const;
export type ComponentPack = (typeof COMPONENT_PACKS)[number];

export const COMPONENT_TIERS = ['free', 'pro'] as const;
export type ComponentTier = (typeof COMPONENT_TIERS)[number];

export const SUPPORTED_ENGINES = ['vanilla', 'kaplay', 'phaser', 'pixi', 'three'] as const;
export type SupportedEngine = (typeof SUPPORTED_ENGINES)[number];

export const TEMPLATE_KINDS = ['starter', 'system', 'game'] as const;
export type TemplateKind = (typeof TEMPLATE_KINDS)[number];

export const TEMPLATE_CATEGORIES = [
  'starter',
  'hud',
  'stages',
  'menus',
  'gameplay',
  'scoring',
  'progression',
  'rewards',
  'arcade',
  'action',
  'puzzle',
  'strategy',
  'idle',
] as const;
export type TemplateCategory = (typeof TEMPLATE_CATEGORIES)[number];

export const PORTAL_DRIVERS = [
  'standalone',
  'gamepad-win',
  'android-capacitor',
  'poki',
  'crazygames',
  'telegram',
  'itch',
] as const;
export type PortalDriver = (typeof PORTAL_DRIVERS)[number];

export const Z_INDEX_LAYERS = {
  canvas: 0,
  hud: 100,
  controls: 200,
  fx: 300,
  toasts: 400,
  modals: 500,
  transitions: 700,
  preloader: 800,
  qa: 900,
  orientation: 950,
} as const;
export type ZIndexLayer = keyof typeof Z_INDEX_LAYERS;
