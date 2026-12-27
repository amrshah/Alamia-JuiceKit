import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { basename, dirname, extname, join, resolve } from 'node:path';
import { SkinPackSchema, type NineSliceConfig, type SkinPack } from '@alamiasoft/juicekit-schema';
import {
  buildQaCheckerboardHtml,
  cropImage,
  decodePng,
  detectNineSliceInsets,
  encodePng,
  sliceConnectedComponents,
  sliceGrid,
  stripMatte,
} from './png-processor.js';

export const MAX_ASSET_BYTES = 150 * 1024; // 150 KB CI budget per asset

export type SkinImportFormat = 'auto' | 'aseprite' | 'kenney' | 'figma' | 'chroma' | 'folder';

export interface ImportedAssetInfo {
  name: string;
  file: string;
  width?: number;
  height?: number;
  bytes: number;
  overBudget: boolean;
}

export interface SkinImportOptions {
  inputPath: string;
  outDir: string;
  id?: string;
  name?: string;
  format?: SkinImportFormat;
  chromaHex?: string;
  tolerance?: number;
  grid?: { cols: number; rows: number };
  fontPack?: string;
}

export interface SkinImportResult {
  format: Exclude<SkinImportFormat, 'auto'>;
  skin: SkinPack;
  skinJsonPath: string;
  skinCssPath: string;
  qaSheetPath: string;
  assets: ImportedAssetInfo[];
  budgetPassed: boolean;
  overBudgetAssets: string[];
}

function slugify(raw: string): string {
  return (
    raw
      .toLowerCase()
      .replace(/\.[a-z0-9]+$/i, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'custom-skin'
  );
}

function detectFormat(inputPath: string): Exclude<SkinImportFormat, 'auto'> {
  const st = statSync(inputPath);
  if (st.isDirectory()) {
    const files = readdirSync(inputPath);
    if (files.some((f) => f.toLowerCase() === 'tokens.json')) return 'figma';
    if (files.some((f) => f.toLowerCase().endsWith('.xml'))) return 'kenney';
    return 'folder';
  }
  const ext = extname(inputPath).toLowerCase();
  if (ext === '.json') return 'aseprite';
  if (ext === '.xml') return 'kenney';
  if (ext === '.png') return 'chroma';
  return 'folder';
}

export function compileSkinPackCss(skin: SkinPack): string {
  const tokenLines = Object.entries(skin.tokens).map(
    ([k, v]) => `    ${k.startsWith('--') ? k : `--${k}`}: ${v};`
  );
  const frameRules = Object.entries(skin.frames).map(([slot, cfg]) => {
    const src = /^url\(/i.test(cfg.src) ? cfg.src : `url("${cfg.src}")`;
    const widthVal = typeof cfg.width === 'number' ? `${cfg.width}px` : cfg.width;
    const sliceVal = typeof cfg.slice === 'number' ? String(cfg.slice) : cfg.slice;
    return `  [data-skin="${skin.id}"] [data-slot="${slot}"] {
    border-style: solid;
    border-color: transparent;
    border-width: ${widthVal};
    border-image-source: ${src};
    border-image-slice: ${sliceVal};
    border-image-width: ${widthVal};
    border-image-repeat: ${cfg.repeat ?? 'stretch'};
  }`;
  });

  return `@layer juicekit {
  [data-skin="${skin.id}"] {
${tokenLines.join('\n')}
  }
${frameRules.join('\n\n')}
}
`;
}

function flattenW3cTokens(obj: Record<string, unknown>, prefix = ''): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(obj)) {
    const next = prefix ? `${prefix}-${k}` : k;
    if (v && typeof v === 'object') {
      const rec = v as Record<string, unknown>;
      if (typeof rec.$value === 'string' || typeof rec.$value === 'number') {
        out[next.toLowerCase()] = String(rec.$value);
      } else if (typeof rec.value === 'string' || typeof rec.value === 'number') {
        out[next.toLowerCase()] = String(rec.value);
      } else {
        Object.assign(out, flattenW3cTokens(rec, next));
      }
    } else if (typeof v === 'string' || typeof v === 'number') {
      out[next.toLowerCase()] = String(v);
    }
  }
  return out;
}

function mapTokenKeysToJuice(flat: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(flat)) {
    if (k.startsWith('--j-')) out[k] = v;
    else if (k.includes('primary')) out['--j-primary'] = v;
    else if (k.includes('secondary')) out['--j-secondary'] = v;
    else if (k.includes('accent')) out['--j-accent'] = v;
    else if (k.includes('surface')) out['--j-surface'] = v;
    else if (k.includes('bg') || k.includes('background')) out['--j-bg'] = v;
    else if (k.includes('text')) out['--j-text'] = v;
    else if (k.includes('radius')) out['--j-radius'] = /^\d+$/.test(v) ? `${v}px` : v;
  }
  return out;
}

export function importSkinPack(opts: SkinImportOptions): SkinImportResult {
  const inputAbs = resolve(opts.inputPath);
  const outAbs = resolve(opts.outDir);
  const assetsDir = join(outAbs, 'assets');
  mkdirSync(assetsDir, { recursive: true });

  const format = opts.format && opts.format !== 'auto' ? opts.format : detectFormat(inputAbs);
  const baseName = basename(inputAbs, extname(inputAbs));
  const skinId = opts.id ?? slugify(baseName);
  const skinName = opts.name ?? baseName;

  const assets: ImportedAssetInfo[] = [];
  const frames: Record<string, NineSliceConfig> = {};
  const tokens: Record<string, string> = {};

  const recordAsset = (name: string, fileName: string, buf: Uint8Array, w?: number, h?: number) => {
    const dest = join(assetsDir, fileName);
    writeFileSync(dest, buf);
    const bytes = buf.byteLength;
    assets.push({
      name,
      file: `./assets/${fileName}`,
      width: w,
      height: h,
      bytes,
      overBudget: bytes > MAX_ASSET_BYTES,
    });
    return `./assets/${fileName}`;
  };

  if (format === 'aseprite') {
    const raw = JSON.parse(readFileSync(inputAbs, 'utf8')) as {
      frames:
        | Record<string, { frame: { x: number; y: number; w: number; h: number } }>
        | Array<{ filename: string; frame: { x: number; y: number; w: number; h: number } }>;
      meta?: {
        image?: string;
        slices?: Array<{
          name: string;
          keys?: Array<{
            bounds?: { x: number; y: number; w: number; h: number };
            center?: { x: number; y: number; w: number; h: number };
          }>;
        }>;
      };
    };
    const atlasFile = raw.meta?.image ? join(dirname(inputAbs), raw.meta.image) : null;
    const atlas = atlasFile && existsSync(atlasFile) ? decodePng(readFileSync(atlasFile)) : null;

    const entries = Array.isArray(raw.frames)
      ? raw.frames.map((f) => [f.filename, f.frame] as const)
      : Object.entries(raw.frames).map(([k, v]) => [k, v.frame] as const);

    const frameBySlug = new Map<string, { src: string; w: number; h: number }>();
    for (const [rawKey, rect] of entries) {
      const name = slugify(rawKey);
      const fileName = `${name}.png`;
      if (atlas) {
        const cropped = cropImage(atlas, rect.x, rect.y, rect.w, rect.h);
        const src = recordAsset(name, fileName, encodePng(cropped), cropped.width, cropped.height);
        frameBySlug.set(name, { src, w: cropped.width, h: cropped.height });
      }
    }

    for (const sl of raw.meta?.slices ?? []) {
      const key = sl.keys?.[0];
      const slSlug = slugify(sl.name);
      const target = frameBySlug.get(slSlug) ?? [...frameBySlug.values()][0];
      if (!target || !key?.bounds || !key?.center) continue;
      const top = Math.max(1, key.center.y);
      const left = Math.max(1, key.center.x);
      const right = Math.max(1, key.bounds.w - (key.center.x + key.center.w));
      const bottom = Math.max(1, key.bounds.h - (key.center.y + key.center.h));
      frames[slSlug] = {
        src: target.src,
        slice: `${top} ${right} ${bottom} ${left} fill`,
        width: `${Math.max(top, right, bottom, left)}px`,
        repeat: 'stretch',
      };
    }
  } else if (format === 'kenney') {
    const xmlPath = statSync(inputAbs).isDirectory()
      ? join(inputAbs, readdirSync(inputAbs).find((f) => f.toLowerCase().endsWith('.xml')) ?? '')
      : inputAbs;
    const xml = readFileSync(xmlPath, 'utf8');
    const atlasMatch = /imagePath="([^"]+)"/.exec(xml);
    const atlasPath = atlasMatch?.[1] ? join(dirname(xmlPath), atlasMatch[1]) : null;
    if (!atlasPath || !existsSync(atlasPath)) {
      throw new Error(`Kenney atlas PNG not found next to ${xmlPath}`);
    }
    const atlas = decodePng(readFileSync(atlasPath));
    const subRe = /<SubTexture\s+([^>]+?)\/?>/g;
    for (const m of xml.matchAll(subRe)) {
      const attrs = m[1] ?? '';
      const getAttr = (k: string) => new RegExp(`${k}="([^"]+)"`).exec(attrs)?.[1];
      const rawName = getAttr('name');
      const x = Number(getAttr('x') ?? 0);
      const y = Number(getAttr('y') ?? 0);
      const w = Number(getAttr('width') ?? 0);
      const h = Number(getAttr('height') ?? 0);
      if (!rawName || w <= 0 || h <= 0) continue;
      const name = slugify(rawName);
      const cropped = cropImage(atlas, x, y, w, h);
      const src = recordAsset(
        name,
        `${name}.png`,
        encodePng(cropped),
        cropped.width,
        cropped.height
      );
      if (/panel|frame|box|btn|button|card|window/i.test(name)) {
        const inset = detectNineSliceInsets(cropped);
        frames[name] = {
          src,
          slice: inset.sliceCss,
          width: `${Math.min(inset.top, inset.left)}px`,
          repeat: 'stretch',
        };
      }
    }
  } else if (format === 'figma' || format === 'folder') {
    const files = statSync(inputAbs).isDirectory() ? readdirSync(inputAbs) : [basename(inputAbs)];
    const dir = statSync(inputAbs).isDirectory() ? inputAbs : dirname(inputAbs);
    const tokensFile = files.find((f) => f.toLowerCase() === 'tokens.json');
    if (tokensFile) {
      const rawTokens = JSON.parse(readFileSync(join(dir, tokensFile), 'utf8')) as Record<
        string,
        unknown
      >;
      Object.assign(tokens, mapTokenKeysToJuice(flattenW3cTokens(rawTokens)));
    }
    for (const f of files) {
      const ext = extname(f).toLowerCase();
      if (!['.png', '.svg', '.webp', '.jpg', '.jpeg'].includes(ext)) continue;
      const srcFile = join(dir, f);
      const destFile = join(assetsDir, f);
      copyFileSync(srcFile, destFile);
      const buf = readFileSync(srcFile);
      const name = slugify(f);
      let w: number | undefined;
      let h: number | undefined;
      if (ext === '.png') {
        const decoded = decodePng(buf);
        w = decoded.width;
        h = decoded.height;
        if (/panel|frame|box|btn|button|card/i.test(name)) {
          const inset = detectNineSliceInsets(decoded);
          frames[name] = {
            src: `./assets/${f}`,
            slice: inset.sliceCss,
            width: `${Math.min(inset.top, inset.left)}px`,
            repeat: 'stretch',
          };
        }
      } else if (ext === '.svg' && /panel|frame|box|btn|button|card/i.test(name)) {
        frames[name] = { src: `./assets/${f}`, slice: '20 fill', width: '16px', repeat: 'stretch' };
      }
      assets.push({
        name,
        file: `./assets/${f}`,
        width: w,
        height: h,
        bytes: buf.byteLength,
        overBudget: buf.byteLength > MAX_ASSET_BYTES,
      });
    }
  } else if (format === 'chroma') {
    const raw = decodePng(readFileSync(inputAbs));
    const stripped = stripMatte(raw, {
      mode: opts.chromaHex ? 'chroma' : 'auto-corner',
      chromaHex: opts.chromaHex ?? '#FF00FF',
      tolerance: opts.tolerance ?? 38,
    });
    const regions = opts.grid
      ? sliceGrid(stripped, opts.grid.cols, opts.grid.rows)
      : sliceConnectedComponents(stripped, 4);

    regions.forEach((reg, idx) => {
      const name = `sprite-${idx + 1}`;
      const src = recordAsset(name, `${name}.png`, encodePng(reg.image), reg.width, reg.height);
      if (idx === 0) {
        const inset = detectNineSliceInsets(reg.image);
        frames.panel = {
          src,
          slice: inset.sliceCss,
          width: `${Math.min(inset.top, inset.left)}px`,
          repeat: 'stretch',
        };
      }
    });
  }

  const skin = SkinPackSchema.parse({
    version: 1,
    id: skinId,
    name: skinName,
    unstyled: true,
    fontPack: opts.fontPack,
    tokens,
    slots: {},
    frames,
  });

  const skinJsonPath = join(outAbs, 'skin.json');
  const skinCssPath = join(outAbs, 'skin.css');
  const qaSheetPath = join(outAbs, 'qa-sheet.html');

  writeFileSync(skinJsonPath, JSON.stringify(skin, null, 2) + '\n', 'utf8');
  writeFileSync(skinCssPath, compileSkinPackCss(skin), 'utf8');
  writeFileSync(
    qaSheetPath,
    buildQaCheckerboardHtml(
      assets.map((a) => ({
        name: a.name,
        src: a.file,
        width: a.width,
        height: a.height,
        bytes: a.bytes,
      }))
    ),
    'utf8'
  );

  const overBudgetAssets = assets.filter((a) => a.overBudget).map((a) => a.name);
  return {
    format,
    skin,
    skinJsonPath,
    skinCssPath,
    qaSheetPath,
    assets,
    budgetPassed: overBudgetAssets.length === 0,
    overBudgetAssets,
  };
}
