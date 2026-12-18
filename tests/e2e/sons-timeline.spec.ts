import { expect, test } from '@playwright/test';

test('Sons : composer un son sur la ligne de temps, pistes glissées et répétées, écouté puis rouvert', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('./studio/?page=studio&scene=noir&atelier=sons');
  const dock = page.getByRole('region', { name: 'Sons' });
  await expect(dock).toBeVisible({ timeout: 25_000 });
  const left = page.locator('[data-panel="left"] .sound-left');
  await left.getByRole('tab', { name: 'Création' }).click();
  await left.locator('[data-new-composite]').click();
  const form = page.locator('dialog[open] [data-timeline-composer]');
  await expect(form).toBeVisible();
  // Track 1: a click played four times; track 2: a thud, dragged to about half a second.
  await form.locator('[data-timeline-repeat="0"]').fill('4');
  await form.locator('[data-timeline-repeat="0"]').dispatchEvent('change');
  await expect(form.locator('[data-timeline-lane="0"] .timeline-block')).toHaveCount(4);
  await form.locator('[data-timeline-add]').click();
  await form.locator('[data-timeline-sound="1"]').selectOption('thud');
  const strip = form.locator('[data-timeline-lane="1"] .timeline-strip');
  const box = (await strip.boundingBox())!;
  const block = form.locator('[data-timeline-block="1:0"]');
  const start = (await block.boundingBox())!;
  await page.mouse.move(start.x + 2, start.y + start.height / 2);
  await page.mouse.down();
  // The timeline shows 2 s: a quarter of the strip is half a second.
  await page.mouse.move(box.x + box.width / 4 + 2, start.y + start.height / 2, { steps: 5 });
  await page.mouse.up();
  await expect(form.locator('[data-timeline-block="1:0"]')).toHaveAttribute('aria-label', /Départ de la piste 2 : 0,5\d s|Départ de la piste 2 : 0,4\d s/);
  // The keyboard moves it by a hundredth.
  await form.locator('[data-timeline-block="1:0"]').focus();
  await page.keyboard.press('ArrowRight');
  await expect(form).toContainText('2 pistes · 5 sons joués');
  await form.locator('[data-timeline-listen]').click();
  await expect(page.locator('dialog[open]')).toHaveAttribute('data-timeline-played', '1');
  await form.getByLabel('Nom du son').fill('Cadence du banc');
  await form.getByRole('button', { name: 'Enregistrer dans le niveau' }).click();
  await expect(form).toBeHidden();
  // In the level's bank: reopened on the timeline, the same tracks.
  await left.getByRole('tab', { name: 'Bibliothèque' }).click();
  await left.getByRole('button', { name: 'Cadence du banc', exact: true }).click();
  await expect(form).toBeVisible();
  await expect(form.locator('[data-timeline-lane]')).toHaveCount(2);
  await expect(form.locator('[data-timeline-sound="1"]')).toHaveValue('thud');
  await expect(form.locator('[data-timeline-lane="0"] .timeline-block')).toHaveCount(4);
});

test('Sons : un seul atelier de composition — bibliothèque par usage, retour arrière, vue repliée, durée, ZzFX expert (SONS-3)', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('./studio/?page=studio&scene=noir&atelier=sons');
  const dock = page.getByRole('region', { name: 'Sons' });
  await expect(dock).toBeVisible({ timeout: 25_000 });
  const left = page.locator('[data-panel="left"] .sound-left');
  await left.getByRole('tab', { name: 'Création' }).click();
  await left.locator('[data-new-composite]').click();
  const form = page.locator('dialog[open] [data-timeline-composer]');
  await expect(form.locator('.timeline-library summary')).toHaveText(['Objets', 'Robot', 'Annonces']);
  // « + » of the library: a track of that sound; « Retour » takes it back.
  await form.locator('[data-timeline-pick="thud"]').click();
  await expect(form.locator('[data-timeline-lane]')).toHaveCount(2);
  await expect(form.locator('[data-timeline-sound="1"]')).toHaveValue('thud');
  await form.locator('[data-timeline-undo]').click();
  await expect(form.locator('[data-timeline-lane]')).toHaveCount(1);
  await expect(form.locator('[data-timeline-undo]')).toBeDisabled();
  // Dragged from the library onto the timeline: a new track.
  await form.locator('[data-timeline-library="hop"] .timeline-library-name').dragTo(form.locator('[data-timeline-lane="0"] .timeline-strip'), { targetPosition: { x: 200, y: 10 } });
  await expect(form.locator('[data-timeline-sound="0"]')).toHaveValue('hop');
  // A longer timeline, then one line for every track.
  await form.locator('[data-timeline-span]').fill('4');
  await form.locator('[data-timeline-span]').dispatchEvent('change');
  await expect(form.locator('.timeline-second').last()).toHaveText('4 s');
  await form.locator('[data-timeline-folded]').check();
  await expect(form).toHaveClass(/timeline-folded/);
  await expect(form.locator('.timeline-settings').first()).toBeHidden();
  await form.locator('[data-timeline-folded]').uncheck();
  // ZzFX in expert mode: a generated sound kept in the level and put on a track.
  await form.locator('.timeline-expert summary').click();
  await form.getByLabel('Nom du son ZzFX').fill('Bip expert');
  await form.locator('[data-timeline-zzfx-add]').click();
  await expect(form.locator('[data-timeline-lane]')).toHaveCount(2);
  await expect(form.locator('.timeline-library')).toContainText('Bip expert');
});
