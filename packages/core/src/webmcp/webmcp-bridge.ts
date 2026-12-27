import type { WebMcpBridge } from '@alamiasoft/juicekit-schema';

export interface WebMcpInstallOptions {
  globalName?: string;
  bridge: WebMcpBridge;
}

export function installWebMcpBridge(opts: WebMcpInstallOptions): () => void {
  const key = opts.globalName ?? '__JUICEKIT_WEBMCP__';
  const host = globalThis as Record<string, unknown>;
  host[key] = opts.bridge;
  return () => {
    if (host[key] === opts.bridge) {
      delete host[key];
    }
  };
}
