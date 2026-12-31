// Lot CLERK-2 (greg, 2026-12-26 ; docs/197 § 6-7) : CLERK s'anime de n'importe quelle façon. Depuis sa
// fiche, un geste par moment ; dans « Animer », un geste tout fait posé en clés, une articulation
// tournée au curseur, la pose vue tout de suite.
import { expect, test } from '@playwright/test';
import { openTestRoom, fixtureRoom } from './helpers';
import { openChoice } from './ui';

test.use({ viewport: { width: 1680, height: 960 } });

test('CLERK : un geste choisi dans sa fiche, puis changé articulation par articulation dans Personnages', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  const room = fixtureRoom('salles/switch');
  const clerk = { id: 'clerk', label: 'CLERK', position: [0, 1.115, -1.5], size: [2.66, 2.23, 1.82], color: '#e9ad20', solid: true, model: 'clerk-station', mechanism: { type: 'clerk', range: 1.6 } };
  await openTestRoom(page, { ...room, entities: [...room.entities as object[], clerk] }, { atelier: 'construire' });
  await page.locator('[data-left-tab="tree"]').click();
  await page.locator('[data-tree-filter]').fill('CLERK');
  await page.locator('[data-tree-item="clerk"]').first().click();
  const gestures = page.locator('[data-puppet-gestures]');
  const denied = gestures.locator('[data-puppet-moment="denied"]');
  // Eight moments: the ones that play their own way wait in a fold; the one chosen comes out of it (docs/246).
  await expect(denied).toBeHidden();
  await openChoice(gestures, 'moments');
  await denied.selectOption('g:shrug');
  await expect(gestures.locator('[data-choice-fold] [data-puppet-moment="denied"]')).toHaveCount(0);
  await expect(denied).toHaveValue('g:shrug');

  // ✎ : the gesture becomes an animation of the level, opened in « Personnages » (docs/238).
  await gestures.locator('[data-puppet-animate="denied"]').click();
  await expect(page.locator('[data-characters-mode]')).toHaveAttribute('aria-pressed', 'true', { timeout: 30_000 });
  const joints = page.locator('[data-anim-joints="clerk"]');
  await expect(joints.locator('[data-anim-joint]')).toHaveCount(22);
  const canvas = page.locator('canvas[data-robot-model]');
  const shot = async (name: string) => { if (process.env.AGI_R_SHOTS) await page.screenshot({ path: `${process.env.AGI_R_SHOTS}/${name}.png` }); };
  await shot('clerk-animer');

  // The head turned with its slider: seen at once, and a key once released.
  const before = await canvas.screenshot();
  const head = joints.locator('[data-anim-joint="tete-tourne"]');
  await head.fill('0.25');
  await expect(joints.locator('[data-anim-joint-key="tete-tourne"]')).toHaveClass(/is-keyed/);
  await expect(joints.locator('[data-anim-joint-line="tete-tourne"] output')).toHaveText('-90 °');
  await expect.poll(async () => (await canvas.screenshot()).equals(before)).toBe(false);
  await shot('clerk-animer-tete');

  // Another ready-made gesture after it: the animation grows.
  // The instants to the hundredth are in the timeline, folded until it is asked for.
  await page.locator('[data-anim-steps-fine]').click();
  const time = page.locator('[data-anim-goto]');
  await time.fill('2');
  await time.press('Enter');
  await joints.locator('[data-anim-gestures]').selectOption('wave');
  await expect(page.locator('[data-anim-message]')).toContainText('Saluer');
  await shot('clerk-animer-geste');
});
