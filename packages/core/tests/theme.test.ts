import { describe, expect, it, vi } from 'vitest';
import { THEME_PRESETS } from '@alamiasoft/juicekit-schema';
import {
  THEME_PRESET_MAP,
  ThemeEngine,
  autoForeground,
  contrastRatio,
  darkenHex,
  ensureReadableOn,
  hexToRgb,
  hsvToRgb,
  isValidHex,
  normalizeHex,
  rgbToHex,
  rgbToHsv,
} from '../src/index.js';

describe('Color math & WCAG contrast', () => {
  it('validates, normalizes, and round-trips hex/RGB/HSV', () => {
    expect(isValidHex('#0ff')).toBe(true);
    expect(isValidHex('#00F0FF')).toBe(true);
    expect(isValidHex('cyan')).toBe(false);
    expect(normalizeHex('#0fa')).toBe('#00FFAA');
    expect(hexToRgb('#FF0080')).toEqual({ r: 255, g: 0, b: 128 });
    expect(rgbToHex(300, -5, 16)).toBe('#FF0010');

    const hsv = rgbToHsv(0, 240, 255);
    const rgb = hsvToRgb(hsv.h, hsv.s, hsv.v);
    expect(Math.round(rgb.r)).toBe(0);
    expect(Math.round(rgb.g)).toBe(240);
    expect(Math.round(rgb.b)).toBe(255);
  });

  it('computes contrast ratio, darkenHex, and autoForeground', () => {
    expect(contrastRatio('#FFFFFF', '#000000')).toBeCloseTo(21, 0);
    expect(autoForeground('#00F0FF')).toBe('#061018');
    expect(autoForeground('#111827')).toBe('#FFFFFF');
    expect(darkenHex('#FFFFFF', 0.5)).toBe('#808080');
  });
});

describe('ThemeEngine', () => {
  it('supports all 8 canonical presets with strict WCAG AA contrast on surfaces and buttons', () => {
    const engine = new ThemeEngine();
    for (const preset of THEME_PRESETS) {
      const def = THEME_PRESET_MAP[preset];
      const palette = engine.setPreset(preset);
      const surf = def.surface === 'light' ? '#FFFFFF' : '#101628';
      const muted = def.surface === 'light' ? '#475569' : '#93A3C7';

      expect(palette.preset).toBe(preset);
      expect(palette.particles).toHaveLength(3);
      expect(palette.wcagPass).toBe(true);
      expect(contrastRatio(def.primary, autoForeground(def.primary))).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(def.secondary, autoForeground(def.secondary))).toBeGreaterThanOrEqual(
        4.5
      );
      expect(contrastRatio(def.accent, autoForeground(def.accent))).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(ensureReadableOn(def.primary, surf), surf)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(ensureReadableOn(def.secondary, surf), surf)).toBeGreaterThanOrEqual(
        4.5
      );
      expect(contrastRatio(ensureReadableOn(def.accent, surf), surf)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(palette.text, surf)).toBeGreaterThanOrEqual(7);
      expect(contrastRatio(muted, surf)).toBeGreaterThanOrEqual(4.5);
    }

    // Extreme low-contrast input auto-adjusts to pass WCAG AA
    expect(contrastRatio(ensureReadableOn('#FBBF24', '#FFFFFF'), '#FFFFFF')).toBeGreaterThanOrEqual(
      4.5
    );
    expect(contrastRatio(ensureReadableOn('#1E293B', '#070A14'), '#070A14')).toBeGreaterThanOrEqual(
      4.5
    );
  });

  it('switches to custom, notifies listeners, and clamps values', () => {
    const engine = new ThemeEngine('cyber');
    const listener = vi.fn();
    const unsub = engine.onChange(listener);

    const palette = engine.update({ primary: '#abc', radius: 99, juice: 5 });
    expect(palette.preset).toBe('custom');
    expect(palette.primary).toBe('#AABBCC');
    expect(engine.getState().radius).toBe(28);
    expect(engine.getState().juice).toBe(1.5);
    expect(listener).toHaveBeenCalledTimes(1);

    unsub();
    engine.setPreset('clay');
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('exports CSS/JSON, round-trips URL hash, and supports RTL & locale', () => {
    const engine = new ThemeEngine('nordic');
    engine.update({ primary: '#ff5500', caps: false, fontMode: 'system' });

    const css = engine.exportCSS();
    expect(css).toContain('--j-primary: #FF5500;');
    expect(css).toContain('--j-radius:');

    const json = JSON.parse(engine.exportJSON()) as { version: number; theme: { primary: string } };
    expect(json.version).toBe(1);
    expect(json.theme.primary).toBe('#FF5500');

    const hash = engine.encodeHash();
    const restored = new ThemeEngine('cyber');
    expect(restored.loadFromHash(hash)).toBe(true);
    expect(restored.getState().primary).toBe('#FF5500');
    expect(restored.loadFromHash('#jui=%%%invalid')).toBe(false);

    restored.setDirection('rtl');
    expect(restored.getDirection()).toBe('rtl');
    restored.setLocale({ play: 'شروع' });
    expect(restored.t('play', 'Play')).toBe('شروع');
    expect(restored.t('missing', 'Fallback')).toBe('Fallback');
  });
});
