# `@alamiasoft/juicekit-mcp`

Stdio and HTTP/SSE **Model Context Protocol (MCP)** server for **JuiceKit by AlamiaSoft** — bundles the offline Free MIT component registry (18 free entries, zero Pro source) so `npx @alamiasoft/juicekit-mcp` works out of the box with Claude Code, Cursor, Codex, and Antigravity.

- **License:** MIT
- **Remote HTTP MCP:** `https://juicekit.gamepad.win/api/mcp`
- **Docs & AI Spec:** https://juicekit.gamepad.win/docs/ai
- **Repository:** https://github.com/amrshah/Alamia-JuiceKit

## 8 Exposed Tools

- `list_components`
- `get_component`
- `get_theme_tokens`
- `scaffold_game_shell`
- `generate_audio_hook`
- `audit_game`
- `generate_experience_contract`
- `verify_experience_journey`

## MCP Client Config (Stdio)

```json
{
  "mcpServers": {
    "juicekit": {
      "command": "npx",
      "args": ["-y", "@alamiasoft/juicekit-mcp"]
    }
  }
}
```
