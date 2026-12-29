# KAPLAY Arcade Starter — AI Agent Guide

## Files
- `src/config.json`: theme, audio pack, `inputProfile`, movement physics.
- `src/stages.json`: stage IDs, names, target scores, and star thresholds.
- `src/systems/stage-progression.ts`: pure-TS stage unlock, checkpoint, and star engine.
- `src/main.ts`: KAPLAY v3001 runtime + GEC v1.1 `mountArcadeShell` + docked HUD.

## Rules When Extending
1. Tune gameplay values in `src/config.json` and `src/stages.json` before changing code.
2. Keep `#jk-hud-slot` docked (`docked: true`) so overlays never overlap gameplay.
3. Preserve `window.__JUICEKIT_WEBMCP__` and `Juice.audio.resume()` on first user gesture.
4. Run `npx @alamiasoft/juicekit-cli audit .` after edits.
