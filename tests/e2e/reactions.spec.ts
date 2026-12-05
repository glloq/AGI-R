// Onglet « Réactions » de l'atelier « Automatiser » (docs/45, ADR 0078) : liste groupée par énigme,
// fiche « Quand / Seulement si / Faire », pipette, modèle, mémoire, test avec réaction en cours et
// journal, « Câblage avancé » pour le graphe.
import { expect, test, type Page } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { selectEntity } from './helpers';

const shots = process.env.AGI_R_AUTO_SHOTS;
async function shot(page: Page, testInfo: { outputPath: (name: string) => string }, name: string) {
  const path = shots ? `${shots}/${name}.jpg` : testInfo.outputPath(`${name}.jpg`);
  if (shots) mkdirSync(shots, { recursive: true });
  await page.screenshot({ path, type: 'jpeg', quality: 82 });
}
async function openReactions(page: Page, scene: string, size = { width: 1440, height: 900 }) {
  await page.setViewportSize(size);
  await page.goto(`./?page=sandbox&scene=${scene}`);
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-robot-position', /,/);
  await page.locator('[data-edit-mode]').click();
  await page.getByRole('group', { name: 'Ateliers' }).getByRole('button', { name: 'Automatiser' }).click();
  await expect(page.locator('.studio-shell')).toHaveAttribute('data-automate', 'edit', { timeout: 20_000 });
}

test('réactions : liste par énigme, fiche lue en phrase, nouvelle réaction depuis la sélection, pipette, annulation', async ({ page }, testInfo) => {
  await openReactions(page, 'reactions');
  const dock = page.locator('[data-auto-dock]');
  const card = page.locator('[data-rx-card]');
  const sentence = card.locator('[data-rx-sentence]');
  const status = page.locator('[data-auto-message]');
  // A room with reactions opens on them; the graph waits behind « Câblage avancé ».
  await expect(dock).toHaveAttribute('data-view', 'reactions');
  await expect(page.locator('[data-auto-graph]')).toBeHidden();
  await expect(page.locator('[data-auto-rule]')).toBeHidden();
  await expect(page.locator('.rx-group')).toHaveText(['Alarme (2)', 'Sas (1)', 'Trois appuis (2)', 'Sans énigme (1)']);
  await expect(page.locator('[data-rx-memory]')).toHaveText([/Appuis/, /Alarme déclenchée/]);

  // 1. A card says what is stored, in the order written.
  await page.locator('[data-rx-reaction="open-hall"]').click();
  await expect(sentence).toHaveText('Quand on actionne « Interrupteur du sas » : Allumer « Voyant du sas », Attendre 1 s, Ouvrir « Porte du sas », Attendre 3 s, Fermer « Porte du sas », Attendre 0,5 s, Éteindre « Voyant du sas ».');
  await expect(card.locator('.rx-steps > .rx-step')).toHaveCount(7);
  await shot(page, testInfo, 'reactions-fiche');

  // 2. « + Réaction » starts from the object selected in the view.
  await selectEntity(page, 'free-switch');
  await page.locator('[data-rx-new]').click();
  await expect(status).toContainText('Réaction « Quand Interrupteur libre » créée');
  await expect(sentence).toContainText('Quand on actionne « Interrupteur libre » :');
  // The action: an object first, then its verb; the change is stored at once.
  await card.locator('[data-key="do.0.subject"]').selectOption('e:free-door');
  await expect(card.locator('[data-key="do.0.verb"] option')).toHaveText(['Ouvrir', 'Fermer', 'Basculer', 'Donner une impulsion']);
  await expect(sentence).toHaveText('Quand on actionne « Interrupteur libre » : Ouvrir « Porte libre ».');
  await card.locator('[data-key="do.0.verb"]').selectOption('toggle:in');
  await expect(sentence).toHaveText('Quand on actionne « Interrupteur libre » : Basculer « Porte libre ».');
  // « + action », then « Attendre 2 s ».
  await card.locator('[data-key="do.add"]').click();
  await card.locator('[data-key="do.1.subject"]').selectOption('wait');
  await card.locator('[data-key="do.1.seconds"]').fill('2');
  await card.locator('[data-key="do.1.seconds"]').press('Tab');
  await expect(sentence).toHaveText('Quand on actionne « Interrupteur libre » : Basculer « Porte libre », Attendre 2 s.');

  // 3. The pipette: ⌖, then the object picked in the tree (or the view) fills the field.
  await card.locator('[data-key="do.0.subject:pipette"]').click();
  await expect(card.locator('[data-key="do.0.subject:pipette"]')).toHaveAttribute('aria-pressed', 'true');
  await selectEntity(page, 'free-lamp');
  await expect(sentence).toHaveText('Quand on actionne « Interrupteur libre » : Basculer « Voyant libre », Attendre 2 s.');
  await expect(status).toContainText('« Voyant libre » désigné.');

  // 4. A condition, a « Répéter » with its own list.
  await card.locator('[data-key="if.add"]').click();
  await card.locator('[data-key="if.0.subject"]').selectOption('m:presses');
  await card.locator('[data-key="if.0.is"]').selectOption('at-least');
  await card.locator('[data-key="if.0.value"]').fill('2');
  await card.locator('[data-key="if.0.value"]').press('Tab');
  await expect(sentence).toContainText('seulement si « Appuis » vaut au moins 2 :');
  await card.locator('[data-key="do.1.subject"]').selectOption('repeat');
  await expect(sentence).toHaveText('Quand on actionne « Interrupteur libre », seulement si « Appuis » vaut au moins 2 : Basculer « Voyant libre », Répéter 2 fois { Attendre 1 s }.');
  await expect(card.locator('.rx-steps .rx-steps')).toHaveCount(1);
  await shot(page, testInfo, 'reactions-nouvelle');

  // 5. Undo: each change of the card was one step.
  await page.locator('canvas[data-robot-model]').focus();
  await page.keyboard.press('Control+z');
  await expect(sentence).toHaveText('Quand on actionne « Interrupteur libre », seulement si « Appuis » vaut au moins 2 : Basculer « Voyant libre », Attendre 2 s.');

  // 6. An object used by a reaction is not deleted from « Construire » behind its back.
  await selectEntity(page, 'free-lamp');
  await page.locator('canvas[data-robot-model]').focus();
  await page.keyboard.press('Delete');
  await expect(page.locator('[data-edit-message]')).toContainText('est utilisé par');
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-edit-selection', 'free-lamp');

  // 7. « Câblage avancé »: the graph and its tools; back to the reactions, kept for the next visit.
  await page.locator('[data-auto-view="wiring"]').click();
  await expect(dock).toHaveAttribute('data-view', 'wiring');
  await expect(page.locator('[data-auto-graph]')).toBeVisible();
  await expect(page.locator('[data-rx-card]')).toBeHidden();
  await page.locator('[data-auto-view="reactions"]').click();
  await expect(page.locator('[data-rx-card]')).toBeVisible();
  expect(await page.evaluate(() => (JSON.parse(localStorage.getItem('agi-r.automation-editor.v1')!) as { view: string }).view)).toBe('reactions');
});

test('réactions : modèle, mémoire, puis le test — réaction en cours, action surlignée, journal, « Lancer maintenant »', async ({ page }, testInfo) => {
  await openReactions(page, 'reactions');
  const card = page.locator('[data-rx-card]');
  const status = page.locator('[data-auto-message]');

  // 1. A model writes real reactions with the objects of the room, the selection first.
  await selectEntity(page, 'free-switch');
  await page.locator('[data-rx-models-toggle]').click();
  await page.locator('[data-rx-model="timed-door"]').click();
  await expect(status).toContainText('Modèle « Une porte ouverte 5 secondes » écrit avec Bouton : « Interrupteur libre », Porte : « Porte libre »');
  await expect(card.locator('[data-rx-sentence]')).toHaveText('Quand on actionne « Interrupteur libre » : Ouvrir « Porte libre », Attendre 5 s, Fermer « Porte libre ».');
  await expect(card.locator('[data-key="rerun"]')).toHaveValue('restart');

  // 2. A memory: its card, its kind changed in place.
  await page.locator('[data-rx-new-memory]').click();
  await expect(card.locator('[data-key="kind"]')).toHaveValue('counter');
  await card.locator('[data-key="kind"]').selectOption('steps');
  await expect(card.locator('[data-key="values"]')).toHaveValue('début, milieu, fin');
  await expect(page.locator('[data-rx-warnings]')).toContainText('n’est lue par aucune réaction');

  // 3. The test: the same panel, read-only, with what runs.
  await page.locator('[data-edit-mode]').click();
  await expect(page.locator('.studio-shell')).toHaveAttribute('data-automate', 'test');
  await expect(page.locator('[data-rx-journal]')).toBeVisible();
  await page.locator('[data-rx-reaction="open-hall"]').click();
  await expect(card.locator('[data-key="label"]')).toBeDisabled();
  await card.locator('[data-rx-launch]').click();
  await expect(page.locator('[data-rx-reaction="open-hall"]')).toHaveAttribute('data-running', '');
  await expect(card.locator('[data-now]')).toHaveCount(1);
  await expect(card.locator('[data-rx-live]')).toContainText('En cours');
  await expect(page.locator('[data-rx-log] li').first()).toBeVisible();
  await expect(page.locator('[data-rx-log]')).toContainText('« Ouvrir le sas » lancée à la main');
  await expect(page.locator('[data-rx-log]')).toContainText('Allumer « Voyant du sas »');
  await shot(page, testInfo, 'reactions-test');
  await expect(page.locator('[data-rx-log]')).toContainText('Ouvrir « Porte du sas »', { timeout: 8_000 });
  await card.locator('[data-rx-halt]').click();
  await expect(page.locator('[data-rx-reaction="open-hall"]')).not.toHaveAttribute('data-running', '');
  // The memories show their value.
  await expect(page.locator('[data-rx-memory="presses"]')).toContainText('0');
  // Back to the atelier: the card is editable again.
  await page.locator('[data-edit-mode]').click();
  await expect(page.locator('.studio-shell')).toHaveAttribute('data-automate', 'edit');
  await expect(card.locator('[data-key="label"]')).toBeEnabled();
});

test('réactions : une salle vide s’ouvre sur des exemples ; une salle câblée sur le graphe ; 1024 × 600 lisible', async ({ page }, testInfo) => {
  await openReactions(page, 'suites', { width: 1024, height: 600 });
  // Wires only: the advanced wiring is where its content is.
  await expect(page.locator('[data-auto-dock]')).toHaveAttribute('data-view', 'wiring');
  await page.locator('[data-auto-view="reactions"]').click();
  await expect(page.locator('.rx-examples button')).toHaveText(['Un bouton ouvre une porte', 'Un interrupteur va-et-vient', 'Une porte ouverte 5 secondes']);
  await selectEntity(page, 'free-switch');
  await page.locator('[data-rx-example="toggle"]').click();
  await expect(page.locator('[data-rx-sentence]')).toHaveText('Quand on actionne « Interrupteur libre » : Basculer « Voyant libre ».');
  // Nothing is cut at 1024 × 600: the card scrolls in its pane, the page does not.
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  const box = (await page.locator('[data-rx-card]').boundingBox())!;
  expect(box.width).toBeGreaterThan(380);
  await shot(page, testInfo, 'reactions-1024');
});
