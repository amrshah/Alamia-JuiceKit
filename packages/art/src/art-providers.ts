export const ART_RECIPES = [
  'ui_frame_9slice',
  'ui_button_bar',
  'ui_card_frame',
  'ui_badge_sheet',
  'world_backdrop',
  'expression_strip',
  'environment_tile',
  'tileset_modular_platformer',
] as const;

export type ArtRecipe = (typeof ART_RECIPES)[number];

export interface ArtBible {
  id: string;
  label: string;
  mood: string;
  palette: [string, string, string, string];
  materials: string;
  lighting: string;
  avoid: string[];
}

export const ART_STYLES: Record<string, ArtBible> = {
  rpg: {
    id: 'rpg',
    label: 'Hand-Crafted Parchment & Carved Wood RPG',
    mood: 'Warm, tactile, storybook fantasy',
    palette: ['#8B1E24', '#9B6A30', '#D4AF37', '#F4E7C8'],
    materials: 'Aged vellum parchment, carved oak bevels, hammered brass rivets, wax seals',
    lighting: 'Warm lantern top-left rim light with soft ambient occlusion',
    avoid: ['neon cyan', 'cyberpunk glow', 'plastic gloss', 'text', 'watermarks'],
  },
  editorial: {
    id: 'editorial',
    label: 'Swiss Minimalist Editorial Print',
    mood: 'Crisp, disciplined, high-contrast clarity',
    palette: ['#DC2626', '#18181B', '#71717A', '#FAFAF9'],
    materials: 'Matte archival paper, crisp 1px ink hairlines, geometric flat planes',
    lighting: 'Even studio daylight, zero drop shadows',
    avoid: ['heavy bevels', 'neon glow', 'gradients', 'text', 'watermarks'],
  },
  cyber: {
    id: 'cyber',
    label: 'Outline-Free Luminous Sci-Fi',
    mood: 'Sleek, focused, high-tech calm',
    palette: ['#00F0FF', '#FF2A85', '#A8FF00', '#070A14'],
    materials: 'Anodized sapphire glass, brushed titanium chamfers, translucent conduits',
    lighting: 'Top-left cyan/magenta studio rim light',
    avoid: ['thick black outlines', 'wood grain', 'text', 'watermarks'],
  },
  cozy: {
    id: 'cozy',
    label: 'Stylized Soft Clay Miniature Diorama',
    mood: 'Comforting, playful, sunlit wonder',
    palette: ['#6BBF7B', '#FF7E67', '#FFD166', '#FFF7E8'],
    materials: 'Matte vinyl/clay toy surfaces, rounded edges, soft velvet moss',
    lighting: 'Warm golden-hour daylight from top-left',
    avoid: ['dark cyberpunk', 'sharp spikes', 'text', 'watermarks'],
  },
  pixel: {
    id: 'pixel',
    label: 'Crisp 16-Bit Pixel Art Cartridge',
    mood: 'Nostalgic, sharp, vibrant arcade',
    palette: ['#38BDF8', '#F43F5E', '#FACC15', '#0F172A'],
    materials: 'Integer-aligned pixel clusters, 3-step bevel shading, limited palette',
    lighting: 'Classic 45-degree SNES top-left pixel highlight',
    avoid: ['blurry anti-aliasing', 'mix-pixels', 'gradients', 'text', 'watermarks'],
  },
};

export interface CompiledArtPrompt {
  styleId: string;
  recipe: ArtRecipe;
  subject: string;
  positivePrompt: string;
  negativePrompt: string;
  recommendedSize: { width: number; height: number };
  chromaHex: string | null;
  grid: { cols: number; rows: number } | null;
  importCommand: string;
}

export function compileArtPrompt(opts: {
  style?: string;
  bible?: Partial<ArtBible>;
  recipe: ArtRecipe;
  subject: string;
}): CompiledArtPrompt {
  const base = ART_STYLES[opts.style ?? 'rpg'] ?? ART_STYLES.rpg!;
  const bible: ArtBible = { ...base, ...opts.bible };
  const needsChroma = opts.recipe !== 'world_backdrop';
  const size =
    opts.recipe === 'world_backdrop'
      ? { width: 1280, height: 720 }
      : opts.recipe === 'ui_badge_sheet'
        ? { width: 1024, height: 512 }
        : opts.recipe === 'expression_strip'
          ? { width: 1280, height: 512 }
          : { width: 768, height: 768 };

  const grid =
    opts.recipe === 'ui_badge_sheet'
      ? { cols: 4, rows: 2 }
      : opts.recipe === 'expression_strip'
        ? { cols: 4, rows: 1 }
        : null;

  const layoutMap: Record<ArtRecipe, string> = {
    ui_frame_9slice:
      'Symmetrical square 9-slice game UI panel frame with uniform flat center well and ornate corners.',
    ui_button_bar: 'Horizontal isolated beveled game UI button capsule with clear clickable face.',
    ui_card_frame: 'Portrait collectible card frame with ornate border and empty inner art window.',
    ui_badge_sheet:
      'Clean 4x2 grid of 8 isolated game UI icons/badges with generous uniform spacing.',
    world_backdrop:
      'Widescreen 16:9 game backdrop with rich scenery around edges and calm uncluttered center 60%.',
    expression_strip: 'Horizontal 4-frame character expression strip with uniform cell spacing.',
    environment_tile: 'Centered isolated single game environment prop/tile with clean silhouette.',
    tileset_modular_platformer: 'Modular side-view platformer terrain tiles in a clean grid.',
  };

  const positivePrompt = [
    layoutMap[opts.recipe],
    `Subject: ${opts.subject}.`,
    `Style: ${bible.label}.`,
    `Mood: ${bible.mood}.`,
    `Palette: ${bible.palette.join(', ')}.`,
    `Materials: ${bible.materials}.`,
    `Lighting: ${bible.lighting}.`,
    needsChroma
      ? 'CRITICAL: solid uniform flat pure magenta #FF00FF chroma background, zero cast shadows on background.'
      : '',
  ]
    .filter(Boolean)
    .join(' ');

  const negativePrompt = [...bible.avoid, 'overlapping shapes', 'blurry', 'logo', 'signature'].join(
    ', '
  );

  const gridArg = grid ? ` --grid ${grid.cols}x${grid.rows}` : '';
  const importCommand = `npx juicekit skin import ./raw-${opts.recipe}.png --format chroma --chroma "#FF00FF"${gridArg} --out ./skins/${bible.id}`;

  return {
    styleId: bible.id,
    recipe: opts.recipe,
    subject: opts.subject,
    positivePrompt,
    negativePrompt,
    recommendedSize: size,
    chromaHex: needsChroma ? '#FF00FF' : null,
    grid,
    importCommand,
  };
}

export function buildComfyWorkflow(
  compiled: CompiledArtPrompt,
  checkpoint = 'dreamshaper_8.safetensors'
): Record<string, unknown> {
  return {
    '1': { class_type: 'CheckpointLoaderSimple', inputs: { ckpt_name: checkpoint } },
    '2': {
      class_type: 'CLIPTextEncode',
      inputs: { text: compiled.positivePrompt, clip: ['1', 1] },
    },
    '3': {
      class_type: 'CLIPTextEncode',
      inputs: { text: compiled.negativePrompt, clip: ['1', 1] },
    },
    '4': {
      class_type: 'EmptyLatentImage',
      inputs: {
        width: compiled.recommendedSize.width,
        height: compiled.recommendedSize.height,
        batch_size: 1,
      },
    },
    '5': {
      class_type: 'KSampler',
      inputs: {
        seed: 42,
        steps: 24,
        cfg: 6.5,
        sampler_name: 'dpmpp_2m_sde',
        scheduler: 'karras',
        denoise: 1,
        model: ['1', 0],
        positive: ['2', 0],
        negative: ['3', 0],
        latent_image: ['4', 0],
      },
    },
    '6': { class_type: 'VAEDecode', inputs: { samples: ['5', 0], vae: ['1', 2] } },
    '7': {
      class_type: 'SaveImage',
      inputs: {
        filename_prefix: `juicekit_${compiled.styleId}_${compiled.recipe}`,
        images: ['6', 0],
      },
    },
  };
}

export type ArtProviderDriver = 'manual' | 'comfyui' | 'gemini' | 'openai' | 'recraft';

export interface ArtProviderResult {
  driver: ArtProviderDriver;
  ready: boolean;
  compiled: CompiledArtPrompt;
  payload?: Record<string, unknown>;
  hint: string;
}

export interface ArtProviderAdapter {
  readonly driver: ArtProviderDriver;
  prepare(compiled: CompiledArtPrompt): ArtProviderResult;
}

export function createArtProvider(
  driver: ArtProviderDriver = 'manual',
  config: { endpoint?: string; apiKey?: string; checkpoint?: string } = {}
): ArtProviderAdapter {
  return {
    driver,
    prepare(compiled: CompiledArtPrompt): ArtProviderResult {
      if (driver === 'manual') {
        return {
          driver,
          ready: true,
          compiled,
          hint: 'Paste positivePrompt/negativePrompt into Midjourney, Recraft, Leonardo, Gemini, Figma AI, or Forge, save PNG, then run importCommand.',
        };
      }
      if (driver === 'comfyui') {
        return {
          driver,
          ready: true,
          compiled,
          payload: {
            endpoint: `${config.endpoint ?? 'http://127.0.0.1:8188'}/prompt`,
            body: { prompt: buildComfyWorkflow(compiled, config.checkpoint) },
          },
          hint: 'POST payload.body to your local ComfyUI endpoint (GTX 1080 Ti / FP16 safe).',
        };
      }
      if (!config.apiKey) {
        return {
          driver,
          ready: false,
          compiled,
          hint: `BYO key required: provide your own ${driver.toUpperCase()} API key (JuiceKit does not host GPU compute).`,
        };
      }
      return {
        driver,
        ready: true,
        compiled,
        payload: {
          provider: driver,
          prompt: compiled.positivePrompt,
          negativePrompt: compiled.negativePrompt,
          size: `${compiled.recommendedSize.width}x${compiled.recommendedSize.height}`,
        },
        hint: `Ready to invoke ${driver} directly with your own API key.`,
      };
    },
  };
}
