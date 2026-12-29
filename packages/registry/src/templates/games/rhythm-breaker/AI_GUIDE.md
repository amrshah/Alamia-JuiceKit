# Rhythm Breaker (KAPLAY) — AI Guide

Beat-synced grid sweeper template wired to `@alamiasoft/juicekit-kaplay`, `@alamiasoft/juicekit-shell-core`, and 3 pure-TS systems (`stage-progression`, `wave-director`, `difficulty-curve`).

## Quick Customization
- Tune `bpm`, `blockValue`, and `lives` in `src/config.json`.
- Configure harmonic stage milestones and boss waves in `src/stages.json`.
- Extend `sweepBlockAt()` for swipe-line sweeps and matched-color chain bursts.
