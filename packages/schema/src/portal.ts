import { z } from 'zod';
import { PORTAL_DRIVERS } from './constants.js';

export const PortalDriverSchema = z.enum(PORTAL_DRIVERS);

export const HouseAdItemSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  tagline: z.string().min(1),
  ctaLabel: z.string().min(1),
  ctaUrl: z.string().url(),
  accentColor: z.string().optional(),
});
export type HouseAdItem = z.infer<typeof HouseAdItemSchema>;

export const AdResultSchema = z.object({
  rewarded: z.boolean(),
  source: z.enum(['network', 'admob', 'house-ad', 'skipped']),
});
export type AdResult = z.infer<typeof AdResultSchema>;

export interface StorageLike {
  get(key: string): string | null;
  set(key: string, value: string): void;
  remove(key: string): void;
}

export interface PortalAdapter {
  readonly driver: z.infer<typeof PortalDriverSchema>;
  readonly storage: StorageLike;
  init(): Promise<void>;
  loadingFinished(): void;
  gameplayStart(): void;
  gameplayStop(): void;
  happyTime(): void;
  showRewardedAd(opts?: { fallbackHouseAds?: HouseAdItem[] }): Promise<AdResult>;
  onBackButton?(handler: () => boolean): () => void;
  onPauseChange?(handler: (paused: boolean) => void): () => void;
  submitScore?(boardId: string, score: number): Promise<void>;
  unlockAchievement?(id: string): Promise<void>;
  purchaseProduct?(sku: string): Promise<{ ok: boolean }>;
}

export interface VoiceTransport {
  connect(roomId: string): Promise<void>;
  disconnect(): Promise<void>;
  setMuted(muted: boolean): void;
  sendVoiceClip(audio: Blob): Promise<void>;
}

export interface WebMcpBridge {
  getState(): Record<string, unknown>;
  getHudSnapshot(): Record<string, unknown>;
  getActiveModal(): string | null;
  getSafeArea(): { top: number; right: number; bottom: number; left: number };
  dispatchAction(action: string, payload?: Record<string, unknown>): boolean;
  triggerReviveChoice(choice: 'revive' | 'give-up'): boolean;
  closeModal(): boolean;
  getFlowState?(): { stage: string; levelId: number; outcome?: 'win' | 'fail' | null };
  getProgress?(): Record<string, unknown>;
  canClaimDailyReward?(): boolean;
  simulateReopen?(): Record<string, unknown>;
}
