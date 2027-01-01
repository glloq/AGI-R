// Outil Déco › Garniture (greg 2026-12-21) : un meuble garni posé depuis l'outil, puis sa garniture
// choisie dans l'inspecteur (nue, rangée, clairsemée, en désordre) sans toucher au meuble.
import { expect, test, type Page } from '@playwright/test';
import { fixtureRoom, openTestRoom, openTool } from './helpers';
import { hooks } from './ui';

test.use({ viewport: { width: 1680, height: 960 } });

/** A parameter of a form: a slider, a list of words or a yes / no box. */
async function setParam(page: Page, selector: string, value: string) {
  const control = page.locator(selector);
  if (await control.evaluate(node => node.tagName === 'SELECT')) await control.selectOption(value);
  else if (await control.getAttribute('type') === 'checkbox') await control.setChecked(value === '1');
  else await control.fill(value);
}

test('Déco › Garniture : poser un bureau garni, changer sa garniture dans l’inspecteur', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, fixtureRoom('salles/haut-parleurs'), { atelier: 'construire' });
  const left = page.locator('[data-panel="left"]');
  await left.locator(hooks.leftTab.outils).click();
  await openTool(left, 'Garniture');
  await expect(left.locator('[data-tool-family="deco"]')).toHaveAttribute('aria-pressed', 'true');
  const side = left.locator('[data-equipment-side]');
  await expect(side.locator('[data-equipment-group="Bureau et accueil"]')).toBeVisible();
  await expect(side.locator('[data-equipment-model]')).toHaveCount(49);
  await side.locator('[data-equipment-model="prefab:dressed-desk"]').press('Enter');
  const item = side.locator('[data-equipment-item]').last();
  await expect(item).toContainText('Bureau');
  await item.click();
  const panel = page.locator('[data-garnish-panel]');
  await expect(panel).toBeVisible();
  await expect(panel.locator('[data-garnish="tidy"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(panel.locator('[data-garnish-state]')).toContainText('7 objets');
  await panel.locator('[data-garnish="sparse"]').click();
  await expect(page.locator('[data-garnish-panel] [data-garnish="sparse"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('[data-garnish-panel] [data-garnish-state]')).toContainText('4 objets');
  // The whole assembly stays chosen: the furniture and its objects.
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-edit-group', '5');
  await page.locator('[data-garnish-panel] [data-garnish="messy"]').click();
  await expect(page.locator('[data-garnish-panel] [data-garnish="messy"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('[data-garnish-panel] [data-garnish-state]')).toContainText('7 objets');
  await page.locator('[data-garnish-panel] [data-garnish="none"]').click();
  await expect(page.locator('[data-garnish-panel] [data-garnish="none"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('[data-garnish-panel] [data-garnish-state]')).toContainText('0 objet');
  // Several arrangements (greg 2026-12-21): the workbench becomes a welding station, its cart beside it.
  await side.locator('[data-equipment-model="prefab:dressed-workbench"]').press('Enter');
  await side.locator('[data-equipment-item]').last().click();
  await expect(page.locator('[data-garnish-panel] [data-garnish-arrangement="0"]')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('[data-garnish-panel] [data-garnish-arrangement="3"]').click();
  await expect(page.locator('[data-garnish-panel] [data-garnish-arrangement="3"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('[data-garnish-panel] [data-garnish="tidy"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('[data-garnish-panel] [data-garnish-state]')).toContainText('6 objets');
  // MEUBLES-1 (docs/134): the parametric shelving, wider in the inspector, carries more objects.
  await side.locator('[data-equipment-model="prefab:dressed-shelving"]').press('Enter');
  await side.locator('[data-equipment-item]').last().click();
  await expect(page.locator('[data-form-settings="shelving"]')).toBeVisible();
  const state = page.locator('[data-garnish-panel] [data-garnish-state]');
  const before = Number((await state.textContent())!.match(/(\d+) objet/)![1]);
  await page.locator('[data-form-settings="shelving"] [data-form-param="w"]').fill('2.4');
  await expect.poll(async () => Number((await page.locator('[data-garnish-panel] [data-garnish-state]').textContent())!.match(/(\d+) objet/)![1])).toBeGreaterThan(before);
  await expect(page.locator('[data-garnish-panel] [data-garnish="tidy"]')).toHaveAttribute('aria-pressed', 'true');
  // MEUBLES-3 (docs/134): the adjustable table turned into an L desk, its return takes objects too.
  await side.locator('[data-equipment-model="prefab:dressed-worktable"]').press('Enter');
  await side.locator('[data-equipment-item]').last().click();
  await expect(page.locator('[data-form-settings="worktable"]')).toBeVisible();
  const objects = async () => Number((await page.locator('[data-garnish-panel] [data-garnish-state]').textContent())!.match(/(\d+) objet/)![1]);
  const straight = await objects();
  await page.locator('[data-form-settings="worktable"] [data-form-param="l"]').fill('1.6');
  await expect.poll(objects).toBeGreaterThan(straight);
  await expect(page.locator('[data-garnish-panel] [data-garnish="tidy"]')).toHaveAttribute('aria-pressed', 'true');
  // MEUBLES-4 (docs/134): the adjustable cabinet, one more column, more objects on its boards.
  await side.locator('[data-equipment-model="prefab:dressed-cabinet"]').press('Enter');
  await side.locator('[data-equipment-item]').last().click();
  await expect(page.locator('[data-form-settings="cabinet"]')).toBeVisible();
  const columns = await objects();
  await page.locator('[data-form-settings="cabinet"] [data-form-param="cols"]').fill('3');
  await expect.poll(objects).toBeGreaterThan(columns);
  // MEUBLES-5 (docs/134): the adjustable control desk, more modules, more keyboards on its surface.
  await side.locator('[data-equipment-model="prefab:dressed-console"]').press('Enter');
  await side.locator('[data-equipment-item]').last().click();
  await expect(page.locator('[data-form-settings="console"]')).toBeVisible();
  const modules = await objects();
  await page.locator('[data-form-settings="console"] [data-form-param="modules"]').fill('4');
  await expect.poll(objects).toBeGreaterThan(modules);
  // MEUBLES-6 (docs/134): the adjustable counter, a longer run takes more objects.
  await side.locator('[data-equipment-model="prefab:dressed-counter"]').press('Enter');
  await side.locator('[data-equipment-item]').last().click();
  await expect(page.locator('[data-form-settings="counter"]')).toBeVisible();
  const run = await objects();
  await page.locator('[data-form-settings="counter"] [data-form-param="modules"]').fill('5');
  await expect.poll(objects).toBeGreaterThan(run);
  if (process.env.AGI_R_SHOTS) {
    // Pictures for greg: each furniture with several arrangements, one after the other.
    const view = page.locator('canvas[data-robot-model]');
    for (const model of (process.env.AGI_R_SHOT_MODELS ?? 'workbench,pallet,table,storage-rack').split(',')) {
      await side.locator(`[data-equipment-model="prefab:dressed-${model}"]`).press('Enter');
      await side.locator('[data-equipment-item]').last().click();
      await expect(page.locator('[data-garnish-panel]')).toBeVisible();
      const count = Math.max(1, await page.locator('[data-garnish-panel] [data-garnish-arrangement]').count());
      for (let index = 0; index < count; index++) {
        if (count > 1) await page.locator(`[data-garnish-panel] [data-garnish-arrangement="${index}"]`).click();
        await view.hover();
        await page.keyboard.press('f');
        await page.waitForTimeout(1200);
        await view.screenshot({ path: `${process.env.AGI_R_SHOTS}/${model}-${index}.png` });
      }
      if (model === 'counter') {
        // The kitchen of the pictures: an L with a sink in its return, drawers, steel.
        for (const [key, value] of [['ret', '2'], ['sink', '5'], ['drawers', '1'], ['style', '1']] as const) {
          await setParam(page, `[data-form-settings="counter"] [data-form-param=\"${key}\"]`, value);
          await page.waitForTimeout(300);
        }
        await view.hover();
        await page.keyboard.press('f');
        await page.waitForTimeout(1200);
        await view.screenshot({ path: `${process.env.AGI_R_SHOTS}/${model}-l.png` });
        await page.waitForTimeout(600);
        await view.screenshot({ path: `${process.env.AGI_R_SHOTS}/${model}-l2.png` });
      }
      if (model === 'console') {
        // The racks of the pictures: three tall modules, dark blue.
        for (const [key, value] of [['kind', '1'], ['h', '2'], ['modules', '3'], ['mw', '0.6'], ['style', '1']] as const) {
          await setParam(page, `[data-form-settings="console"] [data-form-param=\"${key}\"]`, value);
          await page.waitForTimeout(300);
        }
        await view.hover();
        await page.keyboard.press('f');
        await page.waitForTimeout(1200);
        await view.screenshot({ path: `${process.env.AGI_R_SHOTS}/${model}-l.png` });
        await page.waitForTimeout(600);
        await view.screenshot({ path: `${process.env.AGI_R_SHOTS}/${model}-l2.png` });
      }
      if (model === 'cabinet') {
        // The locker bank of the pictures: three columns, two doors each, solid, locker blue.
        for (const [key, value] of [['cols', '3'], ['rows', '2'], ['doors', '0'], ['style', '1']] as const) {
          await setParam(page, `[data-form-settings="cabinet"] [data-form-param=\"${key}\"]`, value);
          await page.waitForTimeout(300);
        }
        await view.hover();
        await page.keyboard.press('f');
        await page.waitForTimeout(1200);
        await view.screenshot({ path: `${process.env.AGI_R_SHOTS}/${model}-l.png` });
        await page.waitForTimeout(600);
        await view.screenshot({ path: `${process.env.AGI_R_SHOTS}/${model}-l2.png` });
      }
      if (model === 'worktable') {
        // The workbench of the pictures: an L, a pegboard, a drawer pedestal, the workbench style.
        for (const [key, value] of [['l', '1.5'], ['board', '1'], ['legs', '2'], ['drawers', '3'], ['style', '1']] as const) {
          await setParam(page, `[data-form-settings="worktable"] [data-form-param=\"${key}\"]`, value);
          await page.waitForTimeout(300);
        }
        await view.hover();
        await page.keyboard.press('f');
        await page.waitForTimeout(1200);
        await view.screenshot({ path: `${process.env.AGI_R_SHOTS}/${model}-l.png` });
        await page.waitForTimeout(600);
        await view.screenshot({ path: `${process.env.AGI_R_SHOTS}/${model}-l2.png` });
      }
    }
  }
});
