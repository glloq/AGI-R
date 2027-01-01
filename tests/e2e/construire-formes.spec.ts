// Lot FP-1 (docs/61, ADR 0144) : formes paramétriques posées depuis le catalogue, leurs cotes
// réglables dans l'inspecteur, construites à la demande et dessinées comme un modèle.
import { expect, test } from '@playwright/test';
import { fixtureRoom, openTestRoom } from './helpers';

test.use({ viewport: { width: 1680, height: 960 } });

test('formes : un engrenage posé depuis le catalogue garde ses cotes réglables', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, fixtureRoom('salles/cables-et-tuyaux'), { atelier: 'construire' });
  const view = page.locator('canvas[data-robot-model]');
  await expect(view).toHaveAttribute('data-tubes', /\d/);
  const left = page.locator('[data-panel="left"]');
  await left.getByRole('button', { name: 'Formes', exact: true }).click();
  await left.getByText('Pièces mécaniques').click();
  await left.locator('[data-catalog-item="form:gear"]').press('Enter');

  // Selected at once: the kind says it, « Forme » lists its parameters, no « Ouvrir dans Meshs ».
  const settings = page.locator('[data-form-settings="gear"]');
  await expect(settings).toBeVisible();
  await expect(page.locator('[data-entity-kind]')).toHaveText('Forme paramétrique · Engrenage');
  await expect(page.locator('[data-open-meshes]')).toBeHidden();
  // Drawn by its built shape (one model), not the grey kit box.
  await expect(view).toHaveAttribute('data-imported-models', '1');
  const summary = page.locator('[data-transform-summary]');
  await expect(summary).toContainText(/0,(2|199) × 0,(2|199) × 0,03 m/);

  // A larger radius: the box follows, on the floor; one undo step brings it back.
  const radius = settings.getByRole('spinbutton', { name: 'Rayon (mètres)' });
  await radius.fill('0.3');
  await radius.press('Enter');
  await expect(summary).toContainText(/0,(6|59\d) × 0,(6|59\d) × 0,03 m/);
  await expect(view).toHaveAttribute('data-imported-models', '1');
  // More teeth, then lying flat (axis vertical).
  const teeth = settings.getByRole('spinbutton', { name: 'Dents (nombre)' });
  await teeth.fill('20');
  await teeth.press('Enter');
  await settings.locator('[data-form-axis]').selectOption('y');
  await expect(summary).toContainText(/0,(6|59\d) × 0,03 × 0,(6|59\d) m/);
  await page.screenshot({ path: test.info().outputPath('formes.png') });
  await page.locator('[data-panel="right"], body').first().click({ position: { x: 5, y: 5 } }).catch(() => undefined);
  await page.keyboard.press('Control+z');
  await expect(summary).toContainText(/0,(6|59\d) × 0,(6|59\d) × 0,03 m/);
  // Its catalogue picture is the built shape, like the kit's: the open section is drawn first.
  await expect(left.locator('[data-catalog-item="form:gear"] img')).toHaveAttribute('src', /^data:image\/png/, { timeout: 20_000 });
});
