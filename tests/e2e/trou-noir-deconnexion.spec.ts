// Lot PLATEFORMES-1 (note 40 de greg) : un trou noir « déconnexion » prend R-01 dès qu'une chenille
// le touche, l'écran « HOST DISCONNECT » passe, puis R-01 repart de son départ.
import { expect, test } from '@playwright/test';
import { fixtureRoom, goTo, openTestRoom, robotPosition } from './helpers';

test('trou noir : contact de la chenille, HOST DISCONNECT, retour au départ', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  const room = fixtureRoom('salles/lampe') as { title: string; entities: unknown[] };
  room.entities.push({ id: 'trou', label: 'Trou noir', position: [1.4, 0.05, 2.9], size: [0.6, 0.1, 0.6], color: '#000000', solid: false, mechanism: { type: 'zone', pit: true, fall: 'disconnect' } });
  await openTestRoom(page, room);
  const canvas = page.locator('canvas[data-robot-model]');
  const screen = page.locator('[data-host-disconnect]');
  await expect(screen).toBeHidden();
  // The screen lasts 1.6 s of the page clock, which the walk below runs itself: a slow runner can
  // step past it between two looks, so the page notes when it shows.
  await page.evaluate(() => {
    const node = document.querySelector<HTMLElement>('[data-host-disconnect]');
    if (!node) return;
    new MutationObserver(() => { if (!node.hidden) document.body.dataset.hostShown = 'yes'; }).observe(node, { attributes: true, attributeFilter: ['hidden'] });
  });
  // Towards the hole, its middle never reaching it: the track is enough. The screen shows on the way.
  await goTo(page, 1.4, 2.9, 6000).catch(() => undefined);
  await expect(canvas).toHaveAttribute('data-disconnections', /^[1-9]/, { timeout: 12_000 });
  await expect(page.locator('body')).toHaveAttribute('data-host-shown', 'yes');
  await expect(screen).toContainText('HOST DISCONNECT');
  // Back at its start (x 0), then the screen goes.
  await page.keyboard.up('KeyZ').catch(() => undefined);
  await expect.poll(async () => (await robotPosition(page)).x, { timeout: 5000 }).toBeLessThan(1.2);
  await expect(screen).toBeHidden({ timeout: 5000 });
});
