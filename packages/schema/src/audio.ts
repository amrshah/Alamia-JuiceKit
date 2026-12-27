import { z } from 'zod';
import { AUDIO_PACKS, SFX_HOOKS } from './constants.js';

export const AudioPackSchema = z.enum(AUDIO_PACKS);
export const SfxHookSchema = z.enum(SFX_HOOKS);

export const AudioConfigSchema = z.object({
  pack: AudioPackSchema,
  pitchOffset: z.number().int().min(-6).max(6),
  masterVolume: z.number().min(0).max(1),
  sfxVolume: z.number().min(0).max(1),
  musicVolume: z.number().min(0).max(1),
  muted: z.boolean(),
});

export type AudioConfig = z.infer<typeof AudioConfigSchema>;
