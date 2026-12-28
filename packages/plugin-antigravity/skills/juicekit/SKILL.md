---
name: juicekit-game-ui
description: Build polished HTML5, Canvas, and WebGL game HUDs, procedural Web Audio, touch controls, meta loops, and portal shells with JuiceKit by AlamiaSoft.
---

# JuiceKit by AlamiaSoft — Antigravity Skill

## Workflow
1. Call `list_components` to discover real Free/Pro registry components (or run `npx @alamiasoft/juicekit-cli create --starter arcade-canvas|platformer-kaplay|phaser-scene|three-arena`).
2. Call `get_theme_tokens` for the requested preset or Primary/Secondary/Accent hex trio.
3. Call `scaffold_game_shell` (or `get_component`) to pull verified, zero-dependency `.jui-*` source code.
4. For **KAPLAY.js v3001** games (incl. Google AI Studio & vertical-feed titles), activate the companion **`juicekit-kaplay-game`** skill (`https://juicekit.gamepad.win/SKILL-KAPLAY.md`) and use `@alamiasoft/juicekit-kaplay >= 0.1.1`.
5. Run `audit_game` or `npx @alamiasoft/juicekit-cli verify --dir dist` (target **Grade S >= 95/100**) and export with `npx @alamiasoft/juicekit-cli export --target pwa|gamepad-win|poki|crazygames|android-twa`.

## Mandatory Engineering Invariants
- Include `<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />`.
- Mount UI inside `#juice-overlay` (`pointer-events: none` on root, `pointer-events: auto` / `.jui-interactive` on interactive elements).
- Scope all CSS under `@layer juicekit { ... }` with `.jui-*` prefix and logical RTL CSS properties.
- Use a non-overlapping 3-band flex layout (top HUD bar + `flex: 1; min-height: 0` stage + static bottom touch control deck hidden on `@media (pointer: fine) and (min-width: 920px)`).
- Touch targets must be `>= 44×44px` with `touch-action: none`, `try/catch` around `setPointerCapture`, and explicit `pointerId` tracking.
- Reuse `@alamiasoft/juicekit-shell-core` (`StageController`, `ObjectPool`, `HapticsManager`, `BackStackManager`, `I18nManager`, `mountShell`) and preserve `feed:engage` / `feed:disengage` / `feed:pause` / `feed:resume` compatibility for vertical swipe feeds (`play.gamepad.win`).
- Default to offline-safe system fonts (`fontMode: "system"`).
- Unlock Web Audio on first user gesture and auto-resume on `visibilitychange` (`suspended` / `interrupted`).
- Honor `prefers-reduced-motion: reduce` and pair cleanly with the `gamepad-studio` plugin for 60 FPS Playtest DVR capture, sprite slicing, and baked `.wav` SFX.
