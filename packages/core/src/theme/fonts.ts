import type { FontPackDefinition, FontPackId } from '@alamiasoft/juicekit-schema';

const SYS_SANS = "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
const SYS_ROUND = "'Trebuchet MS', 'Segoe UI', system-ui, sans-serif";
const SYS_MONO = "ui-monospace, 'Cascadia Code', 'SFMono-Regular', Menlo, Consolas, monospace";
const SYS_SERIF = "Georgia, 'Times New Roman', serif";
const SYS_RTL = "'Segoe UI', Tahoma, Arial, sans-serif";
const GF = 'https://fonts.googleapis.com/css2?family=';

function pack(
  id: FontPackId,
  name: string,
  genre: string,
  display: string,
  body: string,
  mono: string,
  gf: string,
  rtl?: boolean
): FontPackDefinition {
  const def: FontPackDefinition = {
    id,
    name,
    genre,
    display,
    body,
    mono,
    googleCss: `${GF}${gf}&display=swap`,
  };
  if (rtl) def.rtl = true;
  return def;
}

export const FONT_PACKS: Record<FontPackId, FontPackDefinition> = {
  arcade: pack(
    'arcade',
    'Arcade Impact',
    'Arcade',
    `'Chakra Petch', ${SYS_SANS}`,
    `'Chakra Petch', ${SYS_SANS}`,
    SYS_MONO,
    'Chakra+Petch:wght@600;700'
  ),
  mono: pack(
    'mono',
    'Tactical Mono',
    'Sci-Fi / Dev',
    `'JetBrains Mono', ${SYS_MONO}`,
    `'JetBrains Mono', ${SYS_MONO}`,
    `'JetBrains Mono', ${SYS_MONO}`,
    'JetBrains+Mono:wght@500;700'
  ),
  casual: pack(
    'casual',
    'Casual Pop',
    'Casual',
    `'Fredoka', ${SYS_ROUND}`,
    `'Nunito', ${SYS_ROUND}`,
    SYS_MONO,
    'Fredoka:wght@600;700&family=Nunito:wght@600;700'
  ),
  serif: pack(
    'serif',
    'Tabletop Serif',
    'Tabletop / Card',
    `'Playfair Display', ${SYS_SERIF}`,
    `'Lora', ${SYS_SERIF}`,
    SYS_MONO,
    'Playfair+Display:wght@700;800&family=Lora:wght@500;700'
  ),
  pixel: pack(
    'pixel',
    '8-Bit Pixel',
    'Retro / 8-Bit',
    `'Press Start 2P', ${SYS_MONO}`,
    `'Silkscreen', ${SYS_MONO}`,
    `'Silkscreen', ${SYS_MONO}`,
    'Press+Start+2P&family=Silkscreen:wght@400;700'
  ),
  'retro-16bit': pack(
    'retro-16bit',
    '16-Bit Terminal',
    'Retro / CRT',
    `'Silkscreen', ${SYS_MONO}`,
    `'VT323', ${SYS_MONO}`,
    `'VT323', ${SYS_MONO}`,
    'Silkscreen:wght@700&family=VT323'
  ),
  'fantasy-rpg': pack(
    'fantasy-rpg',
    'Fantasy RPG',
    'Fantasy / RPG',
    `'Cinzel', ${SYS_SERIF}`,
    `'Crimson Pro', ${SYS_SERIF}`,
    SYS_MONO,
    'Cinzel:wght@600;800&family=Crimson+Pro:wght@500;700'
  ),
  medieval: pack(
    'medieval',
    'Medieval Guild',
    'Medieval / Tabletop',
    `'MedievalSharp', ${SYS_SERIF}`,
    `'Crimson Pro', ${SYS_SERIF}`,
    SYS_MONO,
    'MedievalSharp&family=Crimson+Pro:wght@500;700'
  ),
  'comic-action': pack(
    'comic-action',
    'Comic Action',
    'Action / Brawler',
    `'Bangers', ${SYS_ROUND}`,
    `'Russo One', ${SYS_SANS}`,
    SYS_MONO,
    'Bangers&family=Russo+One'
  ),
  'cartoon-toy': pack(
    'cartoon-toy',
    'Cartoon Toy',
    'Hyper-Casual',
    `'Lilita One', ${SYS_ROUND}`,
    `'Bungee', ${SYS_ROUND}`,
    SYS_MONO,
    'Lilita+One&family=Bungee'
  ),
  'sci-fi-mecha': pack(
    'sci-fi-mecha',
    'Sci-Fi Mecha',
    'Sci-Fi / Cyber',
    `'Orbitron', ${SYS_SANS}`,
    `'Rajdhani', ${SYS_SANS}`,
    `'Share Tech Mono', ${SYS_MONO}`,
    'Orbitron:wght@600;800&family=Rajdhani:wght@500;700&family=Share+Tech+Mono'
  ),
  'horror-noir': pack(
    'horror-noir',
    'Horror Noir',
    'Horror / Mystery',
    `'Creepster', ${SYS_SERIF}`,
    `'Special Elite', ${SYS_MONO}`,
    `'Special Elite', ${SYS_MONO}`,
    'Creepster&family=Special+Elite'
  ),
  'esports-racing': pack(
    'esports-racing',
    'Esports Racing',
    'Racing / Esports',
    `'Teko', ${SYS_SANS}`,
    `'Space Grotesk', ${SYS_SANS}`,
    `'JetBrains Mono', ${SYS_MONO}`,
    'Teko:wght@600;700&family=Space+Grotesk:wght@500;700&family=JetBrains+Mono:wght@500;700'
  ),
  'editorial-minimal': pack(
    'editorial-minimal',
    'Editorial Flat',
    'Minimal / Strategy',
    `'Cormorant Garamond', ${SYS_SERIF}`,
    `'Space Grotesk', ${SYS_SANS}`,
    `'JetBrains Mono', ${SYS_MONO}`,
    'Cormorant+Garamond:wght@600;700&family=Space+Grotesk:wght@500;700&family=JetBrains+Mono:wght@500;700'
  ),
  'arabic-rtl': pack(
    'arabic-rtl',
    'Arabic RTL',
    'RTL / Arabic',
    `'Cairo', ${SYS_RTL}`,
    `'Tajawal', ${SYS_RTL}`,
    SYS_MONO,
    'Cairo:wght@600;800&family=Tajawal:wght@500;700',
    true
  ),
  'urdu-rtl': pack(
    'urdu-rtl',
    'Urdu RTL',
    'RTL / Urdu',
    `'Noto Nastaliq Urdu', ${SYS_RTL}`,
    `'Cairo', ${SYS_RTL}`,
    SYS_MONO,
    'Noto+Nastaliq+Urdu:wght@500;700&family=Cairo:wght@500;700',
    true
  ),
};

const customFontPacks = new Map<string, FontPackDefinition>();

export function registerFontPack(pack: FontPackDefinition): void {
  customFontPacks.set(pack.id, pack);
}

export function isCustomFontPack(id: string): boolean {
  return customFontPacks.has(id);
}

export function getFontPack(id: string): FontPackDefinition {
  return (
    customFontPacks.get(id) ??
    (FONT_PACKS as Record<string, FontPackDefinition>)[id] ??
    FONT_PACKS.arcade
  );
}

export function listFontPacks(): FontPackDefinition[] {
  return [...Object.values(FONT_PACKS), ...customFontPacks.values()];
}

export function getSystemFallbackStack(
  pack: FontPackDefinition,
  role: 'display' | 'body' | 'mono'
): string {
  if (role === 'mono') return SYS_MONO;
  if (pack.rtl) return SYS_RTL;
  const raw = pack[role];
  const comma = raw.indexOf(',');
  return comma === -1 ? SYS_SANS : raw.slice(comma + 1).trim();
}

export function buildCanvasFont(
  pack: FontPackDefinition,
  role: 'display' | 'body' | 'mono',
  px: number,
  weight: number | string = 700
): string {
  return `${weight} ${px}px ${pack[role]}`;
}

export async function waitForFonts(timeoutMs = 2000): Promise<boolean> {
  if (typeof document === 'undefined' || !('fonts' in document) || !document.fonts?.ready) {
    return true;
  }
  try {
    await Promise.race([
      document.fonts.ready,
      new Promise<void>((resolve) => {
        setTimeout(resolve, timeoutMs);
      }),
    ]);
    return true;
  } catch {
    return false;
  }
}
