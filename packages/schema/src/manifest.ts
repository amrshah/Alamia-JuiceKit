import { z } from 'zod';
import {
  COMPONENT_PACKS,
  COMPONENT_TIERS,
  FONT_MODES,
  SUPPORTED_ENGINES,
  THEME_PRESETS,
} from './constants.js';
import { SfxHookSchema } from './audio.js';

export const RegistryFileTypeSchema = z.enum(['script', 'style', 'asset']);
export type RegistryFileType = z.infer<typeof RegistryFileTypeSchema>;

export const RegistryFileSchema = z.object({
  path: z.string().min(1),
  type: RegistryFileTypeSchema,
  content: z.string().min(1),
});
export type RegistryFile = z.infer<typeof RegistryFileSchema>;

const KebabIdSchema = z
  .string()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Expected kebab-case identifier');

const SemverSchema = z.string().regex(/^\d+\.\d+\.\d+(?:-[a-zA-Z0-9.-]+)?$/, 'Expected semver');

export const ComponentManifestSchema = z.object({
  name: KebabIdSchema,
  pack: z.enum(COMPONENT_PACKS),
  tier: z.enum(COMPONENT_TIERS),
  version: SemverSchema,
  description: z.string().min(1),
  registryDependencies: z.array(KebabIdSchema).default([]),
  engines: z.array(z.enum(SUPPORTED_ENGINES)).min(1),
  cssTokens: z.array(z.string().regex(/^--j-/)).default([]),
  audioHooks: z.array(SfxHookSchema).default([]),
  files: z.array(RegistryFileSchema).min(1),
});
export type ComponentManifest = z.infer<typeof ComponentManifestSchema>;

export const RegistryIndexEntrySchema = ComponentManifestSchema.omit({ files: true }).extend({
  fileCount: z.number().int().min(1),
});
export type RegistryIndexEntry = z.infer<typeof RegistryIndexEntrySchema>;

export const RegistryIndexSchema = z.object({
  version: SemverSchema,
  generatedAt: z.string().min(1),
  components: z.array(RegistryIndexEntrySchema),
});
export type RegistryIndex = z.infer<typeof RegistryIndexSchema>;

export const JuiceKitConfigSchema = z.object({
  $schema: z.string().url().optional(),
  engine: z.enum(SUPPORTED_ENGINES),
  outDir: z.string().min(1),
  theme: z.enum(THEME_PRESETS).or(z.literal('custom')),
  fonts: z.enum(FONT_MODES).default('system'),
  locale: z.string().min(2).default('en'),
  registryUrl: z.string().url(),
  installed: z.record(KebabIdSchema, SemverSchema).default({}),
});
export type JuiceKitConfig = z.infer<typeof JuiceKitConfigSchema>;
