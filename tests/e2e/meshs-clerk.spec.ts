// Lot CLERK-3 (greg, 2026-12-26 ; docs/197 § 8) : CLERK dans Meshs a ses commandes de mouvement. Ouvert
// depuis le niveau : curseurs, min et max, gestes essayés ; publié, son guichet et ses gestes suivent.
import { expect, test } from '@playwright/test';
import { openTestRoom, fixtureRoom } from './helpers';
import { hooks, openChoice } from './ui';

test.use({ viewport: { width: 1680, height: 960 } });

test('CLERK : ses articulations réglées dans Meshs, puis son guichet dessiné par la copie', async ({ page }) => {
  test.setTimeout(process.env.CI ? 240_000 : 150_000);
  const shot = async (name: string) => { if (process.env.AGI_R_SHOTS) await page.screenshot({ path: `${process.env.AGI_R_SHOTS}/${name}.png` }); };
  const room = fixtureRoom('salles/switch');
  const clerk = { id: 'clerk', label: 'CLERK', position: [0, 1.115, -1.5], size: [2.66, 2.23, 1.82], color: '#e9ad20', solid: true, model: 'clerk-station', mechanism: { type: 'clerk', range: 1.6 } };
  await openTestRoom(page, { ...room, entities: [...room.entities as object[], clerk] }, { atelier: 'construire' });
  await page.locator('[data-left-tab="tree"]').click();
  await page.locator('[data-tree-filter]').fill('CLERK');
  await page.locator('[data-tree-item="clerk"]').first().click();
  await shot('meshs-clerk-0');
  await page.locator('[data-open-meshes]').first().click();
  const inspector = page.locator('[data-mesh-inspector]');
  await expect(page.locator('[data-mesh-mode="configure"]')).toHaveAttribute('aria-pressed', 'true', { timeout: 30_000 });
  await expect(page.locator('[data-mesh-joint-try]')).toHaveCount(21);
  await expect(inspector).toHaveAttribute('data-mesh-gesture-playing', 'type');
  await shot('meshs-clerk-1');

  // Another gesture, then the right arm that may not go up any more.
  await page.locator('[data-mesh-gesture]').selectOption('wave');
  await expect(inspector).toHaveAttribute('data-mesh-gesture-playing', 'wave');
  await page.waitForTimeout(900);
  await shot('meshs-clerk-2');
  await page.locator('[data-mesh-gesture-play]').click();
  await expect(inspector).not.toHaveAttribute('data-mesh-gesture-playing', /./);
  const end = page.locator('[data-mesh-field="joint-epaule-droit-leve-travel"]');
  await end.fill('20');
  await end.press('Enter');
  await page.locator('[data-mesh-joint-try="epaule-droit-leve"]').fill('1');
  await expect(page.locator('[data-mesh-joint-value="epaule-droit-leve"]')).toHaveText('20 °');
  await shot('meshs-clerk-3');

  // Published: the counter of the level is drawn by the copy, and Animer has its joints.
  await page.locator('[data-mesh-publish]').first().click();
  await expect(page.locator('[data-mesh-message]')).toContainText('21 pièce(s) mobile(s)', { timeout: 30_000 });
  await page.locator(hooks.atelier.construire).click();
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-model-parts', /clerk: .*tete-tourne=/, { timeout: 30_000 });
  await page.locator('[data-tree-item="clerk"]').first().click();
  await shot('meshs-clerk-4');
  await openChoice(page.locator('[data-puppet-gestures]'), 'moments');
  await page.locator('[data-puppet-gestures] [data-puppet-animate="denied"]').click();
  const joints = page.locator('[data-anim-joints="clerk"]');
  await expect(joints.locator('[data-anim-joint]')).toHaveCount(24, { timeout: 30_000 });
  await joints.locator('[data-anim-joint="tete-tourne"]').fill('0.25');
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-model-parts', /tete-tourne=0\.25/);
  await shot('meshs-clerk-5');
});
