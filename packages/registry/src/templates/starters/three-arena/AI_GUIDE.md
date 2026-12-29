# Three.js 3D Arena Starter — AI Agent Guide

## Files
- `src/config.json`: theme, audio pack, tap points.
- `src/stages.json`: stage targets and star thresholds.
- `src/systems/stage-progression.ts`: reusable progression engine.
- `src/main.ts`: Three.js WebGL renderer paired with `@alamiasoft/juicekit-three`.

## Rules When Extending
1. Always clamp `dt` with `Math.min((now - last) / 1000, 0.05)` and cap DPR at 2.
2. Keep `#jk-hud-slot` docked above the WebGL viewport.
3. Run `npx @alamiasoft/juicekit-cli audit .` after edits.
