import { expect, test } from '@playwright/test';
import { hooks } from './ui';

test('Plan des sons : molette, clic droit ou gauche glissé, et un clic qui choisit ce que l’inspecteur montre (docs/237)', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('./studio/?page=studio&scene=sons-r01&atelier=sons');
  const map = page.locator(hooks.sons.dock).locator('.sound-map');
  await expect(map).toHaveAttribute('data-plan-paints', /\d/, { timeout: 25_000 });
  const panel = page.locator('[data-panel="right"] .sound-right');
  const picked = map.locator('.sound-picked-area');
  const box = (await map.boundingBox())!;
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  const under = map.locator('.sound-plan-under');

  // A short press chooses what is under the pointer; a hand that shakes a little too.
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 2, y + 2);
  await page.mouse.up();
  await expect(picked).toBeVisible();
  await expect(panel.locator('[data-contact]').first()).toBeVisible();

  // The wheel zooms where the pointer is; both buttons slide the plan, and choose nothing.
  const place = async () => (await picked.boundingBox())!;
  const first = await place();
  await page.mouse.wheel(0, -100);
  await expect.poll(async () => (await place()).width).toBeGreaterThan(first.width * 1.1);
  const name = await panel.locator('header strong, header h2, header > *').first().textContent();
  for (const button of ['right', 'left'] as const) {
    const before = await place();
    await page.mouse.move(x, y);
    await page.mouse.down({ button });
    await page.mouse.move(x + 60, y + 30, { steps: 4 });
    await page.mouse.up({ button });
    await expect.poll(async () => Math.round((await place()).x + (await place()).width / 2 - before.x - before.width / 2)).toBe(60);
    expect(await panel.locator('header > *').first().textContent()).toBe(name);
  }

  // The rug of the row of what is laid on the floor: its rolling noise, heard, then changed for the whole level.
  await map.getByRole('button', { name: 'Cadrer le plan' }).click();
  for (let py = 40; py < box.height - 40; py += 6) {
    await page.mouse.move(box.x + box.width * 0.5 - 1, box.y + py);
    if (/roulement/.test(await under.textContent() ?? '')) break;
  }
  await expect(under).toContainText('roulement');
  await page.mouse.down();
  await page.mouse.up();
  await expect(panel.locator('[data-contact^="roll:"]')).toBeVisible();
  await panel.locator('[data-contact-change="roll"]').click();
  await expect(panel.locator('[data-sound-slot^="family:"]')).toBeVisible();
});
