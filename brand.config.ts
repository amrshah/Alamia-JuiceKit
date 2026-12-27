export const BRAND_CONFIG = {
  name: 'JuiceKit',
  publisher: 'AlamiaSoft',
  displayName: 'JuiceKit by AlamiaSoft',
  cliCommand: 'juicekit',
  npmScope: '@alamiasoft',
  packages: {
    core: '@alamiasoft/juicekit',
    schema: '@alamiasoft/juicekit-schema',
    cli: '@alamiasoft/juicekit-cli',
    mcp: '@alamiasoft/juicekit-mcp',
    qa: '@alamiasoft/juicekit-qa',
    pluginAntigravity: '@alamiasoft/juicekit-plugin',
  },
  urls: {
    docs: 'https://juicekit.gamepad.win',
    api: 'https://juicekit.gamepad.win/api',
    registry: 'https://juicekit.gamepad.win/api/registry',
    mcp: 'https://juicekit.gamepad.win/api/mcp',
    cdn: 'https://juicekit.gamepad.win/kit/juicekit.min.js',
    schema: 'https://juicekit.gamepad.win/schema/config.json',
  },
  envVars: {
    apiKey: 'JUICEKIT_API_KEY',
  },
  runtime: {
    cssLayer: 'juicekit',
    cssPrefix: 'jui',
    overlayId: 'juice-overlay',
    webMcpGlobal: '__JUICEKIT_WEBMCP__',
  },
} as const;

export type BrandConfig = typeof BRAND_CONFIG;
