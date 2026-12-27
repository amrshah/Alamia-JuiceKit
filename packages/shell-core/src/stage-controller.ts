export type StageFitMode = 'letterbox' | 'fit' | 'cover';

export interface StageMetrics {
  logicalWidth: number;
  logicalHeight: number;
  cssWidth: number;
  cssHeight: number;
  renderWidth: number;
  renderHeight: number;
  dpr: number;
  scale: number;
  offsetX: number;
  offsetY: number;
}

export interface StageControllerOptions {
  canvas?: HTMLCanvasElement | null;
  container?: HTMLElement | null;
  width?: number;
  height?: number;
  maxDpr?: number;
  maxDt?: number;
  fitMode?: StageFitMode;
  onUpdate?: (dt: number, elapsed: number) => void;
  onResize?: (metrics: StageMetrics) => void;
}

export class ObjectPool<T> {
  private readonly items: T[] = [];
  private readonly factory: () => T;
  private readonly reset?: (item: T) => void;

  constructor(factory: () => T, reset?: (item: T) => void, initialSize = 0) {
    this.factory = factory;
    this.reset = reset;
    for (let i = 0; i < initialSize; i += 1) {
      this.items.push(this.factory());
    }
  }

  acquire(): T {
    return this.items.pop() ?? this.factory();
  }

  release(item: T): void {
    this.reset?.(item);
    this.items.push(item);
  }

  size(): number {
    return this.items.length;
  }

  clear(): void {
    this.items.length = 0;
  }
}

export class StageController {
  private readonly canvas: HTMLCanvasElement | null;
  private readonly container: HTMLElement | null;
  private readonly logicalWidth: number;
  private readonly logicalHeight: number;
  private readonly maxDpr: number;
  private readonly maxDt: number;
  private readonly fitMode: StageFitMode;
  private readonly onUpdate?: (dt: number, elapsed: number) => void;
  private readonly onResize?: (metrics: StageMetrics) => void;

  private paused = false;
  private hitstopRemainingSec = 0;
  private elapsedSec = 0;
  private rafId: number | null = null;
  private lastTimestampMs: number | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private boundWindowResize: (() => void) | null = null;
  private metrics: StageMetrics;

  constructor(options: StageControllerOptions = {}) {
    this.canvas = options.canvas ?? null;
    this.container = options.container ?? this.canvas?.parentElement ?? null;
    this.logicalWidth = Math.max(1, options.width ?? 480);
    this.logicalHeight = Math.max(1, options.height ?? 720);
    this.maxDpr = Math.max(1, options.maxDpr ?? 2);
    this.maxDt = Math.max(0.001, options.maxDt ?? 0.05);
    this.fitMode = options.fitMode ?? 'letterbox';
    this.onUpdate = options.onUpdate;
    this.onResize = options.onResize;

    this.metrics = {
      logicalWidth: this.logicalWidth,
      logicalHeight: this.logicalHeight,
      cssWidth: this.logicalWidth,
      cssHeight: this.logicalHeight,
      renderWidth: this.logicalWidth,
      renderHeight: this.logicalHeight,
      dpr: 1,
      scale: 1,
      offsetX: 0,
      offsetY: 0,
    };

    this.resize();
    this.bindResizeListeners();
  }

  private bindResizeListeners(): void {
    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      this.boundWindowResize = () => {
        this.resize();
      };
      window.addEventListener('resize', this.boundWindowResize);
    }
    if (typeof ResizeObserver !== 'undefined' && this.container) {
      this.resizeObserver = new ResizeObserver(() => {
        this.resize();
      });
      this.resizeObserver.observe(this.container);
    }
  }

  resize(): StageMetrics {
    const dprRaw =
      typeof window !== 'undefined' && typeof window.devicePixelRatio === 'number'
        ? window.devicePixelRatio
        : 1;
    const dpr = Math.min(Math.max(1, dprRaw || 1), this.maxDpr);

    let cssW = this.logicalWidth;
    let cssH = this.logicalHeight;
    if (this.container && typeof this.container.getBoundingClientRect === 'function') {
      const rect = this.container.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        cssW = rect.width;
        cssH = rect.height;
      }
    } else if (typeof window !== 'undefined' && window.innerWidth > 0 && window.innerHeight > 0) {
      cssW = window.innerWidth;
      cssH = window.innerHeight;
    }

    const scaleX = cssW / this.logicalWidth;
    const scaleY = cssH / this.logicalHeight;
    const scale =
      this.fitMode === 'cover'
        ? Math.max(scaleX, scaleY)
        : this.fitMode === 'fit'
          ? Math.min(scaleX, scaleY)
          : Math.min(scaleX, scaleY);

    const drawW = this.logicalWidth * scale;
    const drawH = this.logicalHeight * scale;
    const offsetX = (cssW - drawW) * 0.5;
    const offsetY = (cssH - drawH) * 0.5;

    const renderWidth = Math.max(1, Math.round(cssW * dpr));
    const renderHeight = Math.max(1, Math.round(cssH * dpr));

    if (this.canvas) {
      this.canvas.width = renderWidth;
      this.canvas.height = renderHeight;
      if (this.canvas.style) {
        this.canvas.style.width = `${cssW}px`;
        this.canvas.style.height = `${cssH}px`;
      }
    }

    this.metrics = {
      logicalWidth: this.logicalWidth,
      logicalHeight: this.logicalHeight,
      cssWidth: cssW,
      cssHeight: cssH,
      renderWidth,
      renderHeight,
      dpr,
      scale,
      offsetX,
      offsetY,
    };

    this.onResize?.(this.metrics);
    return this.metrics;
  }

  getMetrics(): StageMetrics {
    return { ...this.metrics };
  }

  step(rawDt: number): number {
    const safeRaw = Number.isFinite(rawDt) && rawDt > 0 ? rawDt : 0;
    const clamped = Math.min(safeRaw, this.maxDt);

    if (this.paused) {
      return 0;
    }
    if (this.hitstopRemainingSec > 0) {
      this.hitstopRemainingSec = Math.max(0, this.hitstopRemainingSec - clamped);
      return 0;
    }

    this.elapsedSec += clamped;
    this.onUpdate?.(clamped, this.elapsedSec);
    return clamped;
  }

  hitstop(ms: number): void {
    if (!Number.isFinite(ms) || ms <= 0) return;
    this.hitstopRemainingSec = Math.max(this.hitstopRemainingSec, ms / 1000);
  }

  pause(): void {
    this.paused = true;
    this.lastTimestampMs = null;
  }

  resume(): void {
    this.paused = false;
    this.lastTimestampMs = null;
  }

  isPaused(): boolean {
    return this.paused;
  }

  start(): void {
    if (
      this.rafId !== null ||
      typeof window === 'undefined' ||
      typeof window.requestAnimationFrame !== 'function'
    ) {
      return;
    }
    this.lastTimestampMs = null;
    const tick = (nowMs: number) => {
      if (this.lastTimestampMs === null) {
        this.lastTimestampMs = nowMs;
      }
      const rawDt = Math.max(0, (nowMs - this.lastTimestampMs) / 1000);
      this.lastTimestampMs = nowMs;
      this.step(rawDt);
      this.rafId = window.requestAnimationFrame(tick);
    };
    this.rafId = window.requestAnimationFrame(tick);
  }

  stop(): void {
    if (
      this.rafId !== null &&
      typeof window !== 'undefined' &&
      typeof window.cancelAnimationFrame === 'function'
    ) {
      window.cancelAnimationFrame(this.rafId);
    }
    this.rafId = null;
    this.lastTimestampMs = null;
  }

  destroy(): void {
    this.stop();
    if (
      this.boundWindowResize &&
      typeof window !== 'undefined' &&
      typeof window.removeEventListener === 'function'
    ) {
      window.removeEventListener('resize', this.boundWindowResize);
    }
    this.boundWindowResize = null;
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
  }
}
