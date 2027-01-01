import { expect, test } from '@playwright/test';
import { fixtureRoom, openTestRoom } from './helpers';
import { hooks } from './ui';

/** The belts of Complexe's ground floor, sources since SONS-CACHES (they rub while they run). */
const BELTS = ['Volée 1 · Cage en lacets cage', 'Volée 2 · Cage en lacets cage', 'Volée 3 · Cage en lacets cage'];
// The belt that turns, in the tall hall (docs/223): its first piece sounds for all.
const TURN = ['Tapis 1 · toute la ligne', 'Tapis 1 · tronçon 2', 'Tapis 1 · virage 1'];

test('Sons : le plan sélectionne une source et la préécoute se ferme avec l’atelier', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.addInitScript(() => {
    const close = AudioContext.prototype.close;
    AudioContext.prototype.close = function () {
      document.documentElement.dataset.soundContextClosed = 'true';
      return close.call(this);
    };
  });
  await openTestRoom(page, fixtureRoom('salles/noir'), { atelier: 'sons' });
  const dock = page.locator(hooks.sons.dock);
  await expect(dock).toBeVisible({ timeout: 25_000 });
  expect((await page.locator('.studio-top').boundingBox())!.height).toBeLessThan(60);
  // The sources hold the Lab's left panel, the inspector its right one (lot SO-U1).
  const left = page.locator('[data-panel="left"] .sound-left');
  const right = page.locator('[data-panel="right"] .sound-right');
  await expect(left).toBeVisible();
  await expect(right).toBeVisible();
  await expect(page.locator('[data-left-catalog], [data-left-tools]').filter({ visible: true })).toHaveCount(0);
  const pin = dock.locator('.sound-pins button').first();
  const source = await pin.getAttribute('aria-label');
  await pin.click();
  await expect(dock.locator('.sound-pins button[aria-pressed="true"]')).toHaveAttribute('aria-label', source!);
  await expect(left.locator('.sound-source-list button[aria-pressed="true"]')).toHaveText(source!);
  await expect(right.locator('.sound-selection')).toHaveText(source!);

  // The library holds every sound ready to use, whatever the family shown on the plan.
  await left.locator(hooks.sons.tab.bibliotheque).click();
  await left.locator('[data-library-listen="thud"]').click();
  await expect(right.getByRole('status').filter({ hasText: 'Préécoute · Choc' })).toBeVisible();
  await page.locator(hooks.atelier.construire).click();
  await expect(dock).toBeHidden();
  // The Lab's panels are the catalogue and the inspector of « Construire » again.
  await expect(left).toBeHidden();
  await expect(right).toBeHidden();
  await expect(page.locator('[data-left-catalog], [data-left-tools]').filter({ visible: true })).toHaveCount(1);
  await expect(page.locator('html')).toHaveAttribute('data-sound-context-closed', 'true');
});

test('Sons : l’éditeur règle la décroissance, le passe-bande, six couches et la variation (SO-V5)', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('./studio/?page=studio&scene=vide&atelier=sons');
  const dock = page.locator(hooks.sons.dock);
  await expect(dock).toBeVisible({ timeout: 25_000 });
  const library = page.locator('[data-panel="left"] .sound-left');
  await library.locator(hooks.sons.tab.bibliotheque).click();
  await library.locator('[data-library-edit="door-open"]').click();
  const editor = page.getByRole('dialog', { name: 'Édition du son' });
  await editor.getByText('Réglages avancés', { exact: true }).click();
  await editor.getByLabel('Variation de hauteur à chaque lecture (± demi-tons)').fill('2');
  await editor.getByLabel('Décroissance').first().selectOption('hold');
  const addNoise = editor.getByRole('button', { name: 'Ajouter du bruit' });
  while (await addNoise.isEnabled()) await addNoise.click();
  await expect(editor.locator('.sound-synth-layers > details')).toHaveCount(6);
  const last = editor.locator('.sound-synth-layers > details').last();
  await last.getByLabel('Filtre').selectOption('bandpass');
  await expect(last.getByLabel('Centre (Hz)')).toBeVisible();
  await last.getByLabel('Résonance (Q)').fill('6');
  await last.getByLabel('Gain (dB, −60 = muet)').fill('-12');
  await editor.getByRole('button', { name: 'Enregistrer pour ce niveau' }).click();
  await expect(editor).toBeHidden();

  await library.locator('[data-library-edit="door-open"]').click();
  await editor.getByText('Réglages avancés', { exact: true }).click();
  await expect(editor.getByLabel('Variation de hauteur à chaque lecture (± demi-tons)')).toHaveValue('2');
  await expect(editor.getByLabel('Décroissance').first()).toHaveValue('hold');
  const saved = editor.locator('.sound-synth-layers > details').last();
  await saved.evaluate(details => { (details as HTMLDetailsElement).open = true; });
  await expect(saved.getByLabel('Filtre')).toHaveValue('bandpass');
  await expect(saved.getByLabel('Résonance (Q)')).toHaveValue('6');
  await expect(saved.getByLabel('Gain (dB, −60 = muet)')).toHaveValue('-12');
});

test('Sons : panneaux du Lab réglables et fermables, étage et zoom dans le coin du plan (SO-U1)', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  // Complexe has two storeys: the chips « RDC » and « +1 ».
  await page.goto('./studio/?page=studio&scene=complexe&atelier=sons');
  const dock = page.locator(hooks.sons.dock);
  await expect(dock).toBeVisible({ timeout: 25_000 });
  const map = dock.locator('.sound-map');
  await expect(dock.locator('.sound-pins button').first()).toBeVisible();
  // No title row: one row of families and tools, then the plan down to the bottom of the window.
  await expect(dock.getByRole('heading')).toHaveCount(0);
  const plan = (await map.boundingBox())!;
  expect(plan.y).toBeLessThan(150);
  expect(plan.height).toBeGreaterThan(590);

  // Storey and zoom lie over the bottom right corner of the plan.
  const corner = (await map.locator('.sound-map-corner').boundingBox())!;
  expect(plan.x + plan.width - (corner.x + corner.width)).toBeLessThan(16);
  expect(plan.y + plan.height - (corner.y + corner.height)).toBeLessThan(16);
  const storeys = map.getByRole('group', { name: 'Étage affiché' });
  await expect(storeys.getByRole('button')).toHaveText(['RDC', '+1']);
  await expect(storeys.getByRole('button', { name: 'Rez-de-chaussée' })).toHaveAttribute('aria-pressed', 'true');
  const ground = await dock.locator('.sound-pins button').evaluateAll(pins => pins.map(pin => pin.getAttribute('aria-label')));
  await storeys.getByRole('button').nth(1).click();
  await expect(storeys.getByRole('button').nth(1)).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(() => dock.locator('.sound-pins button').evaluateAll(pins => pins.map(pin => pin.getAttribute('aria-label')))).not.toEqual(ground);
  // A source of the ground floor chosen in the list brings its storey back.
  const leftPane = page.locator('[data-panel="left"] .sound-left');
  await leftPane.getByRole('button', { name: ground[0]!, exact: true }).click();
  await expect(storeys.getByRole('button', { name: 'Rez-de-chaussée' })).toHaveAttribute('aria-pressed', 'true');
  // The zoom keeps the selected source in place and spreads the others; « Cadrer » shows it all again.
  const pin = dock.locator('.sound-pins button[aria-pressed="true"]');
  const other = dock.locator('.sound-pins button[aria-pressed="false"]').first();
  const still = (await pin.boundingBox())!;
  const framed = (await other.boundingBox())!;
  await map.getByRole('button', { name: 'Agrandir le plan' }).click();
  await map.getByRole('button', { name: 'Agrandir le plan' }).click();
  const away = async () => { const box = (await other.boundingBox())!; return Math.hypot(box.x - framed.x, box.y - framed.y); };
  await expect.poll(away).toBeGreaterThan(4);
  expect(Math.abs((await pin.boundingBox())!.x - still.x)).toBeLessThan(2);
  await map.getByRole('button', { name: 'Cadrer le plan' }).click();
  await expect.poll(away).toBeLessThan(1);

  // The Lab's own edge buttons close and open the two panels; the plan takes the room.
  const edge = page.getByRole('button', { name: 'Sources et bibliothèque', exact: true });
  await edge.click();
  await expect(leftPane).toBeHidden();
  await expect.poll(async () => (await map.boundingBox())!.width).toBeGreaterThan(plan.width + 200);
  await page.getByRole('button', { name: 'Réglages de la source', exact: true }).click();
  await expect(page.locator('[data-panel="right"] .sound-right')).toBeHidden();
  await expect.poll(async () => (await map.boundingBox())!.width).toBeGreaterThan(1250);
  await edge.click();
  await page.getByRole('button', { name: 'Réglages de la source', exact: true }).click();
  await expect(leftPane).toBeVisible();
  // The Lab's splitter sets the width of the left panel (arrows: 20 px a step).
  const width = (await page.locator('[data-panel="left"]').boundingBox())!.width;
  await page.locator('[data-splitter="left"]').focus();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await expect.poll(async () => (await page.locator('[data-panel="left"]').boundingBox())!.width).toBeCloseTo(width + 40, 0);
});

test('Sons : sources en arbre par étage et par pièce, nœud « Robot », onglet « Ajouter » (SO-U2)', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('./studio/?page=studio&scene=complexe&atelier=sons');
  const dock = page.locator(hooks.sons.dock);
  await expect(dock).toBeVisible({ timeout: 25_000 });
  await expect(dock.locator('.sound-pins button').first()).toBeVisible();
  const left = page.locator('[data-panel="left"] .sound-left');
  const right = page.locator('[data-panel="right"] .sound-right');
  const tree = left.locator('.sound-source-list');
  // Storey, room, source: the rooms of the floor plan, each with its count.
  await expect(tree.getByRole('heading')).toHaveText(['Rez-de-chaussée', 'Étage de ZIA']);
  const hall = tree.locator('details').filter({ has: page.locator('summary', { hasText: 'Accueil' }) });
  // ACT : les 5 actionneurs du mur ouest ; SONS-CACHES : les trois volées de la cage, qui frottent en jeu ;
  // COMPLEXE-5 : un haut-parleur de ZIA ; TABLES-1 : trois tables d’énigme ; VERINS-1 : trois boutons ; PORTER-2 : une lampe et son interrupteur ; CLERK-1 : le guichet et son formulaire ; Z-PET-1 : le Z-PET ; TETE-1 : le bouton haut ; MUSIQUE-5 : la musique par couches et son interrupteur : 27 sources (ce qui est validé est parti, docs/178).
  await expect(hall.locator('summary small')).toHaveText('27');
  expect((await hall.getByRole('button').allTextContents()).filter(name => !BELTS.includes(name))).toEqual(['Trappe 1 · conduit sombre', 'Bouton de la salle rouge', 'Bouton de la pièce sombre',
    'Jingle d’accueil', 'Interrupteur de la musique par couches', 'Musique par couches', 'Haut-parleur de ZIA (accueil)',
    'Levier mural à deux mains (MAINS-7)', 'Manivelle murale, trois tours (MAINS-7)', 'Sélecteur rotatif (ACT-2)', 'Lecteur de carte à fente (ACT-1)', 'Pédale au sol (ACT-4)',
    'CLERK, guichet des conduits', 'Formulaire de transit',
    'Vérins : mouvement', 'Vérins : angle', 'Vérins : vitesse', 'Bouton haut, à la tête (TETE-1)', 'Z-PET',
    'Théâtre d’ombres', 'Table à relais', 'Table neuronale',
    'Lampe de la table', 'Interrupteur de la table']);
  expect((await hall.getByRole('button').allTextContents()).filter(name => BELTS.includes(name)).sort()).toEqual([...BELTS].sort());
  await expect(tree.locator('details').filter({ has: page.locator('summary', { hasText: 'Entre deux pièces' }) }).getByRole('button')).toHaveCount(2);
  // A folded room stays folded; a search opens what it finds; choosing a source on the plan opens its room.
  await hall.locator('summary').click();
  await expect(hall.getByRole('button').first()).toBeHidden();
  await left.getByRole('searchbox').fill('bouton de la salle rouge');
  await expect(tree.getByRole('button')).toHaveText(['Bouton de la salle rouge']);
  await expect(tree.getByRole('button').first()).toBeVisible();
  await left.getByRole('searchbox').fill('');
  await expect(hall.getByRole('button').first()).toBeHidden();
  await dock.locator('.sound-pins button[aria-label="Pédale au sol (ACT-4)"]').click();
  await expect(hall.getByRole('button', { name: 'Pédale au sol (ACT-4)' })).toHaveAttribute('aria-pressed', 'true');
  await expect(hall.getByRole('button', { name: 'Pédale au sol (ACT-4)' })).toBeVisible();
  await expect(right.locator('.sound-selection')).toHaveText('Pédale au sol (ACT-4)');

  // « Robot »: its tab on the left, its shock in the inspector, with the whole library (SONS-8).
  await left.getByRole('button', { name: 'Robot · actions, chocs, roulement' }).click();
  const slot = right.locator('[data-sound-slot]');
  await expect(left.locator(hooks.sons.tab.robot)).toHaveAttribute('aria-selected', 'true');
  await expect(right.locator('.sound-selection')).toHaveText('Choc du robot contre un obstacle');
  await expect(slot).toHaveAttribute('data-sound-slot', 'action:bump');
  await expect(dock.locator('.sound-pins button[aria-pressed="true"]')).toHaveCount(0);
  await left.locator('[data-robot-slot="action:photo"]').click();
  await slot.locator('[data-slot-silent]').click();
  await expect(left.locator('[data-robot-slot="action:photo"]')).toContainText('Aucun son');
  // Back to the source that was selected: the inspector is the source's again.
  await left.locator(hooks.sons.tab.sources).click();
  await hall.getByRole('button', { name: 'Pédale au sol (ACT-4)' }).click();
  await expect(slot).toBeHidden();
  await expect(right.locator('.sound-selection')).toHaveText('Pédale au sol (ACT-4)');

  // The library lists every family; « Ajouter » starts the placement of a speaker of the chosen kind.
  await left.locator(hooks.sons.tab.bibliotheque).click();
  await expect(left.locator('[data-library-group="engine"]')).toBeVisible();
  await expect(left.locator('[data-library-group="IMP"]')).toBeVisible();
  await page.locator('[data-sound-add]').click();
  await page.locator('.sound-add').getByRole('button', { name: 'Haut-parleur d’ambiance' }).click();
  await expect(dock.getByRole('group', { name: 'Types de points sonores affichés' }).getByRole('button', { name: /^Ambiance/ })).toHaveAttribute('aria-pressed', 'true');
  await expect(dock.locator('.sound-map')).toHaveAttribute('data-placement', '');
  const speakers = await dock.locator('.sound-pins button').count();
  await dock.locator('.sound-map').click({ position: { x: 200, y: 200 } });
  await expect(dock.locator('.sound-pins button')).toHaveCount(speakers + 1);
  await expect(right.getByLabel('Usage')).toHaveValue('ambience');
});

test('Sons : types de points en couleurs sur le plan, filtres cumulables, « Son continu » (SO-U4)', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('./studio/?page=studio&scene=complexe&atelier=sons');
  const dock = page.locator(hooks.sons.dock);
  await expect(dock).toBeVisible({ timeout: 25_000 });
  await expect(dock.locator('.sound-pins button').first()).toBeVisible();
  const left = page.locator('[data-panel="left"] .sound-left');
  const right = page.locator('[data-panel="right"] .sound-right');
  const tree = left.locator('.sound-source-list');
  const types = dock.getByRole('group', { name: 'Types de points sonores affichés' });
  const type = (name: string) => types.getByRole('button', { name: new RegExp(`^${name}`) });
  const pressed = () => types.locator('button[data-kind]').evaluateAll(buttons => buttons.map(button => button.getAttribute('aria-pressed')));
  const colour = (selector: string) => dock.locator(selector).first().evaluate(node => getComputedStyle(node).borderTopColor);
  const stroke = (selector: string) => dock.locator(selector).first().evaluate(node => getComputedStyle(node).stroke);

  // Four types, each with its count: the filters are the legend, all shown at first, on one row with the tools.
  // Les commandes, portes, trappes et terminaux ; ce qui est validé n’y est plus (docs/178) ; les onze tables d’énigme, la perceuse et sa table à l’étage (docs/194) ; les trois boutons de la plateforme à vérins (docs/195) ; la lampe de la table à traîner et son interrupteur (docs/193) ; le guichet de CLERK et son formulaire (docs/197) ; la pédale du bras orange, à l’étage (docs/201) ; les 18 lampes de la guirlande (docs/209) ; le bouton haut de l’accueil (TETE-1) ; la plaque et le bouton du robot porteur (docs/229), et sa plateforme (docs/232). Continu : les trois morceaux du tapis courbe, dont deux muets (docs/223).
  await expect(types.locator('button[data-kind]')).toHaveText([/^Interaction\s*61$/, /^Continu\s*9$/, /^ZIA\s*3$/, /^Ambiance\s*1$/]);
  expect(await pressed()).toEqual(['true', 'true', 'true', 'true']);
  expect((await dock.locator('.sound-bar').boundingBox())!.height).toBeLessThan(50);
  // One colour and one icon per type, on the plan as in the tree.
  await expect(dock.locator('.sound-pins button[data-kind="ambience"]')).toHaveAttribute('aria-label', 'Jingle d’accueil');
  expect(await colour('.sound-pins button[data-kind="ambience"]')).toBe('rgb(217, 160, 255)');
  expect(await colour('.sound-pins button[data-kind="interaction"]')).toBe('rgb(92, 200, 255)');
  expect(await colour('.sound-workflows button[data-kind="zia"]')).toBe('rgb(166, 255, 58)');
  await expect(tree.locator('button[data-kind="ambience"] svg')).toHaveCount(1);
  // A tuned source carries a dot (on this storey the jingle, whose reach was set, and the red
  // button, whose click is a sound composed on the timeline, audio v2; the three flights of the
  // stairwell's belt: one motor, the two others set silent, SONS-CACHES; the same for the belt that turns, docs/223).
  expect((await dock.locator('.sound-pins button[data-tuned]').evaluateAll(pins => pins.map(pin => pin.getAttribute('aria-label')))).sort()).toEqual(['Bouton de la salle rouge', 'Haut-parleur de ZIA (accueil)', 'Haut-parleur de ZIA (salle rouge)', 'Jingle d’accueil', 'Musique par couches',
    'Tapis 1 · tronçon 2', 'Tapis 1 · virage 1', 'Volée 1 · Cage en lacets cage', 'Volée 2 · Cage en lacets cage', 'Volée 3 · Cage en lacets cage'].sort());

  // Hiding a type hides its points and its rows; a double click keeps one type alone.
  await type('Interaction').click();
  expect(await pressed()).toEqual(['false', 'true', 'true', 'true']);
  // The jingle and, since SONS-CACHES, the three belts of the stairwell, the three pieces of the one that turns, then ZIA's two speakers (COMPLEXE-5).
  await expect(dock.locator('.sound-pins button')).toHaveCount(10);
  expect((await tree.getByRole('button').allTextContents()).sort()).toEqual([...BELTS, ...TURN, 'Tapis de la perceuse', 'Jingle d’accueil', 'Musique par couches', 'Haut-parleur de ZIA', 'Haut-parleur de ZIA (accueil)', 'Haut-parleur de ZIA (salle rouge)', 'Ventilation de l’étage'].sort());
  await expect(left.locator('.sound-filter-status')).toContainText('13 sources');
  await type('Continu').dblclick();
  expect(await pressed()).toEqual(['false', 'true', 'false', 'false']);
  expect((await tree.getByRole('button').allTextContents()).sort()).toEqual([...BELTS, ...TURN, 'Tapis de la perceuse', 'Musique par couches', 'Ventilation de l’étage'].sort());

  // The hum upstairs: « continu », its audible zone in its colour.
  await tree.getByRole('button', { name: 'Ventilation de l’étage' }).click();
  await expect(dock.getByRole('group', { name: 'Étage affiché' }).getByRole('button', { name: 'Étage de ZIA' })).toHaveAttribute('aria-pressed', 'true');
  await expect(right.locator('.sound-source-type').first()).toHaveText('Continu · Haut-parleur · Étage de ZIA');
  expect(await stroke('.sound-reach[data-selected] .sound-reach-direct')).toBe('rgb(255, 138, 92)');
  // Its reaction no longer repeats it: its background noise (SO-U6) keeps it « continu ».
  const cadence = right.getByLabel('Répéter toutes les… (s)');
  await expect(cadence).toHaveValue('10');
  await cadence.fill('');
  await cadence.press('Tab');
  await expect(types.locator('button[data-kind]')).toHaveText([/^Interaction\s*61$/, /^Continu\s*9$/, /^ZIA\s*3$/, /^Ambiance\s*1$/]);
  // Without its background noise either, the point becomes an « ambiance », a type that is hidden here.
  await right.getByLabel('En boucle').selectOption('');
  await expect(types.locator('button[data-kind]')).toHaveText([/^Interaction\s*61$/, /^Continu\s*8$/, /^ZIA\s*3$/, /^Ambiance\s*2$/]);
  // The belts stay: they rub while they run (SONS-CACHES).
  expect((await tree.getByRole('button').allTextContents()).sort()).toEqual([...BELTS, ...TURN, 'Tapis de la perceuse', 'Musique par couches'].sort());
  await type('Ambiance').click();
  expect((await tree.getByRole('button').allTextContents()).sort()).toEqual([...BELTS, ...TURN, 'Tapis de la perceuse', 'Jingle d’accueil', 'Musique par couches', 'Ventilation de l’étage'].sort());

  // « Sources réglées seulement » : what the author changed, whatever the type.
  await type('Interaction').click();
  await type('ZIA').click();
  await types.getByRole('button', { name: 'Sources réglées seulement' }).click();
  // (The red button's composed click, audio v2, is one of them; so are the three flights of the
  // stairwell's belt, SONS-CACHES.)
  await expect(left.locator('.sound-filter-status')).toContainText('12 sources');

  // « Ajouter » → « Son continu » : a decor speaker and the reaction that repeats it from the start of the level.
  await page.locator('[data-sound-add]').click();
  await page.locator('.sound-add').getByRole('button', { name: 'Son continu (boucle)' }).click();
  await expect(types.getByRole('button', { name: 'Sources réglées seulement' })).toHaveAttribute('aria-pressed', 'false');
  expect(await pressed()).toEqual(['true', 'true', 'true', 'true']);
  await dock.locator('.sound-map').click({ position: { x: 200, y: 200 } });
  await expect(type('Continu')).toHaveText(/^Continu\s*9$/);
  await expect(dock.locator('.sound-pins button[data-kind="continuous"][aria-pressed="true"]')).toHaveCount(1);
  await expect(right.getByLabel('Usage')).toHaveValue('ambience');
  await expect(right.getByLabel('Lancer l’ambiance')).toHaveValue('level');
  await expect(right.getByLabel('Répéter toutes les… (s)')).toHaveValue('10');
});

test('Sons : la ligne de budget « Sons » remplace celle du niveau et détaille ses mesures (SO-U5)', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('./studio/?page=studio&scene=complexe&atelier=sons');
  const dock = page.locator(hooks.sons.dock);
  await expect(dock).toBeVisible({ timeout: 25_000 });
  await expect(dock.locator('.sound-pins button').first()).toBeVisible();
  const level = page.locator('[data-resource-bar]');
  const line = page.locator('[data-sound-cost]');
  // In the atelier, the line under the header is the sounds' own: same place, same height.
  await expect(level).toBeHidden();
  await expect(line).toBeVisible();
  expect((await line.boundingBox())!.height).toBeLessThanOrEqual(20);
  // The drill's belt upstairs is a third one (docs/194), the belt that turns a fourth (docs/223).
  // Audio v2: the stairwell belt's run phase is a continuous sound, the red button's composed click
  // a replaced sound, the belt's three phases and the click four personal sounds more. (Past the four
  // loops of « PC modeste »: tests/sound-budget.test.ts, on the map with what is validated, docs/178.)
  await expect(line).toContainText('4 sons continus · 1 objet au son remplacé · 5 sons personnalisés');
  await expect(line.locator('.resource-value')).toHaveText(/100 %$/);
  await expect(line).toHaveAttribute('data-state', 'near');

  // Its details: one gauge per measure, with the amount beside the share.
  const track = line.locator('.resource-track');
  await expect(track).toHaveAttribute('aria-label', /^Budget des sons « PC modeste » : 100 % .*Détails$/);
  await track.click();
  const details = page.getByRole('dialog', { name: 'Budget des sons' });
  await expect(details.locator('[data-sound-measure]')).toHaveCount(7);
  await expect(details.locator('[data-sound-measure="continuous"]')).toContainText('4 / 4');
  await expect(details.locator('[data-sound-measure="voices"]')).toContainText('/ 24');
  await expect(details.locator('[data-sound-measure="recipes"]')).toContainText('5 / 24');
  await expect(details.locator('[data-sound-measure="size"]')).toContainText('/ 6 Kio');
  await expect(details.locator('[data-sound-measure="speakers"]')).toContainText('6 / 8');
  await expect(details.locator('[data-sound-measure="replaced"]')).toContainText('1');
  await expect(details).toContainText('Sons continus : Volée 2 · Cage en lacets cage, Ventilation de l’étage, Tapis de la perceuse');
  await expect(details).toContainText('Tous les sons sont synthétisés');
  await track.press('Escape');
  await expect(details).toBeHidden();
  await expect(track).toBeFocused();

  // A continuous sound more: the line follows the level at once.
  await page.locator('[data-sound-add]').click();
  await page.locator('.sound-add').getByRole('button', { name: 'Son continu (boucle)' }).click();
  await dock.locator('.sound-map').click({ position: { x: 200, y: 200 } });
  await expect(line).toContainText('5 sons continus');
  await expect(line).toHaveAttribute('data-state', 'over');
  await track.click();
  await expect(details.locator('[data-sound-measure="continuous"]')).toContainText('5 / 4');
  await expect(details.locator('[data-sound-measure="speakers"]')).toContainText('7 / 8');

  // Leaving the atelier: the level's line is back.
  await page.locator(hooks.atelier.construire).click();
  await expect(line).toBeHidden();
  await expect(level).toBeVisible();
});

test('Sons : l’inspecteur range les sons par usage, une portée par objet, la préécoute en pied (SO-U3)', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('./studio/?page=studio&scene=complexe&atelier=sons');
  const dock = page.locator(hooks.sons.dock);
  await expect(dock).toBeVisible({ timeout: 25_000 });
  await expect(dock.locator('.sound-pins button').first()).toBeVisible();
  const left = page.locator('[data-panel="left"] .sound-left');
  const right = page.locator('[data-panel="right"] .sound-right');
  await expect(right).toContainText('Choisissez une source sur le plan ou dans l’arbre');
  // Nothing chosen: the column shows the level's sound budget, one line per measure (SONS-5).
  await expect(right.locator('[data-sound-budget-row="continuous"]')).toContainText('Sons continus');
  // The four tabs of the left panel stand on one line.
  const tops = await left.locator('.studio-left-tabs [role="tab"]').evaluateAll(tabs => tabs.map(tab => Math.round(tab.getBoundingClientRect().top)));
  expect(new Set(tops).size).toBe(1);

  // The door of the red room: its name as the title, one block per usage (when the sound plays).
  await dock.locator('.sound-pins button[data-sound-source="plan-door-porte-rouge"]').click();
  await expect(right.getByRole('heading', { level: 2 })).toHaveText('Porte industrielle · Accueil / Salle rouge');
  await expect(right.getByRole('heading', { level: 3 })).toHaveText(['Sons de la source', 'Bruit de fond', 'Son de machine', 'Volume et portée', 'Au contact de R-01']);
  const usages = right.locator('.sound-usage');
  await expect(usages).toHaveCount(2);
  const opening = right.getByLabel('À l’ouverture');
  const closing = right.getByLabel('À la fermeture');
  // Its opening takes the variant of the level, in place of the sound of origin.
  await expect(opening.locator('option:checked')).toHaveText('Son d’origine · Ouverture');
  await opening.selectOption('son-carton');
  await expect(opening).toHaveValue('son-carton');
  // The block is edged with the colour of the type of the source.
  expect(await usages.first().evaluate(node => getComputedStyle(node).borderLeftColor)).toBe('rgb(92, 200, 255)');
  // Hear it: the preview says so at the foot of the panel.
  await usages.first().getByRole('button', { name: /^Écouter / }).click();
  await expect(right.locator('footer').getByRole('status')).toHaveText(/^Préécoute · /);

  // « Aucun son » for one usage: nothing left to hear or to edit there; the field keeps the focus.
  await closing.focus();
  await closing.selectOption('silent');
  await expect(closing).toHaveValue('silent');
  await expect(closing).toBeFocused();
  await expect(usages.nth(1).getByRole('button', { name: 'Aucun son à écouter' })).toBeDisabled();
  await expect(usages.nth(1).getByRole('button', { name: 'Aucun son à modifier' })).toBeDisabled();
  await closing.selectOption('');
  await expect(closing.locator('option:checked')).toHaveText('Son d’origine · Fermeture');
  await expect(usages.nth(1).getByRole('button', { name: 'Écouter Fermeture' })).toBeEnabled();

  // One reach for the object: typed, or drawn on the plan from the inspector.
  await expect(right).toContainText('Portée illimitée');
  const reach = right.getByLabel('Portée (m)');
  await reach.fill('6');
  await reach.press('Tab');
  await expect(right).toContainText('Inaudible au-delà de 6 m, pour tous les sons de cette source.');
  await expect(dock.locator('.sound-reach[data-selected] .sound-reach-direct')).toBeVisible();
  await right.getByLabel('Volume en jeu').fill('50');
  await expect(right.locator('.sound-field-row .sound-volume-value')).toHaveText('50 %');
  await right.getByRole('button', { name: 'Régler la portée sur le plan' }).click();
  await expect(dock.locator('.sound-map')).toHaveAttribute('data-reach-edit', '');
  await page.keyboard.press('Escape');
  await expect(dock.locator('.sound-map')).not.toHaveAttribute('data-reach-edit', '');

  // A speaker upstairs: the same blocks, then what it is as a speaker; the reach is drawn on its storey.
  await left.locator('.sound-source-list').getByRole('button', { name: 'Haut-parleur de ZIA', exact: true }).click();
  await expect(right.getByRole('heading', { level: 3 })).toHaveText(['Son de la source', 'Bruit de fond', 'Volume et portée', 'Haut-parleur']);
  await expect(right.getByLabel('Avant l’annonce')).toBeVisible();
  await dock.getByRole('group', { name: 'Étage affiché' }).getByRole('button', { name: 'Rez-de-chaussée' }).click();
  await right.getByRole('button', { name: 'Régler la portée sur le plan' }).click();
  await expect(dock.getByRole('group', { name: 'Étage affiché' }).getByRole('button', { name: 'Étage de ZIA' })).toHaveAttribute('aria-pressed', 'true');
  await expect(dock.locator('.sound-map')).toHaveAttribute('data-reach-edit', '');
  await page.keyboard.press('Escape');

  // A listening point: what it hears of the source, right under its sounds.
  await page.locator('[data-sound-add]').click();
  await page.locator('.sound-add').getByRole('button', { name: 'Point d’écoute' }).click();
  await dock.locator('.sound-map').click({ position: { x: 300, y: 300 } });
  await expect(right.getByRole('heading', { level: 3 })).toHaveText(['Son de la source', 'Au point d’écoute', 'Bruit de fond', 'Volume et portée', 'Haut-parleur']);
  await expect(right.locator('.sound-listener-tools')).toContainText('% au point d’écoute');
});

test('Sons : la portée montre où le son s’entend, direct dans la pièce, assourdi derrière les murs (SO-U9)', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('./studio/?page=studio&scene=complexe&atelier=sons');
  const dock = page.locator(hooks.sons.dock);
  await expect(dock).toBeVisible({ timeout: 25_000 });
  const left = page.locator('[data-panel="left"] .sound-left');
  const right = page.locator('[data-panel="right"] .sound-right');
  // The jingle of the Accueil: heard within 8 m, 20 % through a wall (the default).
  await left.locator('.sound-source-list').getByRole('button', { name: 'Jingle d’accueil' }).click();
  const zone = dock.locator('.sound-reach[data-selected]');
  await expect(zone).toHaveAttribute('data-kind', 'ambience');
  await expect(zone).toHaveAttribute('data-muffled', '');
  await expect(zone.locator('path')).toHaveCount(2);
  // The paths are in metres on the ground: [west, east] of each zone, the east wall of the Accueil being at x = 9.
  const span = (name: string) => zone.locator(`.sound-reach-${name}`).evaluate(node => {
    const box = (node as unknown as SVGGraphicsElement).getBBox();
    return [box.x, box.x + box.width];
  });
  const direct = await span('direct');
  const muffled = await span('muffled');
  expect(direct[1]).toBeLessThanOrEqual(9.08);
  expect(muffled[1]).toBeGreaterThan(direct[1]! + 0.5);
  // A smaller round than the reach: 5 % of the volume is left at 6 m behind one wall, 5.5 m on the ground.
  expect(muffled[1]).toBeLessThan(7 + 5.6);
  expect(await zone.locator('.sound-reach-muffled').evaluate(node => getComputedStyle(node).strokeDasharray)).not.toBe('none');
  await expect(right).toContainText('À travers un mur ou une porte fermée : 20 % du volume, assourdi (zone en pointillés sur le plan).');

  // Heard from the red room, behind the east wall: the preview is muffled; from the hall it is not.
  const listenAt = async (x: number, z: number) => {
    await page.locator('[data-sound-add]').click();
    await page.locator('.sound-add').getByRole('button', { name: 'Point d’écoute' }).click();
    const [left0, top0] = await dock.locator('.sound-reach-layer > g').evaluate((node, [wx, wz]) => {
      const matrix = (node as unknown as SVGGraphicsElement).getScreenCTM()!;
      return [matrix.a * wx! + matrix.e, matrix.d * wz! + matrix.f];
    }, [x, z]);
    await page.mouse.click(left0!, top0!);
    await right.locator('.sound-usage').first().getByRole('button', { name: /^Écouter / }).click();
  };
  const status = right.locator('footer').getByRole('status');
  await listenAt(11, 2.6);
  await expect(status).toHaveText(/^Préécoute · .+ · assourdi par un mur$/);
  await listenAt(6, 4);
  await expect(status).toHaveText(/^Préécoute · [^·]+$/);

  // Walls that let nothing through: the sound stays in its room, one zone only.
  // The jingle gets to the ceiling: its acoustic settings are open without a click (SO-U10).
  const wall = () => right.getByLabel('Volume transmis par un mur ou une porte fermée (%)');
  await expect(wall()).toBeVisible();
  await wall().fill('0');
  await wall().press('Tab');
  await expect(zone).not.toHaveAttribute('data-muffled', '');
  await expect(zone.locator('path')).toHaveCount(1);
  expect((await span('direct'))[1]).toBeLessThanOrEqual(9.08);
  await expect(right).toContainText('Les murs et les portes fermées l’arrêtent : il faut être dans la pièce pour l’entendre.');
  // Walls that let everything through: a full round, 2 × √(8² − 2,3²) m wide for this speaker 2.3 m up.
  await wall().fill('100');
  await wall().press('Tab');
  await expect(zone.locator('path')).toHaveCount(1);
  const round = await span('direct');
  expect(round[1]! - round[0]!).toBeGreaterThan(15.2);
  expect(round[1]! - round[0]!).toBeLessThan(15.4);
  await expect(right).toContainText('Les murs le laissent passer en entier, sans l’assourdir.');

  // Back to 20 %: with the doors open, the direct zone goes on through the doorway of the red room.
  await wall().fill('20');
  await wall().press('Tab');
  await expect(zone).toHaveAttribute('data-muffled', '');
  const doors = dock.getByRole('button', { name: 'Simuler les portes ouvertes' });
  await expect(doors).toHaveAttribute('aria-pressed', 'false');
  await doors.click();
  await expect(doors).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(async () => (await span('direct'))[1]).toBeGreaterThan(9.5);
  await doors.click();
  await expect.poll(async () => (await span('direct'))[1]).toBeLessThanOrEqual(9.08);

  // A reach being drawn shows its zone as it would be, the current one hidden meanwhile.
  await right.getByRole('button', { name: 'Régler la portée sur le plan' }).click();
  await expect(dock.locator('.sound-map')).toHaveAttribute('data-reach-edit', '');
  await page.keyboard.press('ArrowRight');
  await expect(dock.locator('.sound-reach-draft .sound-reach-direct')).toBeVisible();
  await expect(zone).toBeHidden();
  await page.keyboard.press('Escape');
  await expect(dock.locator('.sound-reach-draft path')).toHaveCount(0);
  await expect(zone).toBeVisible();
});

test('Sons : le son traverse les planchers, visible sur l’autre étage et réglable par source (SO-U10)', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('./studio/?page=studio&scene=complexe&atelier=sons');
  const dock = page.locator(hooks.sons.dock);
  await expect(dock).toBeVisible({ timeout: 25_000 });
  const left = page.locator('[data-panel="left"] .sound-left');
  const right = page.locator('[data-panel="right"] .sound-right');
  const storeys = dock.getByRole('group', { name: 'Étage affiché' });
  const ground = storeys.getByRole('button', { name: 'Rez-de-chaussée' });
  const upper = storeys.getByRole('button', { name: 'Étage de ZIA' });
  // The jingle of the Accueil, 2.3 m up with 8 m of reach: it gets to the ceiling, so the storey above hears it.
  await left.locator('.sound-source-list').getByRole('button', { name: 'Jingle d’accueil' }).click();
  await expect(right.locator('.sound-height')).toHaveText('À 2,3 m du sol : au sol, le son porte à 7,7 m.');
  await expect(right.locator('.sound-storey-reach')).toHaveText('Passe le plafond : 20 % du volume, assourdi, à l’étage du dessus (Étage de ZIA).');
  // Close enough to a floor: its setting is there, the acoustic settings open by themselves.
  const floor = () => right.getByLabel('Volume transmis par un plancher ou un plafond (%)');
  await expect(floor()).toBeVisible();
  await expect(floor()).toHaveValue('20');
  await expect(upper).toHaveAttribute('data-heard', '');
  await expect(upper).toHaveAttribute('title', 'Étage de ZIA · la source choisie s’y entend à travers le plancher');
  await expect(ground).not.toHaveAttribute('data-heard', '');

  // On the storey above: its zone through the floor, muffled only, and a mark where the source stands.
  await upper.click();
  const zone = dock.locator('.sound-reach[data-selected]');
  await expect(zone).toHaveAttribute('data-from', 'below');
  await expect(zone.locator('.sound-reach-muffled')).toHaveCount(1);
  await expect(zone.locator('.sound-reach-direct')).toHaveCount(0);
  const origin = dock.locator('.sound-origins button');
  await expect(origin).toHaveText('↓ RDC');
  await expect(origin).toHaveAttribute('title', 'Jingle d’accueil · Rez-de-chaussée : entendu ici à travers le plancher');

  // A floor that lets everything through: heard clear upstairs. One that lets nothing through: not at all.
  await floor().fill('100');
  await floor().press('Tab');
  await expect(right.locator('.sound-storey-reach')).toHaveText('Passe le plafond en entier, sans être assourdi : entendu à l’étage du dessus (Étage de ZIA).');
  await expect(zone.locator('.sound-reach-direct')).toHaveCount(1);
  await floor().fill('0');
  await floor().press('Tab');
  await expect(right.locator('.sound-storey-reach')).toHaveText('Le plafond l’arrête : rien ne passe à l’étage du dessus (Étage de ZIA).');
  await expect(dock.locator('.sound-reach[data-sound-source]')).toHaveCount(0);
  await expect(origin).toHaveCount(0);
  await expect(upper).not.toHaveAttribute('data-heard', '');
  // Back to the usual share: the mark is back, and leads to the storey of the source.
  await floor().fill('20');
  await floor().press('Tab');
  await expect(origin).toHaveCount(1);
  await origin.click();
  await expect(ground).toHaveAttribute('aria-pressed', 'true');
  await expect(dock.locator('.sound-reach[data-selected]')).not.toHaveAttribute('data-from', /./);

  // A reach too short to get to a floor: no floor setting, nothing said of the storeys.
  const reach = right.getByLabel('Portée (m)');
  await reach.fill('0.5');
  await reach.press('Tab');
  await expect(right.locator('.sound-storey-reach')).toHaveCount(0);
  await expect(floor()).toHaveCount(0);
  await expect(right.locator('.sound-height')).toHaveText('À 2,3 m du sol : trop haut pour être entendu au sol avec cette portée.');

  // The hum upstairs is heard under its room, on the ground floor: all zones show it there too.
  await left.locator('.sound-source-list').getByRole('button', { name: 'Ventilation de l’étage' }).click();
  await expect(upper).toHaveAttribute('aria-pressed', 'true');
  await expect(right.locator('.sound-storey-reach')).toHaveText('Passe le plancher : 20 % du volume, assourdi, à l’étage du dessous (Rez-de-chaussée).');
  await expect(ground).toHaveAttribute('data-heard', '');
  await ground.click();
  await expect(dock.locator('.sound-reach[data-selected]')).toHaveAttribute('data-from', 'above');
  await expect(dock.locator('.sound-origins button')).toHaveText('↑ +1');
});

test('Sons : une modification ne refait que ce qu’elle change — zones, plan et arbre gardés (SO-U11)', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('./studio/?page=studio&scene=complexe&atelier=sons');
  const dock = page.locator(hooks.sons.dock);
  await expect(dock).toBeVisible({ timeout: 25_000 });
  const left = page.locator('[data-panel="left"] .sound-left');
  const right = page.locator('[data-panel="right"] .sound-right');
  const map = dock.locator('.sound-map');
  const count = async (name: string) => Number(await map.getAttribute(name) ?? 0);
  const row = (name: string) => left.locator('.sound-source-list').getByRole('button', { name });
  await row('Jingle d’accueil').click();
  const zone = dock.locator('.sound-reach[data-selected]');
  await expect(zone.locator('path')).toHaveCount(2);
  // One zone for the storey shown, one for the storey above (the mark on its chip).
  const zones = await count('data-zone-passes');
  const paints = await count('data-plan-paints');
  expect(zones).toBe(2);
  expect(paints).toBeGreaterThan(0);
  // The rows of the tree are marked: a row made again would lose its mark.
  await left.locator('.sound-source-list button[data-sound-source]').evaluateAll(rows => rows.forEach(item => { (item as HTMLElement).dataset.kept = 'yes'; }));
  const rows = await left.locator('.sound-source-list button[data-sound-source]').count();
  const shape = await zone.locator('.sound-reach-direct').getAttribute('d');

  // A volume: saved, shown, and neither a zone nor the plan nor the tree is made again.
  const volume = () => right.getByLabel('Volume en jeu');
  const before = await volume().inputValue();
  await volume().focus();
  await page.keyboard.press('ArrowLeft');
  await expect(volume()).not.toHaveValue(before);
  await expect(volume()).toBeFocused();
  await expect(page.locator('[data-edit-message]')).toHaveText('Niveau modifié. « Tester » le joue tel qu’il est maintenant.');
  expect(await count('data-zone-passes')).toBe(zones);
  expect(await count('data-plan-paints')).toBe(paints);
  await expect(left.locator('.sound-source-list button[data-kept]')).toHaveCount(rows);
  await expect(zone.locator('.sound-reach-direct')).toHaveAttribute('d', shape!);

  // Another source and back: the tree moves its mark, the zone already worked out is shown again.
  const door = left.locator('.sound-source-list button[data-sound-source="plan-door-porte-rouge"]');
  await door.click();
  await expect(door).toHaveAttribute('aria-pressed', 'true');
  await expect(row('Jingle d’accueil')).toHaveAttribute('aria-pressed', 'false');
  await expect(dock.locator('.sound-pins button[aria-pressed="true"]')).toHaveAttribute('data-sound-source', 'plan-door-porte-rouge');
  await row('Jingle d’accueil').click();
  await expect(zone.locator('.sound-reach-direct')).toHaveAttribute('d', shape!);
  expect(await count('data-zone-passes')).toBe(zones);
  expect(await count('data-plan-paints')).toBe(paints);
  await expect(left.locator('.sound-source-list button[data-kept]')).toHaveCount(rows);

  // A reach changes the zones, and only them.
  const reach = right.getByLabel('Portée (m)');
  await reach.fill('5');
  await reach.press('Enter');
  await expect(zone.locator('.sound-reach-direct')).not.toHaveAttribute('d', shape!);
  expect(await count('data-zone-passes')).toBeGreaterThan(zones);
  expect(await count('data-plan-paints')).toBe(paints);

  // Simulated open doors change what passes: the zones are worked out again, the plan is not painted again.
  const passes = await count('data-zone-passes');
  await dock.getByRole('button', { name: 'Simuler les portes ouvertes' }).click();
  await expect.poll(() => count('data-zone-passes')).toBeGreaterThan(passes);
  expect(await count('data-plan-paints')).toBe(paints);

  // Dragging the plan paints it again, and works out no zone.
  const after = await count('data-zone-passes');
  const box = (await map.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height - 40);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 60, box.y + box.height - 70, { steps: 4 });
  await page.mouse.up();
  await expect.poll(() => count('data-plan-paints')).toBeGreaterThan(paints);
  expect(await count('data-zone-passes')).toBe(after);
});

test('Sons : le compositeur de mélodie, modèles, clavier, durées et instrument (SO-M2)', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('./studio/?page=studio&scene=complexe&atelier=sons');
  const dock = page.locator(hooks.sons.dock);
  await expect(dock).toBeVisible({ timeout: 25_000 });
  await dock.locator('.sound-pins button[aria-label="Jingle d’accueil"]').click();
  const right = page.locator('[data-panel="right"] .sound-right');
  const composer = right.locator('[data-tune-composer]');
  await expect(composer).toBeVisible();
  // Complexe's jingle: the « Carillon d’accueil », four notes, the last one two beats long.
  const notes = composer.locator('[data-tune-note]');
  await expect(notes).toHaveCount(4);
  await expect(notes.last()).toContainText('2');
  await expect(composer.getByLabel('Instrument')).toHaveValue('carillon');

  await composer.getByLabel('Modèle').selectOption({ label: 'Victoire' });
  await expect(notes).toHaveCount(5);
  await expect(composer.getByLabel('Chiffres (code des claviers)')).toHaveValue('02457');
  await expect(composer.getByLabel('Instrument')).toHaveValue('marimba');
  await expect(right.getByRole('status').filter({ hasText: 'Préécoute · Mélodie' })).toBeVisible();

  // A key of the keyboard plays its note and adds it, one beat long; a click on a note lengthens it.
  await composer.locator('[data-tune-key="9"]').click();
  await expect(notes).toHaveCount(6);
  await expect(composer.getByLabel('Chiffres (code des claviers)')).toHaveValue('024579');
  await expect(notes.first()).toContainText('½');
  await notes.first().click();
  await expect(notes.first()).toContainText('1');
  await expect(notes.first()).not.toContainText('½');
  await composer.getByRole('button', { name: '⌫' }).click();
  await expect(notes).toHaveCount(5);

  await composer.getByLabel('Instrument').selectOption('flute');
  await composer.getByLabel('Gamme').selectOption('pentatonique');
  await expect(composer.locator('[data-tune-key="5"] small')).toHaveText('do');
  await expect(composer.getByLabel('Instrument')).toHaveValue('flute');
  await expect(composer.getByLabel('Gamme')).toHaveValue('pentatonique');
});

test('Sons : silences dans la mélodie et notes tapées au clavier de l’ordinateur (SO-M4)', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('./studio/?page=studio&scene=complexe&atelier=sons');
  const dock = page.locator(hooks.sons.dock);
  await expect(dock).toBeVisible({ timeout: 25_000 });
  await dock.locator('.sound-pins button[aria-label="Jingle d’accueil"]').click();
  const composer = page.locator('[data-panel="right"] [data-tune-composer]');
  const notes = composer.locator('[data-tune-note]');
  const digits = composer.getByLabel('Chiffres (code des claviers)');
  await expect(notes).toHaveCount(4);
  // The focus on the composer, digits typed on the keyboard play and add their notes.
  await composer.locator('[data-tune-key="0"]').focus();
  await page.keyboard.press('2');
  await page.keyboard.press('5');
  await expect(digits).toHaveValue('424725');
  await page.keyboard.press('Backspace');
  await expect(digits).toHaveValue('42472');
  // A silence after the last note, then a note after it: the silence stays between them.
  await composer.getByRole('button', { name: '𝄽', exact: true }).click();
  await expect(composer.locator('[data-tune-rest="4"]')).toContainText('½');
  await composer.locator('[data-tune-key="7"]').click();
  await expect(digits).toHaveValue('424727');
  await expect(composer.locator('[data-tune-rest]')).toHaveCount(1);
  // A click on the silence lengthens it, after two beats it goes away.
  const rest = composer.locator('[data-tune-rest="4"]');
  await rest.click();
  await expect(rest).toContainText('1');
  await rest.click();
  await expect(rest).toContainText('2');
  await rest.click();
  await expect(composer.locator('[data-tune-rest]')).toHaveCount(0);
});

test('Sons : une musique d’ambiance de 24 notes, rangée sur plusieurs lignes (SO-M5)', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('./studio/?page=studio&scene=complexe&atelier=sons');
  const dock = page.locator(hooks.sons.dock);
  await expect(dock).toBeVisible({ timeout: 25_000 });
  await dock.locator('.sound-pins button[aria-label="Jingle d’accueil"]').click();
  const composer = page.locator('[data-panel="right"] [data-tune-composer]');
  await composer.getByLabel('Modèle').selectOption({ label: 'Boîte à musique (ambiance)' });
  const notes = composer.locator('[data-tune-note]');
  await expect(notes).toHaveCount(24);
  await expect(composer.getByLabel('Chiffres (code des claviers)')).toHaveValue('245754201242101245787545');
  // Every note stays readable inside the panel: the row wraps instead of squeezing them.
  const row = await composer.locator('.tune-notes').boundingBox();
  const first = await notes.first().boundingBox();
  const last = await notes.last().boundingBox();
  expect(first!.width).toBeGreaterThanOrEqual(26);
  expect(last!.y).toBeGreaterThan(first!.y);
  expect(last!.x + last!.width).toBeLessThanOrEqual(row!.x + row!.width + 1);
  // Up to 32 notes: the keyboard stops there.
  await composer.locator('[data-tune-key="0"]').focus();
  for (let k = 0; k < 9; k++) await page.keyboard.press('3');
  await expect(notes).toHaveCount(32);
  await expect(composer.locator('[data-tune-key="0"]')).toBeDisabled();
});

test('Sons : son continu d’un objet, choisi dans l’inspecteur et essayé (SO-U6)', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('./studio/?page=studio&scene=complexe&atelier=sons');
  const dock = page.locator(hooks.sons.dock);
  await expect(dock).toBeVisible({ timeout: 25_000 });
  const left = page.locator('[data-panel="left"] .sound-left');
  const source = left.locator('.sound-source-list button', { hasText: 'Ventilation de l’étage' });
  await source.evaluate(button => { button.closest('details')?.setAttribute('open', ''); });
  await source.click();
  const right = page.locator('[data-panel="right"] .sound-right');
  const loop = right.getByLabel('En boucle');
  // Complexe's floor ventilation breathes between its beeps.
  await expect(loop).toHaveValue('ventilation');
  await right.getByRole('button', { name: 'Écouter 3 s' }).click();
  await expect(right.getByRole('status').filter({ hasText: 'Préécoute · Ventilation' })).toBeVisible();
  await loop.selectOption('eau');
  await expect(loop).toHaveValue('eau');
  await loop.selectOption('');
  await expect(right.getByRole('button', { name: 'Écouter 3 s' })).toBeDisabled();
  // « Ajouter » → « Point sonore » : an invisible source that only breathes, 6 m around it.
  await page.locator('[data-sound-add]').click();
  await page.locator('.sound-add').getByRole('button', { name: 'Point sonore (bruit de fond)' }).click();
  await dock.locator('.sound-map').click({ position: { x: 430, y: 160 } });
  await expect(right.getByRole('heading', { level: 2 })).toContainText('Point sonore');
  await expect(right.getByLabel('En boucle')).toHaveValue('ventilation');
  await expect(right).toContainText('Inaudible au-delà de 6 m');
  await expect(dock.locator('.sound-pins button[data-kind="continuous"][aria-pressed="true"]')).toHaveCount(1);
});

/** A small MIDI file: a C major arpeggio over a low C (the chord's top note is the melody), 120 / min. */
function arpeggio() {
  const events = [0, 0xff, 0x51, 3, 0x07, 0xa1, 0x20, 0, 0x90, 48, 80];
  for (const pitch of [60, 64, 67, 72]) events.push(0, 0x90, pitch, 90, 0x83, 0x60, 0x80, pitch, 0);
  events.push(0, 0x80, 48, 0, 0, 0xff, 0x2f, 0);
  const size = [24, 16, 8, 0].map(shift => (events.length >> shift) & 0xff);
  return Buffer.from([0x4d, 0x54, 0x68, 0x64, 0, 0, 0, 6, 0, 0, 0, 1, 0x01, 0xe0, 0x4d, 0x54, 0x72, 0x6b, ...size, ...events]);
}

test('Sons : une partition MIDI importée devient la mélodie du haut-parleur (SO-U8a)', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('./studio/?page=studio&scene=complexe&atelier=sons');
  const dock = page.locator(hooks.sons.dock);
  await expect(dock).toBeVisible({ timeout: 25_000 });
  await dock.locator('.sound-pins button[aria-label="Jingle d’accueil"]').click();
  const composer = page.locator('[data-panel="right"] [data-tune-composer]');
  await composer.getByLabel('Importer un MIDI').setInputFiles({ name: 'arpege.mid', mimeType: 'audio/midi', buffer: arpeggio() });
  await expect(composer.getByLabel('Chiffres (code des claviers)')).toHaveValue('0247');
  await expect(composer.getByLabel('Tempo (120 / min)')).toBeVisible();
  await expect(composer.locator('[data-tune-midi-report]')).toHaveText('arpege.mid : 4 notes gardées.');
  // The instrument chosen before stays: Complexe's jingle is a chime.
  await expect(composer.getByLabel('Instrument')).toHaveValue('carillon');
  await composer.getByLabel('Importer un MIDI').setInputFiles({ name: 'texte.mid', mimeType: 'audio/midi', buffer: Buffer.from('pas une partition') });
  await expect(composer.locator('[data-tune-midi-report]')).toHaveText('Ce fichier n’est pas un MIDI (.mid).');
  await expect(composer.getByLabel('Chiffres (code des claviers)')).toHaveValue('0247');
});
