# Side-Scroller Runner (KAPLAY) — AI Guide

Landscape `800×480` multi-tier side-scrolling auto-runner template wired to `@alamiasoft/juicekit-kaplay`, `@alamiasoft/juicekit-shell-core`, and 3 pure-TS systems (`stage-progression`, `difficulty-curve`, `collectibles-powerups`).

## Quick Customization
- **Speed, gravity & jump tuning:** Edit `src/config.json` (`baseScrollSpeed`, `gravity`, `jumpVelocity`, `lives`, `theme`).
- **Zone progression:** Edit `src/stages.json` (`Emerald Coast` → `Neon Foundry` → `Sky Citadel`).
- **Adding boss chases or archetypes:** Extend `src/main.ts` (or split into `track.ts` / `renderer.ts`) using `wave-director` and `economy-rewards` when bundled via `juicekit template create --blueprint`.
- **Pitch-escalating audio:** Call `Juice.audio.play('coin', { pitchStep: Math.min(chain, 12) })` or `k.juice.score(pts, pos, { hook: 'coin', pitchStep })`.
