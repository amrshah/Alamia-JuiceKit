import type { FontPackDefinition, FontPackId } from '@alamiasoft/juicekit-schema';

const SYS_SANS = "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
const SYS_ROUND = "'Trebuchet MS', 'Segoe UI', system-ui, sans-serif";
const SYS_MONO = "ui-monospace, 'Cascadia Code', 'SFMono-Regular', Menlo, Consolas, monospace";
const SYS_SERIF = "Georgia, 'Times New Roman', serif";
const SYS_RTL = "'Segoe UI', Tahoma, Arial, sans-serif";
const GF = 'https://fonts.googleapis.com/css2?family=';

export const FONT_PACKS: Record<FontPackId, FontPackDefinition> = {
  arcade: {
    id: 'arcade',
    name: 'Arcade Impact',
    genre: 'Arcade',
    display: `'Chakra Petch', ${SYS_SANS}`,
    body: `'Chakra Petch', ${SYS_SANS}`,
    mono: SYS_MONO,
    googleCss: `${GF}Chakra+Petch:wght@600;700&display=swap`,
  },
  mono: {
    id: 'mono',
    name: 'Tactical Mono',
    genre: 'Sci-Fi / Dev',
    display: `'JetBrains Mono', ${SYS_MONO}`,
    body: `'JetBrains Mono', ${SYS_MONO}`,
    mono: `'JetBrains Mono', ${SYS_MONO}`,
    googleCss: `${GF}JetBrains+Mono:wght@500;700&display=swap`,
  },
  casual: {
    id: 'casual',
    name: 'Casual Pop',
    genre: 'Casual',
    display: `'Fredoka', ${SYS_ROUND}`,
    body: `'Nunito', ${SYS_ROUND}`,
    mono: SYS_MONO,
    googleCss: `${GF}Fredoka:wght@600;700&family=Nunito:wght@600;700&display=swap`,
  },
  serif: {
    id: 'serif',
    name: 'Tabletop Serif',
    genre: 'Tabletop / Card',
    display: `'Playfair Display', ${SYS_SERIF}`,
    body: `'Lora', ${SYS_SERIF}`,
    mono: SYS_MONO,
    googleCss: `${GF}Playfair+Display:wght@700;800&family=Lora:wght@500;700&display=swap`,
  },
  pixel: {
    id: 'pixel',
    name: '8-Bit Pixel',
    genre: 'Retro / 8-Bit',
    display: `'Press Start 2P', ${SYS_MONO}`,
    body: `'Silkscreen', ${SYS_MONO}`,
    mono: `'Silkscreen', ${SYS_MONO}`,
    googleCss: `${GF}Press+Start+2P&family=Silkscreen:wght@400;700&display=swap`,
  },
  'retro-16bit': {
    id: 'retro-16bit',
    name: '16-Bit Terminal',
    genre: 'Retro / CRT',
    display: `'Silkscreen', ${SYS_MONO}`,
    body: `'VT323', ${SYS_MONO}`,
    mono: `'VT323', ${SYS_MONO}`,
    googleCss: `${GF}Silkscreen:wght@700&family=VT323&display=swap`,
  },
  'fantasy-rpg': {
    id: 'fantasy-rpg',
    name: 'Fantasy RPG',
    genre: 'Fantasy / RPG',
    display: `'Cinzel', ${SYS_SERIF}`,
    body: `'Crimson Pro', ${SYS_SERIF}`,
    mono: SYS_MONO,
    googleCss: `${GF}Cinzel:wght@600;800&family=Crimson+Pro:wght@500;700&display=swap`,
  },
  medieval: {
    id: 'medieval',
    name: 'Medieval Guild',
    genre: 'Medieval / Tabletop',
    display: `'MedievalSharp', ${SYS_SERIF}`,
    body: `'Crimson Pro', ${SYS_SERIF}`,
    mono: SYS_MONO,
    googleCss: `${GF}MedievalSharp&family=Crimson+Pro:wght@500;700&display=swap`,
  },
  'comic-action': {
    id: 'comic-action',
    name: 'Comic Action',
    genre: 'Action / Brawler',
    display: `'Bangers', ${SYS_ROUND}`,
    body: `'Russo One', ${SYS_SANS}`,
    mono: SYS_MONO,
    googleCss: `${GF}Bangers&family=Russo+One&display=swap`,
  },
  'cartoon-toy': {
    id: 'cartoon-toy',
    name: 'Cartoon Toy',
    genre: 'Hyper-Casual',
    display: `'Lilita One', ${SYS_ROUND}`,
    body: `'Bungee', ${SYS_ROUND}`,
    mono: SYS_MONO,
    googleCss: `${GF}Lilita+One&family=Bungee&display=swap`,
  },
  'sci-fi-mecha': {
    id: 'sci-fi-mecha',
    name: 'Sci-Fi Mecha',
    genre: 'Sci-Fi / Cyber',
    display: `'Orbitron', ${SYS_SANS}`,
    body: `'Rajdhani', ${SYS_SANS}`,
    mono: `'Share Tech Mono', ${SYS_MONO}`,
    googleCss: `${GF}Orbitron:wght@600;800&family=Rajdhani:wght@500;700&family=Share+Tech+Mono&display=swap`,
  },
  'horror-noir': {
    id: 'horror-noir',
    name: 'Horror Noir',
    genre: 'Horror / Mystery',
    display: `'Creepster', ${SYS_SERIF}`,
    body: `'Special Elite', ${SYS_MONO}`,
    mono: `'Special Elite', ${SYS_MONO}`,
    googleCss: `${GF}Creepster&family=Special+Elite&display=swap`,
  },
  'esports-racing': {
    id: 'esports-racing',
    name: 'Esports Racing',
    genre: 'Racing / Esports',
    display: `'Teko', ${SYS_SANS}`,
    body: `'Space Grotesk', ${SYS_SANS}`,
    mono: `'JetBrains Mono', ${SYS_MONO}`,
    googleCss: `${GF}Teko:wght@600;700&family=Space+Grotesk:wght@500;700&family=JetBrains+Mono:wght@500;700&display=swap`,
  },
  'editorial-minimal': {
    id: 'editorial-minimal',
    name: 'Editorial Flat',
    genre: 'Minimal / Strategy',
    display: `'Cormorant Garamond', ${SYS_SERIF}`,
    body: `'Space Grotesk', ${SYS_SANS}`,
    mono: `'JetBrains Mono', ${SYS_MONO}`,
    googleCss: `${GF}Cormorant+Garamond:wght@600;700&family=Space+Grotesk:wght@500;700&family=JetBrains+Mono:wght@500;700&display=swap`,
  },
  'arabic-rtl': {
    id: 'arabic-rtl',
    name: 'Arabic RTL',
    genre: 'RTL / Arabic',
    display: `'Cairo', ${SYS_RTL}`,
    body: `'Tajawal', ${SYS_RTL}`,
    mono: SYS_MONO,
    googleCss: `${GF}Cairo:wght@600;800&family=Tajawal:wght@500;700&display=swap`,
    rtl: true,
  },
  'urdu-rtl': {
    id: 'urdu-rtl',
    name: 'Urdu RTL',
    genre: 'RTL / Urdu',
    display: `'Noto Nastaliq Urdu', ${SYS_RTL}`,
    body: `'Cairo', ${SYS_RTL}`,
    mono: SYS_MONO,
    googleCss: `${GF}Noto+Nastaliq+Urdu:wght@500;700&family=Cairo:wght@500;700&display=swap`,
    rtl: true,
  },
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
