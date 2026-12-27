import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js';
import { executeMcpTool, MCP_TOOL_DEFINITIONS, type McpRuntimeOptions } from './tools.js';

export function createJuiceKitMcpServer(opts: McpRuntimeOptions): Server {
  const server = new Server(
    { name: 'juicekit-mcp', version: '0.1.0' },
    { capabilities: { tools: {} } }
  );

  server.setRequestHandler(ListToolsRequestSchema, async () => ({
    tools: [...MCP_TOOL_DEFINITIONS],
  }));

  server.setRequestHandler(CallToolRequestSchema, async (req) => {
    try {
      const result = executeMcpTool(req.params.name, req.params.arguments ?? {}, opts);
      return {
        content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
      };
    } catch (err) {
      return {
        isError: true,
        content: [
          {
            type: 'text',
            text: err instanceof Error ? err.message : String(err),
          },
        ],
      };
    }
  });

  return server;
}
