// « Logique du niveau » (docs/62, lot PM-1) : dans « Orchestrer », la colonne de gauche liste tout
// ce qui programme le niveau (réactions, câblage, animations, terminal, mémoires, messages,
// objectifs), se filtre sur l'objet choisi et ouvre chaque ligne là où elle se modifie.
import { expect, test, type Page } from '@playwright/test';
import { automationWithoutGraph, fixtureRoom, frameSelection, openTestRoom, selectEntity, schemaMode } from './helpers';
import { hooks } from './ui';

test.beforeEach(({ page }) => schemaMode(page));

// « Orchestrer » opens here on « Réactions » or « Câblage » as these tests expect (it opens on « Graphe » otherwise).
test.beforeEach(({ page }) => automationWithoutGraph(page));

async function openAutomatiser(page: Page, scene: string) {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openTestRoom(page, fixtureRoom(`salles/${scene}`), { atelier: 'automatiser', start: 'sandbox' });
  await expect(page.locator('.studio-shell')).toHaveAttribute('data-automate', 'edit', { timeout: 20_000 });
}

test('logique du niveau : liste de tout ce qui programme le niveau, filtre par objet, lignes ouvertes au bon endroit', async ({ page }) => {
  await openAutomatiser(page, 'reactions');
  const index = page.locator('[data-logic-index]');
  const tab = page.locator('[data-left-tab="logic"]');
  // L'atelier s'ouvre sur « Logique » ; l'arborescence reste un onglet.
  await expect(tab).toHaveAttribute('aria-selected', 'true');
  await expect(index).toBeVisible();
  await expect(page.locator('[data-scene-tree]')).toBeHidden();
  await expect(index.locator('[data-logic-section]')).toHaveCount(4);
  await expect(index.locator('[data-logic-section="reaction"] [data-logic-line]')).toHaveCount(6);
  await expect(index.locator('[data-logic-section="memory"] [data-logic-line]')).toHaveCount(2);
  await expect(index.locator('[data-logic-line="message:alarme"]')).toContainText('envoyé par réaction « Alarme » · reçu par réaction « Message d’alarme »');
  // Seuls les deux objets « libres », reliés à rien, sont à vérifier (LIENS-1).
  await expect(index.locator('[data-logic-warnings]')).toContainText('(2)');

  // Une réaction s'ouvre dans sa fiche ; une mémoire dans la sienne.
  await index.locator('[data-logic-line="reaction:open-hall"]').click();
  await expect(page.locator('[data-rx-card] [data-rx-sentence]')).toContainText('Interrupteur du sas');
  await index.locator('[data-logic-line="memory:presses"]').click();
  await expect(page.locator('[data-rx-memory="presses"]')).toHaveAttribute('aria-current', 'true');

  // La recherche garde les lignes qui en parlent.
  await index.locator('[data-logic-search]').fill('alarme');
  await expect(index.locator('[data-logic-line="reaction:alarm"]')).toBeVisible();
  await expect(index.locator('[data-logic-line="message:alarme"]')).toBeVisible();
  await expect(index.locator('[data-logic-line="memory:alarm-raised"]')).toBeVisible();
  await expect(index.locator('[data-logic-line="reaction:open-hall"]')).toHaveCount(0);
  await index.locator('[data-logic-search]').fill('');

  // Un objet choisi : « Le commandent », « Il déclenche », et la liste filtrée sur lui.
  await selectEntity(page, 'hall-switch');
  const summary = page.locator('[data-logic-summary]');
  await expect(summary).toBeVisible();
  await expect(summary.locator('[data-logic-role="listens"] [data-logic-line]')).toHaveText([/Ouvrir le sas/]);
  await expect(index.locator('[data-logic-sections] [data-logic-line]')).toHaveCount(1);
  // Décocher « Seulement… » rend la vue d'ensemble ; la fiche de l'objet reste à droite (AUTO-2).
  await index.locator('[data-logic-only]').uncheck();
  await expect(summary).toBeVisible();
  await expect(index.locator('[data-logic-sections] [data-logic-line]')).toHaveCount(13);
  await index.locator('[data-logic-only]').check();

  // Un objet que rien ne programme : deux façons de commencer.
  const free = await page.evaluate(() => {
    const ids = [...document.querySelectorAll<HTMLElement>('[data-tree-item]')].map(item => item.dataset.treeItem!);
    return ids.find(id => id.startsWith('free') || id.includes('libre')) ?? '';
  });
  if (free) {
    await selectEntity(page, free);
    await expect(summary).toContainText('Rien ne programme encore cet objet.');
  }

  // Le choix d'onglet est retenu ; en quittant l'atelier, la colonne revient à l'arborescence.
  await page.locator('[data-left-tab="tree"]').click();
  await expect(page.locator('[data-scene-tree]')).toBeVisible();
  await page.locator(hooks.atelier.construire).click();
  await expect(page.locator('.studio-shell')).not.toHaveAttribute('data-automate', /./);
  await expect(tab).toBeHidden();
  await page.locator(hooks.atelier.orchestrer).click();
  await expect(page.locator('[data-left-tab="tree"]')).toHaveAttribute('aria-selected', 'true');
  await tab.click();
});

test('logique du niveau : une règle du câblage s’ouvre dans « Câblage avancé »', async ({ page }) => {
  await openAutomatiser(page, 'automates');
  const index = page.locator('[data-logic-index]');
  if (await page.locator('[data-left-tab="logic"]').getAttribute('aria-selected') !== 'true') await page.locator('[data-left-tab="logic"]').click();
  const rules = index.locator('[data-logic-section="rule"] [data-logic-line]');
  await expect(rules.first()).toBeVisible();
  await page.locator('[data-auto-view="reactions"]').dispatchEvent('click');
  await expect(page.locator('[data-auto-dock]')).toHaveAttribute('data-view', 'reactions');
  await rules.first().click();
  await expect(page.locator('[data-auto-dock]')).toHaveAttribute('data-view', 'wiring');
  await expect(page.locator('[data-auto-rules]')).toBeVisible();
});

test('liens d’état : « … tant que … » écrit depuis « Réactions », relu, supprimé, annulé', async ({ page }) => {
  await openAutomatiser(page, 'reactions');
  const status = page.locator('[data-auto-message]');
  await page.locator('[data-rx-tab="links"]').click();
  await expect(page.locator('[data-rx-count="links"]')).toHaveText('0');
  await page.locator('[data-rx-link-new]').click();
  const card = page.locator('[data-rx-link-card="new"]');
  await expect(card.locator('[data-rx-link-create]')).toBeDisabled();
  // L'entrée tenue par une réaction (la porte du sas) n'est pas offerte : un seul maître par entrée.
  await expect(card.locator('[data-key="link-target"] option[value="hall-door/in"]')).toHaveCount(0);
  await card.locator('[data-key="link-target"]').selectOption('free-door/in');
  await card.locator('[data-key="link-source-0"]').selectOption('alarm-plate');
  await expect(card.locator('[data-key="link-state-0"]')).toHaveValue('on');
  await card.locator('[data-rx-link-create]').click();
  await expect(status).toContainText('Lien d’état créé');
  await expect(page.locator('[data-rx-count="links"]')).toHaveText('1');
  await expect(page.locator('[data-rx-link-sentence]')).toHaveText('Ouvrir « Porte libre », tant que « Plaque d’alarme » est actif.');
  // « Logique du niveau » le range avec le câblage, avec le même mot.
  await expect(page.locator('[data-logic-line="rule:free-door/in"]')).toContainText('tant que « Plaque d’alarme » est actif');
  // Deux conditions, « au moins une » : une porte logique en coulisses, toujours relue en une phrase.
  await page.locator('[data-rx-link-new]').click();
  await card.locator('[data-key="link-target"]').selectOption('free-lamp/in');
  await card.locator('[data-key="link-source-0"]').selectOption('free-switch');
  await card.locator('[data-rx-link-more]').click();
  await card.locator('[data-key="link-source-1"]').selectOption('alarm-plate');
  await card.locator('[data-key="link-join"]').selectOption('or');
  await card.locator('[data-rx-link-create]').click();
  await expect(page.locator('[data-rx-count="links"]')).toHaveText('2');
  await expect(page.locator('[data-rx-link-sentence]')).toContainText('Allumer « Voyant libre »');
  await expect(page.locator('[data-rx-link-sentence]')).toContainText('ou');
  // Supprimer, puis Ctrl+Z.
  await page.locator('[data-rx-link-delete]').click();
  await expect(page.locator('[data-rx-count="links"]')).toHaveText('1');
  await page.locator('[data-edit-undo]').click();
  await expect(page.locator('[data-rx-count="links"]')).toHaveText('2');
  // « Câblage avancé » ouvre la règle.
  await page.locator('[data-rx-link="free-door/in"]').click();
  await page.locator('[data-rx-link-open]').click();
  await expect(page.locator('[data-auto-dock]')).toHaveAttribute('data-view', 'wiring');
  await expect(page.locator('[data-auto-rules]')).toBeVisible();
});

test('convertir en réaction : une règle « pendant 4 s » et une bascule deviennent des réactions', async ({ page }) => {
  await openAutomatiser(page, 'automates');
  const index = page.locator('[data-logic-index]');
  if (await page.locator('[data-left-tab="logic"]').getAttribute('aria-selected') !== 'true') await page.locator('[data-left-tab="logic"]').click();
  // Depuis « Logique » : la règle s'ouvre dans « Règles », « Convertir en réaction » écrit la réaction et l'ouvre.
  await index.locator('[data-logic-line="rule:pulse-door/in"]').click();
  await expect(page.locator('[data-auto-rules]')).toBeVisible();
  await page.locator('[data-auto-convert]').click();
  await expect(page.locator('[data-auto-dock]')).toHaveAttribute('data-view', 'reactions');
  await expect(page.locator('[data-rx-card] [data-rx-sentence]')).toContainText('Plaque de la porte');
  await expect(page.locator('[data-auto-message]')).toContainText('convertie en réaction');
  await expect(index.locator('[data-logic-line="rule:pulse-door/in"]')).toHaveCount(0);
  await expect(index.locator('[data-logic-section="reaction"] [data-logic-line]')).toHaveCount(1);
  // Depuis « Liens d'état » : le voyant à bascule.
  await page.locator('[data-rx-tab="links"]').click();
  await page.locator('[data-rx-link="flip-lamp/in"]').click();
  await page.locator('[data-rx-link-convert]').click();
  await expect(page.locator('[data-rx-card] [data-rx-sentence]')).toContainText('Basculer');
  await expect(index.locator('[data-logic-section="reaction"] [data-logic-line]')).toHaveCount(2);
  // Ctrl+Z rend la règle.
  await page.locator('[data-edit-undo]').click();
  await expect(index.locator('[data-logic-section="reaction"] [data-logic-line]')).toHaveCount(1);
  await expect(index.locator('[data-logic-line="rule:flip-lamp/in"]')).toBeVisible();
});

test('« Pourquoi ? » à travers les réactions : la porte est expliquée par la réaction et l’action qui l’ont ouverte', async ({ page }) => {
  await openAutomatiser(page, 'reactions');
  await page.locator('[data-rx-reaction="open-hall"]').click();
  await page.locator('[data-rx-card] [data-rx-try]').click();
  await expect(page.locator('.studio-shell')).toHaveAttribute('data-automate', 'test');
  // La porte s'ouvre une seconde après le voyant : on attend qu'elle le soit.
  await expect(page.locator('[data-rx-log]')).toContainText('Ouvrir « Porte du sas »', { timeout: 10_000 });
  await page.locator(hooks.open.controlesTest).click();
  await page.locator('[data-open-why]').click();
  const dialog = page.locator('[data-why-dialog]');
  await expect(dialog).toBeVisible();
  await dialog.locator('[data-why-target]').selectOption('hall-door');
  await expect(dialog.locator('[data-why-reactions]')).toContainText('par la réaction « Ouvrir le sas » : Ouvrir « Porte du sas »');
});

test('« Je veux… » : du besoin à l’outil, depuis la fiche vide de « Réactions »', async ({ page }) => {
  await openAutomatiser(page, 'reactions');
  const wants = page.locator('[data-rx-wants]');
  await expect(wants.locator('[data-rx-want]')).toHaveCount(7);
  await wants.locator('[data-rx-want="link"] button').click();
  await expect(page.locator('[data-rx-link-card="new"]')).toBeVisible();
});

test('fiche d’une mémoire : écrite par, lue par, à travers les ateliers', async ({ page }) => {
  await openAutomatiser(page, 'reactions');
  await page.locator('[data-logic-line="memory:alarm-raised"]').click();
  await expect(page.locator('[data-rx-memory-chain]')).toHaveText('écrite par réaction « Alarme » ; lue par les objectifs.');
});

test('copier une logique : la réaction du sas copiée pour les objets libres, ses actions collées ailleurs', async ({ page }) => {
  await openAutomatiser(page, 'reactions');
  await page.locator('[data-logic-line="reaction:open-hall"]').click();
  const card = page.locator('[data-rx-card]');
  await card.locator('[data-rx-retarget-open]').click();
  const box = card.locator('[data-rx-retarget]');
  await box.locator('[data-rx-retarget-from="hall-switch"]').selectOption('free-switch');
  await box.locator('[data-rx-retarget-from="hall-lamp"]').selectOption('free-lamp');
  await box.locator('[data-rx-retarget-from="hall-door"]').selectOption('free-door');
  await box.locator('[data-rx-retarget-create]').click();
  await expect(card.locator('[data-key="label"]')).toHaveValue('Ouvrir le sas (Interrupteur libre, Voyant libre, Porte libre)');
  await expect(card.locator('[data-rx-sentence]')).toContainText('Interrupteur libre');
  await expect(card.locator('[data-rx-sentence]')).toContainText('Porte libre');
  await expect(card.locator('[data-rx-sentence]')).not.toContainText('du sas');
  // Copier les actions de « Faire », les coller dans « Intro » ; Ctrl+Z revient.
  await card.locator('[data-rx-copy-steps]').click();
  await page.locator('[data-logic-line="reaction:intro"]').click();
  await expect(card.locator('[data-key="label"]')).toHaveValue('Intro');
  await expect(card.locator('[data-rx-step]')).toHaveCount(1);
  await card.locator('[data-key="do.paste"]').click();
  await expect(card.locator('[data-rx-step]')).toHaveCount(8);
  await page.keyboard.press('Control+z');
  await expect(card.locator('[data-rx-step]')).toHaveCount(1);
});

test('clic droit dans la vue : « Le commander… » et « Ce qui le commande » sur l’objet visé ; un glisser droit ne l’ouvre pas', async ({ page }) => {
  await openAutomatiser(page, 'reactions');
  await page.locator('[data-left-tab="tree"]').click();
  await selectEntity(page, 'free-door');
  const canvas = page.locator('canvas[data-robot-model]');
  await frameSelection(page);
  // Le point de la vue où se trouve la porte : l'ancre de la sélection, une fois la caméra posée.
  // Relue après « F » : sur une machine chargée, l'ancienne place restait et passait pour posée.
  let previous = '';
  await expect.poll(async () => {
    await canvas.evaluate(el => { delete (el as HTMLCanvasElement).dataset.editAnchor; });
    await expect(canvas).toHaveAttribute('data-edit-anchor', /^-?\d+,-?\d+$/);
    const now = await canvas.getAttribute('data-edit-anchor') ?? '';
    const stable = now === previous && /^\d+,\d+$/.test(now);
    previous = now;
    return stable;
  }, { intervals: [700], timeout: 30_000 }).toBe(true);
  const [x, y] = previous.split(',').map(Number) as [number, number];
  const point = { x, y };
  const menu = page.locator('[data-view-menu]');
  await selectEntity(page, '');
  await page.mouse.click(x, y, { button: 'right' });
  await expect(canvas).toHaveAttribute('data-edit-selection', 'free-door');
  await expect(menu.locator('.view-menu-title')).toHaveText('Porte libre');
  await expect(menu.locator('[data-view-menu-item]')).toHaveText(['Le commander…', 'Ce qui le commande, ce qu’il déclenche']);
  await menu.locator('[data-view-menu-item="do"]').click();
  await expect(menu).toBeHidden();
  await expect(page.locator('[data-rx-card] [data-key="label"]')).toHaveValue(/^Ouvrir Porte libre quand /);
  // « Ce qui le commande » : « Logique du niveau », filtrée sur la porte.
  await page.mouse.click(point.x, point.y, { button: 'right' });
  await menu.locator('[data-view-menu-item="logic"]').click();
  await expect(page.locator('[data-logic-index]')).toBeVisible();
  await expect(page.locator('[data-logic-summary]')).toContainText('Ouvrir Porte libre quand ');
  // Un glisser du bouton droit tourne la caméra, sans menu.
  await page.mouse.move(point.x, point.y);
  await page.mouse.down({ button: 'right' });
  await page.mouse.move(point.x + 60, point.y - 20, { steps: 5 });
  await page.mouse.up({ button: 'right' });
  await expect(menu).toBeHidden();
});

test('recherche au clavier, sections repliées et extension au niveau sans perdre la sélection', async ({ page }, info) => {
  await openAutomatiser(page, 'reactions');
  const index = page.locator('[data-logic-index]');
  const search = index.locator('[data-logic-search]');
  const section = index.locator('[data-logic-section="reaction"]');
  const rows = index.locator('[data-logic-sections] [data-logic-line]');
  await section.locator('summary').click();
  await expect(section).not.toHaveAttribute('open', '');
  await search.fill('alarme');
  await expect(section).toHaveAttribute('open', '');
  await search.press('ArrowDown');
  await expect(rows.first()).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(rows.nth(1)).toBeFocused();
  await page.keyboard.press('ArrowUp');
  await expect(rows.first()).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(search).toBeFocused();
  await expect(search).toHaveValue('alarme');
  await search.press('Escape');
  await expect(section).not.toHaveAttribute('open', '');
  await selectEntity(page, 'hall-switch');
  const shortcut = page.locator('[data-logic-summary] [data-logic-new]').first();
  const original = await shortcut.elementHandle();
  await expect(index.locator('[data-logic-only-label]')).toHaveCSS('display', 'flex');
  await search.fill('introuvable');
  await expect(index.locator('[data-logic-total]')).toHaveText('0 / 13');
  // La fiche de l'objet est dans le volet droit (AUTO-2) : la recherche de gauche ne la cache plus.
  await expect(shortcut).toBeVisible();
  await search.press('Escape');
  expect(await shortcut.evaluate((node, before) => node === before, original)).toBe(true);
  await search.fill('alarme');
  await index.locator('[data-logic-expand]').press('Enter');
  await expect(search).toBeFocused();
  await expect(search).toHaveValue('alarme');
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-edit-selection', 'hall-switch');
  await expect(rows.first()).toBeVisible();
  await page.screenshot({ path: info.outputPath('logique-recherche.jpg') });
  await search.press('Enter');
  const title = page.locator('[data-rx-card] .rx-title');
  await expect(title).toHaveValue('Alarme');
  const jump = page.locator('[data-rx-jump="label"]');
  await expect(jump).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(rows.first()).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(jump).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(title).toBeFocused();
  await title.fill('Alarme principale');
  await title.press('Tab');
  await jump.press('Escape');
  await expect(rows.first()).toBeFocused();
  await expect(rows.first()).toContainText('Alarme principale');
  await expect(search).toHaveValue('alarme');
  await search.fill('alarme principale');
  await search.press('Enter');
  await expect(jump).toBeFocused();
  await page.locator('[data-edit-undo]').click();
  await expect(title).toHaveValue('Alarme');
  await expect(rows).toHaveCount(0);
  await jump.press('Escape');
  await expect(search).toBeFocused();
  await expect(search).toHaveValue('alarme principale');
});

test('création guidée · prévisualiser, annuler puis créer et défaire en une étape', async ({ page }, info) => {
  await openAutomatiser(page, 'reactions');
  await selectEntity(page, 'free-switch');
  const guide = page.locator('.logic-guide');
  const start = guide.locator('summary');
  const target = guide.getByLabel('Objet à commander');
  const create = guide.getByRole('button', { name: 'Créer la réaction' });
  const list = page.locator('[data-rx-list] [data-rx-reaction]');
  await expect(list).toHaveCount(6);
  await start.press('Enter');
  await expect(create).toBeDisabled();
  await target.selectOption('free-door');
  await guide.getByLabel('Action sur la cible').selectOption('toggle:in');
  const text = 'Quand on actionne « Interrupteur libre » : Basculer « Porte libre ».';
  await expect(guide.getByRole('status')).toHaveText(text);
  await expect(list).toHaveCount(6);
  await page.screenshot({ path: info.outputPath('guide.jpg') });
  await guide.getByRole('button', { name: 'Annuler' }).click();
  await expect(start).toBeFocused();
  await expect(list).toHaveCount(6);
  await start.press('Enter');
  await expect(target).toHaveValue('');
  await target.selectOption('free-door');
  await guide.getByLabel('Action sur la cible').selectOption('toggle:in');
  await create.press('Enter');
  await expect(page.locator('[data-rx-card] [data-rx-sentence]')).toHaveText(text);
  await expect(list).toHaveCount(7);
  await expect(page.locator('[data-rx-jump="label"]')).toBeFocused();
  await page.locator('[data-edit-undo]').click();
  await expect(list).toHaveCount(6);
});

test('création guidée · Complexe conserve les cibles hors de la pièce et exclut les entrées câblées', async ({ page }) => {
  await page.goto('./?page=studio&scene=complexe&edit=1&atelier=automatiser');
  await expect(page.locator('[data-logic-search]')).toBeVisible({ timeout: 20_000 });
  await selectEntity(page, 'terminal');
  const guide = page.locator('.logic-guide');
  await guide.locator('summary').click();
  const options = guide.getByLabel('Objet à commander').locator('option');
  await expect(options.first()).toHaveCount(1);
  await expect(guide.locator('optgroup[label="Accueil"] option[value="accueil-jingle"]')).toHaveCount(1);
  // The wired doors are out.
  await expect(guide.locator('option[value^="plan-door-"]')).toHaveCount(0);
  const scope = page.locator('.auto-preview .auto-scope');
  await expect(scope).toContainText('Étage de ZIA');
  const list = page.locator('[data-rx-list] [data-rx-reaction]');
  await page.locator('[data-auto-view="reactions"]').dispatchEvent('click');
  const before = await list.count();
  const filter = guide.getByRole('searchbox');
  await filter.fill('JINGLE accueil');
  await filter.press('Enter');
  const target = guide.getByLabel('Objet à commander');
  await expect(target).toBeFocused();
  await expect(target).toHaveValue('accueil-jingle');
  await expect(target).toHaveAccessibleDescription('Accueil · accueil-jingle');
  await filter.fill('introuvable');
  await expect(target).toHaveAccessibleDescription('');
  await expect(target).toBeDisabled();
  await expect(target).toHaveValue('');
  await expect(guide.getByRole('button', { name: 'Créer la réaction' })).toBeDisabled();
  await filter.press('Escape');
  await expect(filter).toHaveValue('');
  await expect(target).toBeEnabled();
  await target.selectOption('accueil-jingle');
  await guide.getByLabel('Action sur la cible').selectOption('pulse:in');
  const preview = await guide.getByRole('status').innerText();
  expect(preview).toContain('Jingle d’accueil');
  await guide.getByRole('button', { name: 'Créer la réaction' }).click();
  await expect(list).toHaveCount(before + 1);
  await expect(page.locator('[data-rx-card] [data-rx-sentence]')).toHaveText(preview);
  await expect(scope).toContainText('Étage de ZIA');
  await page.locator('[data-edit-undo]').click();
  await expect(list).toHaveCount(before);
});

test('guide sans cible libre · le fil de la lampe reste intact', async ({ page }) => {
  await openAutomatiser(page, 'lampe');
  await selectEntity(page, 'lamp-switch');
  const guide = page.locator('.logic-guide');
  const start = guide.locator('summary');
  await start.press('Enter');
  await expect(guide).toContainText('Aucun objet avec une entrée libre');
  await expect(guide.getByRole('button', { name: 'Créer la réaction' })).toHaveCount(0);
  await start.press('Escape');
  await expect(start).toBeFocused();
  await expect(guide).not.toHaveAttribute('open', '');
  await expect(page.locator('[data-auto-graph]')).toHaveAttribute('data-edges', '1');
});

test('guide inverse · choisir le déclencheur sans quitter la porte puis défaire', async ({ page }, info) => {
  await openAutomatiser(page, 'reactions');
  await selectEntity(page, 'free-door');
  const guide = page.locator('.logic-guide');
  await guide.locator('summary').press('Enter');
  const source = guide.getByLabel('Objet déclencheur');
  const event = guide.getByLabel('Événement');
  const create = guide.getByRole('button', { name: 'Créer la réaction' });
  const list = page.locator('[data-rx-list] [data-rx-reaction]');
  await expect(event).toBeDisabled();
  await guide.getByLabel('Action sur la cible').selectOption('toggle:in');
  await source.selectOption('free-switch');
  await event.selectOption('activated');
  await source.selectOption('');
  await expect(event).toBeDisabled();
  await expect(create).toBeDisabled();
  await source.selectOption('free-switch');
  const text = 'Quand on actionne « Interrupteur libre » : Basculer « Porte libre ».';
  await expect(guide.getByRole('status')).toHaveText(text);
  await expect(list).toHaveCount(6);
  await page.screenshot({ path: info.outputPath('guide-inverse.jpg') });
  await create.press('Enter');
  await expect(page.locator('[data-rx-card] [data-rx-sentence]')).toHaveText(text);
  await expect(list).toHaveCount(7);
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-edit-selection', 'free-door');
  await page.locator('[data-edit-undo]').click();
  await expect(list).toHaveCount(6);
});

test('guide inverse · un déclencheur à un autre étage reste disponible depuis l’accueil', async ({ page }, info) => {
  await page.goto('./?page=studio&scene=complexe&edit=1&atelier=automatiser');
  await expect(page.locator('[data-logic-search]')).toBeVisible({ timeout: 20_000 });
  await selectEntity(page, 'accueil-jingle');
  const scope = page.locator('.auto-preview .auto-scope');
  await expect(scope).toContainText('Accueil');
  const forward = page.locator('.logic-guide').filter({ hasText: 'Choisir une cible' });
  await forward.locator('summary').click();
  await expect(forward.getByLabel('Objet à commander')).toBeVisible();
  const guide = page.locator('.logic-guide').filter({ hasText: 'Choisir un déclencheur' });
  await guide.locator('summary').click();
  await expect(forward).not.toHaveAttribute('open', '');
  const filter = guide.getByRole('searchbox');
  await filter.fill('etage SORTIE terminal');
  await expect(guide).toContainText('1 objet · Entrée pour choisir');
  await filter.press('Enter');
  await expect(guide.getByLabel('Objet déclencheur')).toHaveValue('terminal');
  await filter.press('Escape');
  await expect(guide.getByLabel('Objet déclencheur')).toHaveValue('terminal');
  await expect(guide.getByLabel('Objet déclencheur')).toHaveAccessibleDescription(/Étage de ZIA · terminal/);
  await guide.evaluate(node => node.scrollIntoView({ block: 'start' }));
  await page.screenshot({ path: info.outputPath('guide-filtre.jpg') });
  await guide.getByLabel('Action sur la cible').selectOption('pulse:in');
  await expect(guide.getByRole('status')).toContainText('Jingle d’accueil');
  await expect(scope).toContainText('Accueil');
  await guide.getByLabel('Action sur la cible').press('Escape');
  await expect(guide.locator('summary')).toBeFocused();
  await expect(guide).not.toHaveAttribute('open', '');
  await expect(scope).toContainText('Accueil');
});

test('guide compact · choisir et annuler sans défilement manuel sur petit écran', async ({ page }, info) => {
  await page.setViewportSize({ width: 1024, height: 600 });
  await page.goto('./?page=studio&scene=complexe&edit=1&atelier=automatiser');
  await expect(page.locator('[data-logic-search]')).toBeVisible({ timeout: 20_000 });
  await selectEntity(page, 'accueil-jingle');
  const guide = page.locator('.logic-guide').filter({ hasText: 'Choisir un déclencheur' });
  const title = guide.locator('summary');
  await title.press('Enter');
  const filter = guide.getByRole('searchbox');
  await filter.fill('terminal');
  await filter.press('Enter');
  const trigger = guide.getByLabel('Objet déclencheur');
  await expect(trigger).toBeFocused();
  await trigger.press('Tab');
  await expect(guide.getByLabel('Événement')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(guide.getByLabel('Action sur la cible')).toBeFocused();
  await page.screenshot({ path: info.outputPath('compact.jpg') });
  const cancel = guide.getByRole('button', { name: 'Annuler' });
  await expect(guide).toBeInViewport({ ratio: 1 });
  await expect(guide.getByRole('button', { name: 'Créer la réaction' })).toBeInViewport({ ratio: 1 });
  await expect(cancel).toBeInViewport({ ratio: 1 });
  await expect(title).toBeInViewport({ ratio: 1 });
  await cancel.click();
  await expect(title).toBeFocused();
  await expect(guide).not.toHaveAttribute('open', '');

  await page.setViewportSize({ width: 1280, height: 720 });
  await title.click();
  await expect(filter).toHaveValue('');
  await trigger.selectOption('terminal');
  await guide.getByLabel('Action sur la cible').selectOption('pulse:in');
  await expect(guide).toBeInViewport({ ratio: 1 });
  await trigger.press('Escape');
  await expect(title).toBeFocused();
  await expect(guide).not.toHaveAttribute('open', '');
});
