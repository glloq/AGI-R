// Visage animé de la console (TF-1, TF-2, docs/71) : dans la salle, l'écran charge le module du
// visage à la demande et ne redessine pas au repos ; dans la page « Terminaux », l'aperçu joue un
// geste, et les réactions aux événements et les gestes spontanés se règlent sans code.
import { expect, test } from '@playwright/test';
import { fixtureRoom, openTestRoom } from './helpers';

test('visage animé : module à la demande, aperçu, réactions et gestes spontanés réglés dans « Terminaux »', async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  const loaded: string[] = [];
  page.on('request', request => { if (/\/motion-[^/]*\.js$/.test(request.url())) loaded.push(request.url()); });
  await openTestRoom(page, fixtureRoom('salles/terminals'), { start: 'sandbox' });
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  // The console screen: the face module came with the first console, and a face at rest has no step.
  await expect.poll(() => loaded.length, { timeout: 15_000 }).toBeGreaterThan(0);
  await expect(canvas).toHaveAttribute('data-console-screens', /^face\|neutral\|.*m;$/, { timeout: 15_000 });

  await page.locator('[data-edit-mode]').click();
  await page.getByRole('group', { name: 'Ateliers' }).getByRole('button', { name: 'Terminaux' }).click();
  await expect(page.locator('.studio-shell')).toHaveAttribute('data-terminals', 'edit', { timeout: 20_000 });
  const dock = page.locator('[data-term-dock]');
  const panel = page.locator('[data-term-panel]');
  const message = page.locator('[data-term-message]');
  await dock.locator('[data-term-tab="animations"]').click();
  const face = panel.locator('[data-term-fold="general.face"]');
  await face.locator('summary').click();

  // The preview plays the chosen gesture, then the author picks one for the robot's arrival.
  const preview = face.locator('[data-term-face-preview]');
  await expect(preview).toBeVisible();
  await expect(preview).toHaveAttribute('data-term-face-preview', 'neutral');
  await face.locator('[data-term-face-replay]').click();
  await expect(preview).toHaveAttribute('data-term-face-preview', 'gesture-success');
  await face.locator('[data-term-key="general.face.try"]').selectOption('gesture-laugh');
  await expect(preview).toHaveAttribute('data-term-face-preview', 'gesture-laugh');
  await face.locator('[data-term-key="general.face.connect"]').selectOption('gesture-approach');
  await expect(message).toContainText('Réaction du visage modifiée');
  await expect(face.locator('[data-term-key="general.face.connect"]')).toHaveValue('gesture-approach');

  // Spontaneous gestures: two in the list, about every 8 s.
  await face.locator('[data-term-key="general.face.spontaneous.gesture-yawn"]').check();
  await expect(message).toContainText('Gestes spontanés modifiés');
  await face.locator('[data-term-key="general.face.spontaneous.gesture-lookaround"]').check();
  const every = face.locator('[data-term-key="general.face.every"]');
  await every.fill('8');
  await every.dispatchEvent('change');
  await expect(face.locator('[data-term-key="general.face.spontaneous.gesture-yawn"]')).toBeChecked();
  await expect(face.locator('[data-term-key="general.face.every"]')).toHaveValue('8');
  if (process.env.AGI_R_FACE_SHOT) {
    await face.locator('[data-term-face-replay]').click();
    await page.waitForTimeout(900);
    await face.screenshot({ path: process.env.AGI_R_FACE_SHOT });
  }
});
