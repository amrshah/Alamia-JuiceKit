import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { deflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { SkinPackSchema } from '@alamiasoft/juicekit-schema';
import {
  MAX_ASSET_BYTES,
  PARAMETRIC_FRAME_VARIANTS,
  REFERENCE_SKIN_PACKS,
  compileArtPrompt,
  createArtProvider,
  createBadgeSvg,
  createGlossyTileSvg,
  createMonochromeBevelOverlaySvg,
  createParametricFrame,
  decodePng,
  encodePng,
  importSkinPack,
  type RgbaImage,
} from '../src/index.js';

function makeImage(
  width: number,
  height: number,
  fill: [number, number, number, number]
): RgbaImage {
  const data = new Uint8Array(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    data[i * 4] = fill[0];
    data[i * 4 + 1] = fill[1];
    data[i * 4 + 2] = fill[2];
    data[i * 4 + 3] = fill[3];
  }
  return { width, height, data };
}

function paintRect(
  img: RgbaImage,
  x0: number,
  y0: number,
  w: number,
  h: number,
  rgba: [number, number, number, number]
) {
  for (let y = y0; y < y0 + h; y++) {
    for (let x = x0; x < x0 + w; x++) {
      const i = (y * img.width + x) * 4;
      img.data[i] = rgba[0];
      img.data[i + 1] = rgba[1];
      img.data[i + 2] = rgba[2];
      img.data[i + 3] = rgba[3];
    }
  }
}

describe('@alamiasoft/juicekit-art', () => {
  it('round-trips pure-Node binary PNG encode/decode losslessly', () => {
    const src = makeImage(16, 16, [12, 34, 56, 255]);
    paintRect(src, 4, 4, 6, 6, [250, 120, 40, 200]);
    const buf = encodePng(src);
    const decoded = decodePng(buf);
    expect(decoded.width).toBe(16);
    expect(decoded.height).toBe(16);
    expect(Array.from(decoded.data)).toEqual(Array.from(src.data));
  });

  it('decodes 8-bit indexed palette PNGs (colorType=3 with PLTE + tRNS)', () => {
    const crcTable = (() => {
      const t = new Uint32Array(256);
      for (let i = 0; i < 256; i++) {
        let c = i;
        for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
        t[i] = c >>> 0;
      }
      return t;
    })();
    const crc32 = (buf: Uint8Array) => {
      let c = 0xffffffff;
      for (const b of buf) c = crcTable[(c ^ b) & 0xff]! ^ (c >>> 8);
      return (c ^ 0xffffffff) >>> 0;
    };
    const chunk = (type: string, data: Uint8Array) => {
      const out = Buffer.alloc(12 + data.length);
      out.writeUInt32BE(data.length, 0);
      out.write(type, 4, 4, 'ascii');
      out.set(data, 8);
      out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length);
      return out;
    };
    const ihdr = Buffer.from([0, 0, 0, 2, 0, 0, 0, 1, 8, 3, 0, 0, 0]);
    const plte = Buffer.from([255, 0, 255, 16, 185, 129]); // idx0=transparent, idx1=emerald
    const trns = Buffer.from([0, 255]);
    const idat = deflateSync(Buffer.from([0, 0, 1])); // filter=0, px0=idx0, px1=idx1
    const png = Buffer.concat([
      Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
      chunk('IHDR', ihdr),
      chunk('PLTE', plte),
      chunk('tRNS', trns),
      chunk('IDAT', idat),
      chunk('IEND', Buffer.alloc(0)),
    ]);

    const img = decodePng(png);
    expect(img.width).toBe(2);
    expect(img.height).toBe(1);
    expect(Array.from(img.data.subarray(0, 4))).toEqual([255, 0, 255, 0]);
    expect(Array.from(img.data.subarray(4, 8))).toEqual([16, 185, 129, 255]);
  });

  it('imports Aseprite JSON with exact 9-slice meta.slices center bounds', () => {
    const dir = mkdtempSync(join(tmpdir(), 'jk-aseprite-'));
    try {
      const atlas = makeImage(96, 48, [0, 0, 0, 0]);
      paintRect(atlas, 0, 0, 48, 48, [139, 30, 36, 255]);
      paintRect(atlas, 48, 0, 48, 48, [212, 175, 55, 255]);
      writeFileSync(join(dir, 'ui.png'), encodePng(atlas));
      writeFileSync(
        join(dir, 'ui.json'),
        JSON.stringify({
          frames: {
            'panel.png': { frame: { x: 0, y: 0, w: 48, h: 48 } },
            'button.png': { frame: { x: 48, y: 0, w: 48, h: 48 } },
          },
          meta: {
            image: 'ui.png',
            slices: [
              {
                name: 'panel',
                keys: [
                  {
                    bounds: { x: 0, y: 0, w: 48, h: 48 },
                    center: { x: 12, y: 12, w: 24, h: 24 },
                  },
                ],
              },
            ],
          },
        })
      );

      const res = importSkinPack({
        inputPath: join(dir, 'ui.json'),
        outDir: join(dir, 'out'),
        format: 'aseprite',
      });
      expect(res.format).toBe('aseprite');
      expect(res.assets).toHaveLength(2);
      expect(res.skin.frames.panel?.slice).toBe('12 12 12 12 fill');
      expect(res.budgetPassed).toBe(true);
      expect(existsSync(res.skinJsonPath)).toBe(true);
      expect(existsSync(res.skinCssPath)).toBe(true);
      expect(existsSync(res.qaSheetPath)).toBe(true);
      expect(readFileSync(res.skinCssPath, 'utf8')).toContain(
        'border-image-slice: 12 12 12 12 fill'
      );
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('imports Kenney.nl / TexturePacker XML spritesheet atlas', () => {
    const dir = mkdtempSync(join(tmpdir(), 'jk-kenney-'));
    try {
      const atlas = makeImage(128, 64, [0, 0, 0, 0]);
      paintRect(atlas, 0, 0, 64, 64, [59, 130, 246, 255]);
      paintRect(atlas, 64, 0, 48, 32, [16, 185, 129, 255]);
      writeFileSync(join(dir, 'sheet.png'), encodePng(atlas));
      writeFileSync(
        join(dir, 'sheet.xml'),
        `<TextureAtlas imagePath="sheet.png">
          <SubTexture name="blue_panel.png" x="0" y="0" width="64" height="64"/>
          <SubTexture name="green_button.png" x="64" y="0" width="48" height="32"/>
        </TextureAtlas>`
      );

      const res = importSkinPack({
        inputPath: join(dir, 'sheet.xml'),
        outDir: join(dir, 'out'),
        format: 'auto',
      });
      expect(res.format).toBe('kenney');
      expect(res.assets).toHaveLength(2);
      expect(res.skin.frames['blue-panel']).toBeDefined();
      expect(res.skin.frames['green-button']).toBeDefined();
      const croppedBtn = decodePng(readFileSync(join(dir, 'out/assets/green-button.png')));
      expect(croppedBtn.width).toBe(48);
      expect(croppedBtn.height).toBe(32);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('imports Figma export folder with W3C Design Tokens (tokens.json) and SVG/PNG assets', () => {
    const dir = mkdtempSync(join(tmpdir(), 'jk-figma-'));
    try {
      const srcDir = join(dir, 'figma-export');
      mkdirSync(srcDir, { recursive: true });
      writeFileSync(
        join(srcDir, 'tokens.json'),
        JSON.stringify({
          color: {
            primary: { $value: '#DC2626' },
            secondary: { $value: '#18181B' },
            accent: { $value: '#0F766E' },
          },
        })
      );
      writeFileSync(
        join(srcDir, 'rpg-panel.svg'),
        '<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48"></svg>'
      );
      writeFileSync(join(srcDir, 'badge.png'), encodePng(makeImage(24, 24, [255, 200, 0, 255])));

      const res = importSkinPack({ inputPath: srcDir, outDir: join(dir, 'out') });
      expect(res.format).toBe('figma');
      expect(res.skin.tokens['--j-primary']).toBe('#DC2626');
      expect(res.skin.tokens['--j-secondary']).toBe('#18181B');
      expect(res.skin.tokens['--j-accent']).toBe('#0F766E');
      expect(res.skin.frames['rpg-panel']).toBeDefined();
      expect(readFileSync(res.skinCssPath, 'utf8')).toContain('--j-primary: #DC2626;');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('strips #FF00FF chroma key from AI/ComfyUI sheet and slices sprites cleanly under 150 KB', () => {
    const dir = mkdtempSync(join(tmpdir(), 'jk-chroma-'));
    try {
      const sheet = makeImage(120, 60, [255, 0, 255, 255]); // pure magenta bg
      paintRect(sheet, 10, 10, 32, 32, [34, 197, 94, 255]);
      paintRect(sheet, 68, 12, 36, 36, [56, 189, 248, 255]);
      const sheetPath = join(dir, 'raw.png');
      writeFileSync(sheetPath, encodePng(sheet));

      const res = importSkinPack({
        inputPath: sheetPath,
        outDir: join(dir, 'out'),
        format: 'chroma',
        chromaHex: '#FF00FF',
      });
      expect(res.assets).toHaveLength(2);
      expect(res.budgetPassed).toBe(true);
      for (const a of res.assets) {
        expect(a.bytes).toBeLessThan(MAX_ASSET_BYTES);
        const img = decodePng(readFileSync(join(dir, 'out', a.file.replace('./', ''))));
        for (let i = 0; i < img.data.length; i += 4) {
          const isMagenta =
            img.data[i] === 255 &&
            img.data[i + 1] === 0 &&
            img.data[i + 2] === 255 &&
            img.data[i + 3]! > 0;
          expect(isMagenta).toBe(false);
        }
      }
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('generates 8 parametric SVG frames (<2 KB), 4 valid reference skins, and pluggable art adapters', () => {
    for (const v of PARAMETRIC_FRAME_VARIANTS) {
      const f = createParametricFrame(v);
      expect(f.svg.length).toBeLessThan(2048);
      expect(f.dataUri.startsWith('data:image/svg+xml,')).toBe(true);
    }
    expect(createGlossyTileSvg('#10B981').svg).toContain('#10B981');
    expect(createMonochromeBevelOverlaySvg().svg).toContain('viewBox');
    expect(
      createBadgeSvg({ shape: 'shield', primary: '#8B1E24', accent: '#D4AF37', label: 'S' }).svg
    ).toContain('>S<');

    expect(REFERENCE_SKIN_PACKS).toHaveLength(4);
    for (const skin of REFERENCE_SKIN_PACKS) {
      expect(() => SkinPackSchema.parse(skin)).not.toThrow();
    }

    const compiled = compileArtPrompt({
      style: 'rpg',
      recipe: 'ui_frame_9slice',
      subject: 'Carved oak quest board',
    });
    expect(compiled.chromaHex).toBe('#FF00FF');
    expect(compiled.importCommand).toContain('juicekit skin import');

    expect(createArtProvider('manual').prepare(compiled).ready).toBe(true);
    expect(createArtProvider('comfyui').prepare(compiled).payload?.endpoint).toContain(
      '127.0.0.1:8188'
    );
    expect(createArtProvider('openai').prepare(compiled).ready).toBe(false);
    expect(createArtProvider('openai', { apiKey: 'sk-user' }).prepare(compiled).ready).toBe(true);
  });
});
