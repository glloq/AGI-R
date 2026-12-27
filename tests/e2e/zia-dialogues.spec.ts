// Lot DG-2 (docs/98, greg 2026-12-17) : l'onglet ZIA montre les dialogues des IA en nœuds ;
// Orchestrer les lance. Un dialogue par onglet, ses nœuds reliés en glissant une sortie.
import { expect, test } from '@playwright/test';
import { openTestRoom } from './helpers';

test.use({ viewport: { width: 1680, height: 960 } });

test('onglet ZIA, Dialogues : créer un dialogue, ajouter une question, relier, régler, annuler', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  const { readFileSync } = await import('node:fs');
  const fixture = JSON.parse(readFileSync('tests/e2e/fixtures/veilleuse.json', 'utf8'));
  await openTestRoom(page, { ...fixture, title: 'Dialogues' }, { atelier: 'terminaux' });
  await page.locator('[data-term-tab="ia-dialogues"]').click();
  await expect(page.locator('[data-dlg-add]')).toBeVisible({ timeout: 20_000 });
  // ZIA-FIN: nothing open, the right column sums up the level's dialogues instead of staying empty.
  await expect(page.locator('[data-dlg-level] h3')).toHaveText(/^Dialogues du niveau/);
  await page.locator('[data-cast-who="gris"]').click();
  await page.locator('[data-dlg-add]').click();
  const graph = page.locator('[data-dlg-graph]');
  await expect(graph.locator('[data-dlg-node]')).toHaveCount(3);
  await expect(page.locator('[data-dlg-tab]')).toHaveCount(1);
  // Choose the message, then add a question after it: it takes the place before the end.
  await graph.locator('[data-dlg-node="message"]').click();
  await expect(page.locator('[data-dlg-inspector="message"]')).toBeVisible();
  await page.locator('[data-dlg-palette-add="choice"]').click();
  await expect(graph.locator('[data-dlg-node]')).toHaveCount(4);
  await expect(graph.locator('[data-dlg-edge="message:next"]')).toHaveCount(1);
  await expect(page.locator('[data-dlg-inspector="question"]')).toBeVisible();
  await expect(graph.locator('[data-dlg-edge="question:choice.0"]')).toHaveCount(1);
  // Drag the free output « Non » onto the end node.
  const port = graph.locator('[data-dlg-out="question:choice.1"]');
  const end = graph.locator('[data-dlg-node="fin"] rect').first();
  const from = (await port.boundingBox())!;
  const to = (await end.boundingBox())!;
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(to.x + 30, to.y + 20, { steps: 6 });
  await page.mouse.up();
  await expect(graph.locator('[data-dlg-edge="question:choice.1"]')).toHaveCount(1);
  // The answer « Oui » sends a message to the logic.
  await page.locator('[data-dlg-inspector="question"] [data-term-key="dlg-send-choice.0"]').fill('dit-oui');
  await page.locator('[data-dlg-inspector="question"] [data-term-key="dlg-send-choice.0"]').press('Tab');
  await expect(page.locator('[data-dlg-out="question:choice.0"]')).toHaveCount(1);
  await expect(page.locator('[data-dlg-node="question"] .dlg-out-label').first()).toContainText('✉');
  // Nothing chosen: the dialogue's settings say what it sends.
  await page.keyboard.press('Escape');
  const box = (await graph.boundingBox())!;
  // The bottom left: the zoom (ZUX-1) sits bottom right.
  await page.mouse.click(box.x + 20, box.y + box.height - 20);
  await expect(page.locator('[data-dlg-dialogue]')).toContainText('dit-oui');
  await page.screenshot({ path: test.info().outputPath('zia-dialogues.png') });
  // One undo step takes the message back.
  await page.keyboard.press('Control+z');
  await expect(page.locator('[data-dlg-dialogue]')).not.toContainText('dit-oui');
});

test('DG-3 : rien de choisi, l’inspecteur joue la conversation (réponse, attente passée, mots écrits)', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  const { readFileSync } = await import('node:fs');
  const fixture = JSON.parse(readFileSync('tests/e2e/fixtures/veilleuse.json', 'utf8'));
  const dialogues = [{ id: 'essai', label: 'Essai', who: 'roux', nodes: [
    { kind: 'start', id: 'depart', next: 'q' },
    { kind: 'choice', id: 'q', text: 'Une caisse ?', choices: [{ label: 'Oui', next: 'w', send: 'oui-caisse' }, { label: 'Non' }] },
    { kind: 'wait', id: 'w', seconds: 30, look: 'thinking', next: 't' },
    { kind: 'typed', id: 't', text: 'Où ?', outs: [{ label: 'rouge', words: ['rouge'], next: 'merci' }], other: {} },
    { kind: 'say', id: 'merci', channel: 'phone', text: 'J’y cours.' },
  ] }];
  await openTestRoom(page, { ...fixture, title: 'Essai', dialogues }, { atelier: 'terminaux' });
  await page.locator('[data-term-tab="ia-dialogues"]').click();
  const test_ = page.locator('[data-dlg-test="essai"]');
  await expect(test_.locator('[data-dlg-test-log]')).toContainText('Une caisse ?', { timeout: 20_000 });
  await test_.locator('[data-dlg-test-choice="0"]').click();
  await expect(test_.locator('[data-dlg-test-log]')).toContainText('oui-caisse');
  await test_.locator('[data-dlg-test-skip]').click();
  await expect(test_.locator('[data-dlg-test-log]')).toContainText('Où ?');
  await test_.locator('[data-dlg-test-type]').fill('la salle Rouge');
  await test_.locator('[data-dlg-test-type]').press('Enter');
  await expect(test_.locator('[data-dlg-test-log]')).toContainText('J’y cours.');
  await expect(test_.locator('[data-dlg-test-log]')).toContainText('Fin du dialogue.');
  await page.screenshot({ path: test.info().outputPath('zia-dialogue-essai.png') });
});

test('DG-4a : un nœud Condition se règle dans l’inspecteur et l’essai suit « oui » ou « non »', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  const { readFileSync } = await import('node:fs');
  const fixture = JSON.parse(readFileSync('tests/e2e/fixtures/veilleuse.json', 'utf8'));
  const dialogues = [{ id: 'si', label: 'Si', nodes: [
    { kind: 'start', id: 'depart', next: 'test' },
    { kind: 'if', id: 'test', if: { mode: 'all', terms: [{ ziaAffection: 'at-least', value: 50 }] }, then: { next: 'oui' }, else: { next: 'non' } },
    { kind: 'say', id: 'oui', text: 'Je t’aime bien.' },
    { kind: 'say', id: 'non', text: 'Bof.' },
  ] }];
  await openTestRoom(page, { ...fixture, title: 'Si', dialogues }, { atelier: 'terminaux' });
  await page.locator('[data-term-tab="ia-dialogues"]').click();
  const essai = page.locator('[data-dlg-test="si"]');
  await expect(essai.locator('[data-dlg-test-log]')).toContainText('Je t’aime bien.', { timeout: 20_000 });
  await essai.locator('[data-dlg-test-truth]').uncheck();
  await essai.locator('[data-dlg-test-restart]').click();
  await expect(essai.locator('[data-dlg-test-log]')).toContainText('Bof.');
  // The node's condition: ZIA's mood instead of her affection.
  await page.locator('[data-dlg-node="test"]').click();
  const box = page.locator('[data-dlg-inspector="test"] [data-dlg-condition]');
  await box.locator('[data-term-key="dlg-if-0-subject"]').selectOption('mood');
  await expect(page.locator('[data-dlg-inspector="test"] [data-dlg-condition]')).toContainText('Si');
  await expect(page.locator('[data-dlg-inspector="test"] [data-term-key="dlg-if-0-mood"]')).toBeVisible();
});

test('DG-4 : un échange devient un dialogue en un clic ; l’onglet ZIA ne règle plus le « Quand »', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  const { readFileSync } = await import('node:fs');
  const fixture = JSON.parse(readFileSync('tests/e2e/fixtures/veilleuse.json', 'utf8'));
  const reactions = [
    { id: 'salut', label: 'Salut', group: 'ZIA', when: [{ on: 'level-starts' }], do: [
      { do: 'zia', text: 'Salut !', mood: 'happy' }, { do: 'wait', seconds: 2 },
      { do: 'zia', text: 'Ça va ?', choices: [{ label: 'Oui', send: 'salut-oui' }, { label: 'Non', send: 'salut-non' }] }] },
    { id: 'salut-oui', label: 'Salut : oui', group: 'ZIA', when: [{ on: 'message', message: 'salut-oui' }], do: [{ do: 'zia', text: 'Tant mieux.' }] },
  ];
  await openTestRoom(page, { ...fixture, title: 'Conversion', reactions }, { atelier: 'terminaux' });
  const dock = page.locator('[data-term-dock]');
  await dock.locator('[data-term-tab="exchanges"]').click();
  await dock.locator('[data-zia-exchange="salut"]').click();
  await expect(dock.locator('[data-zia-when-read]')).toContainText('Orchestrer');
  await dock.locator('[data-zia-convert]').click();
  // The dialogue opens in « Dialogues »; « oui » and its follow-up are inside it.
  await expect(dock.locator('[data-term-tab="ia-dialogues"]')).toHaveAttribute('aria-current', 'true');
  await expect(dock.locator('[data-dlg-graph="salut"] [data-dlg-node]')).not.toHaveCount(0);
  const essai = dock.locator('[data-dlg-test="salut"]');
  await expect(essai.locator('[data-dlg-test-log]')).toContainText('Salut !', { timeout: 10_000 });
  await essai.locator('[data-dlg-test-skip]').click();
  await essai.locator('[data-dlg-test-choice="0"]').click();
  await expect(essai.locator('[data-dlg-test-log]')).toContainText('Tant mieux.');
  // « Non » still sends its message to the logic (nothing spoke after it).
  await essai.locator('[data-dlg-test-restart]').click();
  await essai.locator('[data-dlg-test-skip]').click();
  await essai.locator('[data-dlg-test-choice="1"]').click();
  await expect(essai.locator('[data-dlg-test-log]')).toContainText('salut-non');
});

test('greg 2026-12-18 : distribution condensée à gauche, barre d’outils au-dessus du graphe', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  const { readFileSync } = await import('node:fs');
  const fixture = JSON.parse(readFileSync('tests/e2e/fixtures/veilleuse.json', 'utf8'));
  await openTestRoom(page, { ...fixture, title: 'Barre' }, { atelier: 'terminaux' });
  await page.locator('[data-term-tab="ia-dialogues"]').click();
  // The cast sits in the left column, on a few lines.
  const bar = page.locator('.term-left [data-cast-bar]');
  await expect(bar).toBeVisible({ timeout: 20_000 });
  expect((await bar.boundingBox())!.height).toBeLessThan(90);
  // The face chosen there is the AI of a new dialogue.
  await bar.locator('[data-cast-who="roux"]').click();
  await expect(page.locator('[data-dlg-list]')).toHaveAttribute('data-dlg-list', 'roux');
  await page.locator('[data-dlg-add]').click();
  const graph = page.locator('[data-dlg-graph]');
  await expect(graph.locator('[data-dlg-node]')).toHaveCount(3);
  // The toolbar: nothing chosen, nothing to remove; a node chosen, a wait after it, then removed.
  const toolbar = page.locator('[data-dlg-toolbar]');
  await expect(toolbar.locator('[data-dlg-tool-remove]')).toBeDisabled();
  await graph.locator('[data-dlg-node="message"]').click();
  await toolbar.locator('[data-dlg-palette-add="wait"]').click();
  await expect(graph.locator('[data-dlg-node]')).toHaveCount(4);
  await expect(graph.locator('[data-dlg-edge="message:next"]')).toHaveCount(1);
  await toolbar.locator('[data-dlg-tool-remove]').click();
  await expect(graph.locator('[data-dlg-node]')).toHaveCount(3);
  // ZIA-NOEUDS-3 (docs/108 § 4): the band says the kind of message, the head who speaks; « Relier à… »
  // joins a node already there, which then counts its arrows.
  await expect(graph.locator('[data-dlg-node="message"]')).toHaveAttribute('data-dlg-family', 'text');
  await expect(graph.locator('[data-dlg-node="message"]')).toHaveAttribute('data-dlg-who', 'roux');
  await graph.locator('[data-dlg-node="message"]').click();
  await toolbar.locator('[data-dlg-palette-add="choice"]').click();
  await toolbar.locator('[data-dlg-link-to]').selectOption('fin');
  await expect(graph.locator('[data-dlg-edge="question:choice.0"]')).toHaveCount(1);
  await toolbar.locator('[data-dlg-link-to]').selectOption('fin');
  await expect(graph.locator('[data-dlg-edge="question:choice.1"]')).toHaveCount(1);
  await expect(graph.locator('[data-dlg-node="fin"] .dlg-joined')).toHaveText(/^⇢2/);
  await toolbar.locator('[data-dlg-fit]').click();
  await expect(graph.locator('[data-dlg-node]')).toHaveCount(4);
  // The graph takes the height left under the toolbar.
  const main = (await page.locator('.term-main').boundingBox())!;
  const box = (await graph.boundingBox())!;
  expect(main.y + main.height - (box.y + box.height)).toBeLessThan(40);
});

test('ZIA-NOEUDS-4 : l’inspecteur montre ce que voit le joueur (canal, visage et couleur de l’IA), l’essai aussi', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  const { readFileSync } = await import('node:fs');
  const fixture = JSON.parse(readFileSync('tests/e2e/fixtures/veilleuse.json', 'utf8'));
  await openTestRoom(page, { ...fixture, title: 'Aperçu' }, { atelier: 'terminaux' });
  await page.locator('[data-term-tab="ia-dialogues"]').click();
  await expect(page.locator('[data-dlg-add]')).toBeVisible({ timeout: 20_000 });
  await page.locator('[data-cast-who="roux"]').click();
  await page.locator('[data-dlg-add]').click();
  const graph = page.locator('[data-dlg-graph]');
  // A message: a notification by default, Roux's face and colour.
  await graph.locator('[data-dlg-node="message"]').click();
  const inspector = page.locator('[data-dlg-inspector="message"]');
  await expect(inspector.locator('[data-dlg-preview="notify"]')).toHaveAttribute('data-who', 'roux');
  await expect(inspector.locator('[data-dlg-preview] .dlg-pv-name')).toHaveText('Roux');
  // Through a speaker: a bubble by it, no answer.
  await inspector.locator('[data-term-key="dlg-channel"]').selectOption('speaker');
  await expect(page.locator('[data-dlg-inspector="message"] [data-dlg-preview="speaker"] .dlg-pv-bubble')).toBeVisible();
  // A question: always on the phone, its answers under her words.
  await page.locator('[data-dlg-palette-add="choice"]').click();
  const question = page.locator('[data-dlg-inspector="question"] [data-dlg-preview="phone"]');
  await expect(question.locator('.dlg-pv-choice')).toHaveCount(2);
  await page.screenshot({ path: test.info().outputPath('apercu-joueur.png') });
  // Nothing chosen: the test shows the last message as the player sees it.
  await page.keyboard.press('Escape');
  await graph.click({ position: { x: 5, y: 5 } });
  await expect(page.locator('[data-dlg-test-screen] [data-dlg-preview]').first()).toBeVisible();
});

test('ZIA-NOEUDS-7 : une conversation toute faite en un clic (oui / non qui rejoint la même fin)', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  const { readFileSync } = await import('node:fs');
  const fixture = JSON.parse(readFileSync('tests/e2e/fixtures/veilleuse.json', 'utf8'));
  await openTestRoom(page, { ...fixture, title: 'Modèles' }, { atelier: 'terminaux' });
  await page.locator('[data-term-tab="ia-dialogues"]').click();
  await expect(page.locator('[data-dlg-add]')).toBeVisible({ timeout: 20_000 });
  // ZUX-2: the models are cards of the « Modèles » section, for the AI chosen above.
  await page.locator('[data-cast-who="bleu"]').click();
  await page.locator('[data-dlg-open-models]').click();
  await page.locator('[data-dlg-model-make="oui-non"]').click();
  const graph = page.locator('[data-dlg-graph]');
  await expect(graph.locator('[data-dlg-node]')).toHaveCount(5);
  await expect(graph.locator('[data-dlg-node="question"]')).toHaveAttribute('data-dlg-family', 'question');
  await expect(graph.locator('[data-dlg-node="merci"]')).toHaveAttribute('data-dlg-who', 'bleu');
  await expect(graph.locator('[data-dlg-node="fin"] .dlg-joined')).toHaveText(/^⇢2/);
  await expect(page.locator('[data-dlg-tab]')).toContainText('Question oui / non');
});

test('REPLIQUES-3 : un modèle avec relance : réglée, essayée, dans la voix de l’IA', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  const { readFileSync } = await import('node:fs');
  const fixture = JSON.parse(readFileSync('tests/e2e/fixtures/veilleuse.json', 'utf8'));
  await openTestRoom(page, { ...fixture, title: 'Relance' }, { atelier: 'terminaux' });
  await page.locator('[data-term-tab="ia-dialogues"]').click();
  await expect(page.locator('[data-dlg-add]')).toBeVisible({ timeout: 20_000 });
  await page.locator('[data-cast-who="roux"]').click();
  await page.locator('[data-dlg-open-models]').click();
  await expect(page.locator('[data-dlg-models] h4')).toHaveCount(4);
  await page.screenshot({ path: test.info().outputPath('modeles.png') });
  await page.locator('[data-dlg-model-make="quiz"]').click();
  const graph = page.locator('[data-dlg-graph]');
  await expect(graph.locator('[data-dlg-node="question"]')).toContainText('relance après 25 s, 2 fois');
  // Nothing chosen: the conversation is tried. Left without an answer, she writes again, and the question still waits.
  await page.locator('[data-dlg-test-nudge]').click();
  await expect(page.locator('[data-dlg-test-log] li')).toHaveCount(2);
  await expect(page.locator('[data-dlg-test-log] li').last()).toContainText('Notification');
  await page.locator('[data-dlg-test-choice="0"]').click();
  await expect(page.locator('[data-dlg-test-log]')).toContainText('bonne-reponse');
  // Her own words for the nudge, then none.
  await graph.locator('[data-dlg-node="question"]').click();
  const inspector = page.locator('[data-dlg-inspector="question"]');
  const words = inspector.getByLabel('Texte de la relance');
  await words.fill('Alors, cette porte ?');
  await words.press('Tab');
  await expect(inspector.getByLabel('Texte de la relance')).toHaveValue('Alors, cette porte ?');
  await page.screenshot({ path: test.info().outputPath('relance.png') });
  await inspector.locator('[data-dlg-nudge]').uncheck();
  await expect(graph.locator('[data-dlg-node="question"]')).not.toContainText('relance');
});
