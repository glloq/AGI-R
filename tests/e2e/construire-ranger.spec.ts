// docs/233 (greg, 2026-12-29) : choisir au cadre, ranger et remplacer des objets dans Construire.
import { expect, test, type Page } from '@playwright/test';
import { editorTool, fixtureRoom, openTestRoom, selectEntity } from './helpers';

async function open(page: Page) {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await page.setViewportSize({ width: 1366, height: 768 });
  await openTestRoom(page, fixtureRoom('salles/rangement'), { edit: true, atelier: 'construire' });
  await editorTool(page, 'Sélection');
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-edit-focus', /,/);
  return canvas;
}

/** Maj + drag over the six lockers of the back wall. */
async function frame(page: Page) {
  const box = (await page.locator('canvas[data-robot-model]').boundingBox())!;
  await page.keyboard.down('Shift');
  await page.mouse.move(box.x + box.width * 0.05, box.y + box.height * 0.15);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.95, box.y + box.height * 0.52, { steps: 6 });
  await expect(page.locator('.arrange-frame')).toBeVisible();
  await page.mouse.up();
  await page.keyboard.up('Shift');
  await expect(page.locator('.arrange-frame')).toBeHidden();
}

test('Maj + glisser choisit au cadre, puis la barre range et remplace', async ({ page }) => {
  const canvas = await open(page);
  const bar = page.locator('[data-arrange-bar]');
  const message = page.locator('[data-edit-message]');
  await expect(bar).toBeHidden();
  const focus = await canvas.getAttribute('data-edit-focus');
  await frame(page);
  // The lockers only: neither the walls nor the table, which the frame cuts; the view stays still.
  await expect(canvas).toHaveAttribute('data-edit-group', '6');
  await expect(canvas).toHaveAttribute('data-edit-focus', focus!);
  await expect(bar).toContainText('6 objets');
  await bar.locator('[data-arrange="spread"]').click();
  await expect(message).toContainText('Rangés');
  await bar.locator('[data-arrange="pack"]').click();
  await expect(message).toContainText('Rangés');
  await expect(canvas).toHaveAttribute('data-edit-group', '6');

  // Wider tables: they overlap, and « Côte à côte » spaces them.
  await bar.locator('[data-arrange="replace"]').click();
  const choices = page.locator('[data-window="replace"]');
  await choices.locator('[data-replace-with="kit:drafting-table"]').click();
  await expect(message).toContainText('chevauchent');
  await expect(page.locator('[data-entity-kind]')).toBeAttached();
  await bar.locator('[data-arrange="pack"]').click();
  await expect(message).toContainText('Rangés');
  await expect(choices).toBeHidden();
});

test('Maj + clic choisit encore un par un, et un objet seul se remplace depuis l’inspecteur', async ({ page }) => {
  const canvas = await open(page);
  const single = page.locator('[data-arrange="replace-one"]');
  await expect(single).toBeHidden();
  await selectEntity(page, 'table-1');
  await expect(page.locator('[data-arrange-bar]')).toBeHidden();
  await single.click();
  const choices = page.locator('[data-window="replace"]');
  await choices.locator('[data-replace-with="kit:drafting-table"]').click();
  await expect(choices.locator('[data-replace-with="kit:drafting-table"]')).toHaveAttribute('aria-pressed', 'true');
  // Same object for the rest of the level: its id stays.
  await expect(canvas).toHaveAttribute('data-edit-selection', 'table-1');
  await choices.locator('[data-replace-with=""]').click();
  await choices.locator('[data-window-close]').click();

  // Maj + click on a locker adds it to the table, a second one takes it away.
  const box = (await canvas.boundingBox())!;
  await page.keyboard.down('Shift');
  await page.mouse.click(box.x + box.width * 0.6, box.y + box.height * 0.33);
  await expect(canvas).toHaveAttribute('data-edit-group', '2');
  await page.mouse.click(box.x + box.width * 0.6, box.y + box.height * 0.33);
  await page.keyboard.up('Shift');
  await expect(canvas).not.toHaveAttribute('data-edit-group', '2');
});
