import { z } from 'zod';
import {
  COMPONENT_TIERS,
  SUPPORTED_ENGINES,
  TEMPLATE_CATEGORIES,
  TEMPLATE_KINDS,
} from './constants.js';

const KebabIdSchema = z
  .string()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Expected kebab-case identifier');

const SemverSchema = z.string().regex(/^\d+\.\d+\.\d+(?:-[a-zA-Z0-9.-]+)?$/, 'Expected semver');

export const TemplateFileTypeSchema = z.enum([
  'script',
  'style',
  'html',
  'json',
  'markdown',
  'asset',
]);
export type TemplateFileType = z.infer<typeof TemplateFileTypeSchema>;

export const TemplateFileSchema = z.object({
  path: z.string().min(1),
  type: TemplateFileTypeSchema,
  content: z.string().min(1),
});
export type TemplateFile = z.infer<typeof TemplateFileSchema>;

export const TemplateConfigParamSchema = z.object({
  key: z.string().min(1),
  type: z.enum(['number', 'string', 'boolean', 'enum', 'json']),
  default: z.unknown(),
  description: z.string().min(1),
  min: z.number().optional(),
  max: z.number().optional(),
  options: z.array(z.string()).optional(),
});
export type TemplateConfigParam = z.infer<typeof TemplateConfigParamSchema>;

export const TemplateManifestSchema = z.object({
  id: KebabIdSchema,
  name: z.string().min(1),
  kind: z.enum(TEMPLATE_KINDS),
  category: z.enum(TEMPLATE_CATEGORIES),
  tier: z.enum(COMPONENT_TIERS),
  version: SemverSchema,
  description: z.string().min(1),
  engines: z.array(z.enum(SUPPORTED_ENGINES)).min(1),
  registryDependencies: z.array(KebabIdSchema).default([]),
  templateDependencies: z.array(KebabIdSchema).default([]),
  npmDependencies: z.record(z.string(), z.string()).default({}),
  configParams: z.array(TemplateConfigParamSchema).default([]),
  previewPath: z.string().min(1).optional(),
  aiInstructions: z.string().min(1),
  files: z.array(TemplateFileSchema).min(1),
});
export type TemplateManifest = z.infer<typeof TemplateManifestSchema>;

export const TemplateIndexEntrySchema = TemplateManifestSchema.omit({ files: true }).extend({
  fileCount: z.number().int().min(1),
});
export type TemplateIndexEntry = z.infer<typeof TemplateIndexEntrySchema>;

export const TemplateIndexSchema = z.object({
  version: SemverSchema,
  generatedAt: z.string().min(1),
  templates: z.array(TemplateIndexEntrySchema),
});
export type TemplateIndex = z.infer<typeof TemplateIndexSchema>;
