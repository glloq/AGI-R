// Lot Z-PET-1 (greg, 2026-12-27 ; docs/199) : le Z-PET se réveille, parle et se règle partout : un
// geste par moment dans sa fiche, ses articulations dans Animer et dans Meshs, sa voix dans Sons.
import { expect, test, type Page } from '@playwright/test';
import { fixtureRoom, openTestRoom } from './helpers';
import { hooks } from './ui';

test.use({ viewport: { width: 1680, height: 960 } });
const shot = async (page: Page, name: string) => { if (process.env.AGI_R_SHOTS) await page.screenshot({ path: `${process.env.AGI_R_SHOTS}/${name}.png` }); };
const withPet = (position: readonly number[]) => {
  const room = fixtureRoom('salles/switch');
  return { ...room, entities: [...room.entities as object[], { id: 'pet', label: 'Z-PET', position, size: [0.36, 0.31, 0.23], color: '#465267', solid: true, model: 'z-pet', mechanism: { type: 'z-pet', range: 6 } }] };
};
const canvas = (page: Page) => page.locator('canvas[data-robot-model]');
async function pick(page: Page) {
  await page.locator('[data-left-tab="tree"]').click();
  await page.locator('[data-tree-filter]').fill('Z-PET');
  await page.locator('[data-tree-item="pet"]').first().click();
}

test('Z-PET en jeu : il se réveille, dit bonjour et répond à E', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  // In front of where R-01 starts.
  const [x, , z] = fixtureRoom('salles/switch').spawn as number[], room = withPet([x!, 0.155, z! - 0.75]);
  await openTestRoom(page, room);
  await expect(canvas(page)).toHaveAttribute('data-z-pet-said', /^pet:/, { timeout: 20_000 });
  await shot(page, 'pet-jeu');
  await page.waitForTimeout(1500);
  await page.keyboard.press('e');
  await expect(canvas(page)).toHaveAttribute('data-z-pet-said', 'pet:joy');
});

test('Z-PET dans le Lab : ses gestes, Animer, ses sons, puis sa copie dans Meshs', async ({ page }) => {
  test.setTimeout(process.env.CI ? 240_000 : 150_000);
  await openTestRoom(page, withPet([0, 0.155, 0]), { atelier: 'construire' });
  await pick(page);
  const gestures = page.locator('[data-puppet-gestures="z-pet"]');
  await gestures.locator('[data-puppet-moment="pressed"]').selectOption('g:dance');
  await shot(page, 'pet-fiche');
  await gestures.locator('[data-puppet-animate="pressed"]').click();
  const joints = page.locator('[data-anim-joints="pet"]');
  await expect(joints.locator('[data-anim-joint]')).toHaveCount(8, { timeout: 30_000 });
  await joints.locator('[data-anim-joint="oreille-droite"]').fill('1');
  await expect(joints.locator('[data-anim-joint-key="oreille-droite"]')).toHaveClass(/is-keyed/);
  await shot(page, 'pet-animer');

  await page.locator(hooks.atelier.sons).click();
  const usage = page.locator('.sound-usage').filter({ hasText: 'Quand il parle' });
  await expect(usage.locator('option:checked')).toHaveText('Son d’origine · Voix du Z-PET', { timeout: 30_000 });
  await usage.getByRole('button', { name: 'Écouter Voix du Z-PET' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Préécoute · Voix du Z-PET' })).toBeVisible();
  await shot(page, 'pet-sons');

  await page.locator(hooks.atelier.construire).click();
  await pick(page);
  await page.locator('[data-open-meshes]').first().click();
  const inspector = page.locator('[data-mesh-inspector]');
  await expect(page.locator('[data-mesh-joint-try]')).toHaveCount(12, { timeout: 30_000 });
  await expect(inspector).toHaveAttribute('data-mesh-gesture-playing', 'dance');
  await page.waitForTimeout(500);
  await shot(page, 'pet-meshs');
  await page.locator('[data-mesh-publish]').first().click();
  await expect(page.locator('[data-mesh-message]')).toContainText('12 pièce(s) mobile(s)', { timeout: 30_000 });
  await page.locator(hooks.atelier.construire).click();
  await expect(canvas(page)).toHaveAttribute('data-model-parts', /pet: .*oreille-droite=/, { timeout: 30_000 });
  await shot(page, 'pet-copie');
});
