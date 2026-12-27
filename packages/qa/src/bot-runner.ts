import type { WebMcpBridge } from '@alamiasoft/juicekit-schema';

export interface BotRunOptions {
  maxTicks?: number;
  softLockThreshold?: number;
  preferRevive?: boolean;
  actions?: ReadonlyArray<string>;
}

export interface BotRunReport {
  passed: boolean;
  ticksRun: number;
  modalsHandled: number;
  softLocksDetected: string[];
  finalHud: Record<string, unknown>;
}

export class BotPlaytestRunner {
  run(bridge: WebMcpBridge, opts?: BotRunOptions): BotRunReport {
    const maxTicks = opts?.maxTicks ?? 40;
    const softLockThreshold = opts?.softLockThreshold ?? 4;
    const preferRevive = opts?.preferRevive ?? true;
    const actions = opts?.actions ?? ['bot:move', 'bot:tap', 'bot:fire'];

    let modalsHandled = 0;
    let stuckModal: string | null = null;
    let stuckCount = 0;
    const softLocksDetected: string[] = [];

    for (let tick = 0; tick < maxTicks; tick++) {
      const modal = bridge.getActiveModal();
      if (modal) {
        if (modal === stuckModal) {
          stuckCount += 1;
        } else {
          stuckModal = modal;
          stuckCount = 1;
        }

        if (stuckCount >= softLockThreshold) {
          softLocksDetected.push(`Modal "${modal}" remained stuck for ${stuckCount} ticks`);
          break;
        }

        const handled =
          modal === 'revive'
            ? bridge.triggerReviveChoice(preferRevive ? 'revive' : 'give-up')
            : bridge.closeModal();
        if (handled) modalsHandled += 1;
        continue;
      }

      stuckModal = null;
      stuckCount = 0;
      const action = actions[tick % actions.length] ?? 'bot:tap';
      bridge.dispatchAction(action, { tick });
    }

    return {
      passed: softLocksDetected.length === 0,
      ticksRun: Math.min(maxTicks, softLocksDetected.length > 0 ? stuckCount : maxTicks),
      modalsHandled,
      softLocksDetected,
      finalHud: bridge.getHudSnapshot(),
    };
  }
}
