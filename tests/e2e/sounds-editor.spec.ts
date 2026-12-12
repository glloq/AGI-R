import { expect, test } from '@playwright/test';

test('Sons : le plan sélectionne une source et la préécoute se ferme avec l’atelier', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.addInitScript(() => {
    const close = AudioContext.prototype.close;
    AudioContext.prototype.close = function () {
      document.documentElement.dataset.soundContextClosed = 'true';
      return close.call(this);
    };
  });
  await page.goto('./studio/?page=studio&scene=noir&atelier=sons');
  const dock = page.getByRole('region', { name: 'Sons' });
  await expect(dock).toBeVisible({ timeout: 25_000 });
  await expect(dock.getByRole('heading', { name: 'Plan sonore' })).toBeVisible();
  expect((await page.locator('.studio-top').boundingBox())!.height).toBeLessThan(60);
  const pin = dock.locator('.sound-pins button').first();
  const source = await pin.getAttribute('aria-label');
  await pin.click();
  await expect(dock.locator('.sound-pins button[aria-pressed="true"]')).toHaveAttribute('aria-label', source!);
  await expect(dock.locator('.sound-source-list button[aria-pressed="true"]')).toHaveText(source!);

  await dock.getByRole('button', { name: 'Interactions', exact: true }).click();
  await dock.getByRole('button', { name: 'Écouter Choc', exact: true }).click();
  await expect(dock.getByRole('status').filter({ hasText: 'Préécoute · Choc' })).toBeVisible();
  await page.getByRole('button', { name: 'Construire', exact: true }).click();
  await expect(dock).toBeHidden();
  await expect(page.locator('html')).toHaveAttribute('data-sound-context-closed', 'true');
});

test('Sons : l’éditeur règle la décroissance, le passe-bande, six couches et la variation (SO-V5)', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('./studio/?page=studio&scene=noir&atelier=sons');
  const dock = page.getByRole('region', { name: 'Sons' });
  await expect(dock).toBeVisible({ timeout: 25_000 });
  await dock.locator('.sound-library-row button').first().click();
  const editor = page.getByRole('dialog', { name: 'Édition du son' });
  await editor.getByText('Réglages avancés', { exact: true }).click();
  await editor.getByLabel('Variation de hauteur à chaque lecture (± demi-tons)').fill('2');
  await editor.getByLabel('Décroissance').first().selectOption('hold');
  const addNoise = editor.getByRole('button', { name: 'Ajouter du bruit' });
  while (await addNoise.isEnabled()) await addNoise.click();
  await expect(editor.locator('.sound-synth-layers > details')).toHaveCount(6);
  const last = editor.locator('.sound-synth-layers > details').last();
  await last.getByLabel('Filtre').selectOption('bandpass');
  await expect(last.getByLabel('Centre (Hz)')).toBeVisible();
  await last.getByLabel('Résonance (Q)').fill('6');
  await last.getByLabel('Gain (dB, −60 = muet)').fill('-12');
  await editor.getByRole('button', { name: 'Enregistrer pour ce niveau' }).click();
  await expect(editor).toBeHidden();

  await dock.locator('.sound-library-row button').first().click();
  await editor.getByText('Réglages avancés', { exact: true }).click();
  await expect(editor.getByLabel('Variation de hauteur à chaque lecture (± demi-tons)')).toHaveValue('2');
  await expect(editor.getByLabel('Décroissance').first()).toHaveValue('hold');
  const saved = editor.locator('.sound-synth-layers > details').last();
  await saved.evaluate(details => { (details as HTMLDetailsElement).open = true; });
  await expect(saved.getByLabel('Filtre')).toHaveValue('bandpass');
  await expect(saved.getByLabel('Résonance (Q)')).toHaveValue('6');
  await expect(saved.getByLabel('Gain (dB, −60 = muet)')).toHaveValue('-12');
});
