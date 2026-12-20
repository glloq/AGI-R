// Lots ZUX (docs/126, greg 2026-12-20) : l'onglet ZIA plus simple à utiliser. ZUX-1 : le graphe
// s'ouvre lisible, zoom ± en bas à droite, double clic = un message, Ctrl+D copie, Suppr retire.
import { expect, test } from '@playwright/test';
import { openTestRoom } from './helpers';

test.use({ viewport: { width: 1366, height: 768 } });

test('ZUX-1 : graphe lisible à 1366 px, zoom, double clic, copie et retrait au clavier', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  const { readFileSync } = await import('node:fs');
  const fixture = JSON.parse(readFileSync('tests/e2e/fixtures/veilleuse.json', 'utf8'));
  await openTestRoom(page, { ...fixture, title: 'Graphe lisible' }, { atelier: 'terminaux' });
  await page.locator('[data-term-tab="ia-dialogues"]').click();
  await page.locator('[data-dlg-add]').click();
  const graph = page.locator('[data-dlg-graph]');
  await expect(graph.locator('[data-dlg-node]')).toHaveCount(3);
  // Opened readable: never under 85 %.
  const zoom = page.locator('[data-dlg-zoom]');
  await expect.poll(async () => parseInt(await zoom.textContent() ?? '0', 10)).toBeGreaterThanOrEqual(85);
  const before = parseInt(await zoom.textContent() ?? '0', 10);
  await page.locator('[data-dlg-zoom-in]').click();
  await expect.poll(async () => parseInt(await zoom.textContent() ?? '0', 10)).toBeGreaterThan(before);
  await zoom.click();
  await expect(zoom).toHaveText('100 %');
  // A double click on the background: a message there, chosen.
  const box = (await graph.boundingBox())!;
  await page.mouse.dblclick(box.x + box.width / 2, box.y + box.height - 60);
  await expect(graph.locator('[data-dlg-node]')).toHaveCount(4);
  const made = await page.locator('[data-dlg-inspector]').getAttribute('data-dlg-inspector');
  expect(made).toMatch(/^message-/);
  // The chosen node has the keyboard: Ctrl+D copies it, Suppr takes the copy away, Échap un-chooses.
  await page.keyboard.press('Control+d');
  await expect(graph.locator('[data-dlg-node]')).toHaveCount(5);
  await page.keyboard.press('Delete');
  await expect(graph.locator('[data-dlg-node]')).toHaveCount(4);
  await graph.locator(`[data-dlg-node="${made}"]`).click();
  await page.locator('[data-dlg-tool-copy]').click();
  await expect(graph.locator('[data-dlg-node]')).toHaveCount(5);
  await page.keyboard.press('Escape');
  await expect(page.locator('[data-dlg-dialogue]')).toBeVisible();
  // Ranger puts the moved nodes back in columns (one undo step).
  await expect(page.locator('[data-dlg-tool-tidy]')).toBeEnabled();
  await page.locator('[data-dlg-tool-tidy]').click();
  await expect(page.locator('[data-dlg-tool-tidy]')).toBeDisabled();
});

test('ZUX-2 : la liste suit l’IA choisie, ouvrir un dialogue la choisit, les modèles en cartes', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  const { readFileSync } = await import('node:fs');
  const fixture = JSON.parse(readFileSync('tests/e2e/fixtures/veilleuse.json', 'utf8'));
  const dialogue = (id: string, who?: string) => ({ id, label: id, ...(who ? { who } : {}), nodes: [
    { kind: 'start', id: 'depart', next: 'fin' }, { kind: 'end', id: 'fin' }] });
  await openTestRoom(page, { ...fixture, title: 'Liste par IA', dialogues: [dialogue('a-zia'), dialogue('b-roux', 'roux'), dialogue('c-roux', 'roux')] }, { atelier: 'terminaux' });
  await page.locator('[data-term-tab="ia-dialogues"]').click();
  const list = page.locator('[data-dlg-list]');
  // The first dialogue opens; ZIA is chosen: her one dialogue only.
  await expect(list).toHaveAttribute('data-dlg-list', 'zia');
  await expect(list.locator('[data-dlg-open]')).toHaveCount(1);
  await page.locator('[data-cast-who="roux"]').click();
  await expect(list.locator('[data-dlg-open]')).toHaveCount(2);
  await expect(page.locator('[data-dlg-add]')).toContainText('Roux');
  // Every AI at once, then opening ZIA's dialogue chooses ZIA again.
  await page.locator('[data-dlg-list-all]').click();
  await expect(list.locator('[data-dlg-open]')).toHaveCount(3);
  await list.locator('[data-dlg-open="a-zia"]').click();
  await expect(page.locator('[data-cast-who="zia"]')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('[data-dlg-list-all]').click();
  await expect(list.locator('[data-dlg-open]')).toHaveCount(1);
  // A model for Gris: a card, one click, the dialogue opens in the graph in her name.
  await page.locator('[data-cast-who="gris"]').click();
  await page.locator('[data-dlg-open-models]').click();
  await expect(page.locator('[data-dlg-model]')).not.toHaveCount(0);
  await page.locator('[data-dlg-model-make="indice"]').click();
  const graph = page.locator('[data-dlg-graph]');
  await expect(graph.locator('[data-dlg-node="indice"]')).toHaveAttribute('data-dlg-who', 'gris');
  await expect(list).toHaveAttribute('data-dlg-list', 'gris');
});

test('ZUX-5 : les outils propres à ZIA ne se montrent que quand ZIA est choisie', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  const { readFileSync } = await import('node:fs');
  const fixture = JSON.parse(readFileSync('tests/e2e/fixtures/veilleuse.json', 'utf8'));
  await openTestRoom(page, { ...fixture, title: 'Outils par IA' }, { atelier: 'terminaux' });
  await page.locator('[data-term-tab="keywords"]').click();
  await expect(page.locator('[data-term-panel]')).toHaveAttribute('data-term-view', 'keywords');
  await expect(page.locator('[data-zia-own]')).toBeHidden();
  // Bleu chosen: her dialogues; ZIA's own sections step aside, the page goes back to the dialogues.
  await page.locator('[data-cast-who="bleu"]').click();
  await expect(page.locator('[data-term-tab="keywords"]')).toBeHidden();
  await expect(page.locator('[data-term-tab="moods"]')).toBeHidden();
  await expect(page.locator('[data-term-panel]')).toHaveAttribute('data-term-view', 'ia-dialogues');
  await expect(page.locator('[data-zia-own]')).toBeVisible();
  await expect(page.locator('[data-zia-group]')).toHaveText('Bleu');
  await page.locator('[data-cast-who="zia"]').click();
  await expect(page.locator('[data-term-tab="keywords"]')).toBeVisible();
});

test('ZUX-6 : une sortie lâchée dans le vide propose le nœud suivant, là', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  const { readFileSync } = await import('node:fs');
  const fixture = JSON.parse(readFileSync('tests/e2e/fixtures/veilleuse.json', 'utf8'));
  await openTestRoom(page, { ...fixture, title: 'Fil lâché' }, { atelier: 'terminaux' });
  await page.locator('[data-term-tab="ia-dialogues"]').click();
  await page.locator('[data-dlg-add]').click();
  const graph = page.locator('[data-dlg-graph]');
  await expect(graph.locator('[data-dlg-node]')).toHaveCount(3);
  const drop = async (out: string) => {
    const from = (await graph.locator(`[data-dlg-out="${out}"]`).boundingBox())!;
    const box = (await graph.boundingBox())!;
    await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height - 90, { steps: 6 });
    await page.mouse.up();
  };
  // A linked output: the menu offers « Détacher » too; a question made there takes its place.
  await drop('message:next');
  const menu = page.locator('[data-dlg-drop-menu]');
  await expect(menu).toBeVisible();
  await expect(menu.locator('[data-dlg-drop-unlink]')).toBeVisible();
  await menu.locator('[data-dlg-drop-add="choice"]').click();
  await expect(graph.locator('[data-dlg-node]')).toHaveCount(4);
  await expect(graph.locator('[data-dlg-edge="message:next"]')).toHaveCount(1);
  await expect(page.locator('[data-dlg-inspector="question"]')).toBeVisible();
  // Échap closes it without change.
  await drop('question:choice.1');
  await expect(menu).toBeVisible();
  await expect(menu.locator('[data-dlg-drop-unlink]')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(menu).toHaveCount(0);
  await expect(graph.locator('[data-dlg-node]')).toHaveCount(4);
});

test('ZUX-7 : flèches qui suivent la conversation, double clic = écrire les mots du nœud', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  const { readFileSync } = await import('node:fs');
  const fixture = JSON.parse(readFileSync('tests/e2e/fixtures/veilleuse.json', 'utf8'));
  await openTestRoom(page, { ...fixture, title: 'Clavier' }, { atelier: 'terminaux' });
  await page.locator('[data-term-tab="ia-dialogues"]').click();
  await page.locator('[data-dlg-add]').click();
  const graph = page.locator('[data-dlg-graph]');
  await graph.locator('[data-dlg-node="depart"]').click();
  await expect(page.locator('[data-dlg-inspector="depart"]')).toBeVisible();
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('[data-dlg-inspector="message"]')).toBeVisible();
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('[data-dlg-inspector="fin"]')).toBeVisible();
  await page.keyboard.press('ArrowLeft');
  await expect(page.locator('[data-dlg-inspector="message"]')).toBeVisible();
  // A double click on the message: its text takes the cursor.
  await page.keyboard.press('Escape');
  await graph.locator('[data-dlg-node="message"]').dblclick();
  await expect(page.locator('[data-dlg-inspector="message"] [data-term-key="dlg-text"]')).toBeFocused();
});

test('ZUX-8 : ▶ essaie la conversation à partir du nœud choisi', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  const { readFileSync } = await import('node:fs');
  const fixture = JSON.parse(readFileSync('tests/e2e/fixtures/veilleuse.json', 'utf8'));
  const dialogues = [{ id: 'essai', label: 'Essai', nodes: [
    { kind: 'start', id: 'depart', next: 'un' },
    { kind: 'say', id: 'un', channel: 'notify', text: 'Premier message.', next: 'deux' },
    { kind: 'say', id: 'deux', channel: 'notify', text: 'Deuxième message.', next: 'fin' },
    { kind: 'end', id: 'fin' }] }];
  await openTestRoom(page, { ...fixture, title: 'Essai depuis', dialogues }, { atelier: 'terminaux' });
  await page.locator('[data-term-tab="ia-dialogues"]').click();
  const graph = page.locator('[data-dlg-graph]');
  await graph.locator('[data-dlg-node="deux"]').click();
  await page.locator('[data-dlg-tool-test]').click();
  await expect(page.locator('[data-dlg-test-from]')).toHaveAttribute('data-dlg-test-from', 'deux');
  const log = page.locator('[data-dlg-test-log]');
  await expect(log).toContainText('Deuxième message.');
  await expect(log).not.toContainText('Premier message.');
  await page.locator('[data-dlg-test-start]').click();
  await expect(page.locator('[data-dlg-test-from]')).toHaveCount(0);
  await expect(log).toContainText('Premier message.');
});

test('ZUX-9 : choisir une IA montre un de ses dialogues dans le graphe, ou dit qu’elle n’en a pas', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  const { readFileSync } = await import('node:fs');
  const fixture = JSON.parse(readFileSync('tests/e2e/fixtures/veilleuse.json', 'utf8'));
  const dialogue = (id: string, who?: string) => ({ id, label: id, ...(who ? { who } : {}), nodes: [
    { kind: 'start', id: 'depart', next: 'fin' }, { kind: 'end', id: 'fin' }] });
  await openTestRoom(page, { ...fixture, title: 'Graphe par IA', dialogues: [dialogue('a-zia'), dialogue('b-roux', 'roux')] }, { atelier: 'terminaux' });
  await page.locator('[data-term-tab="ia-dialogues"]').click();
  await expect(page.locator('[data-dlg-graph]')).toHaveAttribute('data-dlg-graph', 'a-zia');
  await page.locator('[data-cast-who="roux"]').click();
  await expect(page.locator('[data-dlg-graph]')).toHaveAttribute('data-dlg-graph', 'b-roux');
  // Gris has none: no other AI's graph, a line says how to make one.
  await page.locator('[data-cast-who="gris"]').click();
  await expect(page.locator('[data-dlg-graph]')).toHaveCount(0);
  await expect(page.locator('[data-dlg-empty]')).toHaveAttribute('data-dlg-empty', 'gris');
  await expect(page.locator('[data-cast-who="gris"]')).toHaveAttribute('aria-pressed', 'true');
  // Back to ZIA: her tab, still open.
  await page.locator('[data-cast-who="zia"]').click();
  await expect(page.locator('[data-dlg-graph]')).toHaveAttribute('data-dlg-graph', 'a-zia');
});

test('ZUX-10 : les répliques types dans la voix de l’IA choisie, et les dialogues qui les utilisent', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  const { readFileSync } = await import('node:fs');
  const fixture = JSON.parse(readFileSync('tests/e2e/fixtures/veilleuse.json', 'utf8'));
  const dialogues = [{ id: 'oui-bleu', label: 'Oui de Bleu', who: 'bleu', nodes: [
    { kind: 'start', id: 'depart', next: 'oui' }, { kind: 'say', id: 'oui', channel: 'notify', say: 'yes', next: 'fin' }, { kind: 'end', id: 'fin' }] }];
  await openTestRoom(page, { ...fixture, title: 'Répliques par IA', dialogues }, { atelier: 'terminaux' });
  await page.locator('[data-cast-who="bleu"]').click();
  await page.locator('[data-term-tab="replies"]').click();
  const card = page.locator('[data-zia-reply="yes"]');
  await expect(card).toContainText('Bleu');
  await card.click();
  const fiche = page.locator('[data-zia-reply-fiche="yes"]');
  await expect(fiche.locator('h4').first()).toContainText('Bleu');
  // The others: ZIA among them, not Bleu herself.
  await expect(fiche.locator('[data-zia-cast-lines] li')).toHaveCount(4);
  await expect(fiche.locator('[data-zia-cast-lines]')).toContainText('ZIA');
  await expect(fiche).toContainText('Dialogue « Oui de Bleu » › oui');
});

test('ZUX-12 : la liste signale un dialogue que rien ne lance', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  const { readFileSync } = await import('node:fs');
  const fixture = JSON.parse(readFileSync('tests/e2e/fixtures/veilleuse.json', 'utf8'));
  const dialogue = (id: string) => ({ id, label: id, nodes: [{ kind: 'start', id: 'depart', next: 'fin' }, { kind: 'end', id: 'fin' }] });
  const reactions = [...(fixture.reactions ?? []), { id: 'lance-a', label: 'Lance A', when: [{ on: 'level-starts' }], do: [{ do: 'dialogue', dialogue: 'lance' }] }];
  await openTestRoom(page, { ...fixture, title: 'Pas lancé', dialogues: [dialogue('lance'), dialogue('oublie')], reactions }, { atelier: 'terminaux' });
  await page.locator('[data-term-tab="ia-dialogues"]').click();
  await expect(page.locator('[data-dlg-idle="oublie"]')).toBeVisible();
  await expect(page.locator('[data-dlg-idle="lance"]')).toHaveCount(0);
});
