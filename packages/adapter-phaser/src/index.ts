export interface PhaserJuiceLike {
  hud: {
    score: { add(pts: number, opts?: { x?: number; y?: number; crit?: boolean }): number };
    hp: { set(cur: number, max?: number): void };
  };
  audio: { play(hook: string): void };
  fx: {
    flyCoins(x: number, y: number, count?: number): void;
    flash(color?: string, durationMs?: number): void;
    shake(intensity?: number): void;
  };
  on(event: string, handler: (payload: unknown) => void): () => void;
}

export interface PhaserSceneLike {
  sys?: { game?: { canvas?: HTMLCanvasElement } };
  cameras?: {
    main?: {
      scrollX: number;
      scrollY: number;
      zoom: number;
      width: number;
      height: number;
      shake?(durationMs: number, intensity: number): void;
    };
  };
  scene?: {
    pause?(): void;
    resume?(): void;
  };
}

export interface PhaserJuiceBridge {
  toScreen(worldX: number, worldY: number): { x: number; y: number };
  score(
    points: number,
    worldX?: number,
    worldY?: number,
    opts?: { crit?: boolean; coins?: number; hook?: string }
  ): number;
  hp(current: number, max?: number): void;
  damage(amount: number, opts?: { shake?: number; flash?: string; hook?: string }): number;
  shake(intensity?: number): void;
  pause(paused: boolean): void;
  destroy(): void;
}

export function attachJuiceToPhaserScene(
  scene: PhaserSceneLike,
  opts: { juice: PhaserJuiceLike; maxHp?: number; reducedMotion?: boolean }
): PhaserJuiceBridge {
  const { juice } = opts;
  let maxHp = opts.maxHp ?? 100;
  let currentHp = maxHp;
  const reducedMotion = opts.reducedMotion ?? false;

  const toScreen = (worldX: number, worldY: number) => {
    const cam = scene.cameras?.main;
    const canvas = scene.sys?.game?.canvas;
    const rect = canvas?.getBoundingClientRect?.() ?? {
      left: 0,
      top: 0,
      width: cam?.width ?? 1280,
      height: cam?.height ?? 720,
    };
    if (!cam) return { x: rect.left + worldX, y: rect.top + worldY };

    const sx = (worldX - cam.scrollX) * (cam.zoom || 1);
    const sy = (worldY - cam.scrollY) * (cam.zoom || 1);
    return {
      x: rect.left + (sx / Math.max(1, cam.width)) * rect.width,
      y: rect.top + (sy / Math.max(1, cam.height)) * rect.height,
    };
  };

  const shake = (intensity = 0.012): void => {
    if (reducedMotion) return;
    scene.cameras?.main?.shake?.(180, intensity);
    juice.fx.shake(Math.min(1.5, Math.max(0.25, intensity * 60)));
  };

  let modalPaused = false;
  let feedPaused = false;
  let manualPaused = false;
  let effectivePaused = false;

  const syncPause = (force = false): void => {
    const next = modalPaused || feedPaused || manualPaused;
    if (force || next !== effectivePaused) {
      effectivePaused = next;
      if (next) scene.scene?.pause?.();
      else scene.scene?.resume?.();
    }
  };

  const unsubs = [
    juice.on('modal:open', () => {
      modalPaused = true;
      syncPause();
    }),
    juice.on('modal:close', () => {
      modalPaused = false;
      syncPause();
    }),
    juice.on('feed:disengage', () => {
      feedPaused = true;
      syncPause();
    }),
    juice.on('feed:engage', () => {
      feedPaused = false;
      syncPause();
    }),
    juice.on('feed:pause', () => {
      feedPaused = true;
      syncPause();
    }),
    juice.on('feed:resume', () => {
      feedPaused = false;
      syncPause();
    }),
  ];

  return {
    toScreen,
    score: (points, worldX, worldY, sOpts) => {
      const pt =
        typeof worldX === 'number' && typeof worldY === 'number'
          ? toScreen(worldX, worldY)
          : undefined;
      const total = juice.hud.score.add(points, {
        ...(pt ? { x: pt.x, y: pt.y } : {}),
        ...(sOpts?.crit ? { crit: true } : {}),
      });
      if (sOpts?.coins && pt) juice.fx.flyCoins(pt.x, pt.y, sOpts.coins);
      if (sOpts?.hook) juice.audio.play(sOpts.hook);
      else if (sOpts?.coins) juice.audio.play('coin');
      return total;
    },
    hp: (current, nextMax) => {
      if (typeof nextMax === 'number' && nextMax > 0) maxHp = nextMax;
      currentHp = Math.max(0, Math.min(maxHp, current));
      juice.hud.hp.set(currentHp, maxHp);
    },
    damage: (amount, dOpts) => {
      currentHp = Math.max(0, currentHp - Math.max(0, amount));
      juice.hud.hp.set(currentHp, maxHp);
      juice.audio.play(dOpts?.hook ?? 'hit');
      if (dOpts?.flash) juice.fx.flash(dOpts.flash, 120);
      shake(dOpts?.shake ?? 0.012);
      return currentHp;
    },
    shake,
    pause: (paused) => {
      manualPaused = paused;
      syncPause(true);
    },
    destroy: () => {
      for (const u of unsubs) u();
      unsubs.length = 0;
    },
  };
}
