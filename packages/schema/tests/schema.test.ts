import { describe, expect, it } from 'vitest';
import { BRAND_CONFIG } from '../../../brand.config.js';
import {
  AUDIO_PACKS,
  AdResultSchema,
  AudioConfigSchema,
  ComponentManifestSchema,
  GEC_PROFILES,
  HouseAdItemSchema,
  JuiceExportConfigSchema,
  JuiceKitConfigSchema,
  PORTAL_DRIVERS,
  RegistryIndexSchema,
  SFX_HOOKS,
  THEME_PRESETS,
  ThemeStateSchema,
  Z_INDEX_LAYERS,
  createExperienceContract,
  generateExperienceTestPlan,
} from '../src/index.js';

describe('BRAND_CONFIG', () => {
  it('uses JuiceKit by AlamiaSoft canonical naming', () => {
    expect(BRAND_CONFIG.name).toBe('JuiceKit');
    expect(BRAND_CONFIG.publisher).toBe('AlamiaSoft');
    expect(BRAND_CONFIG.cliCommand).toBe('juicekit');
    expect(BRAND_CONFIG.npmScope).toBe('@alamiasoft');
    expect(BRAND_CONFIG.packages.schema).toBe('@alamiasoft/juicekit-schema');
    expect(BRAND_CONFIG.runtime.cssPrefix).toBe('jui');
    expect(BRAND_CONFIG.runtime.cssLayer).toBe('juicekit');
  });
});

describe('Canonical constants', () => {
  it('matches documented counts', () => {
    expect(THEME_PRESETS).toHaveLength(8);
    expect(AUDIO_PACKS).toHaveLength(4);
    expect(SFX_HOOKS).toHaveLength(25);
    expect(PORTAL_DRIVERS).toHaveLength(7);
    expect(Z_INDEX_LAYERS.canvas).toBe(0);
    expect(Z_INDEX_LAYERS.orientation).toBe(950);
  });
});

describe('Theme and Audio schemas', () => {
  const validTheme = {
    preset: 'cyber',
    surface: 'dark',
    material: 'glass',
    primary: '#00f0ff',
    secondary: '#7b61ff',
    accent: '#ff2e93',
    radius: 14,
    depth: 5,
    border: 2,
    opacity: 0.88,
    glow: 0.7,
    juice: 1,
    speed: 1,
    scale: 1,
    font: 'arcade',
    caps: true,
  };

  const validAudio = {
    pack: 'arcade',
    pitchOffset: 0,
    masterVolume: 0.8,
    sfxVolume: 0.9,
    musicVolume: 0.5,
    muted: false,
  };

  it('accepts valid ThemeState and JuiceExportConfig fixtures', () => {
    const parsedTheme = ThemeStateSchema.parse(validTheme);
    expect(parsedTheme.fontMode).toBe('system');

    const parsedExport = JuiceExportConfigSchema.parse({
      version: 1,
      theme: validTheme,
      audio: validAudio,
    });
    expect(parsedExport.audio.pack).toBe('arcade');
  });

  it('rejects invalid hex colors and out-of-range parameters', () => {
    expect(ThemeStateSchema.safeParse({ ...validTheme, primary: 'cyan' }).success).toBe(false);
    expect(ThemeStateSchema.safeParse({ ...validTheme, radius: 40 }).success).toBe(false);
    expect(AudioConfigSchema.safeParse({ ...validAudio, pitchOffset: 12 }).success).toBe(false);
    expect(AudioConfigSchema.safeParse({ ...validAudio, pack: 'metal' }).success).toBe(false);
  });
});

describe('Manifest, Config and Portal schemas', () => {
  it('validates a component manifest and registry index', () => {
    const manifest = ComponentManifestSchema.parse({
      name: 'radar-minimap',
      pack: 'genre-social',
      tier: 'pro',
      version: '1.0.0',
      description: 'Live 2D radar with off-screen edge indicators.',
      registryDependencies: ['theme-tokens', 'audio-synth'],
      engines: ['vanilla', 'phaser'],
      cssTokens: ['--j-primary', '--j-z-hud'],
      audioHooks: ['click', 'unlock'],
      files: [
        {
          path: 'components/radar-minimap.js',
          type: 'script',
          content: 'export class RadarMinimap {}',
        },
      ],
    });

    const index = RegistryIndexSchema.parse({
      version: '0.1.0',
      generatedAt: '2026-12-24T10:00:00.000Z',
      components: [
        {
          name: manifest.name,
          pack: manifest.pack,
          tier: manifest.tier,
          version: manifest.version,
          description: manifest.description,
          registryDependencies: manifest.registryDependencies,
          engines: manifest.engines,
          cssTokens: manifest.cssTokens,
          audioHooks: manifest.audioHooks,
          fileCount: manifest.files.length,
        },
      ],
    });
    expect(index.components).toHaveLength(1);
  });

  it('rejects invalid manifests and validates JuiceKitConfig / Portal schemas', () => {
    expect(
      ComponentManifestSchema.safeParse({
        name: 'Bad Name',
        pack: 'core-mvp',
        tier: 'free',
        version: '1.0',
        description: 'Invalid',
        engines: [],
        files: [],
      }).success
    ).toBe(false);

    const cfg = JuiceKitConfigSchema.parse({
      $schema: BRAND_CONFIG.urls.schema,
      engine: 'vanilla',
      outDir: 'src/game-ui',
      theme: 'cyber',
      registryUrl: BRAND_CONFIG.urls.registry,
      installed: { 'theme-tokens': '0.1.0' },
    });
    expect(cfg.fonts).toBe('system');
    expect(cfg.locale).toBe('en');

    expect(
      HouseAdItemSchema.safeParse({
        id: 'orbit-snap',
        title: 'Orbit Snap',
        tagline: 'One-tap orbital slingshot',
        ctaLabel: 'Play',
        ctaUrl: 'https://gamepad.win/arcade/orbit-snap',
      }).success
    ).toBe(true);
    expect(AdResultSchema.safeParse({ rewarded: true, source: 'admob' }).success).toBe(true);
  });

  it('validates all 5 GEC v1.0 profiles and generates matching test plans', () => {
    for (const profile of GEC_PROFILES) {
      const c = createExperienceContract({
        gameId: `demo-${profile}`,
        title: `Demo ${profile}`,
        profile,
      });
      const plan = generateExperienceTestPlan(c);
      expect(c.gecVersion).toBe('1.0');
      expect(plan.profile).toBe(profile);
      expect(plan.steps.some((s) => s.id === 'reopen-continue')).toBe(true);
      if (profile === 'kids-safe') {
        expect(c.stages.dailyReward.enabled).toBe(false);
        expect(c.presentation.failTone).toBe('gentle');
      }
      if (profile === 'minimal-ad') {
        expect(c.stages.dailyReward.enabled).toBe(false);
        expect(c.stages.levelSelect.enabled).toBe(false);
      }
    }
  });
});
