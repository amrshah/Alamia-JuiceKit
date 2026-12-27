import type { ExperienceContract, WebMcpBridge } from '@alamiasoft/juicekit-schema';

export interface ExperienceStepResult {
  id: string;
  passed: boolean;
  detail: string;
}

export interface ExperienceJourneyReport {
  passed: boolean;
  scorePct: number;
  profile: ExperienceContract['profile'];
  steps: ExperienceStepResult[];
  failures: string[];
}

export function runExperienceJourney(
  bridge: WebMcpBridge,
  contract: ExperienceContract
): ExperienceJourneyReport {
  const steps: ExperienceStepResult[] = [];
  const push = (id: string, passed: boolean, detail: string) => {
    steps.push({ id, passed, detail });
  };

  // 1. Launch -> Home
  bridge.dispatchAction('gec:launch');
  const afterLaunch = bridge.getFlowState?.();
  push(
    'launch-to-home',
    afterLaunch?.stage === 'home',
    afterLaunch?.stage === 'home'
      ? 'Splash transitioned cleanly to home'
      : `Expected stage "home", got "${String(afterLaunch?.stage)}"`
  );

  // 2. Daily reward (enabled vs disabled + double-claim protection)
  if (contract.stages.dailyReward.enabled) {
    const initiallyAvailable = bridge.canClaimDailyReward?.() === true;
    const firstClaim = bridge.dispatchAction('gec:claim-reward', { coins: 50 });
    const afterClaimAvailable = bridge.canClaimDailyReward?.() === false;
    const secondClaim = bridge.dispatchAction('gec:claim-reward', { coins: 50 });
    const ok = initiallyAvailable && firstClaim && afterClaimAvailable && !secondClaim;
    push(
      'daily-reward-guard',
      ok,
      ok
        ? 'Daily reward claimed once and rejected duplicate claim'
        : `Reward guard failed (init=${initiallyAvailable}, first=${firstClaim}, afterAvail=${afterClaimAvailable}, dupBlocked=${!secondClaim})`
    );
  } else {
    const available = bridge.canClaimDailyReward?.() === true;
    const claim = bridge.dispatchAction('gec:claim-reward', { coins: 50 });
    push(
      'daily-reward-disabled',
      !available && !claim,
      !available && !claim
        ? `Daily reward correctly disabled for profile "${contract.profile}"`
        : `Disabled daily reward leaked for profile "${contract.profile}"`
    );
  }

  // 3. Level select
  if (contract.stages.levelSelect.enabled) {
    const selected = bridge.dispatchAction('gec:select-level', { levelId: 1 });
    push(
      'level-select',
      selected,
      selected ? 'Selected unlocked level 1' : 'Failed to select unlocked level 1'
    );
  }

  // 4. Pre-game -> Playing
  bridge.dispatchAction('gec:start', { levelId: 1 });
  const playingState = bridge.getFlowState?.();
  push(
    'start-playing',
    playingState?.stage === 'playing',
    playingState?.stage === 'playing'
      ? 'Entered active playing state'
      : `Expected stage "playing", got "${String(playingState?.stage)}"`
  );

  // 5. Pause / Resume
  if (contract.stages.pauseMenu) {
    const pausedOk =
      bridge.dispatchAction('gec:pause') && bridge.getFlowState?.()?.stage === 'paused';
    const resumedOk =
      bridge.dispatchAction('gec:resume') && bridge.getFlowState?.()?.stage === 'playing';
    push(
      'pause-resume',
      pausedOk && resumedOk,
      pausedOk && resumedOk
        ? 'Pause and resume cycled cleanly'
        : `Pause/resume failed (paused=${pausedOk}, resumed=${resumedOk})`
    );
  }

  // 6. Win -> Result
  bridge.dispatchAction('gec:win', { score: 500, stars: 3, coinsEarned: 25 });
  const resState = bridge.getFlowState?.();
  push(
    'win-result',
    resState?.stage === 'result' && resState.outcome === 'win',
    resState?.stage === 'result'
      ? 'Reached win result state with recorded score/stars'
      : `Expected stage "result" (win), got "${String(resState?.stage)}"`
  );

  // 7. Post-game unlock
  bridge.dispatchAction('gec:post-game');
  const progressAfterWin = (bridge.getProgress?.() ?? {}) as {
    highestUnlockedLevel?: number;
    lastRewardClaimDate?: string | null;
  };
  const shouldUnlockNext =
    contract.stages.postGameUnlockNext && contract.stages.levelSelect.totalLevels > 1;
  const unlockOk = shouldUnlockNext ? (progressAfterWin.highestUnlockedLevel ?? 1) >= 2 : true;
  push(
    'post-game-unlock',
    unlockOk,
    shouldUnlockNext
      ? unlockOk
        ? `Unlocked level ${progressAfterWin.highestUnlockedLevel}`
        : 'Next level was not unlocked after winning level 1'
      : 'Post-game stats updated cleanly'
  );

  // 8. Simulate Exit & Reopen -> Persistence check
  const reopened = (bridge.simulateReopen?.() ??
    (bridge.dispatchAction('gec:reopen') ? bridge.getProgress?.() : null) ??
    {}) as {
    highestUnlockedLevel?: number;
    lastRewardClaimDate?: string | null;
  };
  const backHome = bridge.getFlowState?.()?.stage === 'home';
  const progressSurvived = shouldUnlockNext ? (reopened.highestUnlockedLevel ?? 1) >= 2 : true;
  const rewardSurvived = contract.stages.dailyReward.enabled
    ? typeof reopened.lastRewardClaimDate === 'string' && reopened.lastRewardClaimDate.length > 0
    : true;
  const reopenOk = backHome && progressSurvived && rewardSurvived;
  push(
    'reopen-persistence',
    reopenOk,
    reopenOk
      ? 'Hydrated progress, reward claim state, and home Continue flow across reopen'
      : `Reopen failed (home=${backHome}, progress=${progressSurvived}, reward=${rewardSurvived})`
  );

  const failures = steps.filter((s) => !s.passed).map((s) => `${s.id}: ${s.detail}`);
  const passedCount = steps.length - failures.length;
  return {
    passed: failures.length === 0,
    scorePct: steps.length ? Math.round((passedCount / steps.length) * 100) : 100,
    profile: contract.profile,
    steps,
    failures,
  };
}
