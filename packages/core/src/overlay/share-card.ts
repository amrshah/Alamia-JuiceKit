import type { ThemePalette } from '@alamiasoft/juicekit-schema';

export interface ShareCardMeta {
  title: string;
  score: number;
  stars?: number;
  subtitle?: string;
  palette?: Pick<ThemePalette, 'bg' | 'primary' | 'accent' | 'text'>;
}

export interface ShareCardResult {
  width: number;
  height: number;
  toDataURL(type?: string, quality?: number): string;
  toBlob(type?: string, quality?: number): Promise<Blob | null>;
}

export function captureShareCard(
  sourceCanvas: HTMLCanvasElement,
  meta: ShareCardMeta
): ShareCardResult {
  const width = Math.max(1, sourceCanvas.width || 640);
  const srcH = Math.max(1, sourceCanvas.height || 360);
  const bannerH = Math.max(76, Math.round(srcH * 0.22));
  const height = srcH + bannerH;

  const out = document.createElement('canvas');
  out.width = width;
  out.height = height;
  const ctx = out.getContext('2d');

  if (ctx) {
    const bg = meta.palette?.bg ?? '#070A14';
    const primary = meta.palette?.primary ?? '#00F0FF';
    const accent = meta.palette?.accent ?? '#A8FF00';
    const text = meta.palette?.text ?? '#F4F7FF';

    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(sourceCanvas, 0, 0, width, srcH);

    ctx.fillStyle = primary;
    ctx.fillRect(0, srcH, width, 4);

    const pad = Math.round(width * 0.04);
    ctx.fillStyle = text;
    ctx.font = `700 ${Math.max(18, Math.round(bannerH * 0.34))}px system-ui, sans-serif`;
    ctx.fillText(meta.title, pad, srcH + Math.round(bannerH * 0.46));

    ctx.fillStyle = accent;
    ctx.font = `800 ${Math.max(16, Math.round(bannerH * 0.28))}px system-ui, sans-serif`;
    const starsCount = Math.max(0, Math.min(3, meta.stars ?? 0));
    const starsText =
      starsCount > 0 ? `${'★'.repeat(starsCount)}${'☆'.repeat(3 - starsCount)}  ` : '';
    ctx.fillText(
      `${starsText}SCORE ${meta.score.toLocaleString()}`,
      pad,
      srcH + Math.round(bannerH * 0.8)
    );

    if (meta.subtitle) {
      ctx.fillStyle = primary;
      ctx.font = `600 ${Math.max(12, Math.round(bannerH * 0.2))}px system-ui, sans-serif`;
      const m = ctx.measureText(meta.subtitle);
      ctx.fillText(
        meta.subtitle,
        Math.max(pad, width - m.width - pad),
        srcH + Math.round(bannerH * 0.6)
      );
    }
  }

  return {
    width,
    height,
    toDataURL: (type = 'image/png', quality?: number) => out.toDataURL(type, quality),
    toBlob: (type = 'image/png', quality?: number) =>
      new Promise<Blob | null>((resolve) => {
        if (typeof out.toBlob === 'function') out.toBlob(resolve, type, quality);
        else resolve(null);
      }),
  };
}
