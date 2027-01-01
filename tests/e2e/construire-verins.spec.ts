// Lot VERINS-1 (greg, 2026-12-25) : la plateforme à vérins posée d'un clic, réglée dans sa fiche
// (mouvement, angle, côté), rendue à une plateforme simple ; et la case du robot qui la fait réagir ou non.
import { expect, test } from '@playwright/test';
import { faceTowards, fixtureRoom, goTo, openRobotSettings, openTestRoom, openTool, selectEntity, untilPlayable } from './helpers';
import { hooks } from './ui';

test.use({ viewport: { width: 1680, height: 960 } });

test('plateforme à vérins : posée, réglée, puis ramenée à une plateforme simple', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, fixtureRoom('salles/parcours'), { atelier: 'construire' });
  const left = page.locator('[data-panel="left"]');
  await left.locator(hooks.leftTab.outils).click();
  await openTool(left, 'Plateformes');
  const side = left.locator('[data-equipment-side]');
  const items = side.locator('[data-equipment-item]');
  const before = await items.count();
  await side.locator('[data-equipment-model="prefab:platform-jacks-6"]').press('Enter');
  await expect(items).toHaveCount(before + 1);
  await items.filter({ hasText: 'à 6 vérins' }).click();
  const sheet = page.locator('[data-platform-jacks]');
  await expect(sheet).toHaveAttribute('data-platform-jacks', '6');
  // Held by its jacks: no other mount, no railing, no route meanwhile.
  await expect(page.locator('[data-platform-mount="legs"]')).toBeDisabled();
  await expect(page.locator('[data-platform-edge="rail"]')).toBeDisabled();
  await expect(page.locator('[data-platform-trap]')).toHaveCount(0);
  await sheet.locator('[data-jack-motion="still"]').click();
  await expect(sheet.locator('[data-jack="toward"]')).toBeVisible();
  await sheet.locator('[data-jack="angle"]').fill('25');
  await expect(items.filter({ hasText: 'à 6 vérins' })).toContainText('6 vérins (25°)');
  await sheet.locator('[data-jack-count="3"]').click();
  await expect(page.locator('[data-platform-jacks="3"] [data-jack-motion="still"]')).toHaveAttribute('aria-pressed', 'true');
  if (process.env.AGI_R_SHOTS) await page.screenshot({ path: `${process.env.AGI_R_SHOTS}/verins-fiche.png` });
  await page.locator('[data-platform-jacks] [data-jack-count="0"]').click();
  await expect(page.locator('[data-platform-jacks="0"]')).toHaveCount(1);
  await expect(page.locator('[data-platform-mount="legs"]')).toBeEnabled();
  await expect(page.locator('[data-platform-trap]')).toHaveCount(1);
});

test('réglages du robot : « Réagit aux plateformes qui penchent » se décoche sans recharger la vue', async ({ page }) => {
  test.setTimeout(process.env.CI ? 150_000 : 60_000);
  await openTestRoom(page, fixtureRoom('salles/switch'), { edit: true });
  const canvas = page.locator('canvas[data-robot-model]');
  await openRobotSettings(page);
  await canvas.evaluate(element => { (element as HTMLCanvasElement & { keptView?: boolean }).keptView = true; });
  const box = page.locator('input[data-robot-deck-balance]');
  await expect(box).toBeChecked();
  await box.uncheck();
  await expect(box).not.toBeChecked();
  expect(await canvas.evaluate(element => (element as HTMLCanvasElement & { keptView?: boolean }).keptView)).toBe(true);
});

// Lot VERINS-2 (greg, 2027-01-01) : un bouton rotatif, ses positions écrites autour.
test('sélecteur aux noms écrits autour : E et T le tournent en jeu, sans panneau', async ({ page }) => {
  test.setTimeout(process.env.CI ? 150_000 : 75_000);
  const room = fixtureRoom('salles/crans') as ReturnType<typeof fixtureRoom> & { entities: { id: string; mechanism?: object }[] };
  const entities = room.entities.map(item => item.id === 'selector' ? { ...item, mechanism: { ...item.mechanism, face: { title: 'Vitesse' } } } : item);
  await openTestRoom(page, { ...room, entities }, { start: 'sandbox' });
  await untilPlayable(page);
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  await canvas.focus();
  await goTo(page, -2, 0.95);
  await faceTowards(page, -2, 0.4, 'Sélecteur de vitesse');
  const trace = page.locator('[data-trace]');
  await page.keyboard.press('e');
  await expect(trace).toContainText('selector · cran 2');
  await expect(page.getByRole('dialog', { name: 'Sélecteur de vitesse' })).toHaveCount(0);
  await page.keyboard.press('t');
  await expect(trace).toContainText('selector · cran 1');
  await page.keyboard.press('t');
  await expect(trace).toContainText('fast-lamp · actif');
});

test('fiche d’un sélecteur : les noms autour du bouton se cochent, avec un titre', async ({ page }) => {
  test.setTimeout(process.env.CI ? 150_000 : 60_000);
  await openTestRoom(page, fixtureRoom('salles/crans'), { atelier: 'construire' });
  await selectEntity(page, 'selector');
  const names = page.locator('[data-selector-face] input');
  await expect(names).not.toBeChecked();
  await expect(page.locator('[data-field="face-title"]')).toHaveCount(0);
  await names.check();
  await page.locator('[data-field="face-title"]').fill('Vitesse');
  await page.locator('[data-field="face-title"]').press('Tab');
  await expect(names).toBeChecked();
  await expect(page.locator('[data-field="face-title"]')).toHaveValue('Vitesse');
  if (process.env.AGI_R_SHOTS) await page.screenshot({ path: `${process.env.AGI_R_SHOTS}/selecteur-fiche.png` });
});
