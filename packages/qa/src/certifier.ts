export interface CertifierInput {
  id: string;
  schemaValid: boolean;
  deterministic: boolean;
  minReactionWindowMs: number;
  supportsMobile390x844: boolean;
  supportsDesktop1280x720: boolean;
  wcagContrastRatio: number;
  cssIsolated: boolean;
  assetSizeBytes: number;
  maxAssetBudgetBytes?: number;
  audioUnlockPresent: boolean;
  audioMutePresent: boolean;
  scoringMonotonic: boolean;
  endStateReachable: boolean;
  experienceJourneyPassed?: boolean;
}

export interface CertificationGate {
  id:
    | 'schema'
    | 'determinism'
    | 'fairness'
    | 'responsive'
    | 'visual'
    | 'assets'
    | 'audio'
    | 'scoring'
    | 'experience';
  passed: boolean;
  detail: string;
}

export interface CertificationReport {
  id: string;
  passed: boolean;
  scorePct: number;
  gates: CertificationGate[];
}

const DEFAULT_ASSET_BUDGET = 150 * 1024; // 150 KB

export function certifyGamePackage(input: CertifierInput): CertificationReport {
  const maxBytes = input.maxAssetBudgetBytes ?? DEFAULT_ASSET_BUDGET;
  const gates: CertificationGate[] = [
    {
      id: 'schema',
      passed: input.schemaValid,
      detail: input.schemaValid ? 'Valid manifest/package schema' : 'Schema validation failed',
    },
    {
      id: 'determinism',
      passed: input.deterministic,
      detail: input.deterministic ? 'Fixed-timestep/deterministic loop' : 'Non-deterministic loop',
    },
    {
      id: 'fairness',
      passed: input.minReactionWindowMs >= 220,
      detail: `Reaction window ${input.minReactionWindowMs}ms (min 220ms)`,
    },
    {
      id: 'responsive',
      passed: input.supportsMobile390x844 && input.supportsDesktop1280x720,
      detail: 'Checks 390x844 mobile & 1280x720 desktop viewports',
    },
    {
      id: 'visual',
      passed: input.wcagContrastRatio >= 4.5 && input.cssIsolated,
      detail: `Contrast ${input.wcagContrastRatio.toFixed(2)}:1, isolated=${input.cssIsolated}`,
    },
    {
      id: 'assets',
      passed: input.assetSizeBytes <= maxBytes,
      detail: `Assets ${input.assetSizeBytes} B / ${maxBytes} B`,
    },
    {
      id: 'audio',
      passed: input.audioUnlockPresent && input.audioMutePresent,
      detail: 'Requires gesture audio unlock & mute toggle',
    },
    {
      id: 'scoring',
      passed: input.scoringMonotonic && input.endStateReachable,
      detail: 'Monotonic score progression & reachable end-state',
    },
  ];

  if (input.experienceJourneyPassed !== undefined) {
    gates.push({
      id: 'experience',
      passed: input.experienceJourneyPassed,
      detail: input.experienceJourneyPassed
        ? 'GEC v1.0 full player journey passed'
        : 'GEC v1.0 player journey verification failed',
    });
  }

  const passedCount = gates.filter((g) => g.passed).length;
  return {
    id: input.id,
    passed: passedCount === gates.length,
    scorePct: Math.round((passedCount / gates.length) * 100),
    gates,
  };
}
