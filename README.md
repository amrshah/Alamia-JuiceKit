# JuiceKit *(by AlamiaSoft)* — Open-Core MIT Edition

> **The shadcn + Game Experience Kit for HTML5, Playable Ads & AI-Built Games.**  
> Zero-dependency headless Game UI, procedural Web Audio, GEC v1.0 retention loops, 26-check automated QA (`audit_game`, Grade S–D), and BYO-art skinning.

- **Repository:** https://github.com/amrshah/Alamia-JuiceKit
- **Portal & Live CDN:** https://juicekit.gamepad.win
- **AI Docs:** [`llms.txt`](https://juicekit.gamepad.win/llms.txt) · [`llms-full.txt`](https://juicekit.gamepad.win/llms-full.txt) · [`SKILL.md`](https://juicekit.gamepad.win/SKILL.md)
- **Remote HTTP MCP:** `https://juicekit.gamepad.win/api/mcp`
- **License:** MIT (this repository contains ONLY the free, open-core MIT packages and 18 free registry entries).

## What's Included (MIT)
- **`@alamiasoft/juicekit`** (`packages/core`) — Zero-dep core engine (`ThemeEngine`, `AudioEngine`, `JuiceBus`, `SafeStore`, GEC v1.0 runtime, WebMCP bridge, Gamepad API, Share-Card).
- **19 Free Registry Entries** (`packages/registry`) — Core tokens/audio + 17 free HUD/control/flow/shell widgets (incl. `touch-gesture-pad`, supports `{ unstyled: true, slots }` headless mode).
- **`@alamiasoft/juicekit-cli`** (`packages/cli`) — `npx juicekit` installer (`init`, `add`, `theme`, `font`, `skin`, `art`, `gec`, `audit`).
- **`@alamiasoft/juicekit-mcp`** (`packages/mcp-server`) — 8-tool Stdio & HTTP MCP server.
- **`@alamiasoft/juicekit-qa`** (`packages/qa`) — 26-check `audit_game` (`craftScore` Grade S–D), 9-Gate Certifier, and Playtest Bot Runner.
- **`@alamiasoft/juicekit-art`** (`packages/art`) — Tool-agnostic BYO-art Skin Forge (`skin import`).
- **`@alamiasoft/juicekit-shell-core`** (`packages/shell-core`) — Free MIT runtime shell primitives (`StageController`, `ObjectPool`, `HapticsManager`, `BackStackManager`, `I18nManager`, `mountShell`).
- **Thin Engine Adapters** (`@alamiasoft/juicekit-kaplay`, `@alamiasoft/juicekit-phaser`, `@alamiasoft/juicekit-three`) — Zero-dep adapters with `modal:open/close` and vertical-feed (`feed:engage/disengage/pause/resume`) auto-pause support.

## JuiceKit Pro
Looking for the 16 commercial meta/monetization/tabletop/QA widgets (`daily-streak-wheel`, `shop-upgrade-grid`, `level-select-grid`, `revive-ad-gate`, `card-hand-fan`, `radar-minimap`, `portal-storage-adapter`, `dev-qa-hud`, etc.)? Learn more at https://juicekit.gamepad.win.

## Quick Verification
```bash
pnpm install
pnpm run build
pnpm test
```
