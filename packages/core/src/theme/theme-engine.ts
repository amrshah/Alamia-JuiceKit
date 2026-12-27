import type {
  AudioConfig,
  FontPackDefinition,
  JuiceExportConfig,
  SkinPack,
  ThemePalette,
  ThemePresetName,
  ThemeState,
} from '@alamiasoft/juicekit-schema';
import {
  autoForeground,
  contrastRatio,
  darkenHex,
  ensureReadableOn,
  hexToRgba,
  isValidHex,
  normalizeHex,
} from './color.js';
import {
  buildCanvasFont,
  getFontPack,
  getSystemFallbackStack,
  isCustomFontPack,
  listFontPacks,
  registerFontPack,
} from './fonts.js';
import { DEFAULT_THEME_STATE, THEME_PRESET_MAP } from './presets.js';

export type TextDirection = 'ltr' | 'rtl';
export type LocaleDict = Record<string, string>;

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function encodeBase64Url(input: string): string {
  if (typeof btoa === 'function') {
    const bytes = new TextEncoder().encode(input);
    let bin = '';
    for (const byte of bytes) bin += String.fromCharCode(byte);
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  return Buffer.from(input, 'utf8').toString('base64url');
}

function decodeBase64Url(input: string): string {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/');
  if (typeof atob === 'function') {
    const bin = atob(padded);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  }
  return Buffer.from(padded, 'base64').toString('utf8');
}

export class ThemeEngine {
  private state: ThemeState;
  private listeners = new Set<(palette: ThemePalette) => void>();
  private direction: TextDirection = 'ltr';
  private locale: LocaleDict = {};
  private domRoot: HTMLElement | null = null;

  constructor(initial?: ThemePresetName | Partial<ThemeState>) {
    if (typeof initial === 'string') {
      this.state = { ...DEFAULT_THEME_STATE };
      this.applyPresetValues(initial);
    } else {
      this.state = { ...DEFAULT_THEME_STATE };
      if (initial) this.mergePartial(initial);
    }
  }

  private applyPresetValues(name: ThemePresetName): void {
    const p = THEME_PRESET_MAP[name];
    this.state = {
      ...this.state,
      preset: p.id,
      surface: p.surface,
      material: p.material,
      primary: p.primary,
      secondary: p.secondary,
      accent: p.accent,
      radius: p.radius,
      depth: p.depth,
      border: p.border,
      opacity: p.opacity,
      glow: p.glow,
      font: p.font,
      caps: p.caps,
    };
  }

  private mergePartial(partial: Partial<ThemeState>): void {
    const next = { ...this.state, ...partial };
    if (partial.primary && isValidHex(partial.primary))
      next.primary = normalizeHex(partial.primary);
    if (partial.secondary && isValidHex(partial.secondary))
      next.secondary = normalizeHex(partial.secondary);
    if (partial.accent && isValidHex(partial.accent)) next.accent = normalizeHex(partial.accent);
    next.radius = clamp(next.radius, 0, 28);
    next.depth = clamp(next.depth, 0, 10);
    next.border = clamp(next.border, 0, 4);
    next.opacity = clamp(next.opacity, 0.4, 1);
    next.glow = clamp(next.glow, 0, 1);
    next.juice = clamp(next.juice, 0, 1.5);
    next.speed = clamp(next.speed, 0.5, 1.5);
    next.scale = clamp(next.scale, 0.85, 1.2);
    if (
      !partial.preset &&
      (partial.primary !== undefined ||
        partial.secondary !== undefined ||
        partial.accent !== undefined)
    ) {
      next.preset = 'custom';
    }
    this.state = next;
  }

  setPreset(name: ThemePresetName): ThemePalette {
    this.applyPresetValues(name);
    return this.notifyAndApply();
  }

  update(partial: Partial<ThemeState>): ThemePalette {
    this.mergePartial(partial);
    return this.notifyAndApply();
  }

  getState(): ThemeState {
    return { ...this.state };
  }

  getPalette(): ThemePalette {
    const s = this.state;
    const presetBg =
      s.preset !== 'custom' && s.preset in THEME_PRESET_MAP
        ? THEME_PRESET_MAP[s.preset].bg
        : s.surface === 'light'
          ? '#EEF2F8'
          : '#070A14';
    const fg = autoForeground(s.primary);
    const ratio = Number(contrastRatio(s.primary, fg).toFixed(2));
    return {
      preset: s.preset,
      surface: s.surface,
      material: s.material,
      primary: s.primary,
      secondary: s.secondary,
      accent: s.accent,
      bg: presetBg,
      panel:
        s.surface === 'light'
          ? `rgba(255,255,255,${s.opacity.toFixed(2)})`
          : `rgba(16,22,40,${s.opacity.toFixed(2)})`,
      text: s.surface === 'light' ? '#0F172A' : '#F4F7FF',
      particles: [s.primary, s.secondary, s.accent],
      contrastRatio: ratio,
      wcagPass: ratio >= 4.5,
    };
  }

  onChange(cb: (palette: ThemePalette) => void): () => void {
    this.listeners.add(cb);
    return () => {
      this.listeners.delete(cb);
    };
  }

  setDirection(dir: TextDirection): void {
    this.direction = dir;
    if (this.domRoot) this.domRoot.setAttribute('dir', dir);
  }

  getDirection(): TextDirection {
    return this.direction;
  }

  setLocale(dict: LocaleDict): void {
    this.locale = { ...dict };
  }

  t(key: string, fallback?: string): string {
    return this.locale[key] ?? fallback ?? key;
  }

  applyToDOM(root?: HTMLElement | null): void {
    if (typeof document === 'undefined') return;
    const target = root ?? this.domRoot ?? document.getElementById('juice-overlay');
    if (!target) return;
    this.domRoot = target;
    const s = this.state;
    const p = this.getPalette();
    const st = target.style;

    target.setAttribute('data-theme', s.preset);
    target.setAttribute('data-surface', s.surface);
    target.setAttribute('data-material', s.material);
    target.setAttribute('data-font', s.font);
    target.setAttribute('data-caps', String(s.caps));
    target.setAttribute('dir', this.direction);

    (['primary', 'secondary', 'accent'] as const).forEach((role) => {
      const hex = s[role];
      st.setProperty(`--j-${role}`, hex);
      st.setProperty(`--j-${role}-dark`, darkenHex(hex, 0.62));
      st.setProperty(`--j-${role}-glow`, hexToRgba(hex, 0.45));
      st.setProperty(`--j-${role}-fg`, autoForeground(hex));
    });

    const isLight = s.surface === 'light';
    const surfaceHex = isLight ? '#FFFFFF' : '#101628';
    const surface2Hex = isLight ? '#E2E8F0' : '#18223D';
    const mutedHex = isLight ? '#475569' : '#93A3C7';
    const borderCol = isLight ? 'rgba(15, 23, 42, 0.14)' : 'rgba(255, 255, 255, 0.14)';
    const shadowCol = isLight ? 'rgba(15, 23, 42, 0.18)' : 'rgba(0, 0, 0, 0.45)';

    st.setProperty('--j-surface', surfaceHex);
    st.setProperty('--j-surface-2', surface2Hex);
    st.setProperty('--j-text-muted', mutedHex);
    st.setProperty('--j-border-color', borderCol);
    st.setProperty('--j-shadow-color', shadowCol);
    st.setProperty('--j-primary-ink', ensureReadableOn(s.primary, surfaceHex, 4.5));
    st.setProperty('--j-secondary-ink', ensureReadableOn(s.secondary, surfaceHex, 4.5));
    st.setProperty('--j-accent-ink', ensureReadableOn(s.accent, surfaceHex, 4.5));

    st.setProperty('--j-bg', p.bg);
    st.setProperty('--j-text', p.text);
    st.setProperty('--j-radius', `${s.radius}px`);
    st.setProperty('--j-depth', `${s.depth}px`);
    st.setProperty('--j-border', `${s.border}px`);
    st.setProperty('--j-opacity', s.opacity.toFixed(2));
    st.setProperty('--j-glow', s.glow.toFixed(2));
    st.setProperty('--j-juice', s.juice.toFixed(2));
    st.setProperty('--j-speed', s.speed.toFixed(2));
    st.setProperty('--j-scale', s.scale.toFixed(2));
    const fontPack = getFontPack(s.font);
    const usePackStacks = s.fontMode === 'google' || isCustomFontPack(s.font);
    st.setProperty(
      '--j-font-display',
      usePackStacks ? fontPack.display : getSystemFallbackStack(fontPack, 'display')
    );
    st.setProperty(
      '--j-font-body',
      usePackStacks ? fontPack.body : getSystemFallbackStack(fontPack, 'body')
    );
    st.setProperty(
      '--j-font-mono',
      usePackStacks ? fontPack.mono : getSystemFallbackStack(fontPack, 'mono')
    );
    st.setProperty('--j-label-transform', s.caps ? 'uppercase' : 'none');

    if (usePackStacks && fontPack.googleCss) {
      this.ensureGoogleFont(fontPack);
    }
  }

  registerFontPack(pack: FontPackDefinition): void {
    registerFontPack(pack);
  }

  getFontPack(id?: string): FontPackDefinition {
    return getFontPack(id ?? this.state.font);
  }

  listFontPacks(): FontPackDefinition[] {
    return listFontPacks();
  }

  canvasFont(role: 'display' | 'body' | 'mono', px: number, weight: number | string = 700): string {
    return buildCanvasFont(getFontPack(this.state.font), role, px, weight);
  }

  applySkinPack(skin: SkinPack, root?: HTMLElement | null): void {
    if (skin.fontPack) {
      this.state = { ...this.state, font: skin.fontPack };
    }
    this.notifyAndApply();
    if (typeof document === 'undefined') return;
    const target = root ?? this.domRoot ?? document.getElementById('juice-overlay');
    if (!target) return;
    target.setAttribute('data-skin', skin.id);
    if (skin.tokens) {
      for (const [k, v] of Object.entries(skin.tokens)) {
        const key = k.startsWith('--') ? k : `--${k}`;
        target.style.setProperty(key, v);
      }
    }
  }

  private ensureGoogleFont(pack: FontPackDefinition): void {
    if (typeof document === 'undefined' || !pack.googleCss) return;
    const id = `jui-font-${pack.id}`;
    if (document.getElementById(id)) return;
    const link = document.createElement('link');
    link.id = id;
    link.rel = 'stylesheet';
    link.href = pack.googleCss;
    document.head.appendChild(link);
  }

  private notifyAndApply(): ThemePalette {
    this.applyToDOM();
    const palette = this.getPalette();
    for (const cb of this.listeners) cb(palette);
    return palette;
  }

  exportCSS(): string {
    const s = this.state;
    const p = this.getPalette();
    const isLight = s.surface === 'light';
    const surfaceHex = isLight ? '#FFFFFF' : '#101628';
    const surface2Hex = isLight ? '#E2E8F0' : '#18223D';
    const mutedHex = isLight ? '#475569' : '#93A3C7';
    return `:root {
  --j-primary: ${s.primary};
  --j-primary-dark: ${darkenHex(s.primary)};
  --j-primary-fg: ${autoForeground(s.primary)};
  --j-primary-ink: ${ensureReadableOn(s.primary, surfaceHex, 4.5)};
  --j-secondary: ${s.secondary};
  --j-secondary-dark: ${darkenHex(s.secondary)};
  --j-secondary-fg: ${autoForeground(s.secondary)};
  --j-secondary-ink: ${ensureReadableOn(s.secondary, surfaceHex, 4.5)};
  --j-accent: ${s.accent};
  --j-accent-dark: ${darkenHex(s.accent)};
  --j-accent-fg: ${autoForeground(s.accent)};
  --j-accent-ink: ${ensureReadableOn(s.accent, surfaceHex, 4.5)};
  --j-bg: ${p.bg};
  --j-surface: ${surfaceHex};
  --j-surface-2: ${surface2Hex};
  --j-text: ${p.text};
  --j-text-muted: ${mutedHex};
  --j-radius: ${s.radius}px;
  --j-depth: ${s.depth}px;
  --j-border: ${s.border}px;
  --j-opacity: ${s.opacity.toFixed(2)};
  --j-glow: ${s.glow.toFixed(2)};
  --j-juice: ${s.juice.toFixed(2)};
  --j-speed: ${s.speed.toFixed(2)};
  --j-scale: ${s.scale.toFixed(2)};
  --j-font-display: ${s.fontMode === 'google' || isCustomFontPack(s.font) ? getFontPack(s.font).display : getSystemFallbackStack(getFontPack(s.font), 'display')};
  --j-font-body: ${s.fontMode === 'google' || isCustomFontPack(s.font) ? getFontPack(s.font).body : getSystemFallbackStack(getFontPack(s.font), 'body')};
  --j-font-mono: ${s.fontMode === 'google' || isCustomFontPack(s.font) ? getFontPack(s.font).mono : getSystemFallbackStack(getFontPack(s.font), 'mono')};
}`;
  }

  exportJSON(audio?: AudioConfig): string {
    const config: JuiceExportConfig = {
      version: 1,
      theme: this.getState(),
      audio: audio ?? {
        pack: 'arcade',
        pitchOffset: 0,
        masterVolume: 0.8,
        sfxVolume: 0.9,
        musicVolume: 0.5,
        muted: false,
      },
    };
    return JSON.stringify(config, null, 2);
  }

  encodeHash(): string {
    return `#jui=${encodeBase64Url(JSON.stringify(this.state))}`;
  }

  loadFromHash(hash?: string): boolean {
    const raw = hash ?? (typeof window !== 'undefined' ? window.location.hash : '');
    const m = /jui=([A-Za-z0-9\-_]+)/.exec(raw);
    if (!m || !m[1]) return false;
    try {
      const parsed = JSON.parse(decodeBase64Url(m[1])) as Partial<ThemeState>;
      if (!parsed || typeof parsed !== 'object') return false;
      this.mergePartial(parsed);
      this.notifyAndApply();
      return true;
    } catch {
      return false;
    }
  }
}
