import { z } from 'zod';
import { AUDIO_PACKS, COMPONENT_TIERS, SUPPORTED_ENGINES, THEME_PRESETS } from './constants.js';
import { GEC_PROFILES } from './experience.js';
import { ThemeStateSchema } from './theme.js';

const KebabIdSchema = z
  .string()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Expected kebab-case identifier');

const SemverSchema = z.string().regex(/^\d+\.\d+\.\d+(?:-[a-zA-Z0-9.-]+)?$/, 'Expected semver');

export const BLUEPRINT_EDITIONS = ['f2p-ads', 'premium-clean', 'kids-safe'] as const;
export type BlueprintEdition = (typeof BLUEPRINT_EDITIONS)[number];

export const BLUEPRINT_INPUT_PROFILES = ['direct-touch', 'dpad-action', 'hybrid'] as const;
export type BlueprintInputProfile = (typeof BLUEPRINT_INPUT_PROFILES)[number];

export const BlueprintQuestionOptionSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  description: z.string().min(1),
  badge: z.string().min(1).optional(),
  previewPatch: z.record(z.string(), z.unknown()).default({}),
});
export type BlueprintQuestionOption = z.infer<typeof BlueprintQuestionOptionSchema>;

export const BlueprintQuestionSchema = z.object({
  id: z.string().min(1),
  question: z.string().min(1),
  reason: z.string().min(1),
  multiSelect: z.boolean().default(false),
  recommendedOptionIds: z.array(z.string()).default([]),
  options: z.array(BlueprintQuestionOptionSchema).min(2),
});
export type BlueprintQuestion = z.infer<typeof BlueprintQuestionSchema>;

export const BlueprintStageSpecSchema = z.object({
  id: z.number().int().min(1),
  name: z.string().min(1),
  targetScore: z.number().min(0),
  starThresholds: z.tuple([z.number(), z.number(), z.number()]).optional(),
  boss: z.boolean().optional(),
  data: z.record(z.string(), z.unknown()).optional(),
});
export type BlueprintStageSpec = z.infer<typeof BlueprintStageSpecSchema>;

export const GameBlueprintSchema = z.object({
  version: SemverSchema.default('1.0.0'),
  gameId: KebabIdSchema,
  title: z.string().min(1),
  prompt: z.string().min(1),
  templateId: KebabIdSchema,
  engine: z.enum(SUPPORTED_ENGINES),
  edition: z.enum(BLUEPRINT_EDITIONS),
  tierRequired: z.enum(COMPONENT_TIERS),
  theme: z.enum(THEME_PRESETS),
  themeState: ThemeStateSchema.partial().optional(),
  audioPack: z.enum(AUDIO_PACKS),
  inputProfile: z.enum(BLUEPRINT_INPUT_PROFILES),
  gecProfile: z.enum(GEC_PROFILES),
  systems: z.array(KebabIdSchema).default([]),
  components: z.array(KebabIdSchema).default([]),
  config: z.record(z.string(), z.unknown()).default({}),
  stages: z.array(BlueprintStageSpecSchema).min(1),
  customMechanics: z.array(z.string().min(1)).default([]),
  approved: z.boolean().default(false),
});
export type GameBlueprint = z.infer<typeof GameBlueprintSchema>;

export const GamePlanResultSchema = z.object({
  blueprint: GameBlueprintSchema,
  questions: z.array(BlueprintQuestionSchema),
  rationale: z.array(z.string()),
  previewUrl: z.string().min(1),
  cliCommand: z.string().min(1),
});
export type GamePlanResult = z.infer<typeof GamePlanResultSchema>;
