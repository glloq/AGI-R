// Animer par étapes (docs/248) : à la première visite, l'objet choisi montre ses animations ; ses étapes se règlent en
// images, et la timeline entière attend derrière un bouton.
import { expect, test, type Page } from '@playwright/test';
import { fixtureRoom, openTestRoom, selectEntity } from './helpers';

// The suite opens the detailed timeline (playwright.config.ts): these tests are the first launch.
test.use({ storageState: { cookies: [], origins: [{ origin: 'http://127.0.0.1:4173', localStorage: [{ name: 'agi-r-adaptive-resolution', value: 'off' }, { name: 'agi-r-lab-robot-boot', value: 'off' }, { name: 'agi-r-keyboard', value: 'azerty' }] }] } });

const cards = (page: Page) => page.locator('[data-steps-card]');
const slide = (page: Page, joint: string, share: number) => page.locator(`[data-anim-joint="${joint}"]`).evaluate((slider: HTMLInputElement, value) => {
  slider.value = String(value);
  for (const type of ['input', 'change']) slider.dispatchEvent(new Event(type, { bubbles: true }));
}, share);

test('Animer par étapes : ouvrir, régler, voir, lancer, puis la timeline', async ({ page }) => {
  test.setTimeout(process.env.CI ? 150_000 : 90_000);
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.setViewportSize({ width: 1366, height: 768 });
  await openTestRoom(page, fixtureRoom('salles/bras-anime'), { atelier: 'animer' });
  await expect(page.locator('[data-anim-timeline]')).toBeHidden();
  await selectEntity(page, 'bras-anime');
  await expect(page.locator('[data-steps-clip="bras-salue"]')).toContainText('3 étapes, 2 s, en aller-retour');
  await page.locator('[data-steps-open="bras-salue"]').click();
  await expect(cards(page)).toHaveCount(3);
  await expect(page.locator('[data-steps-card] canvas[data-drawn]')).toHaveCount(3);

  // A step after the second one: the last one waits for it.
  await cards(page).nth(1).click();
  await page.locator('[data-steps-add]').click();
  await expect(cards(page)).toHaveCount(4);
  await expect(cards(page).nth(2)).toHaveAttribute('aria-pressed', 'true');
  await slide(page, 'poignet', 0.5);
  await page.locator('[data-key="step.pause.more"]').click();
  await expect(cards(page).nth(2)).toContainText('attend 0,5 s');
  await page.locator('[data-key="step.travel.less"]').click();
  await expect(page.locator('[data-steps-gap="2"]')).toHaveText('0,5 s');
  await page.locator('[data-key="step.name"]').fill('Salut');
  await page.locator('[data-key="step.name"]').press('Tab');
  await expect(cards(page).nth(2)).toContainText('3. Salut');
  // Its pose is its own: the others keep their wrist at rest.
  const wrist = page.locator('[data-anim-joint="poignet"]');
  await expect(wrist).toHaveValue('0.5');
  await cards(page).nth(3).click();
  await expect(wrist).toHaveValue('0');
  await cards(page).nth(1).click();
  await expect(wrist).toHaveValue('0');

  // Seen once, it stops on its last step; one change back.
  await page.locator('[data-key="steps.loop"]').selectOption('none');
  await page.locator('[data-steps-play]').click();
  await expect(page.locator('[data-steps-play]')).toHaveText('■ Arrêter');
  await expect(page.locator('[data-steps-play]')).toHaveText('▶ Voir (3 s)', { timeout: 20_000 });
  await expect(cards(page).nth(3)).toHaveAttribute('aria-pressed', 'true');
  await page.locator('[data-steps-remove]').click();
  await expect(cards(page)).toHaveCount(3);
  await page.locator('[data-steps-undo]').click();
  await expect(cards(page)).toHaveCount(4);
  // What launches it.
  await page.locator('[data-key="steps.when"]').selectOption('none');
  await page.locator('[data-steps-back]').click();
  await expect(page.locator('[data-steps-clip="bras-salue"]')).toContainText('Rien ne la lance encore');
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);

  // The whole timeline, and back.
  await page.locator('[data-steps-open="bras-salue"]').click();
  await page.locator('[data-steps-detail]').click();
  await expect(page.locator('[data-anim-timeline]')).toBeVisible();
  await expect(page.locator('[data-anim-heads] [data-anim-track]')).toHaveCount(7);
  await page.locator('[data-anim-to-steps]').click();
  await expect(cards(page)).toHaveCount(4);
  await expect(page.locator('[data-anim-timeline]')).toBeHidden();
  expect(errors).toEqual([]);
});

test('Animer par étapes : de sa pose actuelle ou tout prêt, déplacé dans la vue', async ({ page }) => {
  test.setTimeout(process.env.CI ? 150_000 : 90_000);
  await page.setViewportSize({ width: 1366, height: 768 });
  await openTestRoom(page, fixtureRoom('salles/lampe'), { atelier: 'animer' });
  const canvas = page.locator('canvas[data-robot-model]');
  await selectEntity(page, 'table-top');
  await expect(page.locator('[data-anim-pane="steps"]')).toContainText('Aucune animation pour l’instant.');
  // Nothing is open: the view does not move the level.
  await canvas.focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('[data-anim-message]')).toContainText('atelier « Construire »');

  await page.locator('[data-steps-new]').click();
  await page.locator('[data-steps-start]').click();
  await expect(cards(page)).toHaveCount(1);
  await page.locator('[data-steps-add]').click();
  await expect(cards(page)).toHaveCount(2);
  // Moved in the view: written at once in the step chosen, and there alone.
  await canvas.focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('[data-anim-message]')).toContainText('Pose de l’étape 2 changée');
  await expect(page.locator('.studio-shell[data-anim-posing]')).toHaveCount(0);
  const x = page.locator('[data-key="sel.motion.offset.0"]');
  await expect(x).not.toHaveValue('0');
  await cards(page).first().click();
  await expect(x).toHaveValue('0');

  // Ready-made: only what suits it, played at once; its settings at the right.
  await page.locator('[data-steps-back]').click();
  await page.locator('[data-steps-new]').click();
  await expect(page.locator('[data-steps-ready="chase"]')).toHaveCount(0);
  await page.locator('[data-steps-ready="shuttle"], [data-steps-ready="pendulum"]').first().click();
  await expect(page.locator('[data-steps-behaviour]')).toBeVisible();
  await expect(page.locator('[data-steps-play]')).toHaveText('■ Arrêter');
  // Another object chosen: its own animations.
  await selectEntity(page, 'floor');
  await expect(page.locator('[data-steps-mode="choose"]')).toBeVisible();
});
