# `@alamiasoft/juicekit-art` — Tool-Agnostic Skin & Asset Forge

Zero native-dependency skin importer, parametric SVG surface kit, Art Bible prompt compiler, and pluggable `ArtProviderAdapter` (`manual`, `comfyui`, `gemini`, `openai`, `recraft`). **AlamiaSoft hosts zero GPU compute** — buyers use their own art tools, CC0 packs, local GPU, or BYO API keys.

## Supported Import Formats (`npx juicekit skin import`)

| Format | Input | What It Extracts |
| :--- | :--- | :--- |
| **Aseprite** | `<atlas>.json` (+ companion PNG) | Hash/array frames cropped to PNGs + exact `meta.slices[].keys[0].center` CSS 9-slice insets |
| **Kenney.nl / TexturePacker** | `<sheet>.xml` (`<TextureAtlas>`) + PNG | Every `<SubTexture>` cropped to standalone PNG + auto 9-slice insets for panel/button/frame sprites |
| **Figma Export Folder** | Folder with `tokens.json` (W3C `$value`) + SVG/PNG | Maps design tokens into `--j-*` CSS variables + copies assets + generates `skin.css` |
| **AI / ComfyUI Chroma Sheet** | Single `.png` (`#FF00FF` or uniform corner) | Strips chroma/matte, slices via `--grid CxR` or 4-connected BFS, writes transparent PNGs |
| **Generic Folder** | Folder of PNG/SVG/WebP | Copies assets, detects 9-slice insets, emits `skin.json`, `skin.css`, and `qa-sheet.html` |

## Testing With Public CC0 Assets (Zero Cost)

Download any CC0 UI pack from **Kenney.nl** (`https://kenney.nl/assets/category:UI`):
- **UI Pack** (includes `uipack_fixed.xml` / PNG spritesheets)
- **UI Pack: RPG Expansion** (parchment, wood, wax/banner panels)
- **UI Pack: Sci-Fi** (chamfered futuristic panels & meters)

Then run:

```powershell
npx juicekit skin import .\kenney-ui-rpg\Spritesheet\sheet.xml --format kenney --out .\skins\kenney-rpg
```

Inspect the generated `qa-sheet.html` (dark/light checkerboard), `skin.json` (`SkinPackSchema`), and `skin.css` (ready for `Juice.applySkinPack()`).

## Art Bible Prompt Compiler (Works With Any AI Tool)

```powershell
npx juicekit art prompt --style rpg --recipe ui_frame_9slice --subject "Carved oak quest board"
npx juicekit art prompt --style pixel --recipe ui_badge_sheet --subject "RPG loot icons" --provider comfyui
```
