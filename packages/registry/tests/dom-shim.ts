export interface CanvasOp {
  op: string;
  args: unknown[];
}

export interface FakeElement {
  tagName: string;
  type?: string;
  min?: string;
  max?: string;
  step?: string;
  value?: string;
  disabled?: boolean;
  width: number;
  height: number;
  textContent: string;
  style: Record<string, string>;
  attrs: Map<string, string>;
  classes: Set<string>;
  children: FakeElement[];
  listeners: Map<string, Array<(e: unknown) => void>>;
  className: string;
  innerHTML: string;
  rect: { left: number; top: number; right: number; bottom: number; width: number; height: number };
  canvasOps: CanvasOp[];
  classList: {
    add(...names: string[]): void;
    remove(...names: string[]): void;
    toggle(name: string, force?: boolean): boolean;
    contains(name: string): boolean;
  };
  setAttribute(k: string, v: string): void;
  getAttribute(k: string): string | null;
  removeAttribute(k: string): void;
  hasAttribute(k: string): boolean;
  appendChild(child: FakeElement): FakeElement;
  remove(): void;
  setPointerCapture(): void;
  addEventListener(type: string, fn: (e: unknown) => void): void;
  dispatch(type: string, evt?: Record<string, unknown>): void;
  getBoundingClientRect(): {
    left: number;
    top: number;
    right: number;
    bottom: number;
    width: number;
    height: number;
  };
  getContext(type: string): Record<string, unknown> | null;
  closest(): null;
  querySelector(selector: string): FakeElement | null;
  querySelectorAll(selector: string): FakeElement[];
}

function matchesSelector(el: FakeElement, selector: string): boolean {
  const attrMatch = /^\[([a-z0-9-]+)(?:="([^"]*)")?\]$/i.exec(selector);
  if (attrMatch) {
    const [, name, val] = attrMatch;
    if (!name) return false;
    if (val === undefined) return el.hasAttribute(name);
    return el.getAttribute(name) === val;
  }
  if (selector.startsWith('.')) return el.classes.has(selector.slice(1));
  return el.tagName.toLowerCase() === selector.toLowerCase();
}

export function collectAll(root: FakeElement): FakeElement[] {
  const out: FakeElement[] = [root];
  for (const ch of root.children) out.push(...collectAll(ch));
  return out;
}

export function createFakeElement(tag: string): FakeElement {
  const attrs = new Map<string, string>();
  const classes = new Set<string>();
  const children: FakeElement[] = [];
  const listeners = new Map<string, Array<(e: unknown) => void>>();
  const canvasOps: CanvasOp[] = [];
  let text = '';
  let parent: FakeElement | null = null;
  let ctx: Record<string, unknown> | null = null;

  const el: FakeElement = {
    tagName: tag.toUpperCase(),
    width: 300,
    height: 150,
    style: {},
    attrs,
    classes,
    children,
    listeners,
    canvasOps,
    rect: { left: 0, top: 0, right: 300, bottom: 150, width: 300, height: 150 },
    get textContent() {
      return text;
    },
    set textContent(v: string) {
      text = String(v);
    },
    get className() {
      return [...classes].join(' ');
    },
    set className(v: string) {
      classes.clear();
      for (const t of String(v).split(/\s+/).filter(Boolean)) classes.add(t);
    },
    get innerHTML() {
      return text;
    },
    set innerHTML(v: string) {
      if (v === '') {
        children.length = 0;
        text = '';
      } else {
        text = String(v);
      }
    },
    classList: {
      add: (...names) => names.forEach((n) => n && classes.add(n)),
      remove: (...names) => names.forEach((n) => classes.delete(n)),
      toggle: (name, force) => {
        const next = force === undefined ? !classes.has(name) : force;
        if (next) classes.add(name);
        else classes.delete(name);
        return next;
      },
      contains: (name) => classes.has(name),
    },
    setAttribute(k, v) {
      const sv = String(v);
      attrs.set(k, sv);
      if (k === 'class') {
        classes.clear();
        for (const t of sv.split(/\s+/).filter(Boolean)) classes.add(t);
      }
    },
    getAttribute: (k) => attrs.get(k) ?? null,
    removeAttribute(k) {
      if (k === 'class') classes.clear();
      attrs.delete(k);
    },
    hasAttribute: (k) => attrs.has(k),
    appendChild(child) {
      children.push(child);
      if ('_setParent' in child && typeof child._setParent === 'function') {
        (child as FakeElement & { _setParent: (p: FakeElement | null) => void })._setParent(el);
      }
      return child;
    },
    remove() {
      if (parent) {
        const idx = parent.children.indexOf(el);
        if (idx !== -1) parent.children.splice(idx, 1);
        parent = null;
      }
    },
    setPointerCapture() {},
    addEventListener(type, fn) {
      const arr = listeners.get(type) ?? [];
      arr.push(fn);
      listeners.set(type, arr);
    },
    dispatch(type, evt = {}) {
      const arr = listeners.get(type) ?? [];
      for (const fn of arr) fn({ target: el, currentTarget: el, pointerId: 1, ...evt });
    },
    getBoundingClientRect() {
      return el.rect;
    },
    getContext(type) {
      if (type !== '2d' || el.tagName !== 'CANVAS') return null;
      if (!ctx) {
        const record =
          (op: string) =>
          (...args: unknown[]) => {
            canvasOps.push({ op, args });
          };
        ctx = {
          fillStyle: '',
          strokeStyle: '',
          lineWidth: 1,
          globalAlpha: 1,
          font: '',
          textAlign: '',
          textBaseline: '',
          clearRect: record('clearRect'),
          fillRect: record('fillRect'),
          beginPath: record('beginPath'),
          closePath: record('closePath'),
          moveTo: record('moveTo'),
          lineTo: record('lineTo'),
          arc: record('arc'),
          fill: record('fill'),
          stroke: record('stroke'),
          fillText: record('fillText'),
          save: record('save'),
          restore: record('restore'),
          translate: record('translate'),
          rotate: record('rotate'),
          clip: record('clip'),
          setTransform: record('setTransform'),
        };
      }
      return ctx;
    },
    closest: () => null,
    querySelector(selector) {
      for (const ch of collectAll(el).slice(1)) {
        if (matchesSelector(ch, selector)) return ch;
      }
      return null;
    },
    querySelectorAll(selector) {
      return collectAll(el)
        .slice(1)
        .filter((ch) => matchesSelector(ch, selector));
    },
  };
  (el as FakeElement & { _setParent: (p: FakeElement | null) => void })._setParent = (p) => {
    parent = p;
  };
  return el;
}

export function installDomShim() {
  const body = createFakeElement('body');
  const documentElement = createFakeElement('html');
  const origDoc = (globalThis as { document?: unknown }).document;
  const origGcs = (globalThis as { getComputedStyle?: unknown }).getComputedStyle;
  const origWin = (globalThis as { window?: unknown }).window;

  const doc = {
    body,
    documentElement,
    activeElement: body,
    createElement: (tag: string) => createFakeElement(tag),
    createElementNS: (_ns: string, tag: string) => createFakeElement(tag),
  };

  (globalThis as { document?: unknown }).document = doc;
  (globalThis as { getComputedStyle?: unknown }).getComputedStyle = () => ({
    getPropertyValue: () => '',
  });
  (globalThis as { window?: unknown }).window = {
    devicePixelRatio: 1,
    addEventListener: () => {},
    removeEventListener: () => {},
  };

  return {
    body,
    doc,
    restore() {
      (globalThis as { document?: unknown }).document = origDoc;
      (globalThis as { getComputedStyle?: unknown }).getComputedStyle = origGcs;
      (globalThis as { window?: unknown }).window = origWin;
    },
  };
}

export function findLeakedJuiClasses(root: FakeElement): string[] {
  return collectAll(root).flatMap((el) => [...el.classes].filter((c) => c.startsWith('jui-')));
}
