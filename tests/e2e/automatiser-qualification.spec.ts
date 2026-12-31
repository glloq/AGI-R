import { expect, test } from '@playwright/test';
import { automationWithoutGraph, fixtureRoom, openFiles, openTestRoom, selectEntity, schemaMode } from './helpers';
import { hooks } from './ui';

test.beforeEach(({ page }) => schemaMode(page));

// These tests start on « Réactions » or « Câblage » and open « Graphe » themselves.
test.beforeEach(({ page }) => automationWithoutGraph(page));

test('Mixte et Focus sur quatre formats, panneau replié et retour sans vue résiduelle', async ({ page }, info) => {
  test.setTimeout(180000);
  await openTestRoom(page, fixtureRoom('salles/reactions'), { atelier: 'automatiser', start: 'sandbox' });
  const dock = page.locator('[data-auto-dock]');
  const mixed = dock.locator('[data-auto-mixed]');
  const focus = dock.locator('[data-auto-focus]');
  await expect(mixed.locator('button')).toHaveCount(0);
  await page.locator('[data-auto-view="mixed"]').dispatchEvent('click');
  await expect(mixed.locator('[data-mixed-line]')).toHaveCount(13);
  for (const [width, height] of [[1366, 768], [1440, 900], [1920, 1080], [1024, 600]] as const) {
    await page.setViewportSize({ width, height });
    await page.screenshot({ path: info.outputPath('mixte-' + width + '.jpg') });
    const dimensions = () => mixed.evaluate(el => [el.clientWidth, el.clientHeight, el.scrollWidth, document.documentElement.scrollWidth]);
    const initial = await dimensions();
    await expect(mixed.locator('.mixed-filters output')).toHaveCSS('position', 'static');
    expect(initial[0]).toBe(initial[2]);
    expect(initial[3]).toBe(width);
    await focus.click();
    await expect.poll(async () => (await dimensions())[0]).toBeGreaterThan(initial[0]!);
    const wide = await dimensions();
    console.log(width, initial, wide);
    await expect(focus).toBeInViewport();
    await focus.click();
    await expect.poll(dimensions).toEqual(initial);
  }
  // ORCH-1 (docs/125): nothing folds the graph while editing; the 3D view stays in the inspector.
  await expect(page.locator('[data-auto-collapse]')).toBeHidden();
  await expect(page.locator('[data-auto-plan-toggle], [data-auto-camera]')).toHaveCount(0);
  await expect(mixed).toBeVisible();
  await page.locator(hooks.atelier.construire).click();
  await expect(mixed.locator('button')).toHaveCount(0);
  await expect(page.locator('.stage canvas[data-robot-model]')).toHaveCount(1);
});

test('les feuilles survivent au fichier, la recherche et les raccourcis ne suivent pas un réimport du même id', async ({ page }) => {
  test.setTimeout(180000);
  const scene = fixtureRoom('salles/reactions');
  const sheets = [{ id: 'portes', label: 'Portes', refs: [{ at: 'reaction', id: 'open-hall' }] }];
  await openTestRoom(page, { ...scene, logicSheets: sheets }, { atelier: 'automatiser', start: 'sandbox' });
  await page.locator('[data-logic-line="reaction:open-hall"]').click();
  const recent = page.locator('[data-logic-go="reaction:open-hall"]');
  const label = page.locator('[data-rx-card] [data-key="label"]');
  await label.fill('Accès au sas');
  await label.press('Tab');
  await expect(recent).toHaveText('Accès au sas');
  await page.locator('[data-edit-undo]').click();
  await expect(recent).toHaveText('Ouvrir le sas');
  await page.locator('[data-logic-search]').fill('sas');
  const files = await openFiles(page, 'Exporter');
  const download = page.waitForEvent('download');
  await files.locator('[data-room-export]').click();
  const stream = await (await download).createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(chunk as Buffer);
  const saved = JSON.parse(Buffer.concat(chunks).toString('utf8'));
  expect(saved.logicSheets).toEqual(sheets);
  await files.locator(hooks.fermer).click();
  await openTestRoom(page, saved, { atelier: 'automatiser', start: 'sandbox' });
  await expect(recent).toHaveCount(0);
  await expect(page.locator('[data-logic-search]')).toHaveValue('');
  await page.locator('[data-auto-view="mixed"]').dispatchEvent('click');
  await page.locator('[data-summary-sheet="portes"]').click();
  await expect(page.locator('[data-sheet-canvas] [data-kind="do"]')).toHaveCount(1);
  await expect(page.locator('[data-sheet-canvas] [data-mixed-line="reaction:open-hall"]').first()).toBeVisible();
});

test('Complexe conserve ses lignes après un aller-retour par une pièce du plan', async ({ page }, info) => {
  test.setTimeout(180000);
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('./?page=studio&scene=complexe&edit=1&atelier=automatiser');
  await page.locator('[data-auto-view="mixed"]').dispatchEvent('click');
  const lines = page.locator('[data-logic-graph] [data-mixed-line]');
  const keys = () => lines.evaluateAll(items => items.map(item => item.getAttribute('data-mixed-line')));
  await expect(lines.first()).toBeVisible();
  const all = await keys();
  // ORCH-G7 : la pièce s'ouvre en feuille depuis le sommaire ; ses chaînes sont des lignes du niveau.
  await page.locator('[data-summary-piece="accueil"]').click();
  const chains = page.locator('[data-sheet-canvas] [data-sheet-node]');
  await expect(chains.first()).toBeVisible();
  const selected = [...new Set(await chains.evaluateAll(items => items.map(item => item.getAttribute('data-mixed-line'))))];
  console.log(selected.length, all.length);
  expect(selected.length).toBeGreaterThan(0);
  expect(selected.length).toBeLessThan(all.length);
  expect(all).toEqual(expect.arrayContaining(selected));
  await page.screenshot({ path: info.outputPath('complexe.jpg') });
  await page.locator('[data-sheet-tab-close="piece:accueil"]').click();
  await expect(lines.first()).toBeVisible();
  expect(await keys()).toEqual(all);
});

test('Mixte suit le rôle de la sélection, efface les filtres et crée une réaction annulable', async ({ page }, info) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await openTestRoom(page, fixtureRoom('salles/reactions'), { atelier: 'automatiser', start: 'sandbox' });
  await page.locator('[data-auto-view="mixed"]').dispatchEvent('click');
  const mixed = page.locator('[data-auto-mixed]');
  const role = mixed.getByRole('combobox', { name: 'Rôle de la sélection' });
  const cards = mixed.locator('[data-mixed-line]');
  await mixed.getByRole('searchbox').fill('Voyant du sas');
  await expect(cards).toHaveCount(1);
  await expect(cards).toContainText('Agit sur · Voyant du sas, Porte du sas');
  await mixed.getByRole('searchbox').clear();
  await selectEntity(page, 'hall-door');
  await role.selectOption('commanded');
  await expect(cards).toHaveCount(1);
  await expect(cards).toHaveAttribute('data-mixed-line', 'reaction:open-hall');
  await expect(mixed.locator('[data-mixed-create="do"]')).toBeVisible();
  await selectEntity(page, 'hall-switch');
  await expect(mixed).toContainText('Aucun résultat');
  await expect(mixed.locator('[data-mixed-create="do"]')).toBeHidden();
  await expect(page.locator('[data-logic-new="do"]')).toHaveCount(0);
  await role.selectOption('starts');
  await expect(cards).toHaveCount(1);
  await expect(cards).toContainText('Ouvrir le sas');
  await page.screenshot({ path: info.outputPath('sas.jpg') });
  await mixed.getByRole('searchbox').fill('absent');
  await mixed.getByRole('button', { name: 'Effacer', exact: true }).click();
  await expect(cards).toHaveCount(13);
  await expect(role).toHaveValue('');
  await expect(mixed.getByRole('searchbox')).toBeFocused();
  await mixed.locator('[data-mixed-create="when"]').click();
  await expect(page.locator('[data-rx-card] [data-key="label"]')).toHaveValue(/quand on actionne Interrupteur du sas$/i);
  await page.locator('[data-edit-undo]').click();
  await expect(cards).toHaveCount(13);
});

test('Câblage distingue le nombre carré et la sortie oui/non ronde du comparateur', async ({ page }, info) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await openTestRoom(page, fixtureRoom('salles/combinaisons'), { atelier: 'automatiser', start: 'sandbox' });
  await page.locator('[data-auto-view="wiring"]').dispatchEvent('click');
  await page.locator('[data-auto-dock] [data-auto-focus]').click();
  await page.locator('[data-auto-group]').selectOption({ index: 2 });
  const canvas = page.locator('[data-auto-graph]');
  await canvas.press('0');
  await expect(canvas).toHaveAttribute('data-edges', '4');
  await expect(canvas).toHaveAttribute('data-scale', '1.00');
  await expect.poll(() => canvas.evaluate((el: HTMLCanvasElement) => {
    el.dispatchEvent(new Event('diagnostic'));
    const ports = JSON.parse(el.dataset.ports!) as Record<string, { out: [number, number]; in: Record<string, [number, number]> }>;
    const ctx = el.getContext('2d')!;
    const ratio = el.width / el.clientWidth;
    // At 100%, a square fills its four corners. A disc of the same radius does not.
    function corners([x, y]: [number, number]) {
      const sample = (dx: number, dy: number) => ctx.getImageData(Math.floor((x + dx) * ratio), Math.floor((y + dy) * ratio), 1, 1).data;
      const center = sample(0, 0);
      if (center[1]! < 120) return -1;
      return [[-4,-4], [3,-4], [-4,3], [3,3]].filter(([dx, dy]) => {
        const color = sample(dx!, dy!);
        return center.every((v, i) => Math.abs(color[i]! - v) < 10);
      }).length;
    }
    return [corners(ports.enough!.in.in!), corners(ports.enough!.out)];
  })).toEqual([4, 0]);
  await page.screenshot({ path: info.outputPath('ports.jpg') });
});

test('fiche au clavier · espace, sections, liste et recherche sans perdre la réaction', async ({ page }, info) => {
  await page.setViewportSize({ width: 1024, height: 600 });
  await openTestRoom(page, fixtureRoom('salles/reactions'), { atelier: 'automatiser', start: 'sandbox' });
  const dock = page.locator('[data-auto-dock]');
  const card = dock.locator('[data-rx-card]');
  const focus = dock.locator('[data-auto-focus]');
  const side = dock.locator('.rx-side');
  const list = dock.locator('[data-rx-list-toggle]');
  const jump = (key: string) => dock.locator('[data-rx-jump="' + key + '"]');
  const dimensions = () => card.evaluate(el => [el.clientWidth, el.clientHeight, el.scrollWidth]);
  await page.locator('[data-rx-reaction="open-hall"]').press('Enter');
  const initial = await dimensions();
  await focus.press('Space');
  await expect.poll(async () => (await dimensions())[0]).toBeGreaterThan(initial[0]!);
  const expanded = await dimensions();
  expect(expanded[1]).toBeGreaterThanOrEqual(initial[1]!);
  await list.press('Enter');
  await expect(side).toBeHidden();
  await expect(list).toHaveAccessibleName('Afficher la liste');
  const full = await dimensions();
  expect(full[0]).toBeGreaterThan(expanded[0]!);
  expect(full[0]).toBe(full[2]);
  console.log('Fiche 1024', initial, expanded, full);
  await page.screenshot({ path: info.outputPath('fiche-1024.jpg') });
  for (const section of ['if', 'when', 'do']) {
    await jump(section).press('Enter');
    const heading = card.locator('[data-block="' + section + '"] h5').first();
    await expect(heading).toBeFocused();
    await expect(heading).toBeInViewport();
  }
  await page.keyboard.press('Tab');
  await expect(card.locator('[data-rx-do-view="list"]')).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(card.locator('[data-rx-do-view="compact"]')).toBeFocused();
  await page.keyboard.press('End');
  await expect(card.locator('[data-rx-do-view="timeline"]')).toBeFocused();
  await page.keyboard.press('Home');
  await expect(card.locator('[data-rx-do-view="list"]')).toBeFocused();
  await jump('options').press('Enter');
  await expect(card.locator('details[data-block="options"] summary')).toBeFocused();
  await jump('label').press('Enter');
  await expect(card.locator('.rx-title')).toBeFocused();
  await expect(card.locator('.rx-title')).toHaveValue('Ouvrir le sas');
  await focus.press('Enter');
  await page.keyboard.press('Control+f');
  await expect(dock.locator('[data-rx-find]')).toBeFocused();
  await expect(list).toHaveAccessibleName('Masquer la liste');
  await expect.poll(dimensions).toEqual(initial);
  await dock.locator('[data-rx-tab="reactions"]').press('ArrowRight');
  await expect(dock.locator('[data-rx-tab="memories"]')).toBeFocused();
  await page.keyboard.press('Home');
  await expect(dock.locator('[data-rx-tab="reactions"]')).toBeFocused();
  await page.setViewportSize({ width: 1366, height: 768 });
  await focus.press('Enter');
  await jump('label').press('Enter');
  const top = (key: string) => card.locator('[data-block="' + key + '"]').first().evaluate(el => el.getBoundingClientRect().top);
  expect(await top('when')).toBe(await top('if'));
  await expect(side.locator('[data-rx-new]')).toBeInViewport({ ratio: 1 });
  await page.screenshot({ path: info.outputPath('fiche-1366.jpg') });
});

test('en édition, le graphe garde le centre : ni poignée ni repli, retour par les onglets (ORCH-1)', async ({ page }) => {
  await openTestRoom(page, fixtureRoom('salles/reactions'), { atelier: 'automatiser', start: 'sandbox' });
  const dock = page.locator('[data-auto-dock]');
  await expect(dock.locator('[data-auto-resize]')).toBeHidden();
  await expect(dock.locator('[data-auto-collapse]')).toBeHidden();
  // « Réactions » open in large: its tab, « Graphe » and « ← » show, to come back.
  await expect(dock.locator('[data-auto-view="reactions"]')).toBeVisible();
  await expect(dock.locator('[data-auto-back]')).toBeVisible();
  await dock.locator('[data-auto-view="reactions"]').press('ArrowLeft');
  await expect(dock.locator('[data-auto-mixed]')).toBeVisible();
  // On the graph, nothing but « Focus » in the head.
  await expect(dock.locator('.auto-views')).toBeHidden();
  await expect(dock.locator('[data-auto-back]')).toBeHidden();
  await expect(dock.locator('[data-auto-view="reactions"]')).toBeHidden();
});

test('centre entier, inspecteur et vue 3D agrandie dans le volet partagent une seule scène', async ({ page }, info) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await openTestRoom(page, fixtureRoom('salles/reactions'), { atelier: 'automatiser', start: 'sandbox' });
  const dock = page.locator('[data-auto-dock]');
  const right = page.locator('.studio-right');
  const canvas = page.locator('.stage canvas[data-robot-model]');
  await expect(right.locator('.stage')).toBeVisible();
  await expect(canvas).toHaveAttribute('data-edit-tool', 'select');
  const original = await canvas.elementHandle();
  await page.locator('[data-logic-line="reaction:open-hall"]').click();
  await expect(dock.locator('.rx-side')).toBeHidden();
  const box = (await dock.boundingBox())!;
  expect(box.height).toBeGreaterThan(640);
  expect(box.x + box.width).toBeLessThanOrEqual((await right.boundingBox())!.x);
  await page.screenshot({ path: info.outputPath('centre.jpg') });
  // AUTO-2 (greg, 2026-12-17): no floating window, the view grows in the right panel.
  const small = (await right.locator('.stage').boundingBox())!.height;
  const open = right.getByRole('button', { name: 'Agrandir la vue 3D' });
  await open.click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  const enlarge = right.getByRole('button', { name: 'Réduire la vue 3D' });
  await expect(enlarge).toBeFocused();
  await expect(enlarge).toHaveAttribute('aria-pressed', 'true');
  expect((await right.locator('.stage').boundingBox())!.height).toBeGreaterThan(small + 60);
  await expect(right.locator('.editor-topbar')).toBeHidden();
  await right.getByRole('button', { name: 'Cadrer' }).click();
  await page.screenshot({ path: info.outputPath('camera.jpg') });
  expect(await canvas.evaluate((el, before) => el === before, original)).toBe(true);
  await expect(dock.locator('.rx-title')).toHaveValue('Ouvrir le sas');
  await enlarge.click();
  await expect(right.getByRole('button', { name: 'Agrandir la vue 3D' })).toHaveAttribute('aria-pressed', 'false');
  expect((await right.locator('.stage').boundingBox())!.height).toBeLessThan(small + 2);
  await page.locator(hooks.atelier.construire).click();
  await expect(page.locator('.studio-center .stage')).toBeVisible();
  await expect(page.locator('.editor-topbar')).toBeVisible();
});

test('la vue 3D agrandie sélectionne une porte sans la modifier et restaure les outils', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await openTestRoom(page, fixtureRoom('salles/reactions'), { edit: true, start: 'sandbox' });
  const canvas = page.locator('canvas[data-robot-model]');
  await page.locator('[data-tool-mode="move"]').click();
  await page.locator(hooks.atelier.orchestrer).click();
  await expect(canvas).toHaveAttribute('data-edit-tool', 'select');
  await page.locator('[data-left-tab="tree"]').click();
  await selectEntity(page, 'free-door');
  // The object's sheet sits under the view, in the right panel, even behind « Arborescence ».
  await expect(page.locator('.studio-right [data-logic-summary]')).toContainText('Porte libre');
  const preview = page.locator('.auto-preview');
  await preview.getByRole('button', { name: 'Agrandir la vue 3D' }).click();
  await preview.getByRole('button', { name: 'Cadrer' }).click();
  let anchor = '';
  // Each reading waits for a place written after it was asked for: on a loaded runner the former one,
  // before « Cadrer », stays longer than the interval and passed for a settled view.
  await expect.poll(async () => {
    await canvas.evaluate(el => { delete (el as HTMLCanvasElement).dataset.editAnchor; });
    await expect(canvas).toHaveAttribute('data-edit-anchor', /^-?\d+,-?\d+$/);
    const next = await canvas.getAttribute('data-edit-anchor') ?? '';
    const stable = next === anchor && /^\d+,\d+$/.test(next);
    anchor = next;
    return stable;
  }, { intervals: [700], timeout: 30_000 }).toBe(true);
  await selectEntity(page, '');
  await expect(page.locator('.studio-right [data-logic-summary]')).toBeHidden();
  const [x, y] = anchor.split(',').map(Number) as [number, number];
  await page.mouse.click(x, y);
  await expect(canvas).toHaveAttribute('data-edit-selection', 'free-door');
  await canvas.press('Delete');
  await expect(canvas).toHaveAttribute('data-edit-selection', 'free-door');
  await page.locator(hooks.atelier.construire).click();
  await expect(canvas).toHaveAttribute('data-edit-tool', 'move');
});

test('Complexe · seule la vue 3D suit la pièce, toutes les règles restent accessibles', async ({ page }, info) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('./?page=studio&scene=complexe&edit=1&atelier=automatiser');
  await page.locator('[data-auto-view="mixed"]').dispatchEvent('click');
  await page.locator('[data-left-tab="tree"]').click();
  const canvas = page.locator('canvas[data-robot-model]');
  const rows = page.locator('[data-mixed-line]');
  await expect(rows.first()).toBeVisible();
  // Every rule stays in the graph; choosing an object only brings its chain to the top of the columns.
  const keys = () => rows.evaluateAll(items => items.map(item => item.getAttribute('data-mixed-line')).sort());
  const initial = await keys();
  const hidden = () => canvas.evaluate(el => Number(el.getAttribute('data-edit-hidden')));
  const before = await hidden();
  const targets = () => page.locator('[data-auto-to] option').evaluateAll(options => options.map(option => (option as HTMLOptionElement).value));
  await page.locator('[data-auto-view="wiring"]').dispatchEvent('click');
  const allTargets = await targets();
  expect(allTargets.length).toBeGreaterThan(1);
  await page.locator('[data-auto-view="mixed"]').dispatchEvent('click');
  const scope = page.locator('.auto-preview .auto-scope');
  await selectEntity(page, 'sombre-cartons');
  await expect(scope).toContainText('Pièce sombre');
  await expect.poll(hidden).toBeGreaterThan(before);
  expect(await keys()).toEqual(initial);
  await page.screenshot({ path: info.outputPath('piece.jpg') });
  await selectEntity(page, 'terminal');
  await expect(scope).toBeVisible();
  await expect(scope).toContainText('Étage de ZIA');
  expect(await keys()).toEqual(initial);
  await expect.poll(async () => Number((await canvas.getAttribute('data-edit-focus'))?.split(',')[1])).toBeGreaterThan(2);
  await page.locator('[data-auto-view="wiring"]').dispatchEvent('click');
  expect(await targets()).toEqual(allTargets);
  await page.locator('[data-auto-view="mixed"]').dispatchEvent('click');
  await page.locator('.auto-preview').getByRole('button', { name: 'Agrandir la vue 3D' }).click();
  await scope.click();
  await expect.poll(hidden).toBe(before);
  await scope.click();
  await expect.poll(hidden).toBeGreaterThan(before);
  await page.locator(hooks.atelier.construire).click();
  await expect.poll(hidden).toBe(before);
});

test('inspecteur compact · replier sans perdre la sélection ni la fenêtre 3D', async ({ page }, info) => {
  await page.setViewportSize({ width: 1024, height: 600 });
  await page.goto('./?page=studio&scene=complexe&edit=1&atelier=automatiser');
  await expect(page.locator('[data-logic-search]')).toBeVisible({ timeout: 20_000 });
  await selectEntity(page, 'accueil-jingle');
  const preview = page.locator('.auto-preview');
  const canvas = page.locator('canvas[data-robot-model]');
  const original = await canvas.elementHandle();
  const name = page.locator('[data-edit-label]');
  const collapse = preview.getByRole('button', { name: 'Replier l’aperçu 3D' });
  const expand = preview.getByRole('button', { name: 'Afficher l’aperçu 3D' });
  const open = preview.getByRole('button', { name: 'Agrandir la vue 3D' });
  for (const width of [1024, 1280]) {
    const height = width === 1024 ? 600 : 720;
    await page.setViewportSize({ width, height });
    await expect(preview.locator('.auto-scope')).toContainText('Accueil');
    await expect(collapse).toHaveAttribute('aria-expanded', 'true');
    const before = (await name.boundingBox())!.y;
    await page.screenshot({ path: info.outputPath('inspecteur-' + height + '.jpg') });
    await collapse.press('Enter');
    await expect(expand).toBeFocused();
    await expect(expand).toHaveAttribute('aria-expanded', 'false');
    await expect(canvas).toBeHidden();
    await expect(name).toHaveValue('Jingle d’accueil');
    const gain = before - (await name.boundingBox())!.y;
    info.annotations.push({ type: 'gain', description: height + ' px de haut, gain de ' + gain + ' px' });
    expect(gain).toBeGreaterThan(120);
    await page.screenshot({ path: info.outputPath('replie-' + height + '.jpg') });
    // « Agrandir » unfolds the view in the panel itself (AUTO-2): no window, the same canvas.
    await open.click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(canvas).toBeVisible();
    await expect(preview.locator('.auto-scope')).toContainText('Accueil');
    const shrink = preview.getByRole('button', { name: 'Réduire la vue 3D' });
    await shrink.click();
    await expect(open).toBeFocused();
    await expect(preview.locator('.stage')).toHaveCount(1);
    await collapse.click();
    await expect(canvas).toBeHidden();
    await expand.click();
    await expect(canvas).toBeVisible();
    await expect(canvas).toHaveAttribute('data-edit-selection', 'accueil-jingle');
    expect(await canvas.evaluate((el, prior) => el === prior, original)).toBe(true);
    await expect(name).toHaveValue('Jingle d’accueil');
  }
  await collapse.click();
  await selectEntity(page, 'terminal');
  await expect(canvas).toBeHidden();
  await open.click();
  await expect(preview.locator('.auto-scope')).toContainText('Étage de ZIA');
  await expect(preview.locator('.stage')).toHaveCount(1);
  await expect(canvas).toBeVisible();
  await expect(canvas).toHaveAttribute('data-edit-selection', 'terminal');
});
