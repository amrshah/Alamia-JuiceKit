export interface StageDefinition {
  id: number;
  name: string;
  targetScore: number;
  starThresholds?: [number, number, number];
  checkpoints?: string[];
  data?: Record<string, unknown>;
}

export interface StageRecord {
  bestScore: number;
  stars: number;
  completed: boolean;
  lastCheckpoint: string | null;
}

export interface StageProgressState {
  currentStageId: number;
  highestUnlockedStageId: number;
  records: Record<number, StageRecord>;
}

export interface StageBusLike {
  emit(event: string, payload?: unknown): void;
}

export interface StageProgressionOptions {
  unlockSequentially?: boolean;
  bus?: StageBusLike;
  initialState?: Partial<StageProgressState>;
}

export interface StageCompletionResult {
  stage: StageDefinition;
  stars: number;
  bestScore: number;
  isNewBest: boolean;
  unlockedNextStageId: number | null;
}

export interface StageProgression {
  getCurrentStage(): StageDefinition;
  getStages(): readonly StageDefinition[];
  isUnlocked(stageId: number): boolean;
  selectStage(stageId: number): StageDefinition;
  reachCheckpoint(checkpointId: string): string;
  getCheckpoint(stageId?: number): string | null;
  computeStars(score: number, stageId?: number): number;
  completeStage(score: number): StageCompletionResult;
  advance(): StageDefinition | null;
  getState(): StageProgressState;
  reset(): void;
}

export function createStageProgression(
  stages: StageDefinition[],
  opts: StageProgressionOptions = {}
): StageProgression {
  if (stages.length === 0) {
    throw new Error('Stage progression requires at least one stage definition.');
  }

  const ordered = [...stages].sort((a, b) => a.id - b.id);
  const byId = new Map<number, StageDefinition>(ordered.map((s) => [s.id, s]));
  const unlockSequentially = opts.unlockSequentially ?? true;
  const firstId = ordered[0]!.id;

  const makeInitialState = (): StageProgressState => {
    const records: Record<number, StageRecord> = {};
    for (const s of ordered) {
      records[s.id] = { bestScore: 0, stars: 0, completed: false, lastCheckpoint: null };
    }
    return {
      currentStageId: firstId,
      highestUnlockedStageId: unlockSequentially ? firstId : ordered[ordered.length - 1]!.id,
      records,
    };
  };

  let state: StageProgressState = makeInitialState();
  if (opts.initialState) {
    if (
      typeof opts.initialState.currentStageId === 'number' &&
      byId.has(opts.initialState.currentStageId)
    ) {
      state.currentStageId = opts.initialState.currentStageId;
    }
    if (typeof opts.initialState.highestUnlockedStageId === 'number') {
      state.highestUnlockedStageId = Math.max(
        state.highestUnlockedStageId,
        opts.initialState.highestUnlockedStageId
      );
    }
    if (opts.initialState.records) {
      for (const [key, rec] of Object.entries(opts.initialState.records)) {
        const id = Number(key);
        if (byId.has(id) && rec) {
          state.records[id] = { ...rec };
        }
      }
    }
  }

  const getCurrentStage = (): StageDefinition => {
    return byId.get(state.currentStageId) ?? ordered[0]!;
  };

  const isUnlocked = (stageId: number): boolean => {
    if (!byId.has(stageId)) return false;
    if (!unlockSequentially) return true;
    return stageId <= state.highestUnlockedStageId;
  };

  const selectStage = (stageId: number): StageDefinition => {
    const stage = byId.get(stageId);
    if (!stage) throw new Error(`Unknown stage id: ${stageId}`);
    if (!isUnlocked(stageId)) throw new Error(`Stage ${stageId} is locked.`);
    state.currentStageId = stageId;
    return stage;
  };

  const reachCheckpoint = (checkpointId: string): string => {
    const rec = state.records[state.currentStageId];
    if (rec) rec.lastCheckpoint = checkpointId;
    return checkpointId;
  };

  const getCheckpoint = (stageId?: number): string | null => {
    const id = stageId ?? state.currentStageId;
    return state.records[id]?.lastCheckpoint ?? null;
  };

  const computeStars = (score: number, stageId?: number): number => {
    const stage = byId.get(stageId ?? state.currentStageId) ?? getCurrentStage();
    const thresholds: [number, number, number] = stage.starThresholds ?? [
      Math.round(stage.targetScore * 0.5),
      stage.targetScore,
      Math.round(stage.targetScore * 1.5),
    ];
    if (score >= thresholds[2]) return 3;
    if (score >= thresholds[1]) return 2;
    if (score >= thresholds[0]) return 1;
    return 0;
  };

  const completeStage = (score: number): StageCompletionResult => {
    const stage = getCurrentStage();
    const safeScore = Math.max(0, Math.round(score));
    const stars = Math.max(1, computeStars(safeScore, stage.id));
    const rec = state.records[stage.id] ?? {
      bestScore: 0,
      stars: 0,
      completed: false,
      lastCheckpoint: null,
    };
    const isNewBest = safeScore > rec.bestScore;
    rec.bestScore = Math.max(rec.bestScore, safeScore);
    rec.stars = Math.max(rec.stars, stars);
    rec.completed = true;
    state.records[stage.id] = rec;

    const idx = ordered.findIndex((s) => s.id === stage.id);
    const next = idx >= 0 && idx < ordered.length - 1 ? ordered[idx + 1] : undefined;
    let unlockedNextStageId: number | null = null;
    if (next && next.id > state.highestUnlockedStageId) {
      state.highestUnlockedStageId = next.id;
      unlockedNextStageId = next.id;
    }

    opts.bus?.emit('stage:clear', { stage: stage.id, stars, score: safeScore });

    return {
      stage,
      stars,
      bestScore: rec.bestScore,
      isNewBest,
      unlockedNextStageId,
    };
  };

  const advance = (): StageDefinition | null => {
    const idx = ordered.findIndex((s) => s.id === state.currentStageId);
    const next = idx >= 0 && idx < ordered.length - 1 ? ordered[idx + 1] : undefined;
    if (!next || !isUnlocked(next.id)) return null;
    state.currentStageId = next.id;
    return next;
  };

  const getState = (): StageProgressState => {
    const clonedRecords: Record<number, StageRecord> = {};
    for (const [key, rec] of Object.entries(state.records)) {
      clonedRecords[Number(key)] = { ...rec };
    }
    return {
      currentStageId: state.currentStageId,
      highestUnlockedStageId: state.highestUnlockedStageId,
      records: clonedRecords,
    };
  };

  const reset = (): void => {
    state = makeInitialState();
  };

  return {
    getCurrentStage,
    getStages: () => ordered,
    isUnlocked,
    selectStage,
    reachCheckpoint,
    getCheckpoint,
    computeStars,
    completeStage,
    advance,
    getState,
    reset,
  };
}
