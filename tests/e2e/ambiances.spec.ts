// Lot AMBIANCES-1 (note 25 de greg) : l'outil « Ambiances sonores » d'Outils › Affichage et médias.
// Un modèle ajoute un point de son continu (invisible, entendu dans sa portée) ; la liste montre
// ceux de la salle avec leur portée, à part des haut-parleurs.
import { expect, test } from '@playwright/test';

test.use({ storageState: { cookies: [], origins: [{ origin: 'http://127.0.0.1:4173', localStorage: [{ name: 'agi-r-adaptive-resolution', value: 'off' }, { name: 'agi-r-lab-robot-boot', value: 'off' }] }] } });

test('Ambiances sonores : un clic sur un modèle pose un son continu, listé avec sa portée', async ({ page }) => {
  await page.goto('./?page=studio&scene=noir&edit=1&atelier=construire');
  const left = page.locator('[data-panel="left"]');
  await expect(left.getByRole('tab', { name: 'Outils' })).toHaveAttribute('aria-selected', 'true', { timeout: 30_000 });
  await left.locator('[data-tools-home]').getByRole('button', { name: 'Ambiances sonores', exact: true }).click();
  await expect(left.locator('[data-route-family]')).toHaveText('Ambiances sonores');
  const side = left.locator('[data-equipment-side]');
  await expect(side.locator('[data-equipment-model]')).toHaveCount(7);
  await expect(side.locator('[data-equipment-title]')).toHaveText('Ambiances sonores de la salle (0)');
  await side.locator('[data-equipment-model="ambience:serveurs"]').click();
  await expect(side.locator('[data-equipment-title]')).toHaveText('Ambiances sonores de la salle (1)');
  await expect(side.locator('[data-equipment-item]')).toContainText('Ambiance : Salle de serveurs');
  await expect(side.locator('[data-equipment-item]')).toContainText('Portée 6 m · volume 60 %');
  // Chosen at once: the inspector sets its sound, volume and reach, no announcement nor mesh.
  const panel = page.locator('[data-panel="right"]');
  await expect(panel.locator('[data-ambience-kind]')).toHaveValue('serveurs');
  await expect(panel.locator('[data-mesh-config]')).toBeHidden();
  await expect(panel.getByText('Message (sous-titre)')).toHaveCount(0);
  await panel.locator('[data-ambience-kind]').selectOption('eau');
  await panel.locator('[data-ambience-reach]').fill('9');
  await panel.locator('[data-ambience-reach]').press('Enter');
  await expect(side.locator('[data-equipment-item]')).toContainText('Portée 9 m');
    // Not a speaker: the speakers' list stays as it was.
  await left.locator('[data-route-equipment="speaker"]').click();
  await expect(side.locator('[data-equipment-item]', { hasText: 'Salle de serveurs' })).toHaveCount(0);
});
