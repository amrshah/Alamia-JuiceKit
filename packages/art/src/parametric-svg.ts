import type { NineSliceConfig } from '@alamiasoft/juicekit-schema';

export const PARAMETRIC_FRAME_VARIANTS = [
  'chamfered-sapphire',
  'riveted-console',
  'notched-cyber',
  'tabletop-brass',
  'soft-pillow',
  'carved-botanical',
  'parchment-wood',
  'pixel-bevel',
] as const;

export type ParametricFrameVariant = (typeof PARAMETRIC_FRAME_VARIANTS)[number];

export interface ParametricFrameColors {
  primary?: string;
  accent?: string;
  surface?: string;
  border?: string;
}

export interface ParametricFrameResult {
  variant: ParametricFrameVariant;
  svg: string;
  dataUri: string;
  nineSlice: NineSliceConfig;
}

export function encodeSvgDataUri(svg: string): string {
  const compact = svg.replace(/\s+/g, ' ').replace(/>\s+</g, '><').trim();
  return `data:image/svg+xml,${encodeURIComponent(compact)}`;
}

export function createParametricFrame(
  variant: ParametricFrameVariant,
  colors: ParametricFrameColors = {}
): ParametricFrameResult {
  const primary = colors.primary ?? '#00f0ff';
  const accent = colors.accent ?? '#d4af37';
  const surface = colors.surface ?? '#101628';
  const border = colors.border ?? '#334155';

  let svg: string;
  let slice = '20 fill';
  let width = '16px';

  switch (variant) {
    case 'parchment-wood':
      svg = `<svg xmlns="http://www.w3.org/2000/svg" width="72" height="72" viewBox="0 0 72 72">
        <rect x="0" y="0" width="72" height="72" fill="${surface}"/>
        <rect x="1" y="1" width="70" height="70" fill="none" stroke="${border}" stroke-width="2"/>
        <rect x="4" y="4" width="64" height="64" fill="none" stroke="${primary}" stroke-width="5"/>
        <rect x="9" y="9" width="54" height="54" fill="none" stroke="${accent}" stroke-width="2"/>
        <circle cx="8" cy="8" r="3" fill="${accent}" stroke="${border}" stroke-width="1"/>
        <circle cx="64" cy="8" r="3" fill="${accent}" stroke="${border}" stroke-width="1"/>
        <circle cx="8" cy="64" r="3" fill="${accent}" stroke="${border}" stroke-width="1"/>
        <circle cx="64" cy="64" r="3" fill="${accent}" stroke="${border}" stroke-width="1"/>
      </svg>`;
      slice = '16 fill';
      width = '14px';
      break;
    case 'tabletop-brass':
      svg = `<svg xmlns="http://www.w3.org/2000/svg" width="72" height="72" viewBox="0 0 72 72">
        <rect x="1" y="1" width="70" height="70" rx="8" fill="${surface}" stroke="${border}" stroke-width="2"/>
        <rect x="4" y="4" width="64" height="64" rx="6" fill="none" stroke="${accent}" stroke-width="3"/>
        <rect x="9" y="9" width="54" height="54" rx="4" fill="none" stroke="${primary}" stroke-width="1.2"/>
        <path d="M6 18V6h12M66 18V6H54M6 54v12h12M66 54v12H54" fill="none" stroke="${accent}" stroke-width="2.5"/>
      </svg>`;
      slice = '20 fill';
      width = '16px';
      break;
    case 'notched-cyber':
      svg = `<svg xmlns="http://www.w3.org/2000/svg" width="72" height="72" viewBox="0 0 72 72">
        <polygon points="10,2 62,2 70,10 70,62 62,70 10,70 2,62 2,10" fill="${surface}" stroke="${primary}" stroke-width="2.5"/>
        <polygon points="13,7 59,7 65,13 65,59 59,65 13,65 7,59 7,13" fill="none" stroke="${accent}" stroke-width="1"/>
        <rect x="2" y="30" width="3" height="12" fill="${primary}"/>
        <rect x="67" y="30" width="3" height="12" fill="${primary}"/>
      </svg>`;
      slice = '16 fill';
      width = '14px';
      break;
    case 'riveted-console':
      svg = `<svg xmlns="http://www.w3.org/2000/svg" width="72" height="72" viewBox="0 0 72 72">
        <rect x="1" y="1" width="70" height="70" rx="6" fill="${surface}" stroke="${border}" stroke-width="3"/>
        <rect x="6" y="6" width="60" height="60" rx="4" fill="none" stroke="${primary}" stroke-width="1.5"/>
        <circle cx="10" cy="10" r="2.2" fill="${accent}"/>
        <circle cx="62" cy="10" r="2.2" fill="${accent}"/>
        <circle cx="10" cy="62" r="2.2" fill="${accent}"/>
        <circle cx="62" cy="62" r="2.2" fill="${accent}"/>
      </svg>`;
      slice = '16 fill';
      width = '14px';
      break;
    case 'soft-pillow':
      svg = `<svg xmlns="http://www.w3.org/2000/svg" width="72" height="72" viewBox="0 0 72 72">
        <rect x="2" y="2" width="68" height="68" rx="18" fill="${surface}" stroke="${border}" stroke-width="3"/>
        <rect x="6" y="5" width="60" height="60" rx="15" fill="none" stroke="#ffffff" stroke-opacity="0.35" stroke-width="2"/>
        <rect x="8" y="9" width="56" height="56" rx="13" fill="none" stroke="${primary}" stroke-opacity="0.45" stroke-width="1.5"/>
      </svg>`;
      slice = '22 fill';
      width = '18px';
      break;
    case 'carved-botanical':
      svg = `<svg xmlns="http://www.w3.org/2000/svg" width="72" height="72" viewBox="0 0 72 72">
        <rect x="2" y="2" width="68" height="68" rx="12" fill="${surface}" stroke="${border}" stroke-width="2.5"/>
        <rect x="6" y="6" width="60" height="60" rx="9" fill="none" stroke="${primary}" stroke-width="2"/>
        <path d="M6 16Q16 16 16 6M66 16Q56 16 56 6M6 56Q16 56 16 66M66 56Q56 56 56 66" fill="none" stroke="${accent}" stroke-width="2"/>
      </svg>`;
      slice = '20 fill';
      width = '16px';
      break;
    case 'pixel-bevel':
      svg = `<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 48 48" shape-rendering="crispEdges">
        <rect x="0" y="0" width="48" height="48" fill="${border}"/>
        <rect x="3" y="3" width="42" height="42" fill="${primary}"/>
        <rect x="6" y="6" width="36" height="36" fill="${surface}"/>
        <rect x="3" y="3" width="42" height="3" fill="${accent}"/>
        <rect x="3" y="3" width="3" height="42" fill="${accent}"/>
      </svg>`;
      slice = '9 fill';
      width = '12px';
      break;
    case 'chamfered-sapphire':
    default:
      svg = `<svg xmlns="http://www.w3.org/2000/svg" width="72" height="72" viewBox="0 0 72 72">
        <polygon points="8,2 64,2 70,8 70,64 64,70 8,70 2,64 2,8" fill="${surface}" stroke="${border}" stroke-width="2"/>
        <polygon points="10,5 62,5 67,10 67,62 62,67 10,67 5,62 5,10" fill="none" stroke="${primary}" stroke-width="2"/>
        <line x1="12" y1="8" x2="60" y2="8" stroke="#ffffff" stroke-opacity="0.45" stroke-width="2"/>
      </svg>`;
      slice = '16 fill';
      width = '14px';
      break;
  }

  const dataUri = encodeSvgDataUri(svg);
  return {
    variant,
    svg: svg.trim(),
    dataUri,
    nineSlice: { src: dataUri, slice, width, repeat: 'stretch' },
  };
}

export function createGlossyTileSvg(
  baseHex: string,
  outlineHex = '#090e22'
): { svg: string; dataUri: string } {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64">
    <rect x="2" y="2" width="60" height="60" rx="14" fill="${outlineHex}"/>
    <rect x="5" y="5" width="54" height="54" rx="11" fill="${baseHex}"/>
    <path d="M10 18Q10 9 20 9H44Q54 9 54 18V24Q32 16 10 24Z" fill="#ffffff" fill-opacity="0.32"/>
    <rect x="5" y="49" width="54" height="10" rx="6" fill="#000000" fill-opacity="0.22"/>
  </svg>`;
  return { svg: svg.trim(), dataUri: encodeSvgDataUri(svg) };
}

export function createMonochromeBevelOverlaySvg(): { svg: string; dataUri: string } {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64">
    <rect x="1.5" y="1.5" width="61" height="61" rx="12" fill="none" stroke="#000000" stroke-opacity="0.35" stroke-width="3"/>
    <path d="M8 16Q8 8 16 8H48Q56 8 56 16V20Q32 14 8 20Z" fill="#ffffff" fill-opacity="0.28"/>
    <rect x="4" y="49" width="56" height="11" rx="6" fill="#000000" fill-opacity="0.18"/>
  </svg>`;
  return { svg: svg.trim(), dataUri: encodeSvgDataUri(svg) };
}

export function createBadgeSvg(opts: {
  shape?: 'shield' | 'hex' | 'star';
  primary: string;
  accent: string;
  label?: string;
}): { svg: string; dataUri: string } {
  const shape = opts.shape ?? 'shield';
  const body =
    shape === 'hex'
      ? `<polygon points="32,4 58,18 58,46 32,60 6,46 6,18" fill="${opts.primary}" stroke="${opts.accent}" stroke-width="4"/>`
      : shape === 'star'
        ? `<polygon points="32,4 40,22 60,24 45,38 49,58 32,48 15,58 19,38 4,24 24,22" fill="${opts.primary}" stroke="${opts.accent}" stroke-width="3"/>`
        : `<path d="M32 4L56 13V31C56 45 45 55 32 60C19 55 8 45 8 31V13Z" fill="${opts.primary}" stroke="${opts.accent}" stroke-width="4"/>`;
  const text = opts.label
    ? `<text x="32" y="37" text-anchor="middle" font-family="system-ui,sans-serif" font-weight="800" font-size="14" fill="#ffffff">${opts.label.replace(/[<>&"]/g, '')}</text>`
    : '';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64">${body}${text}</svg>`;
  return { svg: svg.trim(), dataUri: encodeSvgDataUri(svg) };
}
