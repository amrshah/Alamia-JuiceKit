import { z } from 'zod';

export const GEC_VERSION = '1.0' as const;

export const GEC_STAGES = [
  'launch',
  'home',
  'daily-reward',
  'level-select',
  'pre-game',
  'playing',
  'paused',
  'result',
  'post-game',
] as const;

export const GEC_PROFILES = [
  'arcade-meta',
  'daily-puzzle',
  'card-table',
  'kids-safe',
  'minimal-ad',
] as const;

export const INPUT_PROFILES = ['direct-touch', 'dpad-action', 'hybrid'] as const;
export const EXPERIENCE_MODES = ['arcade', 'arcade-meta', 'custom'] as const;

export type GecStage = (typeof GEC_STAGES)[number];
export type GecProfile = (typeof GEC_PROFILES)[number];
export type InputProfile = (typeof INPUT_PROFILES)[number];
export type ExperienceMode = (typeof EXPERIENCE_MODES)[number];

export const GecStageSchema = z.enum(GEC_STAGES);
export const GecProfileSchema = z.enum(GEC_PROFILES);
export const InputProfileSchema = z.enum(INPUT_PROFILES);
export const ExperienceModeSchema = z.enum(EXPERIENCE_MODES);

export const ExperienceContractSchema = z.object({
  gecVersion: z.literal(GEC_VERSION).default(GEC_VERSION),
  gameId: z.string().min(1),
  title: z.string().min(1),
  profile: GecProfileSchema,
  experienceMode: ExperienceModeSchema.default('arcade-meta'),
  inputProfile: InputProfileSchema.default('direct-touch'),
  orientation: z.enum(['portrait', 'landscape', 'any']).default('any'),
  stages: z.object({
    splashMaxMs: z.number().int().min(0).max(4000).default(1200),
    homeHasContinue: z.boolean().default(true),
    dailyReward: z.object({
      enabled: z.boolean(),
      streakDays: z.number().int().min(1).max(30).default(7),
      preventDuplicateClaim: z.boolean().default(true),
    }),
    levelSelect: z.object({
      enabled: z.boolean(),
      totalLevels: z.number().int().min(1).default(10),
      allowReplay: z.boolean().default(true),
    }),
    preGameTutorialOnce: z.boolean().default(true),
    pauseMenu: z.boolean().default(true),
    postGameUnlockNext: z.boolean().default(true),
  }),
  audio: z.object({
    bgmEnabled: z.boolean().default(true),
    sfxEnabled: z.boolean().default(true),
    rememberMute: z.boolean().default(true),
    gestureUnlock: z.boolean().default(true),
  }),
  persistence: z.object({
    storageKey: z.string().min(1),
    saveProgress: z.boolean().default(true),
    saveSettings: z.boolean().default(true),
    saveRewards: z.boolean().default(true),
  }),
  accessibility: z.object({
    minContrastRatio: z.number().min(4.5).default(4.5),
    reducedMotionSupport: z.boolean().default(true),
    minTouchTargetPx: z.number().int().min(44).default(44),
  }),
  presentation: z.object({
    celebrationStyle: z.enum(['energetic', 'calm', 'playful', 'minimal']).default('energetic'),
    failTone: z.enum(['competitive', 'encouraging', 'gentle']).default('encouraging'),
  }),
});

export type ExperienceContract = z.infer<typeof ExperienceContractSchema>;

export const ExperienceTestStepSchema = z.object({
  id: z.string().min(1),
  stage: z.string().min(1),
  action: z.string().min(1),
  expect: z.string().min(1),
});

export const ExperienceTestPlanSchema = z.object({
  gecVersion: z.literal(GEC_VERSION).default(GEC_VERSION),
  gameId: z.string().min(1),
  profile: GecProfileSchema,
  steps: z.array(ExperienceTestStepSchema).min(1),
});

export type ExperienceTestStep = z.infer<typeof ExperienceTestStepSchema>;
export type ExperienceTestPlan = z.infer<typeof ExperienceTestPlanSchema>;

export interface CreateExperienceContractOptions {
  gameId: string;
  title: string;
  profile?: GecProfile;
  experienceMode?: ExperienceMode;
  inputProfile?: InputProfile;
  totalLevels?: number;
  orientation?: 'portrait' | 'landscape' | 'any';
}

export function createExperienceContract(
  opts: CreateExperienceContractOptions
): ExperienceContract {
  const profile: GecProfile = opts.profile ?? 'arcade-meta';
  const experienceMode: ExperienceMode =
    opts.experienceMode ?? (profile === 'minimal-ad' ? 'arcade' : 'arcade-meta');
  const inputProfile: InputProfile = opts.inputProfile ?? 'direct-touch';
  const totalLevels = opts.totalLevels ?? (profile === 'minimal-ad' ? 1 : 10);
  const orientation = opts.orientation ?? 'any';
  const storageKey = `jui_gec_${opts.gameId.replace(/[^a-zA-Z0-9_-]/g, '_')}`;

  const profileDefaults: Record<
    GecProfile,
    Pick<ExperienceContract, 'stages' | 'presentation' | 'audio'>
  > = {
    'arcade-meta': {
      stages: {
        splashMaxMs: 1200,
        homeHasContinue: true,
        dailyReward: { enabled: true, streakDays: 7, preventDuplicateClaim: true },
        levelSelect: { enabled: true, totalLevels, allowReplay: true },
        preGameTutorialOnce: true,
        pauseMenu: true,
        postGameUnlockNext: true,
      },
      audio: { bgmEnabled: true, sfxEnabled: true, rememberMute: true, gestureUnlock: true },
      presentation: { celebrationStyle: 'energetic', failTone: 'encouraging' },
    },
    'daily-puzzle': {
      stages: {
        splashMaxMs: 900,
        homeHasContinue: true,
        dailyReward: { enabled: true, streakDays: 7, preventDuplicateClaim: true },
        levelSelect: { enabled: true, totalLevels, allowReplay: true },
        preGameTutorialOnce: true,
        pauseMenu: true,
        postGameUnlockNext: true,
      },
      audio: { bgmEnabled: true, sfxEnabled: true, rememberMute: true, gestureUnlock: true },
      presentation: { celebrationStyle: 'calm', failTone: 'encouraging' },
    },
    'card-table': {
      stages: {
        splashMaxMs: 1000,
        homeHasContinue: true,
        dailyReward: { enabled: false, streakDays: 7, preventDuplicateClaim: true },
        levelSelect: { enabled: false, totalLevels: 1, allowReplay: true },
        preGameTutorialOnce: true,
        pauseMenu: true,
        postGameUnlockNext: false,
      },
      audio: { bgmEnabled: true, sfxEnabled: true, rememberMute: true, gestureUnlock: true },
      presentation: { celebrationStyle: 'calm', failTone: 'competitive' },
    },
    'kids-safe': {
      stages: {
        splashMaxMs: 1200,
        homeHasContinue: true,
        dailyReward: { enabled: false, streakDays: 7, preventDuplicateClaim: true },
        levelSelect: { enabled: true, totalLevels, allowReplay: true },
        preGameTutorialOnce: true,
        pauseMenu: true,
        postGameUnlockNext: false,
      },
      audio: { bgmEnabled: true, sfxEnabled: true, rememberMute: true, gestureUnlock: true },
      presentation: { celebrationStyle: 'playful', failTone: 'gentle' },
    },
    'minimal-ad': {
      stages: {
        splashMaxMs: 500,
        homeHasContinue: false,
        dailyReward: { enabled: false, streakDays: 1, preventDuplicateClaim: true },
        levelSelect: { enabled: false, totalLevels: 1, allowReplay: true },
        preGameTutorialOnce: true,
        pauseMenu: false,
        postGameUnlockNext: false,
      },
      audio: { bgmEnabled: false, sfxEnabled: true, rememberMute: true, gestureUnlock: true },
      presentation: { celebrationStyle: 'minimal', failTone: 'encouraging' },
    },
  };

  const chosen = profileDefaults[profile];
  return ExperienceContractSchema.parse({
    gecVersion: GEC_VERSION,
    gameId: opts.gameId,
    title: opts.title,
    profile,
    experienceMode,
    inputProfile,
    orientation,
    stages: chosen.stages,
    audio: chosen.audio,
    persistence: {
      storageKey,
      saveProgress: true,
      saveSettings: true,
      saveRewards: chosen.stages.dailyReward.enabled,
    },
    accessibility: {
      minContrastRatio: 4.5,
      reducedMotionSupport: true,
      minTouchTargetPx: 44,
    },
    presentation: chosen.presentation,
  });
}

export function generateExperienceTestPlan(contract: ExperienceContract): ExperienceTestPlan {
  const steps: ExperienceTestStep[] = [
    {
      id: 'launch-to-home',
      stage: 'launch',
      action: 'gec:launch',
      expect: `Splash completes within ${contract.stages.splashMaxMs}ms and lands on home`,
    },
  ];

  if (contract.stages.dailyReward.enabled) {
    steps.push({
      id: 'daily-reward-claim',
      stage: 'daily-reward',
      action: 'gec:claim-reward',
      expect: 'Daily reward claims once and rejects duplicate claim on same UTC date',
    });
  } else {
    steps.push({
      id: 'daily-reward-disabled',
      stage: 'daily-reward',
      action: 'assert:no-daily-reward',
      expect: 'Daily reward is disabled and unavailable for this profile',
    });
  }

  if (contract.stages.levelSelect.enabled) {
    steps.push({
      id: 'level-select',
      stage: 'level-select',
      action: 'gec:select-level',
      expect: 'Player can select unlocked level 1 from level select',
    });
  }

  steps.push({
    id: 'start-playing',
    stage: 'pre-game',
    action: 'gec:start',
    expect: 'Game transitions from pre-game to active playing state',
  });

  if (contract.stages.pauseMenu) {
    steps.push({
      id: 'pause-and-resume',
      stage: 'paused',
      action: 'gec:pause -> gec:resume',
      expect: 'Game pauses cleanly and resumes to active playing state',
    });
  }

  steps.push({
    id: 'complete-level-win',
    stage: 'result',
    action: 'gec:win',
    expect: `Shows ${contract.presentation.celebrationStyle} win result and records score/stars`,
  });

  steps.push({
    id: 'post-game-progression',
    stage: 'post-game',
    action: 'gec:post-game',
    expect:
      contract.stages.postGameUnlockNext && contract.stages.levelSelect.totalLevels > 1
        ? 'Unlocks next level and updates progression'
        : 'Returns cleanly with updated player stats',
  });

  steps.push({
    id: 'reopen-continue',
    stage: 'home',
    action: 'gec:reopen',
    expect: 'Hydrates persisted progress, reward state, and audio settings on reopen',
  });

  return ExperienceTestPlanSchema.parse({
    gecVersion: GEC_VERSION,
    gameId: contract.gameId,
    profile: contract.profile,
    steps,
  });
}
