import { afterEach, describe, expect, it } from 'vitest';
import { ArcadeButton } from '../src/components/core-mvp/arcade-button/arcade-button.js';
import { createFakeElement, findLeakedJuiClasses, installDomShim } from './dom-shim.js';

describe('Headless (unstyled: true) Free MIT registry components', () => {
  let shim: ReturnType<typeof installDomShim>;

  afterEach(() => {
    shim?.restore();
  });

  it('mounts ArcadeButton with zero .jui-* classes when unstyled=true', () => {
    shim = installDomShim();
    const host = createFakeElement('div');
    const btn = new ArcadeButton({
      label: 'Cast Spell',
      cooldownMs: 0,
      unstyled: true,
      slots: { root: 'my-rpg-btn', label: 'my-rpg-label' },
    }).mount(host as unknown as HTMLElement);

    expect(findLeakedJuiClasses(host)).toEqual([]);
    expect(host.querySelector('[data-slot="root"]')?.classes.has('my-rpg-btn')).toBe(true);
    btn.destroy();
  });
});
