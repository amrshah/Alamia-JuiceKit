import { describe, expect, it } from 'vitest';
import { createExperienceContract } from '@alamiasoft/juicekit-schema';
import {
  ExperienceFlow,
  ProceduralMusicLoop,
  ProgressStore,
  createExperience,
} from '../src/flow/experience-flow.js';
import { SafeStore } from '../src/storage/safe-store.js';

function createMemoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear: () => map.clear(),
    getItem: (k: string) => map.get(k) ?? null,
    key: (i: number) => [...map.keys()][i] ?? null,
    removeItem: (k: string) => {
      map.delete(k);
    },
    setItem: (k: string, v: string) => {
      map.set(k, v);
    },
  };
}

describe('GEC v1.0 ExperienceFlow, ProgressStore & ProceduralMusicLoop', () => {
  it('enforces full 9-stage journey, UTC double-claim guard, Continue label, and reopen persistence', () => {
    let now = new Date('2026-12-25T10:00:00.000Z');
    const storage = createMemoryStorage();
    const safeStore = new SafeStore(storage);
    const contract = createExperienceContract({
      gameId: 'star-pop',
      title: 'Star Pop',
      profile: 'arcade-meta',
      totalLevels: 5,
    });
    const store = new ProgressStore({
      storageKey: contract.persistence.storageKey,
      store: safeStore,
      clock: () => now,
    });
    const { flow, music } = createExperience(contract, { store, clock: () => now });

    // Initial state
    expect(flow.getSnapshot().stage).toBe('launch');
    expect(store.getHomeCtaLabel()).toBe('Play');
    expect(store.getState().settings.sfxVolume).toBeGreaterThanOrEqual(0.8);
    expect(contract.experienceMode).toBe('arcade-meta');
    expect(contract.inputProfile).toBe('direct-touch');
    expect(store.hasSeenTutorial('swipe')).toBe(false);
    store.markTutorialSeen('swipe');
    expect(store.hasSeenTutorial('swipe')).toBe(true);

    // Launch -> Home -> Daily reward (first claim succeeds, second same UTC day fails)
    flow.finishLaunch();
    expect(flow.getSnapshot().stage).toBe('home');
    expect(flow.canClaimDailyReward()).toBe(true);
    const claim1 = flow.claimDailyReward(50);
    expect(claim1.claimed).toBe(true);
    expect(claim1.streakDay).toBe(1);
    const claim2 = flow.claimDailyReward(50);
    expect(claim2.claimed).toBe(false);
    expect(claim2.alreadyClaimed).toBe(true);

    // Next UTC day increments streak
    now = new Date('2026-12-26T10:00:00.000Z');
    expect(flow.canClaimDailyReward()).toBe(true);
    const claim3 = flow.claimDailyReward(75);
    expect(claim3.claimed).toBe(true);
    expect(claim3.streakDay).toBe(2);

    // Level select -> Pre-game -> Play -> Pause -> Resume -> Win -> Post-game
    expect(flow.selectLevel(2)).toBe(false); // locked
    expect(flow.selectLevel(1)).toBe(true);
    flow.startLevel();
    expect(flow.pause()).toBe('paused');
    expect(flow.resume()).toBe('playing');
    flow.completeLevel({ won: true, score: 1200, stars: 3, coinsEarned: 30 });
    expect(flow.getSnapshot().stage).toBe('result');
    flow.advancePostGame();
    expect(store.getState().highestUnlockedLevel).toBe(2);
    expect(store.getHomeCtaLabel()).toBe('Continue Level 2');

    // Fresh instance simulates browser reopen using same backing storage
    const reopenedStore = new ProgressStore({
      storageKey: contract.persistence.storageKey,
      store: new SafeStore(storage),
      clock: () => now,
    });
    const reopenedFlow = new ExperienceFlow({ contract, store: reopenedStore, clock: () => now });
    reopenedFlow.simulateReopen();
    expect(reopenedFlow.getSnapshot().stage).toBe('home');
    expect(reopenedFlow.getSnapshot().homeCtaLabel).toBe('Continue Level 2');
    expect(reopenedStore.hasSeenTutorial('swipe')).toBe(true);
    expect(reopenedStore.getState().totalCoins).toBe(155);
    expect(reopenedStore.canClaimDailyReward(now)).toBe(false);

    // Music loop supports style presets, volume control, and headless start/stop
    expect(music.getVolume()).toBe(1);
    music.setVolume(0.4);
    expect(music.getVolume()).toBe(0.4);
    music.setVolume(2);
    expect(music.getVolume()).toBe(1);
    music.setVolume(-1);
    expect(music.getVolume()).toBe(0);
    expect(music.getStyle()).toBe('cozy');
    for (const s of ['arcade', 'adventure', 'zen', 'cozy'] as const) {
      music.setStyle(s);
      expect(music.getStyle()).toBe(s);
    }
    reopenedStore.setSettings({ musicVolume: 0.75, sfxVolume: 0.25 });
    expect(reopenedStore.load().settings.musicVolume).toBe(0.75);
    expect(reopenedStore.load().settings.sfxVolume).toBe(0.25);

    music.start();
    expect(music.isPlaying()).toBe(true);
    music.setStyle('arcade');
    expect(music.isPlaying()).toBe(true);
    music.stop();
    expect(music.isPlaying()).toBe(false);
    const m2 = new ProceduralMusicLoop({ muted: true, style: 'zen' });
    expect(m2.getStyle()).toBe('zen');
    expect(m2.isPlaying()).toBe(false);
  });

  it('disables daily rewards completely on kids-safe profile', () => {
    const contract = createExperienceContract({
      gameId: 'nursery-rhyme',
      title: 'Nursery Rhyme',
      profile: 'kids-safe',
    });
    const store = new ProgressStore({
      storageKey: contract.persistence.storageKey,
      store: new SafeStore(createMemoryStorage()),
    });
    const flow = new ExperienceFlow({ contract, store });
    expect(flow.canClaimDailyReward()).toBe(false);
    expect(flow.claimDailyReward(100).claimed).toBe(false);
  });
});
