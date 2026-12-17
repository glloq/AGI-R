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
  await catalogue.locator('[data-compo-sound="thud"]').dragTo(strip, { targetPosition: { x: 1, y: 8 } });
  await expect(form.getByRole('status', { name: 'Messages du compositeur' })).toContainText('chevauche');
  await expect(strip.locator('.timeline-block')).toHaveCount(1);
  await catalogue.locator('[data-compo-sound="thud"]').dragTo(strip, { targetPosition: { x: 165, y: 8 } });
  await expect(form.locator('[data-timeline-sound="2"]')).toHaveValue('thud');
  await expect(inspector).toContainText('Choc');
  await expect(strip.locator('.timeline-block')).toHaveCount(2);
  await expect(form.locator('[data-timeline-block="1:0"]')).toBeEmpty();
  await form.getByLabel('Nom du son').fill('Piste avec deux sons');
  await form.getByRole('button', { name: 'Enregistrer dans le niveau' }).click();
  await expect(form).toBeHidden();
  await left.getByRole('tab', { name: 'Bibliothèque' }).click();
  await left.getByRole('button', { name: 'Piste avec deux sons', exact: true }).click();
  await expect(form.locator('[data-timeline-lane]')).toHaveCount(2);
  await expect(strip.locator('.timeline-block')).toHaveCount(2);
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
  const block = dialog.locator('[data-timeline-block="1:0"]');
  await expect(block.locator('svg.compo-wave path')).toHaveAttribute('d', /^M/);
  await dialog.getByRole('button', { name: 'Rogner', exact: true }).click();
  await block.press('Shift+ArrowLeft');
  await expect(block.locator('.compo-edge-start.compo-edge-trim')).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Rogner', exact: true })).toHaveAttribute('aria-pressed', 'false');
  await dialog.getByRole('button', { name: 'Fondu', exact: true }).click();
  const clip = (await block.boundingBox())!;
  await page.mouse.click(clip.x + clip.width * 0.75, clip.y + clip.height * 0.5);
  await expect(block.locator('.compo-edge-end.compo-edge-fade')).toBeVisible();
  await dialog.locator('[data-timeline-listen]').click();
  await expect(dialog).toHaveAttribute('data-timeline-played', '1');
  await dialog.getByLabel('Nom du son').fill('Montage du bip');
  await save.click();
  await expect(dialog).toBeHidden();

  await left.getByRole('tab', { name: 'Bibliothèque' }).click();
  await left.getByRole('button', { name: 'Montage du bip', exact: true }).click();
  await dialog.locator('[data-timeline-block="1:0"]').focus();
  await dialog.getByRole('button', { name: 'Régler le son ZzFX' }).click();
  await expect(block.locator('.compo-edge-start.compo-edge-trim')).toBeVisible();
  await expect(block.locator('.compo-edge-end.compo-edge-fade')).toBeVisible();
  await expect(frequency).toHaveValue('1234');
  await expect(attack).toHaveAttribute('aria-valuenow', String(movedAttack));
  await expect(held).toHaveAttribute('aria-valuenow', movedDecline);
  await dialog.getByRole('button', { name: 'Fermer le compositeur' }).click();
  await left.getByRole('button', { name: 'Bip témoin', exact: true }).click();
  await expect(dialog.locator('[data-zzfx-code]')).toHaveValue(original);
});

test('Sons : dézoomer jusqu’à 30 s, répéter dans le budget et retrouver le montage', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('./studio/?page=studio&scene=noir&atelier=sons');
  const left = page.locator('[data-panel="left"] .sound-left');
  await left.getByRole('tab', { name: 'Création' }).click({ timeout: 25_000 });
  await left.locator('[data-new-composite]').click();
  const form = page.locator('dialog[open] [data-timeline-composer]');
  const zoom = form.getByRole('group', { name: 'Zoom de la timeline' });
  const minus = zoom.getByRole('button', { name: 'Zoom arrière' });
  const extent = zoom.getByLabel('Durée affichée');
  await expect(extent).toHaveText('2,00 s');
  const readout = (await extent.boundingBox())!;
  const minusBox = (await minus.boundingBox())!;
  expect(readout.x).toBeGreaterThanOrEqual(minusBox.x + minusBox.width);

  for (const seconds of [5, 10, 20, 30]) {
    await minus.click();
    await expect(extent).toHaveText(`${seconds},00 s`);
  }
  await expect(minus).toBeDisabled();
  const strip = form.locator('[data-timeline-lane="0"] .timeline-strip');
  await form.locator('[data-compo-sound="thud"]').dragTo(strip);
  await expect(form.getByRole('status', { name: 'Messages du compositeur' })).toContainText('4 premières secondes');
  await expect(strip.locator('.timeline-block')).toHaveCount(1);

  await form.locator('[data-timeline-fill]').click();
  await expect(strip.locator('.timeline-block')).toHaveCount(16);
  await expect(form.getByRole('status', { name: 'Messages du compositeur' })).toContainText('16 passages');
  await zoom.getByRole('button', { name: 'Zoom avant' }).click();
  await expect(extent).toHaveText('20,00 s');
  await form.getByLabel('Nom du son').fill('Répétition cadrée');
  await form.getByRole('button', { name: 'Enregistrer dans le niveau' }).click();
  await left.getByRole('tab', { name: 'Bibliothèque' }).click();
  await left.getByRole('button', { name: 'Répétition cadrée', exact: true }).click();
  await expect(strip.locator('.timeline-block')).toHaveCount(16);
  await expect(extent).not.toHaveText('20,00 s');
});

test('Sons : repère d’écoute, pause réelle et reprise sans relancer le montage', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('./studio/?page=studio&scene=noir&atelier=sons');
  const left = page.locator('[data-panel="left"] .sound-left');
  await left.getByRole('tab', { name: 'Création' }).click({ timeout: 25_000 });
  await left.locator('[data-new-composite]').click();
  const dialog = page.locator('dialog[open]');
  const repeat = dialog.locator('[data-timeline-repeat="0"]');
  await repeat.fill('16');
  await repeat.dispatchEvent('change');
  const seek = dialog.getByRole('slider', { name: 'Point de départ de lecture' });
  await seek.fill('0.4');
  await expect(seek).toHaveAttribute('aria-valuetext', '0,40 s');
  const play = dialog.locator('[data-timeline-listen]');
  await play.click();
  await expect(play).toHaveAccessibleName('Mettre en pause');
  await expect(dialog).toHaveAttribute('data-timeline-played', '1');
  await play.click();
  await expect(play).toHaveAccessibleName('Reprendre la lecture');
  const head = dialog.locator('.timeline-head');
  const before = await head.evaluate(node => node.style.left);
  // A paused Web Audio clock does not advance across subsequent animation frames.
  const held = await head.evaluate(node => new Promise(resolve => setTimeout(() => resolve(node.style.left), 170)));
  expect(held).toBe(before);
  await play.click();
  await expect(play).toHaveAccessibleName('Mettre en pause');
  await expect.poll(() => head.evaluate(node => parseFloat(node.style.left))).toBeGreaterThan(parseFloat(before));
  await expect(dialog).toHaveAttribute('data-timeline-played', '1');
  await dialog.getByRole('button', { name: 'Revenir au début' }).click();
  await expect(play).toHaveAccessibleName('Écouter la composition');
  await expect(head).toBeHidden();
  await expect(seek).toHaveValue('0');
});

test('Sons : titre et commandes restent lisibles sur un écran étroit', async ({ page }) => {
  await page.setViewportSize({ width: 430, height: 820 });
  await page.goto('./studio/?page=studio&scene=noir&atelier=sons');
  const studio = page.getByRole('region', { name: 'Sons' });
  await expect(studio).toBeVisible({ timeout: 25_000 });
  const create = page.locator('[data-panel="left"] .sound-left').getByRole('tab', { name: 'Création' });
  if (!await create.isVisible()) await page.getByRole('button', { name: 'Sources et bibliothèque' }).click();
  await create.click();
  await page.locator('[data-new-composite]').click();
  const dialog = page.getByRole('dialog', { name: 'Atelier ZzFX' });
  await expect(dialog.getByRole('heading', { name: 'Atelier ZzFX' })).toBeVisible();
  await expect(dialog.getByLabel('Nom du son')).toBeVisible();
  await expect(dialog.getByRole('group', { name: 'Outils de montage' })).toBeVisible();
  await expect(dialog.getByRole('slider', { name: 'Volume de la piste 1' })).toBeVisible();
  const header = dialog.locator('.compo-header');
  await expect.poll(() => header.evaluate(node => node.scrollWidth - node.clientWidth)).toBeLessThan(2);
  await dialog.getByRole('button', { name: 'Fermer le compositeur' }).click();
  await expect(dialog).toBeHidden();
});
