// AUTO-4b (docs/97) : dans « Graphe », un clic sur une réaction ouvre sa fiche à droite, sous la
// vue 3D ; on la modifie sans quitter le graphe. « En grand » la rouvre dans « Réactions »,
// « Fermer » rend la fiche de l'objet.
import { expect, test } from '@playwright/test';
import { fixtureRoom, openTestRoom, schemaMode } from './helpers';

test.beforeEach(({ page }) => schemaMode(page));

test('graphe · la fiche d’une réaction s’ouvre et se modifie dans le volet droit', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openTestRoom(page, fixtureRoom('salles/reactions'), { atelier: 'automatiser', start: 'sandbox' });
  await expect(page.locator('.studio-shell')).toHaveAttribute('data-automate', 'edit', { timeout: 20_000 });
  await page.locator('[data-auto-view="mixed"]').dispatchEvent('click');
  const sheet = page.locator('.studio-right .auto-object');
  const sheetShown = await sheet.isVisible();
  const node = page.locator('[data-logic-graph] [data-mixed-line="reaction:open-hall"]');
  await expect(node).toBeVisible();
  await node.click();
  const slot = page.locator('.auto-body .auto-reaction-slot');
  await expect(slot).toBeVisible();
  await expect(page.locator('[data-auto-view="mixed"]')).toHaveAttribute('aria-selected', 'true');
  await expect(sheet).toBeHidden();
  const title = slot.locator('.rx-title');
  await expect(title).toHaveValue('Ouvrir le sas');
  // Renommée à droite : le nœud du graphe suit.
  await title.fill('Ouvrir le grand sas');
  await title.press('Enter');
  await expect(node).toContainText('Ouvrir le grand sas');
  // Ctrl+Z dans la fiche déplacée annule toujours.
  await slot.locator('[data-block="when"]').click({ position: { x: 4, y: 4 } });
  await page.keyboard.press('Control+z');
  await expect(node).toContainText('Ouvrir le sas');
  // « Fermer » : la fiche de l'objet revient comme elle était.
  await slot.locator('[data-auto-reaction-close]').click();
  await expect(slot).toBeHidden();
  await expect(sheet).toBeVisible({ visible: sheetShown });
  // « En grand » : la même fiche dans la vue « Réactions ».
  await node.click();
  await slot.locator('[data-auto-reaction-wide]').click();
  await expect(page.locator('[data-auto-view="reactions"]')).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('[data-auto-reactions] [data-rx-card] .rx-title')).toHaveValue('Ouvrir le sas');
  await expect(slot).toBeHidden();
  // Une mémoire aussi : sa fiche à droite, le graphe gardé.
  await page.locator('[data-auto-view="mixed"]').dispatchEvent('click');
  await page.locator('[data-logic-graph] [data-mixed-line="memory:presses"]').click();
  await expect(slot).toBeVisible();
  await expect(slot.locator('.auto-reaction-head strong')).toHaveText('Mémoire · Appuis');
  await expect(page.locator('[data-auto-view="mixed"]')).toHaveAttribute('aria-selected', 'true');
});
