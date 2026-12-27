export interface BackStackEntry {
  id: string;
  onClose: () => void;
}

export interface BackStackKeyTarget {
  addEventListener(
    type: string,
    listener: (ev: { key?: string; preventDefault?: () => void }) => void
  ): void;
  removeEventListener(
    type: string,
    listener: (ev: { key?: string; preventDefault?: () => void }) => void
  ): void;
}

export class BackStackManager {
  private readonly stack: BackStackEntry[] = [];
  private keyTarget: BackStackKeyTarget | null = null;
  private keyListener: ((ev: { key?: string; preventDefault?: () => void }) => void) | null = null;

  push(id: string, onClose: () => void): void {
    this.remove(id);
    this.stack.push({ id, onClose });
  }

  pop(): boolean {
    const entry = this.stack.pop();
    if (!entry) return false;
    entry.onClose();
    return true;
  }

  remove(id: string): boolean {
    const idx = this.stack.findIndex((entry) => entry.id === id);
    if (idx === -1) return false;
    this.stack.splice(idx, 1);
    return true;
  }

  clear(): void {
    this.stack.length = 0;
  }

  depth(): number {
    return this.stack.length;
  }

  peek(): string | null {
    return this.stack.length > 0 ? this.stack[this.stack.length - 1]!.id : null;
  }

  bindKeyboard(target?: BackStackKeyTarget | null): void {
    this.unbindKeyboard();
    const resolved =
      target ?? (typeof window !== 'undefined' ? (window as unknown as BackStackKeyTarget) : null);
    if (!resolved || typeof resolved.addEventListener !== 'function') return;

    this.keyTarget = resolved;
    this.keyListener = (ev) => {
      if (ev?.key === 'Escape' && this.stack.length > 0) {
        ev.preventDefault?.();
        this.pop();
      }
    };
    this.keyTarget.addEventListener('keydown', this.keyListener);
  }

  unbindKeyboard(): void {
    if (
      this.keyTarget &&
      this.keyListener &&
      typeof this.keyTarget.removeEventListener === 'function'
    ) {
      this.keyTarget.removeEventListener('keydown', this.keyListener);
    }
    this.keyTarget = null;
    this.keyListener = null;
  }

  destroy(): void {
    this.unbindKeyboard();
    this.clear();
  }
}
