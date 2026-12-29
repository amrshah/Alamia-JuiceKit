# Arcade Catcher Template — AI Agent Guide

## Composed Systems
- `src/systems/wave-director.ts`: spawns gem, golden, and hazard waves defined in `src/stages.json`.
- `src/systems/difficulty-curve.ts`: ramps falling speed over elapsed time.
- `src/systems/collectibles-powerups.ts`: grants timed 2x score multiplier on golden catches.
