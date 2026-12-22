import { describe, expect, it, vi } from 'vitest';

vi.mock('../src/apps/lab-outdated.css', () => ({}));
const { isMissingChunk, lazyPart } = await import('../src/apps/lab-outdated');

describe('Lab ouvert pendant une publication (lab-outdated)', () => {
  it('reconnaît un module du build disparu, sous Chrome, Firefox et Safari', () => {
    expect(isMissingChunk(new TypeError('Failed to fetch dynamically imported module: https://x/assets/a.js'))).toBe(true);
    expect(isMissingChunk(new TypeError('error loading dynamically imported module: https://x/assets/a.js'))).toBe(true);
    expect(isMissingChunk(new TypeError('Importing a module script failed.'))).toBe(true);
    expect(isMissingChunk(new Error('Unable to preload CSS for /assets/a.css'))).toBe(true);
    expect(isMissingChunk(new Error('x is undefined'))).toBe(false);
  });

  it('oublie un chargement raté : le clic suivant réessaie, et le module disparu est annoncé', async () => {
    const target = new EventTarget();
    vi.stubGlobal('window', target);
    const told = vi.fn();
    target.addEventListener('agi-lab-outdated', told);
    let fail = true;
    const load = vi.fn(async () => {
      if (fail) throw new TypeError('error loading dynamically imported module: https://x/a.js');
      return 'atelier';
    });
    const part = lazyPart('Atelier', load);
    expect(await part()).toBeUndefined();
    expect(told).toHaveBeenCalledTimes(1);
    fail = false;
    expect(await part()).toBe('atelier');
    expect(await part()).toBe('atelier');
    expect(load).toHaveBeenCalledTimes(2);
    vi.unstubAllGlobals();
  });

  it('laisse passer une autre erreur, sans la garder', async () => {
    let calls = 0;
    const part = lazyPart('Atelier', async () => { calls += 1; if (calls === 1) throw new Error('mount cassé'); return 1; });
    await expect(part()).rejects.toThrow('mount cassé');
    expect(await part()).toBe(1);
  });
});
