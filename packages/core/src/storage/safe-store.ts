import type { StorageLike } from '@alamiasoft/juicekit-schema';

export class SafeStore implements StorageLike {
  private memory = new Map<string, string>();
  private backing: Storage | null = null;
  private persistent = false;

  constructor(storage?: Storage | null) {
    if (storage !== undefined) {
      this.backing = storage;
    } else if (typeof window !== 'undefined') {
      try {
        this.backing = window.localStorage;
      } catch {
        this.backing = null;
      }
    }
    this.probe();
  }

  private probe(): void {
    if (!this.backing) {
      this.persistent = false;
      return;
    }
    try {
      const k = '__jui_probe__';
      this.backing.setItem(k, '1');
      this.backing.removeItem(k);
      this.persistent = true;
    } catch {
      this.persistent = false;
    }
  }

  isPersistent(): boolean {
    return this.persistent;
  }

  get(key: string): string | null {
    if (this.backing) {
      try {
        const val = this.backing.getItem(key);
        if (val !== null) return val;
      } catch {
        this.persistent = false;
      }
    }
    return this.memory.get(key) ?? null;
  }

  set(key: string, value: string): void {
    this.memory.set(key, value);
    if (this.backing) {
      try {
        this.backing.setItem(key, value);
        this.persistent = true;
      } catch {
        this.persistent = false;
      }
    }
  }

  remove(key: string): void {
    this.memory.delete(key);
    if (this.backing) {
      try {
        this.backing.removeItem(key);
      } catch {
        this.persistent = false;
      }
    }
  }

  getJSON<T>(key: string, fallback: T): T {
    const raw = this.get(key);
    if (raw === null) return fallback;
    try {
      return JSON.parse(raw) as T;
    } catch {
      return fallback;
    }
  }

  setJSON(key: string, value: unknown): void {
    this.set(key, JSON.stringify(value));
  }
}
