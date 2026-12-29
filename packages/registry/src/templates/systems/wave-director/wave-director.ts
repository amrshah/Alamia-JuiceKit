export interface WaveEntry {
  kind: string;
  count: number;
  intervalSec: number;
  boss?: boolean;
}

export interface WaveDefinition {
  id: number;
  label?: string;
  breatherSec?: number;
  isBossWave?: boolean;
  entries: WaveEntry[];
}

export interface WaveSpawnEvent {
  waveId: number;
  kind: string;
  boss: boolean;
  spawnIndex: number;
}

export interface WaveDirectorState {
  status: 'idle' | 'spawning' | 'waiting' | 'breather' | 'complete';
  waveIndex: number;
  waveId: number;
  isBossWave: boolean;
  spawnedInWave: number;
  totalInWave: number;
  defeatedInWave: number;
  breatherRemainingSec: number;
}

export interface WaveDirectorOptions {
  defaultBreatherSec?: number;
  onWaveStart?: (wave: WaveDefinition) => void;
  onBossWave?: (wave: WaveDefinition) => void;
  onWaveClear?: (wave: WaveDefinition) => void;
  onAllClear?: () => void;
}

export interface WaveDirector {
  start(): void;
  update(dtSec: number): WaveSpawnEvent[];
  notifyDefeated(count?: number): void;
  getState(): WaveDirectorState;
  isFinished(): boolean;
  reset(): void;
}

interface PendingSpawn {
  kind: string;
  boss: boolean;
  delaySec: number;
}

export function createWaveDirector(
  waves: WaveDefinition[],
  opts: WaveDirectorOptions = {}
): WaveDirector {
  const defaultBreather = opts.defaultBreatherSec ?? 2;
  let status: WaveDirectorState['status'] = 'idle';
  let waveIndex = 0;
  let queue: PendingSpawn[] = [];
  let timerSec = 0;
  let spawnedInWave = 0;
  let totalInWave = 0;
  let defeatedInWave = 0;
  let breatherRemainingSec = 0;

  const currentWave = (): WaveDefinition | undefined => waves[waveIndex];

  const beginWave = (idx: number): void => {
    const wave = waves[idx];
    if (!wave) {
      status = 'complete';
      opts.onAllClear?.();
      return;
    }
    waveIndex = idx;
    queue = [];
    for (const entry of wave.entries) {
      const count = Math.max(0, Math.floor(entry.count));
      for (let i = 0; i < count; i++) {
        queue.push({
          kind: entry.kind,
          boss: Boolean(entry.boss),
          delaySec: Math.max(0.01, entry.intervalSec),
        });
      }
    }
    totalInWave = queue.length;
    spawnedInWave = 0;
    defeatedInWave = 0;
    timerSec = 0;
    status = totalInWave > 0 ? 'spawning' : 'waiting';
    opts.onWaveStart?.(wave);
    if (wave.isBossWave) opts.onBossWave?.(wave);
  };

  const maybeClearWave = (): void => {
    if (queue.length > 0 || defeatedInWave < totalInWave) return;
    const wave = currentWave();
    if (!wave) return;
    opts.onWaveClear?.(wave);
    if (waveIndex >= waves.length - 1) {
      status = 'complete';
      opts.onAllClear?.();
    } else {
      breatherRemainingSec = Math.max(0, wave.breatherSec ?? defaultBreather);
      if (breatherRemainingSec === 0) {
        beginWave(waveIndex + 1);
      } else {
        status = 'breather';
      }
    }
  };

  const start = (): void => {
    if (waves.length === 0) {
      status = 'complete';
      opts.onAllClear?.();
      return;
    }
    if (status === 'idle') beginWave(0);
  };

  const update = (dtSec: number): WaveSpawnEvent[] => {
    const dt = Math.max(0, dtSec);
    const events: WaveSpawnEvent[] = [];

    if (status === 'breather') {
      breatherRemainingSec -= dt;
      if (breatherRemainingSec <= 0) {
        breatherRemainingSec = 0;
        beginWave(waveIndex + 1);
      }
      return events;
    }

    if (status !== 'spawning') return events;

    const wave = currentWave();
    if (!wave) {
      status = 'complete';
      return events;
    }

    timerSec -= dt;
    while (queue.length > 0 && timerSec <= 0) {
      const next = queue.shift()!;
      spawnedInWave++;
      events.push({
        waveId: wave.id,
        kind: next.kind,
        boss: next.boss,
        spawnIndex: spawnedInWave - 1,
      });
      timerSec += next.delaySec;
    }

    if (queue.length === 0) {
      status = 'waiting';
      maybeClearWave();
    }

    return events;
  };

  const notifyDefeated = (count = 1): void => {
    if (status !== 'spawning' && status !== 'waiting') return;
    defeatedInWave = Math.min(totalInWave, defeatedInWave + Math.max(0, Math.floor(count)));
    maybeClearWave();
  };

  const getState = (): WaveDirectorState => {
    const wave = currentWave();
    return {
      status,
      waveIndex,
      waveId: wave?.id ?? 0,
      isBossWave: Boolean(wave?.isBossWave),
      spawnedInWave,
      totalInWave,
      defeatedInWave,
      breatherRemainingSec,
    };
  };

  const reset = (): void => {
    status = 'idle';
    waveIndex = 0;
    queue = [];
    timerSec = 0;
    spawnedInWave = 0;
    totalInWave = 0;
    defeatedInWave = 0;
    breatherRemainingSec = 0;
  };

  return {
    start,
    update,
    notifyDefeated,
    getState,
    isFinished: () => status === 'complete',
    reset,
  };
}
