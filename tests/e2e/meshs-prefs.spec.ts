// Réglages de l'atelier Meshs gardés d'une visite à l'autre (docs/53 § 7.8) : une quantité de la
// barre du haut et « Palette du niveau » retrouvées après un rechargement ; Symétrie X repart éteinte.
import { expect, test, type Page } from '@playwright/test';
import { showMeshControl } from './helpers';

async function open(page: Page) {
  await page.goto('./?page=sandbox&atelier=meshs');
  await expect(page.locator('[data-mesh-dock]')).toBeVisible({ timeout: 20_000 });
  await showMeshControl(page, page.locator('[data-mesh-primitive="box"]'));
  await page.locator('[data-mesh-primitive="box"]').dblclick();
  await page.locator('[data-mesh-mode="model"]').click();
  await page.locator('[data-mesh-view]').focus();
  await page.keyboard.press('a');
}

const shown = async (page: Page, selector: string) => {
  const control = page.locator(selector);
  await showMeshControl(page, control);
  return control;
};

test('Meshs : la distance d’extrusion et « Palette du niveau » sont retrouvées après un rechargement', async ({ page }) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 1600, height: 900 });
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await open(page);
  const extrude = await shown(page, '[data-mesh-tool="extrude-distance"]');
  await expect(extrude).toHaveValue('0.05');
  await extrude.fill('0.07');
  await extrude.press('Enter');
  await extrude.blur();
  // Symétrie X is on for this visit only.
  const mirror = await shown(page, '[data-mesh-model-mirror]');
  await mirror.click();
  await expect(mirror).toHaveAttribute('aria-pressed', 'true');
  await page.locator('[data-mesh-mode="paint"]').click();
  const palette = await shown(page, '[data-mesh-palette-only]');
  await expect(palette).toHaveAttribute('aria-pressed', 'false');
  await palette.click();
  await expect(palette).toHaveAttribute('aria-pressed', 'true');

  page.on('dialog', dialog => void dialog.accept());
  await open(page);
  await expect(await shown(page, '[data-mesh-tool="extrude-distance"]')).toHaveValue('0.07');
  await expect(await shown(page, '[data-mesh-model-mirror]')).toHaveAttribute('aria-pressed', 'false');
  await page.locator('[data-mesh-mode="paint"]').click();
  await expect(await shown(page, '[data-mesh-palette-only]')).toHaveAttribute('aria-pressed', 'true');
  // E extrudes by the kept distance: the box gets 7 cm taller... in each face's direction; one step.
  expect(errors).toEqual([]);
});
