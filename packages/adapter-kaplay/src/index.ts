export type ResponsiveStageMode = 'letterbox' | 'expand-safe' | 'adaptive-grid';

export interface ResponsiveStageResult {
  mode: ResponsiveStageMode;
  logicalWidth: number;
  logicalHeight: number;
  scale: number;
  offsetX: number;
  offsetY: number;
  isDesktopWide: boolean;
}

export function computeResponsiveStage(opts: {
  mode: ResponsiveStageMode;
  viewportWidth: number;
  viewportHeight: number;
  baseWidth: number;
  baseHeight: number;
  maxExpandAspect?: number;
}): ResponsiveStageResult {
  const vw = Math.max(1, opts.viewportWidth);
  const vh = Math.max(1, opts.viewportHeight);
  const bw = Math.max(1, opts.baseWidth);
  const bh = Math.max(1, opts.baseHeight);
  const maxAspect = opts.maxExpandAspect ?? 2.1;
  const isDesktopWide = vw >= 920;

  if (opts.mode === 'adaptive-grid') {
    const logicalWidth = Math.max(320, Math.round(vw));
    const logicalHeight = Math.max(480, Math.round(vh));
    return {
      mode: 'adaptive-grid',
      logicalWidth,
      logicalHeight,
      scale: 1,
      offsetX: 0,
      offsetY: 0,
      isDesktopWide,
    };
  }

  if (opts.mode === 'expand-safe') {
    const viewAspect = vw / vh;
    const baseAspect = bw / bh;
    if (viewAspect >= baseAspect) {
      const clampedAspect = Math.min(maxAspect, viewAspect);
      const logicalWidth = Math.round(bh * clampedAspect);
      const scale = Math.min(vw / logicalWidth, vh / bh);
      return {
        mode: 'expand-safe',
        logicalWidth,
        logicalHeight: bh,
        scale,
        offsetX: (vw - logicalWidth * scale) * 0.5,
        offsetY: (vh - bh * scale) * 0.5,
        isDesktopWide,
      };
    }
    const clampedInv = Math.min(maxAspect, vh / vw);
    const logicalHeight = Math.round(bw * clampedInv);
    const scale = Math.min(vw / bw, vh / logicalHeight);
    return {
      mode: 'expand-safe',
      logicalWidth: bw,
      logicalHeight,
      scale,
      offsetX: (vw - bw * scale) * 0.5,
      offsetY: (vh - logicalHeight * scale) * 0.5,
      isDesktopWide,
    };
  }

  // letterbox (default for fixed-fairness arcade/platformer stages)
  const scale = Math.min(vw / bw, vh / bh);
  return {
    mode: 'letterbox',
    logicalWidth: bw,
    logicalHeight: bh,
    scale,
    offsetX: (vw - bw * scale) * 0.5,
    offsetY: (vh - bh * scale) * 0.5,
    isDesktopWide,
  };
}

export interface OneWayCollisionLike {
  target: { is(tag: string): boolean; pos?: Vec2Like };
  normal?: Vec2Like;
  preventResolution(): void;
}

export interface OneWayEntityLike {
  pos: Vec2Like;
  vel?: Vec2Like;
  onBeforePhysicsResolve?: (cb: (col: OneWayCollisionLike) => void) => void;
}

export function attachOneWayPlatformPhysics(
  entity: OneWayEntityLike,
  platformTag = 'platform'
): void {
  entity.onBeforePhysicsResolve?.((col) => {
    if (!col.target.is(platformTag)) return;
    const vy = entity.vel?.y ?? 0;
    const targetY = col.target.pos?.y;
    const jumpingUp = vy < -5;
    const belowTop = typeof targetY === 'number' && entity.pos.y > targetY + 12;
    const sideOrHead = col.normal !== undefined && col.normal.y > -0.4;
    if (jumpingUp || belowTop || sideOrHead) {
      col.preventResolution();
    }
  });
}

export interface Vec2Like {
  x: number;
  y: number;
}

export type KaplayKeyName =
  | 'left'
  | 'right'
  | 'up'
  | 'down'
  | 'space'
  | 'shift'
  | 'a'
  | 'd'
  | 'w'
  | 's'
  | 'e'
  | 'j'
  | 'k'
  | 'x'
  | 'z';

export interface JuiceLike {
  hud: {
    score: {
      add(points: number, opts?: { x?: number; y?: number; crit?: boolean }): number;
      get(): number;
      reset(): void;
    };
    hp: {
      set(current: number, max?: number): void;
      get(): { current: number; max: number };
    };
  };
  audio: {
    play(
      hook: string,
      opts?: { volume?: number; step?: number; pitchStep?: number; throttle?: boolean }
    ): void;
    setMuted?(muted: boolean): void;
  };
  fx: {
    flyCoins(x: number, y: number, count?: number): void;
    flash(color?: string, durationMs?: number): void;
    shake(intensity?: number): void;
  };
  emit(event: string, payload?: unknown): void;
  on(event: string, handler: (payload: unknown) => void): () => void;
}

export interface ExperienceFlowLike {
  completeLevel?(result: {
    won: boolean;
    score: number;
    stars?: number;
    coinsEarned?: number;
  }): unknown;
  pause?(): unknown;
  resume?(): unknown;
}

export interface KaplayContextLike {
  canvas: HTMLCanvasElement;
  dt(): number;
  shake(intensity?: number): void;
  add(comps: never[]): unknown;
  pos(x: number, y: number): unknown;
  circle(radius: number): unknown;
  color(r: number, g: number, b: number): unknown;
  opacity(value: number): unknown;
  z(layer: number): unknown;
  isKeyDown?(key: KaplayKeyName): boolean;
  isKeyPressed?(key: KaplayKeyName): boolean;
}

export interface KaplayBurstOptions {
  color?: [number, number, number];
  count?: number;
  speed?: number;
  size?: number;
  life?: number;
  z?: number;
}

export interface KaplayInputSnapshot {
  moveX: number;
  moveY: number;
  jump: boolean;
  jumpPressed: boolean;
  shoot: boolean;
  shootPressed: boolean;
  specialPressed: boolean;
}

export interface KaplayJuicePluginOptions {
  juice: JuiceLike;
  flow?: ExperienceFlowLike;
  width: number;
  height: number;
  maxHp?: number;
  reducedMotion?: boolean;
  onWin?: (payload: { score: number; stars: number; coinsEarned: number }) => void;
  onLose?: (payload: { score: number; canRevive: boolean }) => void;
}

export interface KaplayJuiceApi {
  toScreen(worldPos: Vec2Like): Vec2Like;
  score(
    points: number,
    worldPos?: Vec2Like,
    opts?: { crit?: boolean; coins?: number; hook?: string; pitchStep?: number }
  ): number;
  sfx(
    hook: string,
    opts?: { volume?: number; step?: number; pitchStep?: number; throttle?: boolean }
  ): void;
  hp(current: number, max?: number): void;
  getHp(): { current: number; max: number };
  damage(
    amount: number,
    opts?: { shake?: number; hitstopMs?: number; flash?: string; hook?: string }
  ): number;
  hitstop(ms: number): void;
  stepDt(rawDt?: number): number;
  shake(intensity?: number): void;
  burst(worldPos: Vec2Like, opts?: KaplayBurstOptions): void;
  pause(paused: boolean): void;
  isPaused(): boolean;
  setReducedMotion(reduced: boolean): void;
  isReducedMotion(): boolean;
  setTimeScale(scale: number): void;
  setTouchAxis(dx: number, dy?: number): void;
  setTouchAction(action: 'jump' | 'shoot' | 'special', held: boolean): void;
  input(): KaplayInputSnapshot;
  win(payload: { score: number; stars?: number; coinsEarned?: number }): void;
  lose(payload: { score: number; canRevive?: boolean }): void;
  destroy(): void;
}

export function createKaplayJuicePlugin(opts: KaplayJuicePluginOptions) {
  const { juice, flow, width, height } = opts;
  let paused = false;
  let modalPaused = false;
  let feedPaused = false;
  let manualPaused = false;
  let reducedMotion = opts.reducedMotion ?? false;
  let timeScale = 1;
  let hitstopSec = 0;
  let maxHp = opts.maxHp ?? 100;
  let currentHp = maxHp;

  let touchX = 0;
  let touchY = 0;
  const touchHeld = { jump: false, shoot: false, special: false };
  const touchEdge = { jump: false, shoot: false, special: false };

  return function kaplayJuicePlugin(k: KaplayContextLike): { juice: KaplayJuiceApi } {
    const unsubs: Array<() => void> = [];
    const windowKeysDown = new Set<string>();
    const windowKeysPressed = new Set<string>();

    const normalizeKey = (e: KeyboardEvent): string | null => {
      const code = (e.code ?? '').toLowerCase();
      const key = (e.key ?? '').toLowerCase();
      if (code === 'arrowleft' || key === 'arrowleft') return 'left';
      if (code === 'arrowright' || key === 'arrowright') return 'right';
      if (code === 'arrowup' || key === 'arrowup') return 'up';
      if (code === 'arrowdown' || key === 'arrowdown') return 'down';
      if (code === 'space' || key === ' ') return 'space';
      if (code === 'shiftleft' || code === 'shiftright' || key === 'shift') return 'shift';
      if (code.startsWith('key') && code.length === 4) return code.slice(3);
      return key || null;
    };

    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      const onKeyDown = (e: KeyboardEvent) => {
        const target = e.target as { tagName?: string } | null;
        const tag = target?.tagName?.toUpperCase() ?? '';
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
        const kName = normalizeKey(e);
        if (!kName) return;
        if (
          kName === 'left' ||
          kName === 'right' ||
          kName === 'up' ||
          kName === 'down' ||
          kName === 'space'
        ) {
          e.preventDefault?.();
        }
        if (!windowKeysDown.has(kName)) windowKeysPressed.add(kName);
        windowKeysDown.add(kName);
      };
      const onKeyUp = (e: KeyboardEvent) => {
        const kName = normalizeKey(e);
        if (kName) windowKeysDown.delete(kName);
      };
      const onBlur = () => {
        windowKeysDown.clear();
        windowKeysPressed.clear();
      };
      window.addEventListener('keydown', onKeyDown);
      window.addEventListener('keyup', onKeyUp);
      window.addEventListener('blur', onBlur);
      unsubs.push(() => {
        window.removeEventListener('keydown', onKeyDown);
        window.removeEventListener('keyup', onKeyUp);
        window.removeEventListener('blur', onBlur);
      });
    }

    const toScreen = (worldPos: Vec2Like): Vec2Like => {
      const rect = k.canvas?.getBoundingClientRect?.() ?? {
        left: 0,
        top: 0,
        width,
        height,
      };
      const canvasAspect = rect.width / Math.max(1, rect.height);
      const worldAspect = width / Math.max(1, height);
      let drawW = rect.width;
      let drawH = rect.height;
      let offX = rect.left;
      let offY = rect.top;

      if (canvasAspect > worldAspect) {
        drawW = rect.height * worldAspect;
        offX = rect.left + (rect.width - drawW) * 0.5;
      } else {
        drawH = rect.width / worldAspect;
        offY = rect.top + (rect.height - drawH) * 0.5;
      }

      return {
        x: offX + (worldPos.x / Math.max(1, width)) * drawW,
        y: offY + (worldPos.y / Math.max(1, height)) * drawH,
      };
    };

    const stepDt = (rawDt?: number): number => {
      if (paused) return 0;
      const clamped = Math.min(Math.max(0, rawDt ?? k.dt()), 0.05);
      if (hitstopSec > 0) {
        hitstopSec = Math.max(0, hitstopSec - clamped);
        return 0;
      }
      return clamped * timeScale;
    };

    const shake = (intensity = 6): void => {
      if (reducedMotion) return;
      k.shake(intensity);
      juice.fx.shake(Math.min(1.5, Math.max(0.25, intensity / 10)));
    };

    const burst = (worldPos: Vec2Like, bOpts: KaplayBurstOptions = {}): void => {
      const [r, g, b] = bOpts.color ?? [186, 230, 253];
      const baseCount = bOpts.count ?? 10;
      const count = reducedMotion ? Math.min(4, baseCount) : baseCount;
      const baseSpeed = bOpts.speed ?? 150;
      const baseSize = bOpts.size ?? 4;
      const baseLife = bOpts.life ?? 0.36;
      const zLayer = bOpts.z ?? 35;

      for (let i = 0; i < count; i++) {
        const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
        const spd = baseSpeed * (0.55 + Math.random() * 0.7);
        const vx = Math.cos(ang) * spd;
        const vy = Math.sin(ang) * spd - 36;
        const maxLife = baseLife * (0.8 + Math.random() * 0.4);
        let life = maxLife;
        let px = worldPos.x;
        let py = worldPos.y;

        (k.add as (comps: unknown[]) => unknown)([
          k.pos(px, py),
          k.circle(baseSize * (0.75 + Math.random() * 0.6)),
          k.color(r, g, b),
          k.opacity(1),
          k.z(zLayer),
          'jk-fx',
          {
            update(this: { pos: { x: number; y: number }; opacity: number; destroy(): void }) {
              if (paused) return;
              const dt = Math.min(k.dt(), 0.05) * timeScale;
              life -= dt;
              px += vx * dt;
              py += vy * dt;
              this.pos.x = px;
              this.pos.y = py;
              this.opacity = Math.max(0, life / maxLife);
              if (life <= 0) this.destroy();
            },
          },
        ]);
      }
    };

    const sfx = (
      hook: string,
      sOpts?: { volume?: number; step?: number; pitchStep?: number; throttle?: boolean }
    ): void => {
      if (sOpts) juice.audio.play(hook, sOpts);
      else juice.audio.play(hook);
    };

    const score = (
      points: number,
      worldPos?: Vec2Like,
      sOpts?: { crit?: boolean; coins?: number; hook?: string; pitchStep?: number }
    ): number => {
      const screen = worldPos ? toScreen(worldPos) : undefined;
      const total = juice.hud.score.add(points, {
        ...(screen ? { x: screen.x, y: screen.y } : {}),
        ...(sOpts?.crit ? { crit: true } : {}),
      });
      if (sOpts?.coins && sOpts.coins > 0 && screen) {
        juice.fx.flyCoins(screen.x, screen.y, sOpts.coins);
      }
      const audioOpts = sOpts?.pitchStep !== undefined ? { pitchStep: sOpts.pitchStep } : undefined;
      if (sOpts?.hook) {
        sfx(sOpts.hook, audioOpts);
      } else if (sOpts?.crit) {
        sfx('crit', audioOpts);
      } else if (sOpts?.coins) {
        sfx('coin', audioOpts);
      }
      return total;
    };

    const hp = (current: number, nextMax?: number): void => {
      if (typeof nextMax === 'number' && nextMax > 0) maxHp = nextMax;
      currentHp = Math.max(0, Math.min(maxHp, current));
      juice.hud.hp.set(currentHp, maxHp);
    };

    const damage = (
      amount: number,
      dOpts?: { shake?: number; hitstopMs?: number; flash?: string; hook?: string }
    ): number => {
      currentHp = Math.max(0, currentHp - Math.max(0, amount));
      juice.hud.hp.set(currentHp, maxHp);
      juice.audio.play(dOpts?.hook ?? 'hit');
      if (dOpts?.hitstopMs && !reducedMotion) {
        hitstopSec = Math.max(hitstopSec, dOpts.hitstopMs / 1000);
      }
      if (dOpts?.flash) {
        juice.fx.flash(dOpts.flash, 120);
      }
      shake(dOpts?.shake ?? 7);
      return currentHp;
    };

    const syncPause = (): void => {
      paused = modalPaused || feedPaused || manualPaused;
      if (paused) {
        windowKeysDown.clear();
        windowKeysPressed.clear();
      }
    };

    const pause = (nextPaused: boolean): void => {
      manualPaused = nextPaused;
      syncPause();
      if (nextPaused) flow?.pause?.();
      else flow?.resume?.();
    };

    const readKeyDown = (keys: KaplayKeyName[]): boolean =>
      keys.some((key) => windowKeysDown.has(key) || Boolean(k.isKeyDown?.(key)));
    const readKeyPressed = (keys: KaplayKeyName[]): boolean =>
      keys.some((key) => windowKeysPressed.has(key) || Boolean(k.isKeyPressed?.(key)));

    const input = (): KaplayInputSnapshot => {
      let moveX = touchX;
      let moveY = touchY;
      if (readKeyDown(['left', 'a'])) moveX -= 1;
      if (readKeyDown(['right', 'd'])) moveX += 1;
      if (readKeyDown(['up', 'w'])) moveY -= 1;
      if (readKeyDown(['down', 's'])) moveY += 1;

      try {
        const pads = typeof navigator !== 'undefined' ? navigator.getGamepads?.() : undefined;
        const pad = pads?.[0];
        if (pad) {
          const ax = pad.axes?.[0] ?? 0;
          const ay = pad.axes?.[1] ?? 0;
          if (Math.abs(ax) > 0.2) moveX += ax;
          if (Math.abs(ay) > 0.2) moveY += ay;
        }
      } catch {
        // Ignore restricted gamepad access
      }

      moveX = Math.max(-1, Math.min(1, moveX));
      moveY = Math.max(-1, Math.min(1, moveY));

      const jumpPressed = touchEdge.jump || readKeyPressed(['up', 'w', 'k', 'x']);
      const shootPressed = touchEdge.shoot || readKeyPressed(['space', 'j', 'z']);
      const specialPressed = touchEdge.special || readKeyPressed(['shift', 'e']);

      touchEdge.jump = false;
      touchEdge.shoot = false;
      touchEdge.special = false;
      windowKeysPressed.clear();

      return {
        moveX,
        moveY,
        jump: touchHeld.jump || readKeyDown(['up', 'w', 'k', 'x']),
        jumpPressed,
        shoot: touchHeld.shoot || readKeyDown(['space', 'j', 'z']),
        shootPressed,
        specialPressed,
      };
    };

    const win = (payload: { score: number; stars?: number; coinsEarned?: number }): void => {
      const stars = payload.stars ?? 3;
      const coinsEarned = payload.coinsEarned ?? 50;
      flow?.completeLevel?.({ won: true, score: payload.score, stars, coinsEarned });
      juice.emit('stage:clear', { stage: 1, stars, score: payload.score });
      juice.audio.play('victory');
      opts.onWin?.({ score: payload.score, stars, coinsEarned });
    };

    const lose = (payload: { score: number; canRevive?: boolean }): void => {
      const canRevive = payload.canRevive ?? true;
      flow?.completeLevel?.({ won: false, score: payload.score });
      juice.emit('player:dead', { score: payload.score, canRevive });
      juice.audio.play('defeat');
      opts.onLose?.({ score: payload.score, canRevive });
    };

    unsubs.push(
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
      })
    );

    const api: KaplayJuiceApi = {
      toScreen,
      score,
      sfx,
      hp,
      getHp: () => ({ current: currentHp, max: maxHp }),
      damage,
      hitstop: (ms: number) => {
        if (!reducedMotion && ms > 0) hitstopSec = Math.max(hitstopSec, ms / 1000);
      },
      stepDt,
      shake,
      burst,
      pause,
      isPaused: () => paused,
      setReducedMotion: (reduced: boolean) => {
        reducedMotion = reduced;
      },
      isReducedMotion: () => reducedMotion,
      setTimeScale: (scale: number) => {
        timeScale = Math.max(0.1, Math.min(4, scale));
      },
      setTouchAxis: (dx: number, dy = 0) => {
        touchX = Math.max(-1, Math.min(1, dx));
        touchY = Math.max(-1, Math.min(1, dy));
      },
      setTouchAction: (action, held) => {
        if (held && !touchHeld[action]) touchEdge[action] = true;
        touchHeld[action] = held;
      },
      input,
      win,
      lose,
      destroy: () => {
        for (const u of unsubs) u();
        unsubs.length = 0;
      },
    };

    return { juice: api };
  };
}
