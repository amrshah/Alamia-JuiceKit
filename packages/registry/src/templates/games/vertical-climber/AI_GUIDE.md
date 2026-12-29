# Vertical Climber (KAPLAY) — AI Guide

Rising-lava vertical climber template wired to `@alamiasoft/juicekit-kaplay`, `@alamiasoft/juicekit-shell-core`, and 3 pure-TS systems (`stage-progression`, `difficulty-curve`, `collectibles-powerups`).

## Quick Customization
- Tune `lavaSpeed`, `gravity`, `jumpForce`, and `moveSpeed` in `src/config.json`.
- Edit volcanic spire stages in `src/stages.json`.
- Swap `rect`/`circle` entities for pixel sprites while preserving `'ledge'` and `'ember'` collision tags.
