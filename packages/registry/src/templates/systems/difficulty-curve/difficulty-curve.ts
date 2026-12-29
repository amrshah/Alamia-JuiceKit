export type DifficultyCurveMode = 'linear' | 'logarithmic' | 'stepped';

export interface DifficultyCurveConfig {
  mode?: DifficultyCurveMode;
  stepSize?: number;
  baseSpeedMultiplier?: number;
  speedGrowth?: number;
  maxSpeedMultiplier?: number;
  baseSpawnIntervalSec?: number;
  minSpawnIntervalSec?: number;
  spawnDecay?: number;
  baseEnemyHpMultiplier?: number;
  hpGrowth?: number;
  maxEnemyHpMultiplier?: number;
  scoreBonusPerLevel?: number;
}

export interface DifficultySample {
  level: number;
  speedMultiplier: number;
  spawnIntervalSec: number;
  enemyHpMultiplier: number;
  scoreMultiplier: number;
}

export interface DifficultyCurve {
  sample(progress: number): DifficultySample;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function createDifficultyCurve(config: DifficultyCurveConfig = {}): DifficultyCurve {
  const mode = config.mode ?? 'logarithmic';
  const stepSize = Math.max(0.001, config.stepSize ?? 15);
  const baseSpeed = config.baseSpeedMultiplier ?? 1;
  const speedGrowth = config.speedGrowth ?? 0.25;
  const maxSpeed = config.maxSpeedMultiplier ?? 2.4;
  const baseSpawn = config.baseSpawnIntervalSec ?? 1.4;
  const minSpawn = config.minSpawnIntervalSec ?? 0.35;
  const spawnDecay = config.spawnDecay ?? 0.14;
  const baseHp = config.baseEnemyHpMultiplier ?? 1;
  const hpGrowth = config.hpGrowth ?? 0.2;
  const maxHp = config.maxEnemyHpMultiplier ?? 4;
  const scoreBonus = config.scoreBonusPerLevel ?? 0.15;

  const sample = (progress: number): DifficultySample => {
    const p = Math.max(0, progress);
    const rawLevel = p / stepSize;
    let factor: number;
    if (mode === 'linear') {
      factor = rawLevel;
    } else if (mode === 'stepped') {
      factor = Math.floor(rawLevel);
    } else {
      factor = Math.log2(1 + rawLevel) * 1.35;
    }

    const level = Math.max(1, Math.floor(rawLevel) + 1);
    const speedMultiplier = clamp(baseSpeed + factor * speedGrowth, baseSpeed, maxSpeed);
    const spawnIntervalSec = clamp(baseSpawn - factor * spawnDecay, minSpawn, baseSpawn);
    const enemyHpMultiplier = clamp(baseHp + factor * hpGrowth, baseHp, maxHp);
    const scoreMultiplier = Number((1 + (level - 1) * scoreBonus).toFixed(2));

    return {
      level,
      speedMultiplier: Number(speedMultiplier.toFixed(3)),
      spawnIntervalSec: Number(spawnIntervalSec.toFixed(3)),
      enemyHpMultiplier: Number(enemyHpMultiplier.toFixed(3)),
      scoreMultiplier,
    };
  };

  return { sample };
}
