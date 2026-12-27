import type { ThemeState } from '@alamiasoft/juicekit-schema';

export interface SafeAreaInsets {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface MountOverlayOptions {
  id?: string;
  parent?: HTMLElement;
}

export function mountOverlay(opts?: MountOverlayOptions): HTMLElement | null {
  if (typeof document === 'undefined') return null;
  const id = opts?.id ?? 'juice-overlay';
  const existing = document.getElementById(id);
  if (existing) return existing;
  const el = document.createElement('div');
  el.id = id;
  el.setAttribute('data-input-mode', 'pointer');
  (opts?.parent ?? document.body).appendChild(el);
  return el;
}

export function readSafeArea(target?: HTMLElement | null): SafeAreaInsets {
  if (typeof window === 'undefined' || typeof getComputedStyle !== 'function') {
    return { top: 0, right: 0, bottom: 0, left: 0 };
  }
  const el = target ?? document.getElementById('juice-overlay') ?? document.documentElement;
  const cs = getComputedStyle(el);
  const parse = (prop: string): number => Number.parseFloat(cs.getPropertyValue(prop)) || 0;
  return {
    top: parse('--j-safe-top'),
    right: parse('--j-safe-right'),
    bottom: parse('--j-safe-bottom'),
    left: parse('--j-safe-left'),
  };
}

export function isReducedMotion(theme?: Partial<ThemeState>): boolean {
  if (theme?.juice === 0) return true;
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }
  return false;
}

export function injectBaseStyles(cssText: string, styleId = 'juicekit-base-styles'): void {
  if (typeof document === 'undefined' || !cssText) return;
  if (document.getElementById(styleId)) return;
  const style = document.createElement('style');
  style.id = styleId;
  style.textContent = cssText;
  document.head.appendChild(style);
}
