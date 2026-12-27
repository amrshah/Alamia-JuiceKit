---
name: juicekit-game-ui
description: Build polished HTML5, Canvas, and WebGL game HUDs, procedural Web Audio, touch controls, meta loops, and portal shells with JuiceKit by AlamiaSoft.
---

# JuiceKit by AlamiaSoft — Antigravity Skill

## Workflow
1. Call `list_components` to discover real Free/Pro registry components.
2. Call `get_theme_tokens` for the requested preset or Primary/Secondary/Accent hex trio.
3. Call `scaffold_game_shell` (or `get_component`) to pull verified, zero-dependency `.jui-*` source code.
4. Always run `audit_game` on the generated HTML/JS before handing back to the user.

## Mandatory Engineering Invariants
- Include `<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />`.
- Mount UI inside `#juice-overlay` (`pointer-events: none` on root, `pointer-events: auto` / `.jui-interactive` on interactive elements).
- Scope all CSS under `@layer juicekit { ... }` with `.jui-*` prefix and logical RTL CSS properties.
- Touch targets must be `>= 44×44px` with `touch-action: none` and explicit `pointerId` tracking.
- Default to offline-safe system fonts (`fontMode: "system"`).
- Unlock Web Audio on first user gesture and auto-resume on `visibilitychange` (`suspended` / `interrupted`).
- Pair cleanly with the `gamepad-studio` plugin for 60 FPS Playtest DVR capture, sprite slicing, and baked `.wav` SFX.
