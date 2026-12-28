import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

describe('Antigravity Plugin Bundle', () => {
  it('contains valid plugin.json, mcp_config.json, logo, skill, and rules', () => {
    const manifest = JSON.parse(readFileSync(join(root, 'plugin.json'), 'utf8')) as {
      name: string;
      displayName: string;
      logo: string;
      suggestedPrompts: string[];
    };
    expect(manifest.name).toBe('juicekit');
    expect(manifest.displayName).toContain('AlamiaSoft');
    expect(manifest.suggestedPrompts.length).toBeGreaterThanOrEqual(2);
    expect(existsSync(join(root, manifest.logo))).toBe(true);

    const mcp = JSON.parse(readFileSync(join(root, 'mcp_config.json'), 'utf8')) as {
      mcpServers: { juicekit: { command: string; args: string[] } };
    };
    expect(mcp.mcpServers.juicekit.args).toContain('@alamiasoft/juicekit-mcp');
    expect(readFileSync(join(root, 'skills/juicekit/SKILL.md'), 'utf8')).toContain('audit_game');
    const kaplaySkill = readFileSync(join(root, 'skills/juicekit-kaplay-game/SKILL.md'), 'utf8');
    expect(kaplaySkill).toContain('createKaplayJuicePlugin');
    expect(kaplaySkill).toContain('mountKaplayAdapter');
    expect(kaplaySkill).toContain('feed:disengage');
    expect(kaplaySkill).toContain('Grade S');
    expect(existsSync(join(root, 'rules/AGENTS.md'))).toBe(true);
  });
});
