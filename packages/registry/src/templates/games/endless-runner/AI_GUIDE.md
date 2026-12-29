# Endless Runner Template — AI Agent Guide

## Composed Systems
- `src/systems/stage-progression.ts`: unlocks stages and emits `stage:clear`.
- `src/systems/difficulty-curve.ts`: scales scroll speed & spawn interval logarithmically.
- `src/systems/collectibles-powerups.ts`: manages `shield` and `magnet` buffs.

## Customization Checklist
1. Tune `lanes`, `baseScrollSpeed`, `lives`, and buff durations in `src/config.json`.
2. Edit stage milestones in `src/stages.json`.
3. Replace geometric shapes with sprites while keeping collision tags (`player`, `obstacle`, `coin`, `powerup`).
