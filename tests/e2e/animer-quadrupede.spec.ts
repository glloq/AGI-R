// Lot CHIEN-1 (greg, 2026-12-27 ; docs/201) : le quadrupède s'anime comme CLERK. Depuis sa fiche, un
// geste à l'approche de R-01 ; dans « Personnages », ce geste en clés et une articulation au curseur.
import { expect, test } from '@playwright/test';
import { openTestRoom, fixtureRoom } from './helpers';
import { hooks } from './ui';

test.use({ viewport: { width: 1680, height: 960 } });

test('quadrupède : un geste choisi dans sa fiche, puis changé articulation par articulation dans Personnages', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  const room = fixtureRoom('salles/switch');
  const dog = { id: 'chien', label: 'Robot chien', position: [0, 0.25, -1.2], size: [0.56, 0.5, 0.56], color: '#e2b13c', solid: true, model: 'quadruped' };
  await openTestRoom(page, { ...room, entities: [...room.entities as object[], dog] }, { atelier: 'construire' });
  await page.locator('[data-left-tab="tree"]').click();
  await page.locator('[data-tree-filter]').fill('Robot chien');
  await page.locator('[data-tree-item="chien"]').first().click();
  const shot = async (name: string) => { if (process.env.AGI_R_SHOTS) await page.screenshot({ path: `${process.env.AGI_R_SHOTS}/${name}.png` }); };

  // Placed before this lot, it does not mind R-01. That is set in one place, Personnages (CHOIX-30).
  const line = page.locator('[data-companion-line]');
  await expect(line).toHaveAttribute('data-companion-line', 'off');
  await expect(page.locator('[data-object-settings] [data-companion]')).toHaveCount(0);
  await line.locator('[data-companion-open]').click();
  const sheet = page.locator('[data-companion]:visible');
  await expect(sheet).toHaveAttribute('data-companion', 'off', { timeout: 30_000 });
  await sheet.locator('[data-companion-set="on"]').check();
  await expect(sheet).toHaveAttribute('data-companion', 'on');
  // Its gestures follow in Construire.
  await page.locator(hooks.atelier.construire).click();
  await expect(line).toHaveAttribute('data-companion-line', 'on');
  const arrives = page.locator('[data-puppet-gestures="companion"]:visible [data-puppet-moment="arrives"]');
  await arrives.selectOption('g:sit');
  await expect(arrives).toHaveValue('g:sit');
  await shot('chien-fiche');

  await page.locator('[data-puppet-gestures="companion"]:visible [data-puppet-animate="arrives"]').click();
  await expect(page.locator('[data-characters-mode]')).toHaveAttribute('aria-pressed', 'true', { timeout: 30_000 });
  const joints = page.locator('[data-anim-joints="chien"]');
  await expect(joints.locator('[data-anim-joint]')).toHaveCount(21);
  const canvas = page.locator('canvas[data-robot-model]');
  await shot('chien-animer');
  const before = await canvas.screenshot();
  await joints.locator('[data-anim-joint="tete-tourne"]').fill('0');
  await expect(joints.locator('[data-anim-joint-key="tete-tourne"]')).toHaveClass(/is-keyed/);
  await expect.poll(async () => (await canvas.screenshot()).equals(before)).toBe(false);
  await shot('chien-animer-tete');

  // The instants to the hundredth are in the timeline, folded until it is asked for.
  await page.locator('[data-anim-steps-fine]').click();
  const time = page.locator('[data-anim-goto]');
  await time.fill('4');
  await time.press('Enter');
  await joints.locator('[data-anim-gestures]').selectOption('paw');
  await expect(page.locator('[data-anim-message]')).toContainText('Donner la patte');
  await shot('chien-animer-geste');
});

test('quadrupède : sa copie changée dans Meshs garde sa marche, ses gestes et son trajet', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 120_000);
  const room = fixtureRoom('salles/switch');
  // In front of where R-01 starts.
  const [x, , z] = room.spawn as number[];
  const dog = {
    id: 'chien', label: 'Robot chien', position: [x! - 0.5, 0.25, z! - 1.9], size: [0.56, 0.5, 0.56], color: '#e2b13c', solid: true, model: 'quadruped',
    companion: { range: 1.5, watch: true }, route: { points: [[1.2, 0, 0]], mode: 'cycle', speed: 0.5, dwell: 0 },
  };
  await openTestRoom(page, { ...room, entities: [...room.entities as object[], dog] }, { atelier: 'construire' });
  await page.locator('[data-left-tab="tree"]').click();
  await page.locator('[data-tree-filter]').fill('Robot chien');
  await page.locator('[data-tree-item="chien"]').first().click();
  await page.locator('[data-open-meshes]').first().click();
  await expect(page.locator('[data-mesh-joint-try]')).toHaveCount(21, { timeout: 30_000 });
  await expect(page.locator('[data-mesh-inspector]')).toHaveAttribute('data-mesh-gesture-playing', 'walk');
  await page.waitForTimeout(500);
  const shot = async (name: string) => { if (process.env.AGI_R_SHOTS) await page.screenshot({ path: `${process.env.AGI_R_SHOTS}/${name}.png` }); };
  await shot('chien-meshs');
  await page.locator('[data-mesh-publish]').first().click();
  await expect(page.locator('[data-mesh-message]')).toContainText('21 pièce(s) mobile(s)', { timeout: 30_000 });
  await page.locator(hooks.atelier.construire).click();
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-model-parts', /chien: .*cuisse-avant-droite=/, { timeout: 30_000 });
  await expect(page.locator('[data-puppet-gestures="companion"]')).toBeVisible();
  await shot('chien-copie');
});
