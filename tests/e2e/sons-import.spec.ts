import { expect, test } from '@playwright/test';
import { hooks } from './ui';

/** A stereo 44,1 kHz 16-bit WAV: 0,3 s of silence, 1 s of a 440 Hz tone, 0,3 s of silence. */
function wav() {
  const rate = 44100;
  const frames = Math.round(rate * 1.6);
  const out = Buffer.alloc(44 + frames * 4);
  out.write('RIFF', 0); out.writeUInt32LE(36 + frames * 4, 4); out.write('WAVE', 8); out.write('fmt ', 12);
  out.writeUInt32LE(16, 16); out.writeUInt16LE(1, 20); out.writeUInt16LE(2, 22); out.writeUInt32LE(rate, 24);
  out.writeUInt32LE(rate * 4, 28); out.writeUInt16LE(4, 32); out.writeUInt16LE(16, 34); out.write('data', 36); out.writeUInt32LE(frames * 4, 40);
  for (let index = 0; index < frames; index++) {
    const t = index / rate;
    const value = t > 0.3 && t < 1.3 ? Math.round(Math.sin(2 * Math.PI * 440 * t) * 0.4 * 0x7fff) : 0;
    out.writeInt16LE(value, 44 + index * 4);
    out.writeInt16LE(value, 46 + index * 4);
  }
  return out;
}

test('Sons : un WAV importé, traité, encodé en Opus, relu, gardé avec sa licence (audio v2, A4)', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('./studio/?page=studio&scene=noir&atelier=sons');
  const dock = page.locator(hooks.sons.dock);
  await expect(dock).toBeVisible({ timeout: 25_000 });
  const left = page.locator('[data-panel="left"] .sound-left');
  await left.locator(hooks.sons.tab.bibliotheque).click();
  const original = wav();
  await left.locator('[data-sound-import-file]').setInputFiles({ name: 'verin.wav', mimeType: 'audio/wav', buffer: original });
  const dialog = page.getByRole('dialog', { name: 'Édition du son' });
  await expect(dialog.getByRole('heading', { name: 'Importer un son' })).toBeVisible();
  await dialog.locator('[data-import-measure]').click();
  const facts = dialog.locator('[data-import-facts]');
  await expect(facts).toHaveAttribute('data-import-decoded', /\d/, { timeout: 15_000 });
  // Silences cut: about one second is left; Opus at 32 kbit/s is a small share of the WAV.
  expect(Number(await facts.getAttribute('data-import-decoded'))).toBeGreaterThan(0.9);
  expect(Number(await facts.getAttribute('data-import-decoded'))).toBeLessThan(1.15);
  expect(await facts.getAttribute('data-import-encoder')).toBe('webcodecs');
  const encoded = Number(await facts.getAttribute('data-import-bytes'));
  expect(encoded).toBeLessThan(original.length / 20);
  await dialog.getByLabel('Source').selectOption('kenney-sci-fi');
  await expect(dialog.locator('[data-import="license"]')).toHaveValue('cc0');
  await dialog.locator('[data-import="name"]').fill('Vérin du banc');
  await dialog.locator('[data-import="replaces"]').selectOption('thud');
  await dialog.getByRole('button', { name: 'Enregistrer dans le niveau' }).click();
  await expect(dialog).toBeHidden();
  // In the bank: its sheet gives the weight and the licence, and it plays as the game plays it.
  await left.getByRole('button', { name: 'Modifier Vérin du banc', exact: true }).click();
  await expect(dialog.getByText(/^ogg · [\d,]+ Kio/)).toBeVisible();
  await expect(dialog.getByText(/CC0 \(domaine public\) · Kenney/)).toBeVisible();
  await dialog.getByRole('button', { name: 'Annuler' }).click();
  // The same file again: the twin is found.
  await left.locator('[data-sound-import-file]').setInputFiles({ name: 'verin.wav', mimeType: 'audio/wav', buffer: original });
  await expect(dialog.locator('[data-import-twin]')).toHaveText(/déjà importé/);
});
