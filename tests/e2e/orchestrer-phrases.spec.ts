// ORCH-CLAIR (docs/174, greg 2026-12-24) : « Orchestrer » s'ouvre sur des phrases par pièce ; la
// réaction cliquée se règle dessous, au centre ; déclencheur et action se choisissent en deux temps.
import { expect, test, type Page } from '@playwright/test';
import { fixtureRoom, openTestRoom, selectEntity, untilPlayable } from './helpers';

async function openComplexe(page: Page) {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('./?page=studio&scene=complexe&edit=1&atelier=automatiser');
  // ORCH-GLOBAL (docs/239) : l'arrivée est en cartes, les phrases à un clic.
  await expect(page.locator('[data-story]').first()).toBeVisible({ timeout: 30_000 });
  await page.locator('[data-phrase-filter="all"]').click();
  await expect(page.locator('[data-phrase]').first()).toBeVisible({ timeout: 30_000 });
}

test('Orchestrer · arrivée en phrases, réglage au centre, rien dans l’inspecteur', async ({ page }) => {
  test.setTimeout(90_000);
  await openComplexe(page);
  await expect(page.locator('[data-logic-graph]')).toBeHidden();
  await expect(page.locator('[data-logic-index]')).toBeHidden();
  // Une phrase dit son déclencheur et ses actions.
  const row = page.locator('[data-phrase="reaction:bouton-rouge"]');
  await expect(row).toContainText('Quand on actionne');
  await expect(row).toContainText('La salle rouge');
  // Rien de caché : chaque réaction et chaque lien d'état a sa phrase, une seule fois.
  const total = Number((await page.locator('[data-phrase-filter="all"]').textContent())!.replace(/\D/g, ''));
  await expect(page.locator('[data-phrase]')).toHaveCount(total);
  await expect(page.locator('[data-phrase-section="part:builtin"]')).toBeVisible();
  // Un clic : la fiche sous la phrase, pas à droite ; un second la referme.
  await row.click();
  const slot = page.locator('[data-phrases] .auto-reaction-slot');
  await expect(slot.locator('[data-block="when"]')).toBeVisible();
  await expect(page.locator('.studio-right [data-rx-card]')).toHaveCount(0);
  await expect(row).toHaveAttribute('aria-expanded', 'true');
  // La phrase suit ce qu'on écrit, et le champ garde le clavier.
  const text = slot.locator('[data-key="do.0.text"]');
  await text.fill('Entrez.');
  await text.press('Enter');
  await expect(row).toContainText('Entrez.');
  await expect(text).toBeFocused();
  await row.click();
  await expect(slot).toBeHidden();
  // La recherche, les vérifications, une pièce seule.
  await page.locator('[data-phrase-search]').fill('salle rouge previent bleu');
  await expect(page.locator('[data-phrase]')).toHaveCount(1);
  await page.locator('[data-phrase-search]').fill('');
  await page.locator('[data-phrase-filter="check"]').click();
  await expect(page.locator('[data-phrase], [data-phrase-check]').first()).toContainText('⚠');
  await page.locator('[data-summary-piece="rouge"]').click();
  await expect(page.locator('[data-mode-title]')).toHaveText('Salle rouge');
  await expect(page.locator('[data-phrase-filter="check"]')).not.toHaveAttribute('aria-pressed', 'true');
  // Le schéma à un clic, gardé à la visite suivante.
  await page.locator('[data-logic-mode="schema"]').click();
  await expect(page.locator('[data-sheet-canvas]')).toBeVisible();
  await expect(page.locator('[data-phrases]')).toBeHidden();
  await page.reload();
  await expect(page.locator('[data-logic-graph] [data-graph-node]').first()).toBeVisible({ timeout: 30_000 });
});

test('Orchestrer · « + Quand… faire… » : déclencheur puis action, chacun en deux temps', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openTestRoom(page, fixtureRoom('salles/reactions'), { atelier: 'automatiser', start: 'sandbox' });
  await expect(page.locator('[data-phrase]').first()).toBeVisible({ timeout: 20_000 });
  const before = await page.locator('[data-phrase]').count();
  await page.locator('[data-mode-new]').click();
  // 1. Le déclencheur : l'objet, puis ce qui lui arrive.
  const when = page.locator('[data-rx-picker="when"]');
  await expect(when.locator('[data-rx-pick-search]')).toBeFocused();
  await when.locator('[data-rx-pick="e:free-switch"]').click();
  await when.locator('[data-rx-option]').first().click();
  // 2. L'action s'ouvre toute seule ; la recherche porte sur l'objet et son verbe à la fois.
  const act = page.locator('[data-rx-picker="do"]');
  await act.locator('[data-rx-pick-search]').fill('allumer voyant libre');
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-rx-picker]')).toHaveCount(0);
  const row = page.locator('[data-phrase][aria-expanded="true"]');
  await expect(row).toContainText('Quand on actionne Interrupteur libre');
  await expect(row).toContainText('Allumer Voyant libre');
  await expect(page.locator('[data-phrase]')).toHaveCount(before + 1);
  // Le nom d'une ligne rouvre le même choix ; l'objet peut être montré dans la vue ou l'arborescence.
  await page.locator('.auto-reaction-slot [data-key="do.0.subject"]').click();
  await act.locator('[data-rx-pick-point]').click();
  await selectEntity(page, 'free-door');
  await expect(act.locator('.rx-picker-chosen')).toContainText('Porte libre');
  await act.locator('[data-rx-option]').first().click();
  await expect(row).toContainText('Ouvrir Porte libre');
});

// ORCH-ÉCLAIR (docs/174, greg 2026-12-28) : la phrase survolée éclaire ses objets dans la vue 3D.
test('Orchestrer · survoler une phrase éclaire ses objets et la vue revient ensuite', async ({ page }) => {
  test.setTimeout(90_000);
  await openComplexe(page);
  await untilPlayable(page);
  const canvas = page.locator('.auto-preview canvas[data-robot-model]');
  const camera = () => canvas.evaluate(node => [node.dataset.orbitYaw, node.dataset.orbitPitch].join());
  const before = await camera();
  const light = page.locator('[data-phrase-light]');
  await expect(light).toHaveCount(0);
  await page.locator('[data-phrase="reaction:bouton-rouge"]').hover();
  await expect(light).toHaveAttribute('data-lit', 'reaction:bouton-rouge');
  const start = light.locator('[data-role="when"][data-light-object]');
  await expect(start).toHaveCount(1);
  // Dessiné, et amené dans l'image quand il n'y était pas ou qu'il était trop petit.
  const inView = () => expect.poll(async () => {
    const view = (await canvas.boundingBox())!;
    const box = await start.locator('path').first().boundingBox();
    return !!box && box.width > 4 && box.x + box.width > view.x && box.x < view.x + view.width && box.y + box.height > view.y && box.y < view.y + view.height;
  }, { timeout: 20_000 }).toBe(true);
  await inView();
  await expect(light.locator('span[data-role="when"]')).toBeVisible();
  // La souris partie, plus rien n'est éclairé et la vue est comme avant.
  await page.locator('[data-mode-title]').hover();
  await expect(light).toHaveCount(0);
  await expect.poll(camera).toBe(before);
  // Rien n'est choisi ni modifié par un survol.
  await expect(canvas).toHaveAttribute('data-edit-selection', '');
  // Une autre pièce isolée par la sélection : les objets de la phrase se montrent quand même.
  await selectEntity(page, 'sombre-cartons');
  await expect(page.locator('.auto-scope')).toContainText('Voir tout');
  await page.locator('[data-phrase="reaction:bouton-rouge"]').hover();
  await inView();
  await expect(canvas).toHaveAttribute('data-edit-selection', 'sombre-cartons');
});

// ORCH-ÉCLAIR, suite : la même lumière depuis les nœuds du « Schéma », tout le niveau puis une feuille.
test('Orchestrer · survoler un nœud du Schéma éclaire ses objets', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 120_000);
  await openComplexe(page);
  await untilPlayable(page);
  await page.locator('[data-logic-mode="schema"]').click();
  const light = page.locator('[data-phrase-light]');
  const away = async () => { await page.locator('[data-mode-title]').hover(); await expect(light).toHaveCount(0); };
  await away();
  // Une réaction de « Tout le niveau » : ses objets, dans leurs rôles.
  await page.locator('[data-graph-node="reaction:bouton-rouge"]').hover();
  await expect(light).toHaveAttribute('data-lit', 'reaction:bouton-rouge');
  await expect(light.locator('[data-role="when"][data-light-object]')).toHaveCount(1);
  const start = (await light.locator('[data-role="when"][data-light-object]').getAttribute('data-light-object'))!;
  await away();
  // Un objet : lui seul.
  const object = page.locator(`[data-graph-node="object:${start}"]`);
  await object.hover();
  await expect(light).toHaveAttribute('data-lit', `node:object:${start}`);
  await expect(light.locator('[data-light-object]')).toHaveCount(1);
  await away();
  // La feuille d'une ligne de production : les objets de l'étape.
  // (L'usine : la perceuse de Complexe est validée, docs/178.)
  await page.goto('./?page=studio&scene=usine&edit=1&atelier=automatiser');
  // « Orchestrer » se souvient du « Schéma ».
  await expect(page.locator('[data-logic-mode="schema"]')).toBeVisible({ timeout: 30_000 });
  await untilPlayable(page);
  await page.locator('[data-sheet-tab^="line:"]').first().click();
  const step = page.locator('.sheet-node[data-entity="broyage"]').first();
  await step.hover();
  await expect(light).toHaveAttribute('data-lit', /^node:line:/);
  await expect(light.locator(`[data-light-object="${await step.getAttribute('data-entity')}"]`)).toHaveCount(1);
  await away();
});

// ORCH-GLOBAL (docs/239, greg 2026-12-29) : l'arrivée en cartes, une par groupe de phrases.
test('Orchestrer · une carte par groupe, ses phrases à un clic, le Sommaire suit', async ({ page }) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('./?page=studio&scene=complexe&edit=1&atelier=automatiser');
  const doors = page.locator('[data-story="accueil/group:Portes"]');
  await expect(doors).toBeVisible({ timeout: 30_000 });
  // Une phrase déjà dans une carte ne s'affiche pas en plus ; une phrase seule dans sa pièce n'a pas de carte.
  await expect(page.locator('[data-phrase="reaction:bouton-rouge"]')).toHaveCount(0);
  const alone = page.locator('[data-phrase-section^="piece:"]').filter({ hasText: 'Grand hall' });
  await expect(alone.locator('[data-phrase]')).toHaveCount(1);
  await expect(alone.locator('[data-story]')).toHaveCount(0);
  await expect(page.locator('[data-phrase-section="part:memory"]')).toBeVisible();
  // Survolée, elle éclaire les objets de toutes ses phrases.
  await untilPlayable(page);
  await doors.hover();
  await expect(page.locator('[data-phrase-light]')).toHaveAttribute('data-lit', 'story:accueil/group:Portes');
  await page.locator('[data-mode-title]').hover();
  await expect(page.locator('[data-phrase-light]')).toHaveCount(0);
  // La carte ouverte : ses phrases seules, et son groupe dans le Sommaire.
  await doors.click();
  const row = page.locator('[data-phrase="reaction:bouton-rouge"]');
  await expect(row).toBeVisible();
  // Le nom du groupe est dans le titre, pas répété sur chaque phrase.
  await expect(row.locator('.phrase-name')).not.toContainText('Portes ·');
  const story = page.locator('[data-summary-story="group:Portes"]');
  await expect(story).toHaveAttribute('aria-current', 'true');
  await expect(page.locator('[data-phrase]')).toHaveCount(Number(await story.locator('small').textContent()));
  // Réglée au centre, sous la phrase ; un autre groupe referme la fiche.
  await row.click();
  await expect(page.locator('[data-phrases] .auto-reaction-slot [data-block="when"]')).toBeVisible();
  await page.locator('[data-summary-story]:not([aria-current="true"])').first().click();
  await expect(page.locator('.auto-reaction-slot [data-block="when"]')).toBeHidden();
  await expect(row).toHaveCount(0);
  await page.locator('[data-story-back]').click();
  await expect(doors).toBeVisible();
  // Chercher traverse les groupes ; effacer ramène les cartes.
  await page.locator('[data-phrase-search]').fill('salle rouge previent bleu');
  await expect(page.locator('[data-phrase]')).toHaveCount(1);
  await page.locator('[data-phrase-search]').fill('');
  await expect(doors).toBeVisible();
});
