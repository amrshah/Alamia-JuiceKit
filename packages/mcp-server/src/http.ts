import { executeMcpTool, MCP_TOOL_DEFINITIONS, type McpRuntimeOptions } from './tools.js';

export interface JsonRpcRequest {
  jsonrpc: '2.0';
  id?: string | number | null;
  method: string;
  params?: Record<string, unknown>;
}

export interface JsonRpcResponse {
  jsonrpc: '2.0';
  id: string | number | null;
  result?: unknown;
  error?: { code: number; message: string };
}

export function handleMcpJsonRpc(req: JsonRpcRequest, opts: McpRuntimeOptions): JsonRpcResponse {
  const id = req.id ?? null;
  try {
    if (req.method === 'initialize') {
      return {
        jsonrpc: '2.0',
        id,
        result: {
          protocolVersion: '2024-11-05',
          serverInfo: { name: 'juicekit-mcp', version: '0.1.0' },
          capabilities: { tools: {} },
        },
      };
    }
    if (req.method === 'tools/list') {
      return {
        jsonrpc: '2.0',
        id,
        result: { tools: [...MCP_TOOL_DEFINITIONS] },
      };
    }
    if (req.method === 'tools/call') {
      const name = String(req.params?.name ?? '');
      const args = (req.params?.arguments as Record<string, unknown> | undefined) ?? {};
      const out = executeMcpTool(name, args, opts);
      return {
        jsonrpc: '2.0',
        id,
        result: {
          content: [{ type: 'text', text: JSON.stringify(out, null, 2) }],
        },
      };
    }
    return {
      jsonrpc: '2.0',
      id,
      error: { code: -32601, message: `Method not found: ${req.method}` },
    };
  } catch (err) {
    return {
      jsonrpc: '2.0',
      id,
      error: { code: -32000, message: err instanceof Error ? err.message : String(err) },
    };
  }
}
