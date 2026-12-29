# Phaser 3 Scene Starter — AI Agent Guide

## Files
- `src/config.json`: theme, audio pack, hit score.
- `src/stages.json`: stage targets and star thresholds.
- `src/systems/stage-progression.ts`: reusable progression engine.
- `src/main.ts`: Phaser 3 `PlayScene` wired through `attachJuiceToPhaserScene`.

## Rules When Extending
1. Route score popups and camera shake through `this.bridge`.
2. Keep `#jk-hud-slot` docked (`docked: true`).
3. Run `npx @alamiasoft/juicekit-cli audit .` after edits.
