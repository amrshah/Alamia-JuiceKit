# Vanilla Canvas 2D Starter — AI Agent Guide

## Files
- `src/config.json`: theme, audio pack, avatar radius, points per tap.
- `src/stages.json`: stage targets and star thresholds.
- `src/systems/stage-progression.ts`: reusable progression engine.
- `src/main.ts`: DPR-scaled `requestAnimationFrame` loop with clamped `dt`.

## Rules When Extending
1. Always clamp `dt` with `Math.min((now - last) / 1000, 0.05)`.
2. Keep `#jk-hud-slot` docked above the `<canvas>` stage.
3. Run `npx @alamiasoft/juicekit-cli audit .` after edits.
