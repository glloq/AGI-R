// docs/246 : l'inspecteur dit chaque liaison une seule fois, un objet en commande plusieurs, et ce
// que peu d'objets ont attend dans la ligne « Ajouter ».
import { expect, test } from '@playwright/test';
import { fixtureRoom, openTestRoom, selectEntity } from './helpers';

test('« Liens » : une ligne par liaison, en mots, et plusieurs objets commandés', async ({ page }) => {
  test.setTimeout(process.env.CI ? 120_000 : 60_000);
  const base = fixtureRoom('salles/conduit') as { title: string; entities: object[] };
  await openTestRoom(page, { ...base, entities: [...base.entities,
    { id: 'bouton', label: 'Bouton essai', position: [0, 1, 1], size: [0.2, 0.3, 0.1], color: '#333333', solid: false, mechanism: { type: 'switch', initial: false } },
    { id: 'voyant', label: 'Voyant essai', position: [0.6, 1, 1], size: [0.1, 0.1, 0.1], color: '#6fdc8c', solid: false, mechanism: { type: 'lamp' } },
    { id: 'nacelle', label: 'Nacelle essai', position: [-1, 0.5, 1], size: [0.8, 0.1, 0.8], color: '#777777', solid: true, route: { points: [[0, 1, 0]] } },
  ] }, { atelier: 'construire' });
  await selectEntity(page, 'bouton');
  const add = page.locator('[data-connection-add]'), targets = page.locator('[data-connection-target]');
  await add.selectOption('voyant/in');
  await expect(targets).toHaveCount(1);
  // A platform has no wire: it follows the signal, offered in the same list; the lamp is kept.
  await add.selectOption('nacelle/@signal');
  await expect(targets).toHaveCount(2);
  await expect(page.locator('[data-connection-target="voyant"]')).toContainText('Allume Voyant essai');
  await expect(page.locator('[data-connection-target="nacelle"]')).toContainText('Met en marche Nacelle essai');
  await expect(page.locator('[data-links-summary]')).toHaveText('· 2');

  // From the other side: one sentence, and the rest of the sheet does not say it again.
  await selectEntity(page, 'voyant');
  await expect(page.locator('[data-connection-input="in"]')).toContainText('S’allume quand Bouton essai');
  const form = page.locator('[data-panel="right"] [data-edit-form]');
  expect((await form.innerText()).split('Bouton essai').length - 1).toBe(1);

  await selectEntity(page, 'bouton');
  await page.locator('[data-connection-target="nacelle"]').getByRole('button', { name: /^Déconnecter/ }).click();
  await expect(targets).toHaveCount(1);
  await expect(page.locator('[data-connection-target="voyant"]')).toBeVisible();

  // « Ajouter »: the fold opens on demand, only for this object.
  const reading = page.locator('[data-reading-group]'), more = page.locator('[data-add-extra="reading-group"]');
  await expect(reading).toBeHidden();
  await more.click();
  await expect(reading).toBeVisible();
  await expect(more).toHaveCount(0);
  await selectEntity(page, 'nacelle');
  // It moves by itself: R-01 neither pushes nor carries it, the question is not asked.
  await expect(page.locator('[data-handling-group]')).toBeHidden();
});
