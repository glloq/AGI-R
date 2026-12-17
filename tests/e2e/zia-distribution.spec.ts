// Lots IA-1 et IA-2 (docs/96, greg 2026-12-17) : plusieurs IA (ZIA, Chef, Maintenance, Chat gris,
// Chat roux) ; un écran dit laquelle il montre, l'onglet ZIA dit qui est qui.
import { expect, test } from '@playwright/test';
import { fixtureRoom, openTestRoom } from './helpers';

test.use({ viewport: { width: 1680, height: 960 } });

test('inspecteur : un écran du kit montre le Chat roux, sans teinte de ZIA', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, fixtureRoom('salles/haut-parleurs'), { atelier: 'construire' });
  const view = page.locator('canvas[data-robot-model]');
  const left = page.locator('[data-panel="left"]');
  await left.getByRole('tab', { name: 'Outils' }).click();
  await left.getByRole('button', { name: 'Écrans', exact: true }).click();
  const side = left.locator('[data-equipment-side]');
  await side.locator('[data-equipment-model="zia:monitor"]').click();
  await expect(view).toHaveAttribute('data-edit-selection', /^monitor-\d+$/);
  const id = await view.getAttribute('data-edit-selection');
  const section = page.locator('[data-zia-section]');
  await expect(section.locator('[data-zia-who="zia"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(section.locator('[data-zia-tint]')).toHaveCount(3);
  await section.locator('[data-zia-who="roux"]').click();
  await expect(page.locator('[data-zia-section] [data-zia-who="roux"]')).toHaveAttribute('aria-pressed', 'true');
  // Her own colours: ZIA's tints are gone.
  await expect(page.locator('[data-zia-section] [data-zia-tint]')).toHaveCount(0);
  await expect(side.locator(`[data-equipment-item="${id}"] [data-equipment-tags]`)).toHaveText('IA · Chat roux');
  await expect(view).toHaveAttribute('data-zia-screens', new RegExp(`${id}:(neutral|friendly|blink)`));
  await page.screenshot({ path: test.info().outputPath('ia-inspecteur.png') });
  // Back to ZIA: her tints again, and her digital eyes on demand (IA-4).
  await page.locator('[data-zia-section] [data-zia-who="zia"]').click();
  await expect(page.locator('[data-zia-section] [data-zia-tint]')).toHaveCount(3);
  await page.locator('[data-zia-section] [data-zia-digital] input').check();
  await expect(page.locator('[data-zia-section] [data-zia-digital] input')).toBeChecked();
  await expect(view).toHaveAttribute('data-zia-screens', new RegExp(`${id}:(neutral|friendly|blink)`));
});

test('onglet ZIA : la distribution compte les écrans de chacune et change qui un écran montre', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  const { readFileSync } = await import('node:fs');
  const fixture = JSON.parse(readFileSync('tests/e2e/fixtures/veilleuse.json', 'utf8'));
  const room = {
    ...fixture, title: 'Distribution',
    entities: [...fixture.entities,
      { id: 'ecran-zia', label: 'Écran de ZIA', position: [0.7, 0.9, 0.6], size: [0.5, 0.4, 0.2], color: '#2c343a', solid: true, model: 'monitor', zia: { tint: 'green' } },
      { id: 'ecran-chef', label: 'Écran du Chef', position: [-0.6, 1.4, -2.94], size: [1.4, 0.95, 0.12], color: '#2c343a', solid: true, model: 'video-conference-screen', zia: { tint: 'green', who: 'noir' } },
    ],
  };
  await openTestRoom(page, room, { atelier: 'terminaux' });
  const bar = page.locator('[data-cast-bar]');
  await expect(bar).toBeVisible({ timeout: 20_000 });
  await expect(bar.locator('[data-cast-who]')).toHaveCount(5);
  await expect(bar.locator('[data-cast-who="zia"]')).toHaveAttribute('data-cast-shown', '1');
  await expect(bar.locator('[data-cast-who="noir"]')).toHaveAttribute('data-cast-shown', '1');
  await expect(bar.locator('[data-cast-who="bleu"]')).toHaveAttribute('data-cast-shown', '0');
  await bar.locator('[data-cast-who="bleu"]').click();
  await expect(bar.locator('[data-cast-who="bleu"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(bar.locator('[data-cast-detail]')).toContainText('Maintenance (bleu)');
  await bar.locator('[data-cast-screens] summary').click();
  await bar.locator('[data-cast-screen="ecran-zia"]').selectOption('bleu');
  await expect(bar.locator('[data-cast-who="bleu"]')).toHaveAttribute('data-cast-shown', '1');
  await expect(bar.locator('[data-cast-who="zia"]')).toHaveAttribute('data-cast-shown', '0');
  await page.screenshot({ path: test.info().outputPath('ia-distribution.png') });
  // One undo step: ZIA is back on her screen.
  await page.keyboard.press('Control+z');
  await expect(bar.locator('[data-cast-who="zia"]')).toHaveAttribute('data-cast-shown', '1');
});

test('en jeu : le Chef et ZIA sur deux écrans, chacune avec son visage', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  const { readFileSync } = await import('node:fs');
  const fixture = JSON.parse(readFileSync('tests/e2e/fixtures/veilleuse.json', 'utf8'));
  const room = {
    ...fixture, title: 'Deux IA',
    entities: [...fixture.entities,
      { id: 'socle', label: 'Socle', position: [0.7, 0.35, 0.6], size: [0.6, 0.7, 0.4], color: '#5f6b75', solid: true },
      { id: 'ecran-chef', label: 'Écran', position: [0.7, 0.9, 0.6], size: [0.5, 0.4, 0.2], color: '#2c343a', solid: true, model: 'monitor', zia: { tint: 'green', who: 'noir' } },
      { id: 'mur-zia', label: 'Grand écran', position: [-0.6, 1.4, -2.94], size: [1.4, 0.95, 0.12], color: '#2c343a', solid: true, model: 'video-conference-screen', zia: { tint: 'blue' } },
    ],
  };
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await openTestRoom(page, room, { start: 'sandbox' });
  const view = page.locator('canvas[data-robot-model]');
  await expect(view).toHaveAttribute('data-zia-screens', /ecran-chef:(friendly|blink)/);
  await expect(view).toHaveAttribute('data-zia-screens', /mur-zia:(neutral|blink)/);
  await page.waitForTimeout(600);
  await page.screenshot({ path: test.info().outputPath('ia-en-jeu.png') });
  expect(errors).toEqual([]);
});

test('IA-3 : dans un échange, le Chef écrit à la place de ZIA (sans affection, qui reste à ZIA)', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 120_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await openTestRoom(page, fixtureRoom('salles/bureaux'), { start: 'sandbox' });
  await page.locator('[data-edit-mode]').click();
  await page.getByRole('group', { name: 'Ateliers' }).getByRole('button', { name: 'ZIA' }).click();
  const dock = page.locator('[data-term-dock]');
  await dock.locator('[data-zia-add-exchange]').click();
  const thread = dock.locator('[data-zia-thread]');
  const who = thread.locator('select[data-zia-who]').first();
  await expect(who).toHaveValue('zia');
  await expect(thread.locator('[data-zia-affection]')).toHaveCount(1);
  await who.selectOption('noir');
  await expect(thread.locator('select[data-zia-who]').first()).toHaveValue('noir');
  await expect(thread.locator('.zia-bubble[data-who="noir"]')).toHaveCount(1);
  await expect(thread.locator('[data-zia-affection]')).toHaveCount(0);
  await page.screenshot({ path: test.info().outputPath('ia-echange-chef.png') });
});

test('IA-3 en jeu : la notification du Chat roux porte son nom et sa couleur, puis ZIA reprend la sienne', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  const { readFileSync } = await import('node:fs');
  const fixture = JSON.parse(readFileSync('tests/e2e/fixtures/veilleuse.json', 'utf8'));
  const room = {
    ...fixture, title: 'Le Chat roux écrit',
    entities: [...fixture.entities,
      { id: 'ecran-roux', label: 'Écran', position: [0.7, 0.9, 0.6], size: [0.5, 0.4, 0.2], color: '#2c343a', solid: true, model: 'monitor', zia: { tint: 'green', who: 'roux' } },
    ],
    reactions: [
      { id: 'roux', label: 'Le chat', when: [{ on: 'level-starts' }], rerun: 'ignore',
        do: [{ do: 'zia', who: 'roux', text: 'Miaou. Je surveille la station.', mood: 'mischief' }, { do: 'wait', seconds: 12 }, { do: 'zia', text: 'C’était le chat. Ici ZIA.' }] },
    ],
  };
  await openTestRoom(page, room, { start: 'sandbox' });
  const notify = page.locator('[data-zia-notify]');
  await expect(notify).toContainText('Miaou');
  await expect(notify).toHaveAttribute('data-who', 'roux');
  await expect(notify.locator('.zia-notify-name')).toHaveText('Chat roux');
  await page.waitForTimeout(400);
  await page.screenshot({ path: test.info().outputPath('ia-notification-roux.png') });
  await expect(notify).toContainText('Ici ZIA', { timeout: 20_000 });
  await expect(notify).toHaveAttribute('data-who', 'zia');
});
