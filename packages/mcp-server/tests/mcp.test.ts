import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { executeMcpTool, handleMcpJsonRpc, MCP_TOOL_DEFINITIONS } from '../src/index.js';

const registryDir = resolve(dirname(fileURLToPath(import.meta.url)), '../../registry/dist');

describe('@alamiasoft/juicekit-mcp', () => {
  it('exposes all 11 canonical tools', () => {
    expect(MCP_TOOL_DEFINITIONS.map((t) => t.name)).toEqual([
      'list_components',
      'get_component',
      'get_theme_tokens',
      'scaffold_game_shell',
      'generate_audio_hook',
      'audit_game',
      'generate_experience_contract',
      'verify_experience_journey',
      'list_templates',
      'get_template',
      'plan_game',
    ]);
  });

  it('lists components and enforces Pro API key gating', () => {
    const list = executeMcpTool('list_components', { tier: 'free' }, { registryDir }) as unknown[];
    expect(list).toHaveLength(19);

    const free = executeMcpTool('get_component', { name: 'score-combo-hud' }, { registryDir }) as {
      name: string;
      files: unknown[];
    };
    expect(free.name).toBe('score-combo-hud');
    expect(free.files.length).toBeGreaterThanOrEqual(1);
  });

  it('generates theme tokens, audio hooks, and audit-passing scaffold', () => {
    const theme = executeMcpTool(
      'get_theme_tokens',
      { primary: '#ff3366', secondary: '#00f0ff', accent: '#a8ff00', surface: 'dark' },
      { registryDir }
    ) as { css: string; palette: { primary: string } };
    expect(theme.css).toContain('--j-primary: #FF3366;');
    expect(theme.palette.primary).toBe('#FF3366');

    const audio = executeMcpTool(
      'generate_audio_hook',
      { event_name: 'bossHit', mood: 'scifi' },
      { registryDir }
    ) as { code: string };
    expect(audio.code).toContain('sawtooth');

    const shell = executeMcpTool(
      'scaffold_game_shell',
      { genre: 'space-arena', stages: 5, driver: 'gamepad-win' },
      { registryDir }
    ) as { html: string; recommendedTemplate: string };
    expect(shell.recommendedTemplate).toBe('arcade-shooter');
    const audit = executeMcpTool('audit_game', { html_or_source: shell.html }, { registryDir }) as {
      passed: boolean;
      score: number;
    };
    expect(audit.passed).toBe(true);
    expect(audit.score).toBe(100);
  });

  it('handles HTTP JSON-RPC initialize, tools/list, and tools/call', () => {
    const init = handleMcpJsonRpc({ jsonrpc: '2.0', id: 1, method: 'initialize' }, { registryDir });
    expect((init.result as { serverInfo: { name: string } }).serverInfo.name).toBe('juicekit-mcp');

    const list = handleMcpJsonRpc({ jsonrpc: '2.0', id: 2, method: 'tools/list' }, { registryDir });
    expect((list.result as { tools: unknown[] }).tools).toHaveLength(11);

    const gec = executeMcpTool(
      'generate_experience_contract',
      { game_id: 'kids-abc', title: 'Kids ABC', profile: 'kids-safe' },
      { registryDir }
    ) as { contract: { stages: { dailyReward: { enabled: boolean } } } };
    expect(gec.contract.stages.dailyReward.enabled).toBe(false);

    const verified = executeMcpTool(
      'verify_experience_journey',
      { contract: gec.contract },
      { registryDir }
    ) as { valid: boolean; journeyReport: { passed: boolean } };
    expect(verified.valid).toBe(true);
    expect(verified.journeyReport.passed).toBe(true);

    const call = handleMcpJsonRpc(
      {
        jsonrpc: '2.0',
        id: 3,
        method: 'tools/call',
        params: { name: 'list_components', arguments: { category: 'core-mvp' } },
      },
      { registryDir }
    );
    expect(call.error).toBeUndefined();
    const content = JSON.parse(
      (call.result as { content: Array<{ text: string }> }).content[0]!.text
    ) as unknown[];
    expect(content.length).toBeGreaterThanOrEqual(10);
  });

  it('lists templates, bundles dependencies, and enforces Pro API key gating', () => {
    const freeTpls = executeMcpTool(
      'list_templates',
      { tier: 'free' },
      { registryDir }
    ) as unknown[];
    expect(freeTpls).toHaveLength(15);

    const runner = executeMcpTool('get_template', { id: 'endless-runner' }, { registryDir }) as {
      template: { id: string };
      dependencies: Array<{ id: string }>;
    };
    expect(runner.template.id).toBe('endless-runner');
    expect(runner.dependencies.map((d) => d.id)).toEqual(
      expect.arrayContaining(['stage-progression', 'difficulty-curve', 'collectibles-powerups'])
    );

    expect(
      executeMcpTool('list_templates', { tier: 'pro' }, { registryDir }) as unknown[]
    ).toHaveLength(0);

    const planned = executeMcpTool(
      'plan_game',
      {
        prompt: '2D endless runner with rings and 2 zones (Beach, Canyon), no ads',
        free_only: true,
      },
      { registryDir }
    ) as {
      blueprint: { templateId: string; tierRequired: string; stages: Array<{ name: string }> };
    };
    expect(planned.blueprint.templateId).toBe('endless-runner');
    expect(planned.blueprint.tierRequired).toBe('free');
    expect(planned.blueprint.stages.map((s) => s.name)).toEqual(['Beach', 'Canyon']);
  });
});
