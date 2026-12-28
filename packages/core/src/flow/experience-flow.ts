import type {
  ExperienceContract,
  ExperienceMode,
  ExperienceTestPlan,
  ExperienceTestStep,
  GecProfile,
  GecStage,
  InputProfile,
  WebMcpBridge,
} from '@alamiasoft/juicekit-schema';
import type { AudioEngine } from '../audio/audio-engine.js';
import type { JuiceBus } from '../bus/juice-bus.js';
import { SafeStore } from '../storage/safe-store.js';

export const GEC_VERSION = '1.0' as const;

export const GEC_STAGES = [
  'launch',
  'home',
  'daily-reward',
  'level-select',
  'pre-game',
  'playing',
  'paused',
  'result',
  'post-game',
] as const;

export const GEC_PROFILES = [
  'arcade-meta',
  'daily-puzzle',
  'card-table',
  'kids-safe',
  'minimal-ad',
] as const;

export const INPUT_PROFILES = ['direct-touch', 'dpad-action', 'hybrid'] as const;
export const EXPERIENCE_MODES = ['arcade', 'arcade-meta', 'custom'] as const;

export function createExperienceContract(opts: {
  gameId: string;
  title: string;
  profile?: GecProfile;
  experienceMode?: ExperienceMode;
  inputProfile?: InputProfile;
  totalLevels?: number;
  orientation?: 'portrait' | 'landscape' | 'any';
}): ExperienceContract {
  const profile: GecProfile = opts.profile ?? 'arcade-meta';
  const experienceMode: ExperienceMode =
    opts.experienceMode ?? (profile === 'minimal-ad' ? 'arcade' : 'arcade-meta');
  const inputProfile: InputProfile = opts.inputProfile ?? 'direct-touch';
  const totalLevels = opts.totalLevels ?? (profile === 'minimal-ad' ? 1 : 10);
  const orientation = opts.orientation ?? 'any';
  const storageKey = `jui_gec_${opts.gameId.replace(/[^a-zA-Z0-9_-]/g, '_')}`;

  const presets: Record<
    GecProfile,
    Pick<ExperienceContract, 'stages' | 'presentation' | 'audio'>
  > = {
    'arcade-meta': {
      stages: {
        splashMaxMs: 1200,
        homeHasContinue: true,
        dailyReward: { enabled: true, streakDays: 7, preventDuplicateClaim: true },
        levelSelect: { enabled: true, totalLevels, allowReplay: true },
        preGameTutorialOnce: true,
        pauseMenu: true,
        postGameUnlockNext: true,
      },
      audio: { bgmEnabled: true, sfxEnabled: true, rememberMute: true, gestureUnlock: true },
      presentation: { celebrationStyle: 'energetic', failTone: 'encouraging' },
    },
    'daily-puzzle': {
      stages: {
        splashMaxMs: 900,
        homeHasContinue: true,
        dailyReward: { enabled: true, streakDays: 7, preventDuplicateClaim: true },
        levelSelect: { enabled: true, totalLevels, allowReplay: true },
        preGameTutorialOnce: true,
        pauseMenu: true,
        postGameUnlockNext: true,
      },
      audio: { bgmEnabled: true, sfxEnabled: true, rememberMute: true, gestureUnlock: true },
      presentation: { celebrationStyle: 'calm', failTone: 'encouraging' },
    },
    'card-table': {
      stages: {
        splashMaxMs: 1000,
        homeHasContinue: true,
        dailyReward: { enabled: false, streakDays: 7, preventDuplicateClaim: true },
        levelSelect: { enabled: false, totalLevels: 1, allowReplay: true },
        preGameTutorialOnce: true,
        pauseMenu: true,
        postGameUnlockNext: false,
      },
      audio: { bgmEnabled: true, sfxEnabled: true, rememberMute: true, gestureUnlock: true },
      presentation: { celebrationStyle: 'calm', failTone: 'competitive' },
    },
    'kids-safe': {
      stages: {
        splashMaxMs: 1200,
        homeHasContinue: true,
        dailyReward: { enabled: false, streakDays: 7, preventDuplicateClaim: true },
        levelSelect: { enabled: true, totalLevels, allowReplay: true },
        preGameTutorialOnce: true,
        pauseMenu: true,
        postGameUnlockNext: false,
      },
      audio: { bgmEnabled: true, sfxEnabled: true, rememberMute: true, gestureUnlock: true },
      presentation: { celebrationStyle: 'playful', failTone: 'gentle' },
    },
    'minimal-ad': {
      stages: {
        splashMaxMs: 500,
        homeHasContinue: false,
        dailyReward: { enabled: false, streakDays: 1, preventDuplicateClaim: true },
        levelSelect: { enabled: false, totalLevels: 1, allowReplay: true },
        preGameTutorialOnce: true,
        pauseMenu: false,
        postGameUnlockNext: false,
      },
      audio: { bgmEnabled: false, sfxEnabled: true, rememberMute: true, gestureUnlock: true },
      presentation: { celebrationStyle: 'minimal', failTone: 'encouraging' },
    },
  };

  const chosen = presets[profile];
  return {
    gecVersion: GEC_VERSION,
    gameId: opts.gameId,
    title: opts.title,
    profile,
    experienceMode,
    inputProfile,
    orientation,
    stages: chosen.stages,
    audio: chosen.audio,
    persistence: {
      storageKey,
      saveProgress: true,
      saveSettings: true,
      saveRewards: chosen.stages.dailyReward.enabled,
    },
    accessibility: {
      minContrastRatio: 4.5,
      reducedMotionSupport: true,
      minTouchTargetPx: 44,
    },
    presentation: chosen.presentation,
  };
}

export function generateExperienceTestPlan(contract: ExperienceContract): ExperienceTestPlan {
  const steps: ExperienceTestStep[] = [
    {
      id: 'launch-to-home',
      stage: 'launch',
      action: 'gec:launch',
      expect: `Splash completes within ${contract.stages.splashMaxMs}ms and lands on home`,
    },
  ];
  if (contract.stages.dailyReward.enabled) {
    steps.push({
      id: 'daily-reward-claim',
      stage: 'daily-reward',
      action: 'gec:claim-reward',
      expect: 'Daily reward claims once and rejects duplicate claim on same UTC date',
    });
  } else {
    steps.push({
      id: 'daily-reward-disabled',
      stage: 'daily-reward',
      action: 'assert:no-daily-reward',
      expect: 'Daily reward is disabled and unavailable for this profile',
    });
  }
  if (contract.stages.levelSelect.enabled) {
    steps.push({
      id: 'level-select',
      stage: 'level-select',
      action: 'gec:select-level',
      expect: 'Player can select unlocked level 1 from level select',
    });
  }
  steps.push({
    id: 'start-playing',
    stage: 'pre-game',
    action: 'gec:start',
    expect: 'Game transitions from pre-game to active playing state',
  });
  if (contract.stages.pauseMenu) {
    steps.push({
      id: 'pause-and-resume',
      stage: 'paused',
      action: 'gec:pause -> gec:resume',
      expect: 'Game pauses cleanly and resumes to active playing state',
    });
  }
  steps.push({
    id: 'complete-level-win',
    stage: 'result',
    action: 'gec:win',
    expect: `Shows ${contract.presentation.celebrationStyle} win result and records score/stars`,
  });
  steps.push({
    id: 'post-game-progression',
    stage: 'post-game',
    action: 'gec:post-game',
    expect:
      contract.stages.postGameUnlockNext && contract.stages.levelSelect.totalLevels > 1
        ? 'Unlocks next level and updates progression'
        : 'Returns cleanly with updated player stats',
  });
  steps.push({
    id: 'reopen-continue',
    stage: 'home',
    action: 'gec:reopen',
    expect: 'Hydrates persisted progress, reward state, and audio settings on reopen',
  });
  return { gecVersion: GEC_VERSION, gameId: contract.gameId, profile: contract.profile, steps };
}

export interface LevelProgressEntry {
  bestScore: number;
  stars: number;
  completed: boolean;
}

export interface PlayerSettingsState {
  muted: boolean;
  musicMuted: boolean;
  reducedMotion: boolean;
  musicVolume?: number;
  sfxVolume?: number;
}

export interface PlayerProgressState {
  currentLevel: number;
  highestUnlockedLevel: number;
  levels: Record<string, LevelProgressEntry>;
  totalCoins: number;
  achievements: string[];
  seenTutorials: string[];
  lastRewardClaimDate: string | null;
  streakDay: number;
  settings: PlayerSettingsState;
}

export interface DailyRewardClaimResult {
  claimed: boolean;
  streakDay: number;
  coinsAwarded: number;
  alreadyClaimed?: boolean;
}

export interface ProgressStoreOptions {
  storageKey: string;
  store?: SafeStore;
  clock?: () => Date;
}

function utcDateKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function defaultProgress(): PlayerProgressState {
  return {
    currentLevel: 1,
    highestUnlockedLevel: 1,
    levels: {},
    totalCoins: 0,
    achievements: [],
    seenTutorials: [],
    lastRewardClaimDate: null,
    streakDay: 0,
    settings: {
      muted: false,
      musicMuted: false,
      reducedMotion: false,
      musicVolume: 1,
      sfxVolume: 0.85,
    },
  };
}

export class ProgressStore {
  readonly storageKey: string;
  private readonly store: SafeStore;
  private readonly clock: () => Date;
  private state: PlayerProgressState;

  constructor(opts: ProgressStoreOptions) {
    this.storageKey = opts.storageKey;
    this.store = opts.store ?? new SafeStore();
    this.clock = opts.clock ?? (() => new Date());
    this.state = this.load();
  }

  load(): PlayerProgressState {
    const raw = this.store.getJSON<Partial<PlayerProgressState>>(this.storageKey, {});
    const def = defaultProgress();
    this.state = {
      currentLevel:
        typeof raw.currentLevel === 'number' && raw.currentLevel >= 1 ? raw.currentLevel : 1,
      highestUnlockedLevel:
        typeof raw.highestUnlockedLevel === 'number' && raw.highestUnlockedLevel >= 1
          ? raw.highestUnlockedLevel
          : 1,
      levels: raw.levels && typeof raw.levels === 'object' ? { ...raw.levels } : {},
      totalCoins: typeof raw.totalCoins === 'number' ? raw.totalCoins : 0,
      achievements: Array.isArray(raw.achievements) ? [...raw.achievements] : [],
      seenTutorials: Array.isArray(raw.seenTutorials) ? [...raw.seenTutorials] : [],
      lastRewardClaimDate:
        typeof raw.lastRewardClaimDate === 'string' ? raw.lastRewardClaimDate : null,
      streakDay: typeof raw.streakDay === 'number' ? raw.streakDay : 0,
      settings: { ...def.settings, ...(raw.settings ?? {}) },
    };
    return this.getState();
  }

  save(): void {
    this.store.setJSON(this.storageKey, this.state);
  }

  reset(): PlayerProgressState {
    this.store.remove(this.storageKey);
    this.state = defaultProgress();
    return this.getState();
  }

  getState(): PlayerProgressState {
    return {
      ...this.state,
      levels: { ...this.state.levels },
      achievements: [...this.state.achievements],
      seenTutorials: [...this.state.seenTutorials],
      settings: { ...this.state.settings },
    };
  }

  isReturningPlayer(): boolean {
    if (this.state.currentLevel > 1 || this.state.highestUnlockedLevel > 1) return true;
    return Object.values(this.state.levels).some((l) => l.completed);
  }

  getHomeCtaLabel(): string {
    return this.isReturningPlayer() ? `Continue Level ${this.state.currentLevel}` : 'Play';
  }

  canClaimDailyReward(now?: Date): boolean {
    const today = utcDateKey(now ?? this.clock());
    return this.state.lastRewardClaimDate !== today;
  }

  claimDailyReward(rewardCoins = 50, now?: Date, maxStreakDays = 7): DailyRewardClaimResult {
    const todayDate = now ?? this.clock();
    const today = utcDateKey(todayDate);
    if (this.state.lastRewardClaimDate === today) {
      return {
        claimed: false,
        streakDay: this.state.streakDay,
        coinsAwarded: 0,
        alreadyClaimed: true,
      };
    }

    const yesterday = utcDateKey(new Date(todayDate.getTime() - 86_400_000));
    const nextStreak =
      this.state.lastRewardClaimDate === yesterday
        ? Math.min(maxStreakDays, this.state.streakDay + 1)
        : 1;
    this.state.streakDay = Math.max(1, nextStreak);
    this.state.lastRewardClaimDate = today;
    this.state.totalCoins += Math.max(0, rewardCoins);
    this.save();
    return { claimed: true, streakDay: this.state.streakDay, coinsAwarded: rewardCoins };
  }

  hasSeenTutorial(id: string): boolean {
    return this.state.seenTutorials.includes(id);
  }

  markTutorialSeen(id: string): void {
    if (!this.state.seenTutorials.includes(id)) {
      this.state.seenTutorials.push(id);
      this.save();
    }
  }

  recordLevelResult(
    levelId: number,
    opts: {
      won: boolean;
      score: number;
      stars?: number;
      coinsEarned?: number;
      totalLevels?: number;
    }
  ): PlayerProgressState {
    const key = String(Math.max(1, Math.round(levelId)));
    const prev = this.state.levels[key] ?? { bestScore: 0, stars: 0, completed: false };
    const stars = Math.max(0, Math.min(3, Math.round(opts.stars ?? (opts.won ? 1 : 0))));

    this.state.levels[key] = {
      bestScore: Math.max(prev.bestScore, opts.score),
      stars: Math.max(prev.stars, stars),
      completed: prev.completed || opts.won,
    };

    if (opts.coinsEarned && opts.coinsEarned > 0) {
      this.state.totalCoins += opts.coinsEarned;
    }

    if (opts.won) {
      const maxLevel = opts.totalLevels ?? Number.MAX_SAFE_INTEGER;
      const next = Math.min(maxLevel, Math.max(1, Math.round(levelId)) + 1);
      if (next > this.state.highestUnlockedLevel) {
        this.state.highestUnlockedLevel = next;
      }
      this.state.currentLevel = next;
    } else {
      this.state.currentLevel = Math.max(1, Math.round(levelId));
    }

    this.save();
    return this.getState();
  }

  setSettings(partial: Partial<PlayerSettingsState>): PlayerSettingsState {
    this.state.settings = { ...this.state.settings, ...partial };
    this.save();
    return { ...this.state.settings };
  }
}

export type MusicStyle = 'cozy' | 'arcade' | 'adventure' | 'zen';

export interface ProceduralMusicOptions {
  muted?: boolean;
  bpm?: number;
  notes?: number[];
  volume?: number;
  style?: MusicStyle;
}

const MUSIC_PRESETS: Record<
  MusicStyle,
  { bpm: number; wave: OscillatorType; gain: number; notes: number[] }
> = {
  cozy: {
    bpm: 104,
    wave: 'triangle',
    gain: 0.18,
    notes: [262, 330, 392, 440, 392, 330, 294, 349, 440, 392, 330, 262],
  },
  arcade: {
    bpm: 132,
    wave: 'square',
    gain: 0.14,
    notes: [330, 392, 523, 392, 440, 523, 659, 523, 392, 440, 587, 494],
  },
  adventure: {
    bpm: 118,
    wave: 'triangle',
    gain: 0.18,
    notes: [220, 262, 330, 294, 262, 330, 392, 349, 330, 294, 262, 247],
  },
  zen: {
    bpm: 84,
    wave: 'sine',
    gain: 0.18,
    notes: [262, 294, 330, 392, 440, 523, 440, 392, 330, 294, 330, 262],
  },
};

function clampUnit(v: number): number {
  return Math.max(0, Math.min(1, Number.isFinite(v) ? v : 1));
}

export class ProceduralMusicLoop {
  private muted: boolean;
  private volume: number;
  private style: MusicStyle;
  private bpm: number;
  private wave: OscillatorType;
  private baseGain: number;
  private notes: number[];
  private readonly customBpm?: number;
  private readonly customNotes?: number[];
  private timer: ReturnType<typeof setInterval> | null = null;
  private step = 0;
  private ctx: AudioContext | null = null;
  private limiter: DynamicsCompressorNode | null = null;
  private visBound = false;

  private ensureLimiter(): AudioNode | null {
    if (!this.ctx) return null;
    if (!this.limiter && typeof this.ctx.createDynamicsCompressor === 'function') {
      try {
        const comp = this.ctx.createDynamicsCompressor();
        comp.threshold.setValueAtTime(-12, this.ctx.currentTime);
        comp.knee.setValueAtTime(18, this.ctx.currentTime);
        comp.ratio.setValueAtTime(4, this.ctx.currentTime);
        comp.attack.setValueAtTime(0.005, this.ctx.currentTime);
        comp.release.setValueAtTime(0.12, this.ctx.currentTime);
        comp.connect(this.ctx.destination);
        this.limiter = comp;
      } catch {
        this.limiter = null;
      }
    }
    return this.limiter ?? this.ctx.destination;
  }

  private readonly onVis = (): void => {
    if (typeof document === 'undefined') return;
    if (document.hidden) void this.ctx?.suspend?.().catch(() => {});
    else this.resume();
  };

  constructor(opts?: ProceduralMusicOptions) {
    this.muted = opts?.muted ?? false;
    this.volume = clampUnit(opts?.volume ?? 1);
    this.customBpm = opts?.bpm;
    this.customNotes = opts?.notes;
    this.style = opts?.style ?? 'cozy';
    const p = MUSIC_PRESETS[this.style] ?? MUSIC_PRESETS.cozy;
    this.bpm = this.customBpm ?? p.bpm;
    this.wave = p.wave;
    this.baseGain = p.gain;
    this.notes = this.customNotes ?? p.notes;
  }

  isPlaying(): boolean {
    return this.timer !== null;
  }

  getStyle(): MusicStyle {
    return this.style;
  }

  setStyle(style: MusicStyle): void {
    const p = MUSIC_PRESETS[style];
    if (!p) return;
    this.style = style;
    this.bpm = this.customBpm ?? p.bpm;
    this.wave = p.wave;
    this.baseGain = p.gain;
    this.notes = this.customNotes ?? p.notes;
    if (this.timer !== null) {
      this.stop();
      this.start();
    }
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
  }

  setVolume(volume: number): void {
    this.volume = clampUnit(volume);
  }

  getVolume(): number {
    return this.volume;
  }

  resume(): void {
    if (!this.ctx && typeof window !== 'undefined') {
      const Ctor =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (Ctor) {
        try {
          this.ctx = new Ctor();
        } catch {
          return;
        }
      }
    }
    if (
      this.ctx &&
      (this.ctx.state === 'suspended' || (this.ctx.state as string) === 'interrupted')
    ) {
      void this.ctx.resume().catch(() => {});
    }
  }

  start(): void {
    if (this.timer !== null) return;
    if (!this.visBound && typeof document !== 'undefined') {
      this.visBound = true;
      document.addEventListener('visibilitychange', this.onVis);
    }
    const ms = Math.max(180, Math.round((60_000 / this.bpm) * 0.5));
    this.timer = setInterval(() => {
      if (
        this.muted ||
        this.volume <= 0.001 ||
        typeof window === 'undefined' ||
        (typeof document !== 'undefined' && document.hidden)
      ) {
        return;
      }
      const Ctor =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      try {
        if (!this.ctx) this.ctx = new Ctor();
        if (this.ctx.state !== 'running') return;
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        const freq = this.notes[this.step % this.notes.length] ?? 262;
        const isBass = this.step % 4 === 0;
        this.step += 1;
        osc.type = isBass ? 'triangle' : this.wave;
        osc.frequency.setValueAtTime(isBass ? freq * 0.5 : freq, now);
        gain.gain.setValueAtTime(this.baseGain * this.volume, now);
        gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.28);
        osc.connect(gain);
        gain.connect(this.ensureLimiter() ?? this.ctx.destination);
        osc.start();
        osc.stop(now + 0.3);
      } catch {
        // Safe no-op in headless/restricted browsers
      }
    }, ms);
    if (typeof this.timer === 'object' && 'unref' in this.timer) this.timer.unref();
  }

  stop(): void {
    if (this.timer !== null) {
      clearInterval(this.timer);
      this.timer = null;
    }
    if (this.visBound && typeof document !== 'undefined') {
      this.visBound = false;
      document.removeEventListener('visibilitychange', this.onVis);
    }
  }
}

export interface ExperienceFlowOptions {
  contract: ExperienceContract;
  store?: ProgressStore;
  bus?: JuiceBus;
  audio?: AudioEngine;
  clock?: () => Date;
}

export interface FlowSnapshot {
  stage: GecStage;
  levelId: number;
  outcome: 'win' | 'fail' | null;
  lastScore: number;
  lastStars: number;
  homeCtaLabel: string;
  canClaimDailyReward: boolean;
}

export class ExperienceFlow {
  readonly contract: ExperienceContract;
  readonly store: ProgressStore;
  private readonly bus?: JuiceBus;
  private readonly audio?: AudioEngine;
  private readonly clock: () => Date;

  private stage: GecStage = 'launch';
  private levelId: number;
  private outcome: 'win' | 'fail' | null = null;
  private lastScore = 0;
  private lastStars = 0;

  constructor(opts: ExperienceFlowOptions) {
    this.contract = opts.contract;
    this.clock = opts.clock ?? (() => new Date());
    this.store =
      opts.store ??
      new ProgressStore({ storageKey: opts.contract.persistence.storageKey, clock: this.clock });
    this.bus = opts.bus;
    this.audio = opts.audio;
    this.levelId = this.store.getState().currentLevel;
  }

  private setStage(next: GecStage): GecStage {
    const prev = this.stage;
    this.stage = next;
    this.bus?.emit('flow:change', { from: prev, to: next, levelId: this.levelId });
    return this.stage;
  }

  finishLaunch(): GecStage {
    this.levelId = this.store.getState().currentLevel;
    return this.setStage('home');
  }

  openDailyReward(): GecStage {
    if (!this.contract.stages.dailyReward.enabled) return this.stage;
    return this.setStage('daily-reward');
  }

  claimDailyReward(coins = 50): DailyRewardClaimResult {
    if (!this.contract.stages.dailyReward.enabled) {
      return { claimed: false, streakDay: 0, coinsAwarded: 0 };
    }
    const res = this.store.claimDailyReward(
      coins,
      this.clock(),
      this.contract.stages.dailyReward.streakDays
    );
    if (res.claimed) {
      this.audio?.play('coin');
      this.bus?.emit('reward:claim', res);
      this.bus?.emit('progress:save', this.store.getState());
    }
    return res;
  }

  openLevelSelect(): GecStage {
    if (!this.contract.stages.levelSelect.enabled) return this.stage;
    return this.setStage('level-select');
  }

  selectLevel(levelId: number): boolean {
    const st = this.store.getState();
    const max = this.contract.stages.levelSelect.totalLevels;
    if (levelId < 1 || levelId > max || levelId > st.highestUnlockedLevel) return false;
    this.levelId = levelId;
    this.setStage('pre-game');
    return true;
  }

  startLevel(levelId?: number): GecStage {
    if (levelId !== undefined) {
      const st = this.store.getState();
      if (levelId >= 1 && levelId <= st.highestUnlockedLevel) this.levelId = levelId;
    }
    this.outcome = null;
    this.audio?.resume?.();
    return this.setStage('playing');
  }

  pause(): GecStage {
    if (!this.contract.stages.pauseMenu || this.stage !== 'playing') return this.stage;
    return this.setStage('paused');
  }

  resume(): GecStage {
    if (this.stage !== 'paused') return this.stage;
    return this.setStage('playing');
  }

  completeLevel(opts: {
    won: boolean;
    score: number;
    stars?: number;
    coinsEarned?: number;
  }): GecStage {
    const stars = Math.max(0, Math.min(3, Math.round(opts.stars ?? (opts.won ? 1 : 0))));
    this.outcome = opts.won ? 'win' : 'fail';
    this.lastScore = opts.score;
    this.lastStars = stars;
    this.store.recordLevelResult(this.levelId, {
      won: opts.won,
      score: opts.score,
      stars,
      coinsEarned: opts.coinsEarned,
      totalLevels: this.contract.stages.levelSelect.totalLevels,
    });
    this.audio?.play(opts.won ? 'victory' : 'defeat');
    this.bus?.emit('progress:save', this.store.getState());
    return this.setStage('result');
  }

  advancePostGame(): GecStage {
    const st = this.store.getState();
    this.levelId = st.currentLevel;
    this.bus?.emit('level:unlock', { highestUnlockedLevel: st.highestUnlockedLevel });
    return this.setStage('post-game');
  }

  goHome(): GecStage {
    this.levelId = this.store.getState().currentLevel;
    return this.setStage('home');
  }

  simulateReopen(): PlayerProgressState {
    const hydrated = this.store.load();
    this.levelId = hydrated.currentLevel;
    this.outcome = null;
    this.setStage('home');
    return hydrated;
  }

  canClaimDailyReward(): boolean {
    if (!this.contract.stages.dailyReward.enabled) return false;
    return this.store.canClaimDailyReward(this.clock());
  }

  getSnapshot(): FlowSnapshot {
    return {
      stage: this.stage,
      levelId: this.levelId,
      outcome: this.outcome,
      lastScore: this.lastScore,
      lastStars: this.lastStars,
      homeCtaLabel: this.store.getHomeCtaLabel(),
      canClaimDailyReward: this.canClaimDailyReward(),
    };
  }

  createWebMcpAdapter(base?: Partial<WebMcpBridge>): WebMcpBridge {
    return {
      getState: () => ({
        ...(base?.getState?.() ?? {}),
        flow: this.getSnapshot(),
      }),
      getHudSnapshot: () => base?.getHudSnapshot?.() ?? { score: this.lastScore },
      getActiveModal: () => base?.getActiveModal?.() ?? null,
      getSafeArea: () => base?.getSafeArea?.() ?? { top: 0, right: 0, bottom: 0, left: 0 },
      triggerReviveChoice: (choice) => base?.triggerReviveChoice?.(choice) ?? false,
      closeModal: () => base?.closeModal?.() ?? false,
      getFlowState: () => ({ stage: this.stage, levelId: this.levelId, outcome: this.outcome }),
      getProgress: () => this.store.getState() as unknown as Record<string, unknown>,
      canClaimDailyReward: () => this.canClaimDailyReward(),
      simulateReopen: () => this.simulateReopen() as unknown as Record<string, unknown>,
      dispatchAction: (action, payload) => {
        switch (action) {
          case 'gec:launch':
            this.finishLaunch();
            return true;
          case 'gec:home':
            this.goHome();
            return true;
          case 'gec:claim-reward':
            return this.claimDailyReward(Number(payload?.coins ?? 50)).claimed;
          case 'gec:select-level':
            return this.selectLevel(Number(payload?.levelId ?? 1));
          case 'gec:start':
            this.startLevel(payload?.levelId !== undefined ? Number(payload.levelId) : undefined);
            return true;
          case 'gec:pause':
            return this.pause() === 'paused';
          case 'gec:resume':
            return this.resume() === 'playing';
          case 'gec:win':
            this.completeLevel({
              won: true,
              score: Number(payload?.score ?? 500),
              stars: Number(payload?.stars ?? 3),
              coinsEarned: Number(payload?.coinsEarned ?? 20),
            });
            return true;
          case 'gec:fail':
            this.completeLevel({
              won: false,
              score: Number(payload?.score ?? 0),
              stars: 0,
            });
            return true;
          case 'gec:post-game':
            this.advancePostGame();
            return true;
          case 'gec:reopen':
            this.simulateReopen();
            return true;
          default:
            return base?.dispatchAction?.(action, payload) ?? false;
        }
      },
    };
  }
}

export function createExperience(
  contract: ExperienceContract,
  opts?: Omit<ExperienceFlowOptions, 'contract'> & { music?: ProceduralMusicOptions }
): { flow: ExperienceFlow; store: ProgressStore; music: ProceduralMusicLoop } {
  const store =
    opts?.store ??
    new ProgressStore({ storageKey: contract.persistence.storageKey, clock: opts?.clock });
  const flow = new ExperienceFlow({ ...opts, contract, store });
  const music = new ProceduralMusicLoop({
    muted: !contract.audio.bgmEnabled || store.getState().settings.musicMuted,
    volume: store.getState().settings.musicVolume ?? 1,
    ...opts?.music,
  });
  return { flow, store, music };
}
