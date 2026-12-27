export interface Vec3Like {
  x: number;
  y: number;
  z: number;
  clone?(): Vec3Like;
  project?(camera: unknown): Vec3Like;
}

export interface ThreeCameraLike {
  aspect?: number;
  updateProjectionMatrix?(): void;
}

export interface ThreeRendererLike {
  domElement: HTMLCanvasElement;
  setPixelRatio?(dpr: number): void;
  setSize?(width: number, height: number, updateStyle?: boolean): void;
}

export interface ThreeJuiceLike {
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

export interface ThreeJuiceBridge {
  projectToScreen(vec: Vec3Like): { x: number; y: number; visible: boolean };
  score(
    points: number,
    vec?: Vec3Like,
    opts?: { crit?: boolean; coins?: number; hook?: string }
  ): number;
  hp(current: number, max?: number): void;
  damage(amount: number, opts?: { shake?: number; flash?: string; hook?: string }): number;
  resize(width: number, height: number): void;
  setPaused(paused: boolean): void;
  isPaused(): boolean;
  destroy(): void;
}

export function attachJuiceToThree(opts: {
  renderer: ThreeRendererLike;
  camera: ThreeCameraLike;
  juice: ThreeJuiceLike;
  maxHp?: number;
  reducedMotion?: boolean;
}): ThreeJuiceBridge {
  const { renderer, camera, juice } = opts;
  let modalPaused = false;
  let feedPaused = false;
  let manualPaused = false;
  const isEffectivePaused = () => modalPaused || feedPaused || manualPaused;
  let maxHp = opts.maxHp ?? 100;
  let currentHp = maxHp;
  const reducedMotion = opts.reducedMotion ?? false;

  const projectToScreen = (vec: Vec3Like): { x: number; y: number; visible: boolean } => {
    const rect = renderer.domElement?.getBoundingClientRect?.() ?? {
      left: 0,
      top: 0,
      width: 1280,
      height: 720,
    };
    const projected = vec.clone && vec.project ? (vec.clone().project?.(camera) ?? vec) : vec;
    const visible = projected.z >= -1 && projected.z <= 1;
    return {
      x: rect.left + (projected.x * 0.5 + 0.5) * rect.width,
      y: rect.top + (-projected.y * 0.5 + 0.5) * rect.height,
      visible,
    };
  };

  const unsubs = [
    juice.on('modal:open', () => {
      modalPaused = true;
    }),
    juice.on('modal:close', () => {
      modalPaused = false;
    }),
    juice.on('feed:disengage', () => {
      feedPaused = true;
    }),
    juice.on('feed:engage', () => {
      feedPaused = false;
    }),
    juice.on('feed:pause', () => {
      feedPaused = true;
    }),
    juice.on('feed:resume', () => {
      feedPaused = false;
    }),
  ];

  return {
    projectToScreen,
    score: (points, vec, sOpts) => {
      const pt = vec ? projectToScreen(vec) : undefined;
      const total = juice.hud.score.add(points, {
        ...(pt && pt.visible ? { x: pt.x, y: pt.y } : {}),
        ...(sOpts?.crit ? { crit: true } : {}),
      });
      if (sOpts?.coins && pt?.visible) juice.fx.flyCoins(pt.x, pt.y, sOpts.coins);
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
      if (!reducedMotion) juice.fx.shake(dOpts?.shake ?? 0.7);
      return currentHp;
    },
    resize: (width, height) => {
      const dpr = Math.min(typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, 2);
      renderer.setPixelRatio?.(dpr);
      renderer.setSize?.(width, height, false);
      camera.aspect = width / Math.max(1, height);
      camera.updateProjectionMatrix?.();
    },
    setPaused: (next) => {
      manualPaused = next;
    },
    isPaused: () => isEffectivePaused(),
    destroy: () => {
      for (const u of unsubs) u();
      unsubs.length = 0;
    },
  };
}
