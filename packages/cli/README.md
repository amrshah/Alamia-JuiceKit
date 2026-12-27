# `@alamiasoft/juicekit-cli` (`npx juicekit`)

Official CLI installer and toolkit for **JuiceKit by AlamiaSoft**.

- **License:** MIT
- **Docs & Portal:** https://juicekit.gamepad.win
- **Repository:** https://github.com/amrshah/Alamia-JuiceKit

## Usage

```bash
npx @alamiasoft/juicekit-cli init --engine vanilla --theme cyber
npx @alamiasoft/juicekit-cli list --tier free
npx @alamiasoft/juicekit-cli add score-combo-hud health-stamina-bar arcade-button
npx @alamiasoft/juicekit-cli theme sunset
npx @alamiasoft/juicekit-cli font list
npx @alamiasoft/juicekit-cli font add fantasy-rpg --self-host
npx @alamiasoft/juicekit-cli skin import --format aseprite --out src/game-ui/skin
npx @alamiasoft/juicekit-cli gec init --profile arcade-meta
npx @alamiasoft/juicekit-cli gec verify experience-contract.json
npx @alamiasoft/juicekit-cli audit game.html
```

## Commands

`init`, `login`, `list`, `add`, `theme`, `diff`, `font`, `skin`, `art`, `gec`, `audit`.

> **Tailwind CSS v4 note:** Declare `@layer theme, base, components, utilities, juicekit;` before `@import "tailwindcss";` so `@layer juicekit` styles win cleanly without `!important`.
