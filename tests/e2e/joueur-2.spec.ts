// JOUEUR-2 (greg, 2027-01-02) : la caméra se pose derrière R-01 à l'arrivée et se rapproche un peu
// dans un passage étroit ; chaque IA a ses couleurs et son arrivée ; une partie gagnée se voit.
import { expect, test } from '@playwright/test';
import { fixtureRoom, openTestRoom } from './helpers';

test.use({ viewport: { width: 960, height: 600 } });

type Box = { id: string; label: string; position: number[]; size: number[]; color: string; solid: boolean };
const corridor = () => {
  const room = fixtureRoom('salles/focus') as ReturnType<typeof fixtureRoom> & { spawn: number[]; entities: Box[] };
  const [x, , z] = room.spawn as [number, number, number];
  for (const side of [-1, 1]) room.entities.push({ id: `couloir-${side > 0 ? 'est' : 'ouest'}`, label: 'Cloison', position: [x + side * 0.5, 0.75, z], size: [0.1, 1.5, 1.8], color: '#889099', solid: true });
  return room;
};

test('caméra : elle attend en retrait, se pose, et reste plus près dans un couloir', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 60_000);
  await page.addInitScript(() => {
    const seen: string[] = [];
    Object.assign(window, { glides: seen });
    new MutationObserver(list => { for (const { target } of list) seen.push((target as Element).getAttribute('data-view-transition') ?? ''); })
      .observe(document, { subtree: true, attributes: true, attributeFilter: ['data-view-transition'] });
  });
  await openTestRoom(page, corridor());
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-view-transition', 'done');
  expect(await page.evaluate(() => (window as unknown as { glides: string[] }).glides)).toContain('to-orbit');
  const distance = async () => Number(await canvas.getAttribute('data-orbit-distance'));
  await expect.poll(distance).toBeLessThan(0.7);
  expect(await distance()).toBeGreaterThan(0.6);
  await page.screenshot({ path: test.info().outputPath('couloir.png') });
});

test('« Animations réduites » : la caméra est tout de suite à sa place', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 60_000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openTestRoom(page, fixtureRoom('salles/focus'));
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-orbit-distance', '0.85');
  expect(await canvas.getAttribute('data-view-transition')).toBeNull();
});
