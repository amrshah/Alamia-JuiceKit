export type PowerupStackPolicy = 'refresh' | 'stack';

export interface PowerupDefinition {
  id: string;
  label: string;
  durationSec: number;
  policy?: PowerupStackPolicy;
  maxStacks?: number;
  scoreMultiplier?: number;
  audioHook?: string;
}

export interface ActivePowerup {
  id: string;
  label: string;
  remainingSec: number;
  durationSec: number;
  stacks: number;
  scoreMultiplier: number;
}

export interface PowerupManagerOptions {
  audio?: { play?(hook: string): void };
  bus?: { emit(event: string, payload?: unknown): void };
  onExpire?: (id: string) => void;
}

export interface PowerupManager {
  activate(id: string): ActivePowerup | null;
  update(dtSec: number): string[];
  isActive(id: string): boolean;
  getRemainingRatio(id: string): number;
  getActive(): ActivePowerup[];
  getScoreMultiplier(): number;
  clear(): void;
}

export function createPowerupManager(
  definitions: PowerupDefinition[],
  opts: PowerupManagerOptions = {}
): PowerupManager {
  const byId = new Map<string, PowerupDefinition>(definitions.map((d) => [d.id, d]));
  const active = new Map<string, ActivePowerup>();

  const activate = (id: string): ActivePowerup | null => {
    const def = byId.get(id);
    if (!def) return null;

    const existing = active.get(id);
    const policy = def.policy ?? 'refresh';
    const maxStacks = Math.max(1, def.maxStacks ?? 3);

    let entry: ActivePowerup;
    if (existing) {
      if (policy === 'stack') {
        entry = {
          ...existing,
          stacks: Math.min(maxStacks, existing.stacks + 1),
          remainingSec: existing.remainingSec + def.durationSec,
          durationSec: Math.max(existing.durationSec, existing.remainingSec + def.durationSec),
        };
      } else {
        entry = {
          ...existing,
          remainingSec: def.durationSec,
          durationSec: def.durationSec,
        };
      }
    } else {
      entry = {
        id: def.id,
        label: def.label,
        remainingSec: def.durationSec,
        durationSec: def.durationSec,
        stacks: 1,
        scoreMultiplier: def.scoreMultiplier ?? 1,
      };
    }

    active.set(id, entry);
    if (def.audioHook) opts.audio?.play?.(def.audioHook);
    opts.bus?.emit('combo:hit', { step: entry.stacks, powerup: id });
    return { ...entry };
  };

  const update = (dtSec: number): string[] => {
    const dt = Math.max(0, dtSec);
    const expired: string[] = [];
    for (const [id, entry] of active.entries()) {
      entry.remainingSec -= dt;
      if (entry.remainingSec <= 0) {
        active.delete(id);
        expired.push(id);
        opts.onExpire?.(id);
      }
    }
    return expired;
  };

  const isActive = (id: string): boolean => active.has(id);

  const getRemainingRatio = (id: string): number => {
    const entry = active.get(id);
    if (!entry || entry.durationSec <= 0) return 0;
    return Math.max(0, Math.min(1, entry.remainingSec / entry.durationSec));
  };

  const getActive = (): ActivePowerup[] => Array.from(active.values()).map((e) => ({ ...e }));

  const getScoreMultiplier = (): number => {
    let mult = 1;
    for (const entry of active.values()) {
      if (entry.scoreMultiplier > 1) {
        mult *= entry.scoreMultiplier;
      }
    }
    return Number(mult.toFixed(2));
  };

  const clear = (): void => {
    active.clear();
  };

  return {
    activate,
    update,
    isActive,
    getRemainingRatio,
    getActive,
    getScoreMultiplier,
    clear,
  };
}
