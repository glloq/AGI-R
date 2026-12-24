// AUTO-4c (docs/97) : dans « Graphe », on tire d'un objet vers un autre ; un petit menu propose
// un fil « tant que » (câblage) ou une réaction « quand », dont la fiche s'ouvre à droite.
import { expect, test, type Locator, type Page } from '@playwright/test';
import { fixtureRoom, openTestRoom, selectEntity, schemaMode } from './helpers';
import { hooks } from './ui';

test.beforeEach(({ page }) => schemaMode(page));

async function pull(page: Page, from: Locator, to: Locator) {
  const a = (await from.locator('[data-graph-port]').boundingBox())!;
  const b = (await to.boundingBox())!;
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width / 2, b.y + 10, { steps: 8 });
  await page.mouse.up();
}

test('graphe · tirer d’un objet à un autre : fil « tant que » ou réaction « quand »', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openTestRoom(page, fixtureRoom('salles/reactions'), { atelier: 'automatiser', start: 'sandbox' });
  await expect(page.locator('.studio-shell')).toHaveAttribute('data-automate', 'edit', { timeout: 20_000 });
  await page.locator('[data-auto-view="mixed"]').dispatchEvent('click');
  const graph = page.locator('[data-logic-graph]');
  const sw = graph.locator('[data-graph-object="hall-switch"]');
  const door = graph.locator('[data-graph-object="hall-door"]');
  await expect(sw.locator('[data-graph-port]')).toBeVisible();
  await expect(door).toBeVisible();
  // Réaction « quand » : sa fiche s'ouvre sous le graphe, qui reste.
  const reactions = () => page.evaluate(() => document.querySelectorAll('[data-rx-list] [data-rx-reaction]').length);
  const before = await reactions();
  await pull(page, sw, door);
  const menu = graph.locator('[data-graph-connect="hall-switch>hall-door"]');
  await expect(menu).toBeVisible();
  await menu.locator('[data-connect-reaction]').click();
  await expect(page.locator('.auto-body .auto-reaction-slot')).toBeVisible();
  await expect(page.locator('[data-auto-view="mixed"]')).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('.auto-reaction-slot [data-rx-card]')).toContainText('Interrupteur');
  await expect.poll(reactions).toBeGreaterThan(before);
  // La fiche partage le centre avec le graphe (ORCH-CLAIR) : fermée, la porte est de nouveau à l'écran.
  await page.locator('[data-auto-reaction-close]').click();
  // La porte du sas est commandée par des réactions : pas de fil, la raison est dite. Échap ferme.
  await pull(page, sw, door);
  await expect(menu).toContainText('déjà commandé par une réaction');
  await expect(menu.locator('[data-connect-wire]')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(menu).toHaveCount(0);
  // Fil « tant que » vers un objet que le graphe ne montre pas encore : lâché sur l'arborescence.
  await page.locator('[data-left-tab="tree"]').click();
  await page.locator('[data-tree-filter]').fill('free-door');
  const row = page.locator('[data-tree-item="free-door"]').first();
  await expect(row).toBeVisible();
  await pull(page, sw, row);
  const free = graph.locator('[data-graph-connect="hall-switch>free-door"]');
  await free.locator('[data-connect-wire="in"]').click();
  await expect(graph.locator('[data-mixed-line="rule:free-door/in"]')).toBeVisible();
  // La règle se règle sous le graphe, le graphe reste (AUTO-4e.2).
  await graph.locator('[data-mixed-line="rule:free-door/in"]').click();
  const slot = page.locator('.auto-body .auto-reaction-slot');
  await expect(slot.locator('.auto-reaction-head strong')).toContainText('Règle « tant que »');
  await expect(slot.locator('[data-auto-rules]')).toBeVisible();
  await expect(slot.locator('[data-auto-done]')).toBeVisible();
  await expect(page.locator('[data-auto-view="mixed"]')).toHaveAttribute('aria-selected', 'true');
  // « En grand » : la même règle dans « Câblage avancé ».
  await slot.locator('[data-auto-reaction-wide]').click();
  await expect(page.locator('[data-auto-view="wiring"]')).toHaveAttribute('aria-selected', 'true');
  await expect(slot).toBeHidden();
});

test('graphe · une capacité glissée dans le graphe crée sa réaction, fiche à droite (AUTO-4d)', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openTestRoom(page, fixtureRoom('salles/reactions'), { atelier: 'automatiser', start: 'sandbox' });
  await expect(page.locator('.studio-shell')).toHaveAttribute('data-automate', 'edit', { timeout: 20_000 });
  await page.locator('[data-auto-view="mixed"]').dispatchEvent('click');
  await page.locator('[data-left-tab="abilities"]').click();
  const chip = page.locator('[data-auto-abilities] [data-ability-general="level-starts"]');
  await expect(chip).toBeVisible();
  await chip.dragTo(page.locator('[data-logic-graph]'));
  const slot = page.locator('.auto-body .auto-reaction-slot');
  await expect(slot).toBeVisible();
  await expect(slot.locator('[data-rx-card]')).toContainText('le niveau commence');
  await expect(page.locator('[data-auto-view="mixed"]')).toHaveAttribute('aria-selected', 'true');
});

test('graphe · un bloc logique branché sur l’objet choisi, puis tiré vers ce qu’il commande (AUTO-4e.1)', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openTestRoom(page, fixtureRoom('salles/reactions'), { atelier: 'automatiser', start: 'sandbox' });
  await expect(page.locator('.studio-shell')).toHaveAttribute('data-automate', 'edit', { timeout: 20_000 });
  await page.locator('[data-auto-view="mixed"]').dispatchEvent('click');
  await selectEntity(page, 'free-switch');
  const graph = page.locator('[data-logic-graph]');
  await expect(graph.locator('[data-graph-object="free-switch"]')).toBeVisible();
  await page.locator('[data-mixed-block]').selectOption('hold');
  // Le bloc est choisi : il est un nœud du graphe, avec son port.
  const blockNode = graph.locator('[data-graph-object][data-chosen]');
  await expect(blockNode).toContainText('Attente');
  await page.locator('[data-left-tab="tree"]').click();
  await page.locator('[data-tree-filter]').fill('free-door');
  const row = page.locator('[data-tree-item="free-door"]').first();
  await pull(page, blockNode, row);
  await graph.locator('[data-connect-wire="in"]').click();
  const rule = graph.locator('[data-mixed-line="rule:free-door/in"]');
  await expect(rule).toBeVisible();
  await expect(rule).toContainText('Interrupteur libre');
});

test('graphe · « + Nouveau » crée mémoire, lien d’état et énigme toute prête, fiche à droite (AUTO-4e.3)', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openTestRoom(page, fixtureRoom('salles/reactions'), { atelier: 'automatiser', start: 'sandbox' });
  await expect(page.locator('.studio-shell')).toHaveAttribute('data-automate', 'edit', { timeout: 20_000 });
  await page.locator('[data-auto-view="mixed"]').dispatchEvent('click');
  const add = page.locator('[data-mixed-new]');
  const slot = page.locator('.auto-body .auto-reaction-slot');
  // Une mémoire : sa fiche à droite, le graphe reste.
  await add.selectOption('memory');
  await expect(slot).toBeVisible();
  await expect(slot).toContainText('Mémoire ·');
  await expect(slot.locator('[data-rx-memory-keep]')).toBeVisible();
  await expect(page.locator('[data-auto-view="mixed"]')).toHaveAttribute('aria-selected', 'true');
  // Un lien d'état : sa fiche (« Faire … tant que … »).
  await add.selectOption('link');
  await expect(slot).toContainText('Lien d’état');
  await expect(slot.locator('[data-rx-link-card]')).toBeVisible();
  // Une énigme toute prête : la réaction écrite, sa fiche à droite.
  const reactions = () => page.evaluate(() => document.querySelectorAll('[data-rx-list] [data-rx-reaction]').length);
  const before = await reactions();
  await add.selectOption({ label: 'Un bouton ouvre une porte' });
  await expect.poll(reactions).toBeGreaterThan(before);
  await expect(slot.locator('[data-rx-card]')).toContainText('Ouvrir');
  await expect(page.locator('[data-auto-view="mixed"]')).toHaveAttribute('aria-selected', 'true');
});

test('graphe · au clavier : flèches, L pour tirer un fil, F2 ouvre la fiche (AUTO-4e.4)', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openTestRoom(page, fixtureRoom('salles/reactions'), { atelier: 'automatiser', start: 'sandbox' });
  await expect(page.locator('.studio-shell')).toHaveAttribute('data-automate', 'edit', { timeout: 20_000 });
  await page.locator('[data-auto-view="mixed"]').dispatchEvent('click');
  const graph = page.locator('[data-logic-graph]');
  const sw = graph.locator('[data-graph-object="hall-switch"]');
  await sw.focus();
  // Les flèches passent de nœud en nœud.
  await page.keyboard.press('ArrowRight');
  const after = await page.evaluate(() => (document.activeElement as HTMLElement | null)?.dataset.graphNode);
  expect(after).toBeTruthy();
  expect(after).not.toBe('object:hall-switch');
  // L arme le fil depuis l'interrupteur ; L sur la porte propose le lien.
  await sw.focus();
  await page.keyboard.press('l');
  await expect(sw).toHaveAttribute('data-pulling', '');
  await graph.locator('[data-graph-object="hall-door"]').focus();
  await page.keyboard.press('l');
  const menu = graph.locator('[data-graph-connect="hall-switch>hall-door"]');
  await expect(menu).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(menu).toHaveCount(0);
  // F2 sur une réaction : sa fiche à droite.
  await graph.locator('[data-mixed-line^="reaction:"]').first().focus();
  await page.keyboard.press('F2');
  await expect(page.locator('.auto-body .auto-reaction-slot')).toBeVisible();
});

test('l’atelier s’ouvre sur le Graphe ; Réactions et Câblage n’ont plus d’onglet (AUTO-4e.5, 4e.7)', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openTestRoom(page, fixtureRoom('salles/reactions'), { atelier: 'automatiser', start: 'sandbox' });
  await expect(page.locator('.studio-shell')).toHaveAttribute('data-automate', 'edit', { timeout: 20_000 });
  await expect(page.locator('[data-auto-view="mixed"]')).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('[data-logic-graph]')).toBeVisible();
  await expect(page.locator('[data-auto-view="reactions"]')).toBeHidden();
  await expect(page.locator('[data-auto-view="wiring"]')).toBeHidden();
  await expect(page.locator(hooks.atelier.orchestrer)).toBeVisible();
});

test('graphe · montage : Maj+clic choisit plusieurs objets, Isoler, puis Dupliquer avec leurs fils (AUTO-4e.6)', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openTestRoom(page, fixtureRoom('salles/reactions'), { atelier: 'automatiser', start: 'sandbox' });
  await expect(page.locator('.studio-shell')).toHaveAttribute('data-automate', 'edit', { timeout: 20_000 });
  const graph = page.locator('[data-logic-graph]');
  await graph.locator('[data-graph-object="hall-switch"]').click();
  await graph.locator('[data-graph-object="hall-door"]').click({ modifiers: ['Shift'] });
  const bar = page.locator('[data-mixed-montage]');
  await expect(bar).toContainText('2 objets choisis');
  await expect(graph.locator('[data-graph-object][data-picked]')).toHaveCount(2);
  const all = await graph.locator('[data-graph-node]').count();
  await bar.locator('[data-mixed-isolate]').click();
  await expect(bar).toContainText('Montage isolé');
  expect(await graph.locator('[data-graph-node]').count()).toBeLessThanOrEqual(all);
  await bar.locator('[data-mixed-isolate]').click();
  await expect(graph.locator('[data-graph-node]')).toHaveCount(all);
  const entities = () => page.evaluate(() => document.querySelectorAll('[data-tree-item]').length);
  const before = await entities();
  await bar.locator('[data-mixed-duplicate]').click();
  await expect(page.locator('[data-auto-message]')).not.toBeEmpty();
  await expect.poll(entities).toBeGreaterThan(before);
});
