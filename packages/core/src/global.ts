import tokensCss from './tokens.css';
import { createJuiceKit } from './api.js';
import * as Core from './index.js';

const instance = createJuiceKit(tokensCss);

const g = globalThis as Record<string, unknown>;
g.Juice = instance;
g.JuiceKit = { ...Core, Juice: instance, tokensCss };

export { instance as Juice, tokensCss };
export * from './index.js';
