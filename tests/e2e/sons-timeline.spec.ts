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

test('Sons : catalogue et inspecteur du modal reprennent les volets du Lab', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('./studio/?page=studio&scene=noir&atelier=sons');
  const left = page.locator('[data-panel="left"] .sound-left');
  await left.getByRole('tab', { name: 'Création' }).click({ timeout: 25_000 });
  await left.locator('[data-new-composite]').click();
  const form = page.locator('dialog[open] [data-timeline-composer]');
  const catalogue = form.getByRole('region', { name: 'Catalogue du compositeur' });
  const inspector = form.getByRole('region', { name: 'Inspecteur du compositeur' });
  const search = catalogue.getByRole('searchbox');
  await search.fill('deverrouillage');
  await expect(catalogue.locator('[data-compo-sound]')).toHaveCount(1);
  await catalogue.getByRole('button', { name: 'Déverrouillage', exact: true }).click();
  await expect(form.locator('[data-timeline-sound="1"]')).toHaveValue('unlock');
  await expect(inspector).toContainText('Déverrouillage');
  const toggle = form.locator('[data-cols-toggle="right"]');
  await toggle.click();
  await expect(inspector).toBeHidden();
  await toggle.click();
  await expect(inspector).toBeVisible();

  await search.fill('Choc');
  const strip = form.locator('[data-timeline-lane="1"] .timeline-strip');
  await catalogue.locator('[data-compo-sound="thud"]').dragTo(strip, { targetPosition: { x: 90, y: 8 } });
  await expect(form.locator('[data-timeline-sound="1"]')).toHaveValue('thud');
  await expect(inspector).toContainText('Choc');
  await expect(form.locator('[data-timeline-block="1:0"]')).toBeEmpty();
  await form.getByRole('button', { name: 'Fermer le compositeur' }).click();
  await expect(form).toBeHidden();
});

test('Sons : le réglage ZzFX du compositeur enregistre une copie native et laisse le témoin intact', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('./studio/?page=studio&scene=noir&atelier=sons');
  const left = page.locator('[data-panel="left"] .sound-left');
  const dialog = page.locator('dialog[open].sound-recipe');
  const save = dialog.getByRole('button', { name: 'Enregistrer dans le niveau' });
  await left.getByRole('tab', { name: 'Création' }).click({ timeout: 25_000 });
  await left.locator('[data-new-zzfx]').click();
  await dialog.getByLabel('Nom du son').fill('Bip témoin');
  const original = await dialog.locator('[data-zzfx-code]').inputValue();
  await save.click();

  await left.locator('[data-new-composite]').click();
  await dialog.getByRole('button', { name: 'Bip témoin', exact: true }).click();
  await dialog.getByRole('button', { name: 'Régler le son ZzFX' }).click();
  const designer = dialog.locator('[data-zzfx-designer]');
  await expect(designer.locator('[data-zzfx-param="slide"]')).toBeVisible();
  await expect(designer.locator('[data-zzfx-param="attack"]')).toBeHidden();
  const attack = designer.getByRole('slider', { name: 'Attaque', exact: true });
  const held = designer.getByRole('slider', { name: 'Déclin', exact: true });
  const oldAttack = Number(await attack.getAttribute('aria-valuenow'));
  await attack.press('Shift+ArrowRight');
  const movedAttack = Math.round((oldAttack + 0.05) * 1000) / 1000;
  await expect(attack).toHaveAttribute('aria-valuenow', String(movedAttack));
  const box = (await held.boundingBox())!;
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 25, y + 22, { steps: 4 });
  await page.mouse.up();
  expect(Number(await held.getAttribute('aria-valuenow'))).toBeGreaterThan(0);
  const movedDecline = (await held.getAttribute('aria-valuenow'))!;
  await designer.getByText('Réglages experts').click();
  await expect(designer.getByLabel('Attaque (valeur)', { exact: true })).toHaveValue(String(movedAttack));
  await expect(designer.getByLabel('Déclin (valeur)', { exact: true })).toHaveValue(movedDecline);
  await designer.getByText('Réglages experts').click();
  const frequency = designer.getByLabel('Fréquence (valeur)', { exact: true });
  await frequency.fill('1234');
  await frequency.dispatchEvent('change');
  await dialog.getByRole('button', { name: 'Appliquer à ce bloc' }).click();
  await expect(dialog.locator('[data-timeline-sound="1"] option:checked')).toHaveText('Bip témoin · réglé');
  await dialog.locator('[data-timeline-listen]').click();
  await expect(dialog).toHaveAttribute('data-timeline-played', '1');
  await dialog.getByLabel('Nom du son').fill('Montage du bip');
  await save.click();
  await expect(dialog).toBeHidden();

  await left.getByRole('tab', { name: 'Bibliothèque' }).click();
  await left.getByRole('button', { name: 'Montage du bip', exact: true }).click();
  await dialog.locator('[data-timeline-block="1:0"]').focus();
  await dialog.getByRole('button', { name: 'Régler le son ZzFX' }).click();
  await expect(frequency).toHaveValue('1234');
  await expect(attack).toHaveAttribute('aria-valuenow', String(movedAttack));
  await expect(held).toHaveAttribute('aria-valuenow', movedDecline);
  await dialog.getByRole('button', { name: 'Fermer le compositeur' }).click();
  await left.getByRole('button', { name: 'Bip témoin', exact: true }).click();
  await expect(dialog.locator('[data-zzfx-code]')).toHaveValue(original);
});
