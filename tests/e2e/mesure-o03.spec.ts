import { expect, test } from '@playwright/test';
import { fixtureRoom, openTestRoom, selectEntity, schemaMode } from './helpers';
import { hooks } from './ui';

test.beforeEach(({ page }) => schemaMode(page));

test('mesures Orchestrer sur la salle réactions', async ({ page }, info) => {
  test.setTimeout(120000);
  await page.setViewportSize({ width: 1366, height: 768 });
  const start = Date.now();
  await openTestRoom(page, fixtureRoom('salles/reactions'), { atelier: 'automatiser', start: 'sandbox' });
  const dock = page.locator('[data-auto-dock]');
  await expect(dock).toBeVisible();
  console.log('Ouverture avec chargement (ms)', Date.now() - start);
  for (const [width, height] of [[1366, 768], [1440, 900], [1920, 1080], [1024, 600]] as const) {
    await page.setViewportSize({ width, height });
    await page.screenshot({ path: info.outputPath(width + '.jpg') });
    console.log(width, await dock.evaluate(el => [el.clientWidth, el.clientHeight, document.documentElement.scrollWidth]));
  }
  const before = Date.now();
  await page.locator('[data-auto-view="wiring"]').dispatchEvent('click');
  await expect(page.locator('[data-auto-graph]')).toBeVisible();
  console.log('Câblage (ms)', Date.now() - before);
  const search = page.locator('[data-logic-search]');
  const time = Date.now();
  await search.fill('alarme');
  await expect(page.locator('[data-logic-line="message:alarme"]')).toBeVisible();
  console.log('Recherche (ms)', Date.now() - time);
});

test('Focus et retour préservent les colonnes et le zoom du câblage', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await openTestRoom(page, fixtureRoom('salles/lampe'), { atelier: 'automatiser', start: 'sandbox' });
  const dock = page.locator('[data-auto-dock]');
  const focus = dock.locator('[data-auto-focus]');
  await expect(focus).toBeVisible();
  const width = () => dock.evaluate(el => el.clientWidth);
  const initial = await width();
  await focus.press('Enter');
  await expect(page.locator('[data-panel="left"]')).toBeHidden();
  await expect(page.locator('[data-panel="right"]')).toBeHidden();
  expect(await width()).toBeGreaterThan(initial);
  await focus.press('Space');
  expect(await width()).toBe(initial);
  await page.locator('[data-auto-view="wiring"]').dispatchEvent('click');
  await page.locator('[data-auto-zoom="in"]').click();
  const percent = page.locator('[data-auto-zoom="reset"]');
  await expect(percent).not.toHaveText('100 %');
  const zoom = await percent.innerText();
  await page.locator('[data-auto-view="reactions"]').dispatchEvent('click');
  await page.locator('[data-auto-back]').click();
  await expect(page.locator('[data-auto-graph]')).toBeVisible();
  await expect(percent).toHaveText(zoom);
  await expect(page.locator('[data-auto-view="wiring"]')).toBeFocused();
  await focus.click();
  await page.locator(hooks.atelier.construire).click();
  await expect(dock).toBeHidden();
  await expect(page.locator('[data-panel="left"]')).toBeVisible();
  await expect(page.locator('[data-panel="right"]')).toBeVisible();
});

test('les accès temporaires rouvrent les fiches et se ferment sans supprimer', async ({ page }) => {
  await openTestRoom(page, fixtureRoom('salles/reactions'), { atelier: 'automatiser', start: 'sandbox' });
  const first = page.locator('[data-logic-line="reaction:open-hall"]');
  await first.click();
  await page.locator('[data-logic-line="memory:presses"]').click();
  const tabs = page.getByRole('navigation', { name: 'Accès temporaires de cette révision' });
  await expect(tabs.locator('[data-logic-go]')).toHaveCount(2);
  await tabs.locator('[data-logic-go="reaction:open-hall"]').click();
  await expect(page.locator('[data-rx-card] [data-rx-sentence]')).toContainText('Interrupteur du sas');
  await tabs.getByRole('button', { name: /Fermer l’accès/ }).first().press('Enter');
  await expect(tabs.locator('[data-logic-go]')).toHaveCount(1);
  await expect(first).toBeVisible();
  await first.click();
  await expect(tabs.locator('[data-logic-go]')).toHaveCount(2);
});

test('Mixte retrouve les signaux, ouvre la fiche et conserve la recherche au retour', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await openTestRoom(page, fixtureRoom('salles/reactions'), { atelier: 'automatiser', start: 'sandbox' });
  await page.locator('[data-auto-view="mixed"]').dispatchEvent('click');
  const mixed = page.locator('[data-auto-mixed]');
  await expect(mixed.locator('[data-mixed-line]')).toHaveCount(13);
  // Un clic dans l'atelier (la légende), puis Ctrl+F va à la recherche du graphe.
  await mixed.locator('[data-logic-legend]').click();
  await page.keyboard.press('Control+f');
  const search = mixed.getByRole('searchbox');
  await expect(search).toBeFocused();
  await search.fill('introuvable');
  await expect(mixed).toContainText('Aucun résultat');
  await search.fill('alarme');
  await expect(mixed.locator('[data-mixed-line="message:alarme"]')).toBeVisible();
  // AUTO-4b : la fiche s'ouvre à droite, le graphe et sa recherche restent en place.
  await mixed.locator('[data-mixed-line="reaction:alarm"]').click();
  await expect(page.locator('.auto-reaction-slot [data-rx-card] [data-key="label"]')).toHaveValue('Alarme');
  await expect(page.locator('[data-auto-view="mixed"]')).toHaveAttribute('aria-selected', 'true');
  await expect(search).toHaveValue('alarme');
});

test('Mixte ouvre une règle dans le câblage sans conversion', async ({ page }) => {
  await openTestRoom(page, fixtureRoom('salles/automates'), { atelier: 'automatiser', start: 'sandbox' });
  await page.locator('[data-auto-view="mixed"]').dispatchEvent('click');
  const rule = page.locator('[data-mixed-line="rule:pulse-door/in"]');
  // AUTO-4e.2 : la règle s'ouvre à droite, le graphe reste.
  await rule.click();
  await expect(page.locator('.auto-reaction-slot [data-auto-rules]')).toBeVisible();
  await expect(rule).toBeVisible();
  await expect(page.locator('[data-logic-line="rule:pulse-door/in"]')).toBeVisible();
});

test('feuille auteur : annuler, classer, renommer, fermer, supprimer et annuler la suppression', async ({ page }) => {
  test.setTimeout(120000);
  await openTestRoom(page, fixtureRoom('salles/reactions'), { atelier: 'automatiser', start: 'sandbox' });
  await page.locator('[data-auto-view="mixed"]').dispatchEvent('click');
  const mixed = page.locator('[data-auto-mixed]');
  // ORCH-G7 : les feuilles se créent du sommaire et s'ouvrent en onglet ; « Modifier la feuille » au-dessus.
  const sheets = page.locator('[data-summary-sheet]');
  const create = page.locator('[data-summary-new-sheet]');
  const dialog = mixed.getByRole('dialog');
  const save = dialog.getByRole('button', { name: 'Enregistrer' });
  const title = dialog.getByRole('textbox');
  const change = page.locator('[data-sheet-edit]');
  const nodes = mixed.locator('[data-sheet-canvas] [data-kind="do"]');
  await create.click();
  await save.click();
  await expect(dialog.getByRole('alert')).toContainText('nom');
  await title.press('Escape');
  await expect(sheets).toHaveCount(0);
  await create.click();
  await title.fill('Portes');
  await dialog.getByRole('checkbox', { name: /Ouvrir le sas/ }).check();
  await save.click();
  await expect(dialog).toHaveCount(0);
  const tab = mixed.locator('[data-sheet-tab^="sheet:f-"]');
  await expect(tab).toHaveAttribute('aria-selected', 'true');
  const id = (await tab.getAttribute('data-sheet-tab'))!.slice(6);
  await expect(nodes).toHaveCount(1);
  await expect(page.locator('[data-sheet-note]')).toHaveText('1 référence(s)');
  await change.click();
  await title.fill('Sas');
  await save.click();
  await expect(tab).toHaveText('Sas');
  await mixed.locator(`[data-sheet-tab-close="sheet:${id}"]`).click();
  await expect(mixed.locator('[data-logic-graph] [data-mixed-line]')).toHaveCount(13);
  await page.locator(`[data-summary-sheet="${id}"]`).click();
  await change.click();
  await dialog.getByRole('button', { name: 'Supprimer la feuille' }).click();
  await dialog.getByRole('button', { name: /Confirmer/ }).click();
  await expect(sheets).toHaveCount(0);
  await expect(tab).toHaveCount(0);
  await expect(mixed.locator('[data-logic-graph] [data-mixed-line="reaction:open-hall"]')).toBeVisible();
  await page.locator('[data-edit-undo]').click();
  await page.locator(`[data-summary-sheet="${id}"]`).click();
  await expect(nodes).toHaveCount(1);
  await page.locator('[data-edit-redo]').click();
  await expect(sheets).toHaveCount(0);
});

test('les connexions de la sélection distinguent la source de sa lampe', async ({ page }) => {
  await openTestRoom(page, fixtureRoom('salles/lampe'), { atelier: 'automatiser', start: 'sandbox' });
  const panel = page.locator('.logic-ports');
  await selectEntity(page, 'centre-lamp');
  await page.locator('[data-left-tab="logic"]').click();
  await panel.locator('summary').click();
  await expect(panel).toContainText('Aucune sortie câblable');
  await expect(panel.locator('[data-port-input="in"]')).toContainText('Interrupteur de la lampe');
  await selectEntity(page, 'lamp-switch');
  await page.locator('[data-left-tab="logic"]').click();
  await panel.locator('summary').click();
  await expect(panel).toContainText('Sortie oui/non · 1 fil');
  await expect(panel.locator('[data-port-input]')).toHaveCount(0);
});

test('un fil posé puis remplacé depuis la sélection : Échap conserve la source et Annuler la rétablit', async ({ page }) => {
  test.setTimeout(120000);
  await openTestRoom(page, fixtureRoom('salles/reactions'), { atelier: 'automatiser', start: 'sandbox' });
  await selectEntity(page, 'free-door');
  await page.locator('[data-left-tab="logic"]').click();
  const panel = page.locator('.logic-ports');
  const port = panel.locator('[data-port-input="in"]');
  const source = panel.getByRole('combobox', { name: 'Source du fil' });
  await panel.locator('summary').click();
  await expect(port).toContainText('Aucun fil');
  await source.selectOption('free-switch');
  await panel.getByRole('button', { name: 'Relier' }).click();
  await expect(port).toContainText('Interrupteur libre');
  await panel.locator('summary').click();
  await source.selectOption('count-switch');
  const replace = panel.getByRole('button', { name: 'Remplacer…' });
  await replace.click();
  const dialog = page.getByRole('dialog', { name: 'Remplacer un fil' });
  await expect(dialog).toContainText('Interrupteur jaune');
  await expect(dialog).toContainText('Interrupteur libre');
  await dialog.getByRole('button', { name: 'Annuler' }).press('Escape');
  await expect(port).toContainText('Interrupteur libre');
  await replace.click();
  await dialog.getByRole('button', { name: 'Remplacer' }).click();
  await expect(port).toContainText('Interrupteur jaune');
  await page.locator('[data-edit-undo]').click();
  await expect(port).toContainText('Interrupteur libre');
  await page.locator('[data-edit-undo]').click();
  await expect(port).toContainText('Aucun fil');
});

test('recherche d’action : capacité exacte, refus caméra, son nommé et annulation', async ({ page }) => {
  test.setTimeout(120000);
  await openTestRoom(page, fixtureRoom('salles/reactions'), { atelier: 'automatiser', start: 'sandbox' });
  await page.locator('[data-logic-line="reaction:intro"]').click();
  const card = page.locator('[data-rx-card]');
  const add = card.locator('[data-key="do.add"]');
  const search = card.getByRole('searchbox', { name: 'Chercher une action' });
  await add.click();
  await search.fill('introuvable');
  await expect(card).toContainText('Aucune action trouvée');
  await search.fill('camera');
  await expect(card.locator('[data-rx-pick="shot-camera"]')).toHaveAttribute('aria-disabled', 'true');
  await search.fill('installer zoom');
  await search.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(card.locator('[data-key="do.1.subject"]')).toHaveValue('k:zoom');
  await expect(card.locator('[data-key="do.1.verb"]')).toHaveValue('grant');
  await add.click();
  await search.fill('son obturateur');
  await card.getByRole('menuitem', { name: 'Son · obturateur' }).click();
  await expect(card.locator('[data-key="do.2.cue"]')).toHaveValue('shutter');
  await page.locator('[data-edit-undo]').click();
  await expect(card.locator('[data-rx-step]')).toHaveCount(2);
  await page.locator('[data-edit-undo]').click();
  await expect(card.locator('[data-rx-step]')).toHaveCount(1);
});

test('le bilan du montage conserve la sélection et les fils du Canvas', async ({ page }) => {
  await openTestRoom(page, fixtureRoom('salles/lampe'), { atelier: 'automatiser', start: 'sandbox' });
  await page.locator('[data-auto-view="wiring"]').dispatchEvent('click');
  const graph = page.locator('[data-auto-graph]');
  await selectEntity(page, 'lamp-switch');
  await graph.press('Control+a');
  await expect(graph).toHaveAttribute('data-selected', /centre-lamp/);
  const selection = await graph.getAttribute('data-selected');
  await graph.press('Shift+F10');
  await page.locator('[data-auto-do="boundary"]').click();
  const dialog = page.getByRole('dialog', { name: 'Connexions du montage' });
  await expect(dialog).toContainText('Fils internes · 1');
  await dialog.locator('summary').click();
  await expect(dialog.getByRole('listitem')).toContainText('Lampe centrale');
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(graph).toHaveAttribute('data-selected', selection!);
  await expect(graph).toHaveAttribute('data-edges', '1');
});

test('isoler un montage conserve les ports natifs et restaure le cadrage', async ({ page }) => {
  const scene = fixtureRoom('salles/lampe');
  const entities = scene.entities as { id: string }[];
  const other = { ...entities.find(entity => entity.id === 'lamp-switch'), id: 'outside', label: 'Autre interrupteur' };
  await openTestRoom(page, { ...scene, entities: [...entities, other] }, { atelier: 'automatiser', start: 'sandbox' });
  await page.locator('[data-auto-view="wiring"]').dispatchEvent('click');
  const graph = page.locator('[data-auto-graph]');
  const ports = async () => {
    await graph.dispatchEvent('diagnostic');
    return JSON.parse((await graph.getAttribute('data-ports'))!) as Record<string, { out: [number, number] }>;
  };
  await selectEntity(page, 'lamp-switch');
  await graph.press('Shift+ArrowRight');
  await expect(graph).toHaveAttribute('data-selected', /centre-lamp/);
  const initial = await ports();
  expect(initial.outside).toBeDefined();
  await graph.press('Shift+F10');
  await page.locator('[data-auto-do="isolate"]').click();
  await expect(graph).toHaveAttribute('data-nodes', '2');
  await expect(graph).toHaveAttribute('data-edges', '1');
  const projected = await ports();
  expect(projected.outside).toBeUndefined();
  const [x, y] = projected['lamp-switch']!.out;
  await graph.click({ position: { x: x - 30, y } });
  await expect(graph).toHaveAttribute('data-chosen', 'lamp-switch');
  await graph.press('+');
  await page.locator('[data-auto-unisolate]').click();
  await expect(graph).toHaveAttribute('data-nodes', String(Object.keys(initial).length));
  await expect.poll(ports).toEqual(initial);
});

test('aperçu de la copie du montage, annulation puis copie en un seul geste annulable', async ({ page }) => {
  await openTestRoom(page, fixtureRoom('salles/lampe'), { atelier: 'automatiser', start: 'sandbox' });
  await page.locator('[data-auto-view="wiring"]').dispatchEvent('click');
  const graph = page.locator('[data-auto-graph]');
  await selectEntity(page, 'lamp-switch');
  await graph.press('Shift+ArrowRight');
  const dialog = page.getByRole('dialog', { name: 'Aperçu de la copie' });
  const preview = async () => {
    await graph.press('Shift+F10');
    await page.locator('[data-auto-do="preview-copy"]').click();
    await expect(dialog).toContainText('Fils internes copiés · 1');
    await expect(dialog).toContainText('Lampe centrale (copie)');
    await expect(graph).toHaveAttribute('data-edges', '1');
  };
  await preview();
  await dialog.getByRole('button', { name: 'Annuler' }).click();
  await expect(dialog).toHaveCount(0);
  await preview();
  await dialog.getByRole('button', { name: 'Confirmer la copie' }).click();
  await expect(graph).toHaveAttribute('data-edges', '2');
  await page.locator('[data-edit-undo]').click();
  await expect(graph).toHaveAttribute('data-edges', '1');
});

test('montage replié · choisir une branche sur le Canvas, couper, annuler puis déplier', async ({ page }, info) => {
  const scene = fixtureRoom('salles/lampe');
  const entities = scene.entities as { id: string; mechanism?: object }[];
  const lamp = entities.find(entity => entity.id === 'centre-lamp')!;
  const extras = ['est', 'ouest'].map((id, i) => ({ ...lamp, mechanism: { ...lamp.mechanism, shadows: false }, id, label: id, position: [i ? -2 : 2, 2, 0] }));
  const links = ['centre-lamp', 'est', 'ouest'].map(to => ({ from: 'lamp-switch', to, input: 'in' }));
  await openTestRoom(page, { ...scene, entities: [...entities, ...extras], links }, { atelier: 'automatiser', start: 'sandbox' });
  await page.locator('[data-auto-view="wiring"]').dispatchEvent('click');
  const graph = page.locator('[data-auto-graph]');
  const fold = page.locator('[data-auto-fold]');
  await selectEntity(page, 'lamp-switch');
  await graph.press('Shift+ArrowRight');
  await graph.press('Shift+F10');
  await page.locator('[data-auto-do="isolate"]').click();
  await expect(graph).toHaveAttribute('data-edges', '3');
  await fold.click();
  await expect(fold).toHaveText('Déplier');
  await expect(page.locator('[data-auto-group]')).toBeHidden();
  await expect(graph).toHaveAttribute('data-edges', '2');
  await graph.dispatchEvent('diagnostic');
  const ports = JSON.parse((await graph.getAttribute('data-ports'))!) as Record<string, { out: [number, number]; in: { in: [number, number] } }>;
  const [x, y] = ports['lamp-switch']!.out;
  const [endX, endY] = Object.values(ports).find(port => port.in.in)!.in.in;
  await page.screenshot({ path: info.outputPath('montage.jpg') });
  await graph.click({ position: { x: (x + endX) / 2, y: (y + endY) / 2 } });
  await page.locator('[data-auto-cut]').click();
  await expect(graph).toHaveAttribute('data-edges', '1');
  await page.locator('[data-edit-undo]').click();
  await expect(graph).toHaveAttribute('data-edges', '2');
  await fold.click();
  await expect(graph).toHaveAttribute('data-edges', '3');
  await page.locator('[data-auto-unisolate]').click();
  await expect(fold).toBeHidden();
  await expect(page.locator('[data-auto-group]')).toBeVisible();
});

test('montage · copie facultative d’une réaction locale et annulation commune', async ({ page }) => {
  const reaction = { id: 'flash', label: 'Flash', when: [{ on: 'activated', entity: 'lamp-switch' }],
    do: [{ do: 'set', entity: 'centre-lamp', input: 'in', value: true }] };
  await openTestRoom(page, { ...fixtureRoom('salles/lampe'), links: [], reactions: [reaction] }, { atelier: 'automatiser', start: 'sandbox' });
  await page.locator('[data-auto-view="wiring"]').dispatchEvent('click');
  const graph = page.locator('[data-auto-graph]');
  await selectEntity(page, 'lamp-switch');
  await graph.press('Control+a');
  const count = await graph.getAttribute('data-nodes');
  await graph.press('Shift+F10');
  await page.locator('[data-auto-do="preview-copy"]').click();
  const dialog = page.getByRole('dialog', { name: 'Aperçu de la copie' });
  const include = dialog.getByRole('checkbox', { name: /Copier les réactions locales.*Flash/ });
  await expect(include).not.toBeChecked();
  await include.check();
  await dialog.getByRole('button', { name: 'Confirmer la copie' }).click();
  await expect(graph).not.toHaveAttribute('data-nodes', count!);
  await page.locator('[data-auto-view="mixed"]').dispatchEvent('click');
  const lines = page.locator('[data-mixed-line^="reaction:"]');
  await expect(lines).toHaveCount(2);
  await page.locator('[data-edit-undo]').click();
  await expect(lines).toHaveCount(1);
  await expect(graph).toHaveAttribute('data-nodes', count!);
});
