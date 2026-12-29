# Match-3 Puzzle Grid Template — AI Agent Guide

## Composed Systems
- `src/systems/stage-progression.ts`: unlocks stages and manages star thresholds.

## Customization Checklist
1. Tune `rows`, `cols`, `tileTypes`, and `pointsPerTile` in `src/config.json`.
2. Set per-stage move budgets (`data.moves`) in `src/stages.json`.
3. Swap `drawRect()` tiles for sprites or custom icons while keeping the board array logic intact.
