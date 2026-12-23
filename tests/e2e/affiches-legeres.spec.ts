// OPTIM-6 (docs/153) : une affiche de mur se télécharge en petite copie, quand sa pièce est vue la première fois.
import { expect, test } from '@playwright/test';
import { goTo, untilPlayable } from './helpers';

test('Usine : au départ les seules affiches de la halle, en petite copie, puis celles du couloir en y arrivant', async ({ page }) => {
  test.setTimeout(process.env.CI ? 300_000 : 180_000);
  const asked: string[] = [];
  const sizes: number[] = [];
  page.on('response', async response => {
    const name = /\/poster-agir-([a-z-]+?)-[\w-]{8}\.webp$/.exec(response.url())?.[1];
    if (!name) return;
    asked.push(name);
    sizes.push((await response.body().catch(() => Buffer.alloc(0))).byteLength);
  });
  await page.clock.install({ time: new Date('2026-12-05T12:00:00Z') });
  await page.goto('./?page=jouer&scene=usine');
  await untilPlayable(page);
  await page.locator('canvas[data-robot-model]').focus();
  await page.clock.runFor(500);
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-rooms-in-sight', /^\d+\/\d+$/);
  await expect.poll(() => [...asked].sort()).toEqual(['cadence-jaune', 'eco', 'performances', 'qualite', 'vite']);
  // Down the link to the first corridor; the rooms behind shut doors (the open space, HR) still wait.
  await goTo(page, -10.7, 3);
  await goTo(page, -10.7, 12);
  await expect.poll(async () => { await page.clock.runFor(250); return asked; }, { timeout: 30_000 }).toContain('sourir');
  expect(asked).not.toContain('idee');
  // Each once, none in its full size (15 to 45 kB).
  expect(new Set(asked).size).toBe(asked.length);
  expect(Math.max(...sizes)).toBeLessThan(25 * 1024);
});
