# `@alamiasoft/juicekit-qa`

Automated QA linter, portable **9-Gate Certifier**, GEC Experience Journey Runner, and autonomous WebMCP playtest bot runner for **JuiceKit by AlamiaSoft**.

- **License:** MIT
- **Docs & Portal:** https://juicekit.gamepad.win
- **Repository:** https://github.com/amrshah/Alamia-JuiceKit

## Install

```bash
npm install -D @alamiasoft/juicekit-qa
```

## Exports

- `auditGame(htmlOrSource)` — 26 checks + `craftScore` (`Grade S–D`), covering safe areas, `>= 44px` touch targets, `touch-action: none`, `setPointerCapture` guards, AudioContext unlock, modal scrolling, contrast ink, wrapping buttons, DPR scaling, `dt` clamping, and SDK script loading.
- `certifyGamePackage(input)` — portable 9-gate release certification checklist (including Gate 9 GEC experience verification).
- `runExperienceJourney(contract, driver)` — verifies launch, daily reward double-claim protection, level progression, pause/resume, and reopen persistence.
- `BotPlaytestRunner` — drives games through `window.__JUICEKIT_WEBMCP__` to detect soft-locks.
