import type { NineSliceConfig } from '@alamiasoft/juicekit-schema';

export interface SkinOptions {
  unstyled?: boolean;
  slots?: Record<string, string>;
  classNames?: Record<string, string>;
}

export function resolveSlotClass(slot: string, defaultClass: string, opts?: SkinOptions): string {
  const parts: string[] = [];
  if (!opts?.unstyled && defaultClass) parts.push(defaultClass);
  const custom = opts?.slots?.[slot] ?? opts?.classNames?.[slot];
  if (custom) parts.push(custom);
  return parts.join(' ').trim();
}

export function applySlot(
  el: HTMLElement,
  slot: string,
  defaultClass: string,
  opts?: SkinOptions
): HTMLElement {
  el.setAttribute('data-slot', slot);
  const cls = resolveSlotClass(slot, defaultClass, opts);
  if (cls) el.className = cls;
  else el.removeAttribute('class');
  return el;
}

export function applyNineSlice(
  el: HTMLElement,
  cfg: NineSliceConfig,
  unstyled = false
): HTMLElement {
  const srcVal = /^url\(/i.test(cfg.src) ? cfg.src : `url("${cfg.src}")`;
  const sliceVal = typeof cfg.slice === 'number' ? String(cfg.slice) : cfg.slice;
  const widthVal = typeof cfg.width === 'number' ? `${cfg.width}px` : cfg.width;
  const outsetVal =
    cfg.outset === undefined
      ? '0px'
      : typeof cfg.outset === 'number'
        ? `${cfg.outset}px`
        : cfg.outset;
  const repeatVal = cfg.repeat ?? 'stretch';

  if (unstyled) {
    el.style.borderStyle = 'solid';
    el.style.borderColor = 'transparent';
    el.style.borderWidth = widthVal;
    el.style.borderImageSource = srcVal;
    el.style.borderImageSlice = sliceVal;
    el.style.borderImageWidth = widthVal;
    el.style.borderImageOutset = outsetVal;
    el.style.borderImageRepeat = repeatVal;
  } else {
    el.classList.add('jui-frame-9slice');
    el.style.setProperty('--j-9s-src', srcVal);
    el.style.setProperty('--j-9s-slice', sliceVal);
    el.style.setProperty('--j-9s-width', widthVal);
    el.style.setProperty('--j-9s-outset', outsetVal);
    el.style.setProperty('--j-9s-repeat', repeatVal);
  }
  return el;
}

export function createSlotHelper(
  opts?: SkinOptions
): (slot: string, defaultClass?: string) => { className: string; dataSlot: string } {
  return (slot: string, defaultClass = '') => ({
    className: resolveSlotClass(slot, defaultClass, opts),
    dataSlot: slot,
  });
}
