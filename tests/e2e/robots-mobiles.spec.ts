// Lot ROBOTS-1 (docs/133) : un robot mobile du kit se pose depuis Outils › Plateformes › Robots, et sa fiche
// « Déplacement » le fait partir seul, avec un trajet que l'on allonge point par point.
import { expect, test } from '@playwright/test';
import { fixtureRoom, frameSelection, openTestRoom, openTool, selectEntity } from './helpers';
import { hooks } from './ui';

test.use({ viewport: { width: 1680, height: 960 } });

test('robot mobile : posé depuis Plateformes, il part tout seul sur son trajet', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, fixtureRoom('salles/parcours'), { atelier: 'construire' });
  const canvas = page.locator('canvas[data-robot-model]');
  const left = page.locator('[data-panel="left"]');
  await left.locator(hooks.leftTab.outils).click();
  await openTool(left, 'Plateformes');
  await left.locator('[data-platform-tab="robot"]').click();
  await expect(left.locator('[data-equipment-side] [data-equipment-model]')).toHaveCount(6);
  await left.locator('[data-equipment-side] [data-equipment-model="kit:quadruped"]').press('Enter');
  const sheet = page.locator('[data-mobile-robot="quadruped"]');
  await expect(sheet).toBeVisible();
  // It carries nobody: no « R-01 dessus ».
  await expect(sheet.locator('[data-platform-move]')).toHaveCount(3);
  await expect(sheet.locator('[data-platform-move="none"]')).toHaveAttribute('aria-pressed', 'true');
  await sheet.locator('[data-platform-move="cycle"]').click();
  await expect(sheet.locator('[data-route-points="1"]')).toBeVisible();
  await expect(page.locator('[data-jump-labels] [data-jump-label="route-1"]')).toBeVisible();
  await sheet.locator('[data-route-add]').click();
  await expect(sheet.locator('[data-route-points="2"]')).toBeVisible();
  // ROBOTS-2: round what bars its way, the longest detour beside it.
  await sheet.locator('[data-route-around]').check();
  await expect(sheet.locator('input[data-route="around"]')).toHaveValue('4');
  await sheet.locator('[data-route-around]').scrollIntoViewIfNeeded();
  if (process.env.AGI_R_SAVE_PHOTOS) await page.screenshot({ path: `${process.env.AGI_R_SAVE_PHOTOS}/robot-detour.png` });
  await frameSelection(page);
  if (process.env.AGI_R_SAVE_PHOTOS) await page.screenshot({ path: `${process.env.AGI_R_SAVE_PHOTOS}/robot-fiche.png` });
  await expect(canvas).toHaveAttribute('data-edit-selection', /./);
  await expect(left.locator('[data-equipment-item]').last()).toContainText('Roule tout seul, 2 points');
  // TRAJETS-1: the whole way traced again, one click per point; Échap leaves it as it was.
  const box = (await canvas.boundingBox())!;
  const at = (x: number, y: number) => page.mouse.click(box.x + box.width * x, box.y + box.height * y);
  const bar = page.locator('[data-way-bar]');
  await sheet.locator('[data-route-trace]').click();
  await expect(bar).toBeVisible();
  await at(0.4, 0.6);
  await expect(bar).toContainText('1 point');
  await page.keyboard.press('Escape');
  await expect(bar).toBeHidden();
  await expect(sheet.locator('[data-route-points="2"]')).toBeVisible();
  await sheet.locator('[data-route-trace]').click();
  await at(0.4, 0.6);
  await at(0.6, 0.6);
  await at(0.6, 0.75);
  await expect(bar).toContainText('3 points');
  if (process.env.AGI_R_SAVE_PHOTOS) await page.screenshot({ path: `${process.env.AGI_R_SAVE_PHOTOS}/trajet-trace.png` });
  await page.keyboard.press('Enter');
  await expect(bar).toBeHidden();
  await expect(sheet.locator('[data-route-points="3"]')).toBeVisible();
  await expect(page.locator('[data-route-handle]')).toHaveCount(3);
});

// Lot ROBOTS-3 (docs/229) : suivre R-01 ou porter une caisse, dans la fiche puis dans Orchestrer.
test('robot porteur : sa fiche propose la caisse et l’endroit, Orchestrer lui donne ses ordres', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  const box = (id: string, label: string, position: number[], size: number[], more: object = {}) => ({ id, label, solid: true, color: '#8a6f4d', position, size, ...more });
  const base = fixtureRoom('salles/parcours') as unknown as { entities: object[]; spawn: number[] };
  const [x, y, z] = base.spawn as [number, number, number];
  await openTestRoom(page, { ...base, entities: [...base.entities,
    box('porteur', 'Porteur', [x + 1.5, y + 0.1, z], [0.6, 0.2, 0.6], { model: 'agv' }),
    box('colis', 'Colis', [x + 1.5, y + 0.2, z + 1.2], [0.4, 0.4, 0.4], { model: 'cargo-crate', mechanism: { type: 'push-block', weight: 1 } }),
    box('quai', 'Quai', [x + 2.7, y + 0.02, z], [0.6, 0.04, 0.6], { solid: false, mechanism: { type: 'weight-plate', threshold: 1 } })],
  } as never, { atelier: 'construire' });
  await selectEntity(page, 'porteur');
  const sheet = page.locator('[data-robot-courier]');
  await sheet.locator('summary').click();
  await sheet.locator('[data-courier-task="carry"]').click();
  await expect(page.locator('[data-robot-courier="carry"] select[data-courier="load"]')).toHaveValue('colis');
  await page.locator('select[data-courier="to"]').selectOption('quai');
  await expect(page.locator('select[data-courier="to"]')).toHaveValue('quai');
  // Without a lift, it says that it stays on its floor (docs/232).
  await expect(page.locator('[data-courier="storeys"]')).toBeVisible();
  if (process.env.AGI_R_SAVE_PHOTOS) await page.screenshot({ path: `${process.env.AGI_R_SAVE_PHOTOS}/robot-porteur-fiche.png` });
  await page.locator('[data-courier-task="follow"]').click();
  await expect(page.locator('[data-robot-courier="follow"] input[data-courier="gap"]')).toHaveValue('0.8');
  // The same robot in Orchestrer: its orders, then the crate and the place, those of its sheet by default.
  await page.locator(hooks.atelier.orchestrer).click();
  await page.locator('[data-logic-new="do"]').click();
  const card = page.locator('[data-rx-card]');
  await expect(card.locator('[data-key="do.0.verb"] option')).toHaveCount(5);
  await card.locator('[data-key="do.0.verb"]').selectOption('courier:carry');
  await expect(card.locator('[data-key="do.0.load"]')).toHaveValue('');
  await card.locator('[data-key="do.0.to"]').selectOption('colis');
  await expect(card.locator('[data-key="do.0.to"]')).toHaveValue('colis');
  if (process.env.AGI_R_SAVE_PHOTOS) await page.screenshot({ path: `${process.env.AGI_R_SAVE_PHOTOS}/robot-porteur-orchestrer.png` });
});
