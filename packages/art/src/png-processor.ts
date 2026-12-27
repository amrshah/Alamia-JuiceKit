import { deflateSync, inflateSync } from 'node:zlib';

export interface RgbaImage {
  width: number;
  height: number;
  data: Uint8Array;
}

const PNG_SIG = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(buf: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]!) & 0xff]! ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function paeth(a: number, b: number, c: number): number {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  if (pb <= pc) return b;
  return c;
}

function writeChunk(type: string, payload: Uint8Array): Buffer {
  const out = Buffer.alloc(12 + payload.length);
  out.writeUInt32BE(payload.length, 0);
  out.write(type, 4, 4, 'ascii');
  out.set(payload, 8);
  out.writeUInt32BE(crc32(out.subarray(4, 8 + payload.length)), 8 + payload.length);
  return out;
}

export function decodePng(input: Uint8Array): RgbaImage {
  const buf = Buffer.from(input);
  for (let i = 0; i < 8; i++) {
    if (buf[i] !== PNG_SIG[i]) throw new Error('Invalid PNG signature.');
  }

  let width = 0;
  let height = 0;
  let bitDepth = 0;
  let colorType = 0;
  let palette: Buffer | null = null;
  let trns: Buffer | null = null;
  const idatParts: Buffer[] = [];

  let offset = 8;
  while (offset + 8 <= buf.length) {
    const len = buf.readUInt32BE(offset);
    const type = buf.toString('ascii', offset + 4, offset + 8);
    const data = buf.subarray(offset + 8, offset + 8 + len);
    offset += 12 + len;

    if (type === 'IHDR') {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      bitDepth = data[8]!;
      colorType = data[9]!;
      if (bitDepth !== 8 || ![0, 2, 3, 4, 6].includes(colorType)) {
        throw new Error(
          `Unsupported PNG format (bitDepth=${bitDepth}, colorType=${colorType}). Expected 8-bit PNG (grayscale, RGB, indexed, or RGBA).`
        );
      }
    } else if (type === 'PLTE') {
      palette = Buffer.from(data);
    } else if (type === 'tRNS') {
      trns = Buffer.from(data);
    } else if (type === 'IDAT') {
      idatParts.push(data);
    } else if (type === 'IEND') {
      break;
    }
  }

  const bpp = colorType === 6 ? 4 : colorType === 2 ? 3 : colorType === 4 ? 2 : 1;
  const stride = width * bpp;
  const raw = inflateSync(Buffer.concat(idatParts));
  const unfilt = new Uint8Array(height * stride);

  for (let y = 0; y < height; y++) {
    const f = raw[y * (stride + 1)]!;
    const srcStart = y * (stride + 1) + 1;
    const dstStart = y * stride;
    for (let x = 0; x < stride; x++) {
      const cur = raw[srcStart + x]!;
      const a = x >= bpp ? unfilt[dstStart + x - bpp]! : 0;
      const b = y > 0 ? unfilt[dstStart - stride + x]! : 0;
      const c = y > 0 && x >= bpp ? unfilt[dstStart - stride + x - bpp]! : 0;
      let val = cur;
      if (f === 1) val = (cur + a) & 0xff;
      else if (f === 2) val = (cur + b) & 0xff;
      else if (f === 3) val = (cur + Math.floor((a + b) / 2)) & 0xff;
      else if (f === 4) val = (cur + paeth(a, b, c)) & 0xff;
      unfilt[dstStart + x] = val;
    }
  }

  const out = new Uint8Array(width * height * 4);
  if (colorType === 6) {
    out.set(unfilt);
  } else if (colorType === 2) {
    for (let i = 0; i < width * height; i++) {
      out[i * 4] = unfilt[i * 3]!;
      out[i * 4 + 1] = unfilt[i * 3 + 1]!;
      out[i * 4 + 2] = unfilt[i * 3 + 2]!;
      out[i * 4 + 3] = 255;
    }
  } else if (colorType === 3) {
    if (!palette) throw new Error('Indexed PNG (colorType=3) is missing required PLTE chunk.');
    for (let i = 0; i < width * height; i++) {
      const idx = unfilt[i]!;
      out[i * 4] = palette[idx * 3] ?? 0;
      out[i * 4 + 1] = palette[idx * 3 + 1] ?? 0;
      out[i * 4 + 2] = palette[idx * 3 + 2] ?? 0;
      out[i * 4 + 3] = trns && idx < trns.length ? trns[idx]! : 255;
    }
  } else if (colorType === 4) {
    for (let i = 0; i < width * height; i++) {
      const v = unfilt[i * 2]!;
      out[i * 4] = v;
      out[i * 4 + 1] = v;
      out[i * 4 + 2] = v;
      out[i * 4 + 3] = unfilt[i * 2 + 1]!;
    }
  } else {
    // colorType === 0 grayscale
    for (let i = 0; i < width * height; i++) {
      const v = unfilt[i]!;
      out[i * 4] = v;
      out[i * 4 + 1] = v;
      out[i * 4 + 2] = v;
      out[i * 4 + 3] = 255;
    }
  }
  return { width, height, data: out };
}

export function encodePng(img: RgbaImage): Buffer {
  const { width, height, data } = img;
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4;
  const scanlines = Buffer.alloc(height * (stride + 1));
  for (let y = 0; y < height; y++) {
    scanlines[y * (stride + 1)] = 0;
    scanlines.set(data.subarray(y * stride, y * stride + stride), y * (stride + 1) + 1);
  }

  const compressed = deflateSync(scanlines);
  return Buffer.concat([
    Buffer.from(PNG_SIG),
    writeChunk('IHDR', ihdr),
    writeChunk('IDAT', compressed),
    writeChunk('IEND', new Uint8Array(0)),
  ]);
}

export function cropImage(img: RgbaImage, x: number, y: number, w: number, h: number): RgbaImage {
  const cx = Math.max(0, Math.min(img.width - 1, Math.floor(x)));
  const cy = Math.max(0, Math.min(img.height - 1, Math.floor(y)));
  const cw = Math.max(1, Math.min(img.width - cx, Math.floor(w)));
  const ch = Math.max(1, Math.min(img.height - cy, Math.floor(h)));
  const out = new Uint8Array(cw * ch * 4);
  for (let row = 0; row < ch; row++) {
    const srcStart = ((cy + row) * img.width + cx) * 4;
    out.set(img.data.subarray(srcStart, srcStart + cw * 4), row * cw * 4);
  }
  return { width: cw, height: ch, data: out };
}

function parseHexRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim();
  const norm =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  if (!/^[0-9a-fA-F]{6}$/.test(norm)) return [255, 0, 255];
  return [
    parseInt(norm.slice(0, 2), 16),
    parseInt(norm.slice(2, 4), 16),
    parseInt(norm.slice(4, 6), 16),
  ];
}

export function stripMatte(
  img: RgbaImage,
  opts: {
    mode?: 'auto-corner' | 'chroma' | 'keep-alpha';
    chromaHex?: string;
    tolerance?: number;
  } = {}
): RgbaImage {
  const mode = opts.mode ?? 'auto-corner';
  const out = new Uint8Array(img.data);
  if (mode === 'keep-alpha') return { width: img.width, height: img.height, data: out };

  const tol = Math.max(4, Math.min(140, opts.tolerance ?? 38));
  const tolSq = tol * tol * 3;
  const distSq = (r1: number, g1: number, b1: number, r2: number, g2: number, b2: number) =>
    (r1 - r2) ** 2 + (g1 - g2) ** 2 + (b1 - b2) ** 2;

  if (mode === 'chroma') {
    const [cr, cg, cb] = parseHexRgb(opts.chromaHex ?? '#FF00FF');
    for (let i = 0; i < out.length; i += 4) {
      if (out[i + 3] === 0) continue;
      if (distSq(out[i]!, out[i + 1]!, out[i + 2]!, cr, cg, cb) <= tolSq) {
        out[i + 3] = 0;
      }
    }
    return { width: img.width, height: img.height, data: out };
  }

  // auto-corner BFS flood fill
  const { width, height } = img;
  const visited = new Uint8Array(width * height);
  const queue: number[] = [];
  const corners = [
    [0, 0],
    [width - 1, 0],
    [0, height - 1],
    [width - 1, height - 1],
  ];
  const sampleIdx = 0;
  const br = out[sampleIdx]!;
  const bg = out[sampleIdx + 1]!;
  const bb = out[sampleIdx + 2]!;
  if (out[sampleIdx + 3] === 0) return { width, height, data: out };

  for (const [cx, cy] of corners) {
    const p = cy! * width + cx!;
    if (!visited[p]) {
      visited[p] = 1;
      queue.push(p);
    }
  }

  while (queue.length > 0) {
    const p = queue.shift()!;
    const i = p * 4;
    if (distSq(out[i]!, out[i + 1]!, out[i + 2]!, br, bg, bb) > tolSq) continue;
    out[i + 3] = 0;
    const x = p % width;
    const y = Math.floor(p / width);
    const neighbors = [
      [x - 1, y],
      [x + 1, y],
      [x, y - 1],
      [x, y + 1],
    ];
    for (const [nx, ny] of neighbors) {
      if (nx! < 0 || ny! < 0 || nx! >= width || ny! >= height) continue;
      const np = ny! * width + nx!;
      if (!visited[np]) {
        visited[np] = 1;
        queue.push(np);
      }
    }
  }

  return { width, height, data: out };
}

export interface SlicedRegion {
  x: number;
  y: number;
  width: number;
  height: number;
  image: RgbaImage;
}

export function sliceConnectedComponents(img: RgbaImage, minPixels = 8): SlicedRegion[] {
  const { width, height, data } = img;
  const visited = new Uint8Array(width * height);
  const regions: SlicedRegion[] = [];

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const start = y * width + x;
      if (visited[start] || data[start * 4 + 3]! <= 8) continue;

      let minX = x;
      let maxX = x;
      let minY = y;
      let maxY = y;
      let count = 0;
      const q = [start];
      visited[start] = 1;

      while (q.length > 0) {
        const p = q.shift()!;
        const px = p % width;
        const py = Math.floor(p / width);
        count += 1;
        if (px < minX) minX = px;
        if (px > maxX) maxX = px;
        if (py < minY) minY = py;
        if (py > maxY) maxY = py;

        const nexts = [
          [px - 1, py],
          [px + 1, py],
          [px, py - 1],
          [px, py + 1],
        ];
        for (const [nx, ny] of nexts) {
          if (nx! < 0 || ny! < 0 || nx! >= width || ny! >= height) continue;
          const np = ny! * width + nx!;
          if (!visited[np] && data[np * 4 + 3]! > 8) {
            visited[np] = 1;
            q.push(np);
          }
        }
      }

      if (count >= minPixels) {
        const rw = maxX - minX + 1;
        const rh = maxY - minY + 1;
        regions.push({
          x: minX,
          y: minY,
          width: rw,
          height: rh,
          image: cropImage(img, minX, minY, rw, rh),
        });
      }
    }
  }

  return regions.sort((a, b) => a.y - b.y || a.x - b.x);
}

export function sliceGrid(
  img: RgbaImage,
  cols: number,
  rows: number,
  marginRatio = 0
): Array<SlicedRegion & { row: number; col: number }> {
  const cellW = img.width / cols;
  const cellH = img.height / rows;
  const out: Array<SlicedRegion & { row: number; col: number }> = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const mx = cellW * marginRatio;
      const my = cellH * marginRatio;
      const x = Math.floor(c * cellW + mx);
      const y = Math.floor(r * cellH + my);
      const w = Math.max(1, Math.floor(cellW - mx * 2));
      const h = Math.max(1, Math.floor(cellH - my * 2));
      out.push({ row: r, col: c, x, y, width: w, height: h, image: cropImage(img, x, y, w, h) });
    }
  }
  return out;
}

export function detectNineSliceInsets(img: RgbaImage): {
  top: number;
  right: number;
  bottom: number;
  left: number;
  sliceCss: string;
} {
  const top = Math.max(4, Math.round(img.height * 0.22));
  const bottom = Math.max(4, Math.round(img.height * 0.22));
  const left = Math.max(4, Math.round(img.width * 0.22));
  const right = Math.max(4, Math.round(img.width * 0.22));
  return {
    top,
    right,
    bottom,
    left,
    sliceCss: `${top} ${right} ${bottom} ${left} fill`,
  };
}

export function buildQaCheckerboardHtml(
  items: Array<{ name: string; src: string; width?: number; height?: number; bytes: number }>
): string {
  const cards = items
    .map(
      (it) => `<div class="card">
        <div class="meta"><strong>${it.name}</strong><span>${it.width ?? '?'}×${it.height ?? '?'} · ${(it.bytes / 1024).toFixed(1)} KB</span></div>
        <div class="pair">
          <div class="bg dark"><img src="${it.src}" alt="${it.name}" /></div>
          <div class="bg light"><img src="${it.src}" alt="${it.name}" /></div>
        </div>
      </div>`
    )
    .join('\n');
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8" /><title>JuiceKit Art QA Checkerboard</title>
<style>
  body { font-family: system-ui, sans-serif; background: #0f172a; color: #f8fafc; padding: 1.5rem; }
  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 1rem; }
  .card { background: #1e293b; border: 1px solid #334155; border-radius: 10px; padding: 0.75rem; }
  .meta { display: flex; justify-content: space-between; font-size: 0.8rem; margin-bottom: 0.5rem; }
  .pair { display: grid; grid-template-columns: 1fr 1fr; gap: 0.5rem; }
  .bg { display: grid; place-items: center; padding: 0.75rem; border-radius: 6px; min-height: 96px; }
  .dark { background: repeating-conic-gradient(#1e293b 0% 25%, #0f172a 0% 50%) 50% / 16px 16px; }
  .light { background: repeating-conic-gradient(#e2e8f0 0% 25%, #ffffff 0% 50%) 50% / 16px 16px; }
  img { max-width: 100%; max-height: 96px; image-rendering: auto; }
</style></head><body><h1>JuiceKit Skin QA Sheet (${items.length} assets)</h1><div class="grid">${cards}</div></body></html>`;
}
