# AI Agent Rules — `Alamia-JuiceKit` (Public MIT Open-Core Repository)

> **STOP — READ BEFORE WRITING ANY FILE HERE.**

1. **Public MIT Repository Only:** Everything committed to `amrshah/Alamia-JuiceKit` is **publicly visible under the MIT License**.
2. **Forbidden Content:** NEVER write, commit, or store any of the following in this repository:
   - JuiceKit **Pro** component source code or `"tier": "pro"` manifests
   - Commercial apps/infrastructure (`apps/edge`, `apps/docs`, `wrangler.jsonc`, `wrangler.toml`)
   - API keys or secrets (e.g., `jk_live_*`)
   - Internal business notes, private chat logs, scratch files, or screenshots
3. **Upstream Export Source:** This repository is generated cleanly from the private monorepo (`Alamia-JuiceKit-Pro`) via `scripts/export-oss.mjs`. Do not add Pro/commercial features here.
4. **Mandatory Check Before Commit:** Always run `pnpm run oss:guard` plus `pnpm run build && pnpm test && pnpm run lint && pnpm run format:check` before committing or pushing.
