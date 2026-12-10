// Cartes d'ombre sans image de couleur lourde (rendering/shadow-target.ts) : lu sur les appels
// WebGL de la page. Une carte d'ombre garde sa profondeur ; sa couleur tient en un octet par
// texel, et changer de profil rend ce qu'il avait alloué.
import { expect, test, type Page } from '@playwright/test';
import { fixtureRoom, openTestRoom } from './helpers';

/** Counts the shadow textures alive and records every texture allocation, before any script of the page. */
async function ledger(page: Page) {
  await page.addInitScript(() => {
    const GL = WebGL2RenderingContext;
    const names = new Map<number, string>([[GL.RGBA8, 'RGBA8'], [GL.R8, 'R8'], [GL.DEPTH_COMPONENT24, 'DEPTH24'], [GL.DEPTH_COMPONENT16, 'DEPTH16'], [GL.DEPTH_COMPONENT32F, 'DEPTH32F']]);
    // « alive » counts the depth and one-byte textures alive (the shadow maps), not the pictures,
    // which arrive as their images load, at any time.
    const shadows = new Set<WebGLTexture>();
    const record = { get alive() { return shadows.size; }, allocations: [] as string[] };
    Object.defineProperty(window, '__shadowLedger', { value: record });
    const proto = GL.prototype;
    const bound = new Map<number, WebGLTexture | null>();
    const bind = proto.bindTexture;
    proto.bindTexture = function (target, texture) { bound.set(target === GL.TEXTURE_2D ? GL.TEXTURE_2D : GL.TEXTURE_CUBE_MAP, texture); return bind.call(this, target, texture); };
    const keep = (target: number) => { const texture = bound.get(target === GL.TEXTURE_2D ? GL.TEXTURE_2D : GL.TEXTURE_CUBE_MAP); if (texture) shadows.add(texture); };
    const remove = proto.deleteTexture;
    proto.deleteTexture = function (texture) { if (texture) shadows.delete(texture); return remove.call(this, texture); };
    const image = proto.texImage2D as (...rest: unknown[]) => void;
    (proto as unknown as { texImage2D: (...rest: unknown[]) => void }).texImage2D = function (this: WebGL2RenderingContext, ...rest: unknown[]) {
      if (rest.length >= 9 && names.has(rest[2] as number)) {
        record.allocations.push(`${names.get(rest[2] as number)} ${rest[3]}×${rest[4]}${(rest[0] as number) !== GL.TEXTURE_2D ? ' cube' : ''}`);
        if (rest[2] !== GL.RGBA8) keep(rest[0] as number);
      }
      return image.apply(this, rest);
    };
    const storage = proto.texStorage2D;
    proto.texStorage2D = function (target, levels, format, width, height) {
      if (names.has(format)) {
        record.allocations.push(`${names.get(format)} ${width}×${height}${target !== GL.TEXTURE_2D ? ' cube' : ''}`);
        if (format !== GL.RGBA8) keep(target);
      }
      return storage.call(this, target, levels, format, width, height);
    };
  });
}

const ready = (page: Page) => page.waitForFunction(() => {
  const view = document.querySelector<HTMLCanvasElement>('canvas[data-robot-model]');
  return view?.dataset.shaderWarmup === 'done' && view.dataset.robotModel !== 'loading';
}, null, { timeout: 120_000 });
const read = (page: Page) => page.evaluate(() => (window as unknown as { __shadowLedger: { alive: number; allocations: string[] } }).__shadowLedger);
const profile = async (page: Page, value: string) => {
  await page.locator('[data-profile]').evaluate((select: HTMLSelectElement, next) => {
    select.value = next;
    select.dispatchEvent(new Event('change', { bubbles: true }));
  }, value);
  await page.waitForTimeout(600);
  await ready(page);
  await page.waitForTimeout(600);
};

test('la carte d’ombre du soleil garde sa profondeur et perd son image de couleur', async ({ page }) => {
  await ledger(page);
  // « hauteurs » keeps its sun: the standard light has none (ADR 0137).
  await openTestRoom(page, fixtureRoom('salles/hauteurs'));
  await ready(page);
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-shadow-lights', /^\d+,1,/);
  // « Normal » draws the image of « Qualité » (ADR 0149): the sun map of 1024, with a colour image
  // of one byte per texel, never four. (Éco keeps no sun shadow: only those the author asked for.)
  const normal = (await read(page)).allocations;
  expect(normal).toContain('DEPTH24 1024×1024');
  expect(normal).toContain('R8 1024×1024');
  expect(normal.filter(item => item === 'RGBA8 1024×1024')).toEqual([]);
  await profile(page, 'fluid');
  const { allocations } = await read(page);
  expect(allocations).toContain('DEPTH24 1024×1024');
  expect(allocations).toContain('R8 1024×1024');
  expect(allocations.filter(item => item === 'RGBA8 1024×1024')).toEqual([]);
});

test('les cubes d’ombre des lampes ponctuelles aussi, et un changement de profil les rend', async ({ page }) => {
  await ledger(page);
  await openTestRoom(page, fixtureRoom('salles/laboratoire'));
  await ready(page);
  const first = await read(page);
  // Two point lights cast: a cube each (one call for the whole cube, or one per face).
  // Faces of 512 in Normal: half the side of its maps of 1024 (ADR 0135, ADR 0149).
  expect(first.allocations.filter(item => item === 'DEPTH24 512×512 cube').length).toBeGreaterThanOrEqual(2);
  expect(first.allocations.filter(item => item === 'R8 512×512 cube').length).toBeGreaterThanOrEqual(2);
  expect(first.allocations.filter(item => item.startsWith('RGBA8') && item.endsWith('cube'))).toEqual([]);
  // Eco frees the maps of Normal, Normal allocates them again: the same shadow textures alive each time.
  await profile(page, 'eco');
  const eco = (await read(page)).alive;
  await profile(page, 'normal');
  const normal = (await read(page)).alive;
  expect(normal).toBeGreaterThan(eco);
  await profile(page, 'eco');
  expect((await read(page)).alive).toBe(eco);
  await profile(page, 'normal');
  expect((await read(page)).alive).toBe(normal);
});
