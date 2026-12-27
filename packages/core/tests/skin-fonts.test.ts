import { describe, expect, it } from 'vitest';
import { FONT_PACK_IDS, SkinPackSchema, ThemeStateSchema } from '@alamiasoft/juicekit-schema';
import {
  FONT_PACKS,
  ThemeEngine,
  applyNineSlice,
  applySlot,
  buildCanvasFont,
  listFontPacks,
  registerFontPack,
  resolveSlotClass,
  waitForFonts,
} from '../src/index.js';

function makeMockElement() {
  const attrs = new Map<string, string>();
  const classes = new Set<string>();
  const styleProps = new Map<string, string>();
  const el = {
    get className() {
      return [...classes].join(' ');
    },
    set className(v: string) {
      classes.clear();
      for (const t of v.split(/\s+/).filter(Boolean)) classes.add(t);
    },
    classList: {
      add: (...names: string[]) => names.forEach((n) => classes.add(n)),
      contains: (name: string) => classes.has(name),
    },
    style: {
      borderStyle: '',
      borderColor: '',
      borderWidth: '',
      borderImageSource: '',
      borderImageSlice: '',
      borderImageWidth: '',
      borderImageOutset: '',
      borderImageRepeat: '',
      setProperty: (k: string, v: string) => styleProps.set(k, v),
      getPropertyValue: (k: string) => styleProps.get(k) ?? '',
    },
    setAttribute: (k: string, v: string) => attrs.set(k, v),
    getAttribute: (k: string) => attrs.get(k) ?? null,
    removeAttribute: (k: string) => {
      if (k === 'class') classes.clear();
      attrs.delete(k);
    },
  };
  return el as unknown as HTMLElement & { style: { getPropertyValue: (k: string) => string } };
}

describe('Headless Skinning & 16 Genre Font Packs', () => {
  it('ships all 16 curated OFL font packs with RTL flags on arabic/urdu', () => {
    expect(FONT_PACK_IDS).toHaveLength(16);
    for (const id of FONT_PACK_IDS) {
      const pack = FONT_PACKS[id];
      expect(pack.id).toBe(id);
      expect(pack.display.length).toBeGreaterThan(2);
      expect(pack.body.length).toBeGreaterThan(2);
      expect(pack.mono.length).toBeGreaterThan(2);
    }
    expect(FONT_PACKS['arabic-rtl'].rtl).toBe(true);
    expect(FONT_PACKS['urdu-rtl'].rtl).toBe(true);
    expect(listFontPacks().length).toBeGreaterThanOrEqual(16);
  });

  it('registers custom studio font packs and validates extended ThemeState font IDs', () => {
    const engine = new ThemeEngine();
    registerFontPack({
      id: 'studio-brand',
      name: 'Studio Display',
      genre: 'Custom',
      display: "'MyStudioFont', sans-serif",
      body: "'MyStudioBody', sans-serif",
      mono: "'MyStudioMono', monospace",
    });
    engine.update({ font: 'studio-brand', fontMode: 'system' });
    const parsed = ThemeStateSchema.parse(engine.getState());
    expect(parsed.font).toBe('studio-brand');
    expect(engine.canvasFont('display', 24, 800)).toContain('MyStudioFont');
    expect(engine.exportCSS()).toContain('--j-font-mono:');
  });

  it('emits zero .jui-* classes when unstyled=true while keeping data-slot and custom classes', () => {
    expect(resolveSlotClass('root', 'jui-btn jui-touch', { unstyled: true })).toBe('');
    expect(
      resolveSlotClass('root', 'jui-btn jui-touch', {
        unstyled: true,
        slots: { root: 'my-wax-seal' },
      })
    ).toBe('my-wax-seal');

    const el = makeMockElement();
    applySlot(el, 'claim-btn', 'jui-btn jui-claim-btn', {
      unstyled: true,
      classNames: { 'claim-btn': 'rpg-claim' },
    });
    expect(el.getAttribute('data-slot')).toBe('claim-btn');
    expect(el.className).toBe('rpg-claim');
    expect(el.className).not.toContain('jui-');
  });

  it('applies 9-slice CSS utility tokens or inline border-image when unstyled', () => {
    const skin = SkinPackSchema.parse({
      version: 1,
      id: 'parchment-rpg',
      name: 'Parchment RPG',
      unstyled: true,
      fontPack: 'fantasy-rpg',
      frames: {
        panel: { src: '/art/frame.webp', slice: '24 fill', width: '16px', repeat: 'stretch' },
      },
    });

    const styledEl = makeMockElement();
    applyNineSlice(styledEl, skin.frames.panel, false);
    expect(styledEl.classList.contains('jui-frame-9slice')).toBe(true);
    expect(styledEl.style.getPropertyValue('--j-9s-slice')).toBe('24 fill');

    const unstyledEl = makeMockElement();
    applyNineSlice(unstyledEl, skin.frames.panel, true);
    expect(unstyledEl.classList.contains('jui-frame-9slice')).toBe(false);
    expect(unstyledEl.style.borderImageSource).toContain('/art/frame.webp');
    expect(unstyledEl.style.borderImageSlice).toBe('24 fill');
  });

  it('resolves waitForFonts safely in headless Node', async () => {
    expect(await waitForFonts(50)).toBe(true);
    expect(buildCanvasFont(FONT_PACKS.pixel, 'mono', 16)).toContain('16px');
  });
});
