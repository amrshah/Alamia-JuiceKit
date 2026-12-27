import type { AudioConfig, ThemePalette } from '@alamiasoft/juicekit-schema';

export interface JuiceEvents {
  'hp:change': { current: number; max: number; delta?: number };
  'score:add': { points: number; total: number; x?: number; y?: number; crit?: boolean };
  'score:reset': { total: number };
  'combo:hit': { step: number; x?: number; y?: number };
  'stage:clear': { stage: number; stars: number; score: number };
  'player:dead': { score: number; canRevive?: boolean };
  'theme:change': ThemePalette;
  'audio:change': AudioConfig;
  'modal:open': { id: string };
  'modal:close': { id: string | null };
  'fx:coins': { x: number; y: number; count: number };
  'fx:flash': { color?: string; durationMs?: number };
  'fx:shake': { intensity: number };
  'transition:start': { style: string };
  'revive:show': { countdownSec: number; onRevive?: () => void; onGiveUp?: () => void };
  'gamepad:connect': { index: number; id: string };
  'gamepad:disconnect': { index: number };
  'gamepad:action': {
    action: 'confirm' | 'cancel' | 'pause' | 'tab-prev' | 'tab-next' | 'nav';
    dir?: 'up' | 'down' | 'left' | 'right';
  };
  [custom: string]: unknown;
}

export type EventHandler<T> = (payload: T) => void;

export class JuiceBus {
  private map = new Map<string, Set<EventHandler<unknown>>>();

  on<K extends keyof JuiceEvents & string>(
    event: K,
    handler: EventHandler<JuiceEvents[K]>
  ): () => void {
    let set = this.map.get(event);
    if (!set) {
      set = new Set();
      this.map.set(event, set);
    }
    const wrapped = handler as EventHandler<unknown>;
    set.add(wrapped);
    return () => this.off(event, handler);
  }

  once<K extends keyof JuiceEvents & string>(
    event: K,
    handler: EventHandler<JuiceEvents[K]>
  ): () => void {
    const unsub = this.on(event, (payload) => {
      unsub();
      handler(payload);
    });
    return unsub;
  }

  off<K extends keyof JuiceEvents & string>(event: K, handler: EventHandler<JuiceEvents[K]>): void {
    this.map.get(event)?.delete(handler as EventHandler<unknown>);
  }

  emit<K extends keyof JuiceEvents & string>(event: K, payload: JuiceEvents[K]): void {
    const set = this.map.get(event);
    if (!set) return;
    for (const fn of [...set]) fn(payload);
  }

  clear(event?: string): void {
    if (event) this.map.delete(event);
    else this.map.clear();
  }
}
