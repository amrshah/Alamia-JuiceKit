import { z } from 'zod';
import { FONT_MODES, MATERIAL_PRESETS, SURFACE_MODES, THEME_PRESETS } from './constants.js';
import { AudioConfigSchema } from './audio.js';

export const HexColorSchema = z
  .string()
  .regex(/^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/, 'Expected #RGB or #RRGGBB hex color');

export const ThemeStateSchema = z.object({
  preset: z.enum(THEME_PRESETS).or(z.literal('custom')),
  surface: z.enum(SURFACE_MODES),
  material: z.enum(MATERIAL_PRESETS),
  primary: HexColorSchema,
  secondary: HexColorSchema,
  accent: HexColorSchema,
  radius: z.number().min(0).max(28),
  depth: z.number().min(0).max(10),
  border: z.number().min(0).max(4),
  opacity: z.number().min(0.4).max(1),
  glow: z.number().min(0).max(1),
  juice: z.number().min(0).max(1.5),
  speed: z.number().min(0.5).max(1.5),
  scale: z.number().min(0.85).max(1.2),
  font: z.string().min(1),
  fontMode: z.enum(FONT_MODES).default('system'),
  caps: z.boolean(),
});

export type ThemeState = z.infer<typeof ThemeStateSchema>;

export const FontPackDefinitionSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  genre: z.string().min(1),
  display: z.string().min(1),
  body: z.string().min(1),
  mono: z.string().min(1),
  googleCss: z.string().url().optional(),
  rtl: z.boolean().optional(),
});
export type FontPackDefinition = z.infer<typeof FontPackDefinitionSchema>;

export const NineSliceSchema = z.object({
  src: z.string().min(1),
  slice: z.union([z.number().positive(), z.string().min(1)]).default('24 fill'),
  width: z.union([z.number().positive(), z.string().min(1)]).default('16px'),
  outset: z.union([z.number().min(0), z.string().min(1)]).optional(),
  repeat: z.enum(['stretch', 'repeat', 'round', 'space']).default('stretch'),
});
export type NineSliceConfig = z.infer<typeof NineSliceSchema>;

export const SkinSlotMapSchema = z.record(z.string(), z.string());
export type SkinSlotMap = z.infer<typeof SkinSlotMapSchema>;

export const SkinPackSchema = z.object({
  version: z.literal(1),
  id: z.string().min(1),
  name: z.string().min(1),
  unstyled: z.boolean().optional(),
  fontPack: z.string().min(1).optional(),
  tokens: z.record(z.string(), z.string()).default({}),
  slots: SkinSlotMapSchema.default({}),
  frames: z.record(z.string(), NineSliceSchema).default({}),
});
export type SkinPack = z.infer<typeof SkinPackSchema>;

export const ThemePaletteSchema = z.object({
  preset: z.string().min(1),
  surface: z.enum(SURFACE_MODES),
  material: z.enum(MATERIAL_PRESETS),
  primary: HexColorSchema,
  secondary: HexColorSchema,
  accent: HexColorSchema,
  bg: HexColorSchema,
  panel: z.string().min(1),
  text: HexColorSchema,
  particles: z.array(HexColorSchema).min(1),
  contrastRatio: z.number().min(1).max(21),
  wcagPass: z.boolean(),
});

export type ThemePalette = z.infer<typeof ThemePaletteSchema>;

export const JuiceExportConfigSchema = z.object({
  version: z.literal(1),
  theme: ThemeStateSchema,
  audio: AudioConfigSchema,
});

export type JuiceExportConfig = z.infer<typeof JuiceExportConfigSchema>;
