// Atelier « Automatiser » du Studio (docs/41 § 5) : le câblage de la salle en graphe. Règle en
// phrase, bloc logique, fil tiré à la souris, fil coupé, sélection liée à la vue, valeurs en direct.
import { expect, test, type Page } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { automationWithoutGraph, fixtureRoom, openFiles, openTestRoom, selectEntity, switchMode } from './helpers';

// These tests are about « Réactions » and « Câblage avancé » (the atelier opens on « Graphe » otherwise).
test.beforeEach(({ page }) => automationWithoutGraph(page));

const shots = process.env.AGI_R_AUTO_SHOTS;
async function shot(page: Page, testInfo: { outputPath: (name: string) => string }, name: string) {
  const path = shots ? `${shots}/${name}.jpg` : testInfo.outputPath(`${name}.jpg`);
  if (shots) mkdirSync(shots, { recursive: true });
  await page.screenshot({ path, type: 'jpeg', quality: 82 });
}
const exportRoom = async (page: Page) => {
  const dialog = await openFiles(page, 'Exporter');
  const pending = page.waitForEvent('download');
  await dialog.locator('[data-room-export]').click();
  const stream = await (await pending).createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(chunk as Buffer);
  await dialog.getByRole('button', { name: 'Fermer' }).click();
  return JSON.parse(Buffer.concat(chunks).toString('utf8')) as { entities: { id: string; label: string; backstage?: boolean; mechanism?: { type: string } }[]; links: { from: string; to: string; input: string }[] };
};
type Ports = Record<string, { out?: [number, number]; in: Record<string, [number, number]> }>;

test('atelier « Automatiser » : graphe du câblage, règle en phrase, bloc, fil tiré et coupé, valeurs en direct', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.addInitScript(() => { if (!localStorage.getItem('agi-r.automation-editor.v1')) localStorage.setItem('agi-r.automation-editor.v1', JSON.stringify({ wide: true })); });
  await openTestRoom(page, fixtureRoom('salles/lampe'), { start: 'sandbox' });
  const view = page.locator('canvas[data-robot-model]');
  await expect(view).toHaveAttribute('data-robot-position', /,/);
  const shell = page.locator('.studio-shell');
  const graph = page.locator('[data-auto-graph]');
  const status = page.locator('[data-auto-message]');
  const ateliers = page.getByRole('group', { name: 'Ateliers' });
  const ports = async () => {
    await graph.dispatchEvent('diagnostic');
    return JSON.parse((await graph.getAttribute('data-ports'))!) as Ports;
  };
  /** A point of the graph in page coordinates. */
  const at = async ([x, y]: readonly number[]) => {
    const box = (await graph.boundingBox())!;
    return [box.x + x!, box.y + y!] as const;
  };

  // 1. The atelier belongs to the editor; it rearranges the window around the graph.
  await switchMode(page);
  await expect(ateliers.getByRole('button')).toHaveText(['Construire', 'Animer', 'Automatiser', 'ZIA', 'Meshs', 'Sons']);
  await ateliers.getByRole('button', { name: 'Automatiser' }).click();
  await expect(shell).toHaveAttribute('data-automate', 'edit', { timeout: 20_000 });
  await expect(ateliers.getByRole('button', { name: 'Automatiser' })).toHaveAttribute('aria-pressed', 'true');
  await expect(ateliers.getByRole('button', { name: 'Construire' })).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('[data-left-tab="catalog"]')).toBeHidden();
  await expect(page.getByRole('button', { name: 'Plan', exact: true })).toBeHidden();
  // The switch and its lamp are one puzzle; the two markings, wired to nothing, wait in « Non reliés ».
  await expect(graph).toHaveAttribute('data-nodes', '4');
  await expect(graph).toHaveAttribute('data-edges', '1');
  await expect(graph).toHaveAttribute('data-groups', '2');
  await expect(page.locator('[data-auto-group] option')).toHaveText(['Tout (1 énigme)', '1 · Lampe centrale (2)', 'Non reliés (2)']);
  // The count, and the budget of the format (150 objects, 150 wires, backstage blocks included).
  await expect(page.locator('[data-auto-count]')).toHaveText('4 nœuds · 1 fil · salle 23/500 objets, 1/150 fils');
  const dock = (await page.locator('[data-auto-dock]').boundingBox())!;
  const stage = (await page.locator('.stage').boundingBox())!;
  expect(dock.width).toBeGreaterThan(1440 / 2);
  expect(dock.height).toBeGreaterThanOrEqual(stage.height);
  expect(dock.y + dock.height).toBeLessThanOrEqual(900);
  expect(await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight)).toBeLessThanOrEqual(0);
  // The inspector of the selection stays: a mechanism is set where it is wired.
  await expect(page.locator('[data-sandbox-editor]')).toBeVisible();

  // 2. A node pressed in the graph is selected in the room, and the other way round.
  let places = await ports();
  const [nx, ny] = await at(places['centre-lamp']!.in.in!);
  await page.mouse.click(nx + 60, ny - 14);
  await expect(view).toHaveAttribute('data-edit-selection', 'centre-lamp');
  await expect(graph).toHaveAttribute('data-chosen', 'centre-lamp');
  await selectEntity(page, 'lamp-switch');
  await expect(graph).toHaveAttribute('data-chosen', 'lamp-switch');

  // 3. The palette: one button per family of blocks; each block says where it would go. The switch
  // is selected: a block that reads a yes/no would be fed by it.
  const menu = page.locator('[data-auto-menu]');
  await expect(page.locator('[data-auto-palette] button:visible')).toHaveText(['Conditions', 'Mémoire', 'Temps', 'Nombres', 'Jeu']);
  await page.locator('[data-auto-family="conditions"]').click();
  await expect(menu.getByRole('menuitem')).toHaveText([/^Toutes \(ET\)/, /^Au moins une \(OU\)/, /^Au moins 2/, /^Une seule/, /^Inverser \(NON\)/]);
  await expect(menu.locator('[data-auto-where]')).toHaveText('« Interrupteur de la lampe » sélectionné : le bloc se branche à sa sortie s’il convient.');
  await expect(menu.locator('[data-auto-block="not"]')).toHaveAttribute('data-how', 'append');
  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
  await expect(page.locator('[data-auto-family="conditions"]')).toBeFocused();
  // The lamp emits nothing: the block is added backstage, in « Non reliés ».
  await selectEntity(page, 'centre-lamp');
  await page.locator('[data-auto-family="conditions"]').click();
  await expect(menu.locator('[data-auto-where]')).toContainText('le bloc attendra dans « Non reliés »');
  await menu.locator('[data-auto-block="not"]').click();
  await expect(menu).toBeHidden();
  await expect(graph).toHaveAttribute('data-nodes', '5');
  await expect(status).toContainText('ajouté en coulisses');
  const inverter = (await graph.getAttribute('data-chosen'))!;
  expect(inverter).toMatch(/^not/);

  // 4. A rule in words: « Quand l’interrupteur alors l’inverseur ».
  await page.locator('[data-auto-from]').selectOption('lamp-switch');
  await page.locator('[data-auto-to]').selectOption(`${inverter}/in`);
  await expect(page.locator('[data-auto-gate]')).toBeHidden();
  await page.locator('[data-auto-link]').click();
  await expect(graph).toHaveAttribute('data-edges', '2');
  await expect(graph).toHaveAttribute('data-groups', '2');
  await expect(status).toContainText('Quand « Interrupteur de la lampe » est actif : Faire inverser par « ');
  // The lamp is already commanded: the rule offers both sources (AND), either (OR), or the new one alone.
  await page.locator('[data-auto-from]').selectOption(inverter);
  await page.locator('[data-auto-to]').selectOption('centre-lamp/in');
  await expect(page.locator('[data-auto-gate]')).toBeVisible();
  await page.locator('[data-auto-gate]').selectOption('or');
  await page.locator('[data-auto-link]').click();
  // The rule is read back in words: the inverter says its source is inactive.
  await expect(status).toContainText('Quand « Interrupteur de la lampe » est actif ou « Interrupteur de la lampe » est inactif : Allumer « Lampe centrale ». Une porte OU a été ajoutée en coulisses');
  await expect(graph).toHaveAttribute('data-nodes', '6');
  await expect(graph).toHaveAttribute('data-edges', '4');
  await shot(page, testInfo, '01-graphe');

  // 5. A wire pulled with the mouse; a refused one says why and changes nothing.
  await selectEntity(page, 'centre-lamp');
  await page.locator('[data-auto-family="conditions"]').click();
  await menu.locator('[data-auto-block="and"]').click();
  await expect(graph).toHaveAttribute('data-nodes', '7');
  await expect(graph).toHaveAttribute('data-edges', '4');
  const gate = (await graph.getAttribute('data-chosen'))!;
  places = await ports();
  const pull = async (from: readonly number[], to: readonly number[]) => {
    const [x1, y1] = await at(from);
    const [x2, y2] = await at(to);
    await page.mouse.move(x1, y1);
    await page.mouse.down();
    await page.mouse.move((x1 + x2) / 2, (y1 + y2) / 2, { steps: 4 });
    await page.mouse.move(x2, y2, { steps: 4 });
    await page.mouse.up();
  };
  await pull(places['lamp-switch']!.out!, places[gate]!.in.b!);
  await expect(graph).toHaveAttribute('data-edges', '5');
  await expect(status).toContainText('(b)');
  // The lamp emits nothing: no wire starts from it. A block onto itself is refused in words.
  places = await ports();
  await pull(places[gate]!.out!, places[gate]!.in.a!);
  await expect(status).toHaveText('Un objet ne se commande pas lui-même.');
  await expect(graph).toHaveAttribute('data-edges', '5');

  // 6. A wire is picked near its end, cut with Suppr, and comes back with Ctrl+Z.
  places = await ports();
  const [wx, wy] = await at(places[gate]!.in.b!);
  await page.mouse.click(wx - 12, wy);
  await expect(status).toContainText('sélectionné');
  await expect(page.locator('[data-auto-cut]')).toBeEnabled();
  await page.keyboard.press('Delete');
  await expect(graph).toHaveAttribute('data-edges', '4');
  await expect(status).toContainText('coupé');
  await page.keyboard.press('Control+z');
  await expect(graph).toHaveAttribute('data-edges', '5');
  await page.keyboard.press('Control+z');
  await expect(graph).toHaveAttribute('data-edges', '4');

  // 7. The document: ordinary links and backstage blocks, nothing else.
  const room = await exportRoom(page);
  const made = room.entities.filter(entity => entity.backstage);
  expect(made.map(entity => entity.mechanism!.type).sort()).toEqual(['and', 'not', 'or']);
  const or = made.find(entity => entity.mechanism!.type === 'or')!;
  expect(or.label).toBe('Interrupteur de la lampe OU Inverser (NON)');
  expect(room.links).toEqual(expect.arrayContaining([
    { from: 'lamp-switch', to: inverter, input: 'in' },
    { from: 'lamp-switch', to: or.id, input: 'a' }, { from: inverter, to: or.id, input: 'b' }, { from: or.id, to: 'centre-lamp', input: 'in' },
  ]));
  expect(room.links).toHaveLength(4);

  // 8. While the level plays the graph stays under it, with the live values.
  await switchMode(page);
  await expect(shell).toHaveAttribute('data-automate', 'test');
  await expect(page.locator('[data-auto-rule]')).toBeHidden();
  await expect(page.locator('[data-auto-palette]')).toBeHidden();
  // Switch off: the inverter is on, so are the OR gate and the lamp (and the markings the lamp shows).
  await expect(graph).toHaveAttribute('data-active', /^[3-5]$/);
  await shot(page, testInfo, '02-test');
  // A press on the switch forces it: everything is on but the inverter; a second press releases it.
  places = await ports();
  const [sx, sy] = await at(places['lamp-switch']!.out!);
  const top = (await graph.boundingBox())!.y;
  await page.mouse.click(sx - 80, sy);
  await expect(status).toContainText('forcé à oui');
  // The commands of the node came into the bar: the graph did not move under the pointer.
  await expect(page.locator('[data-auto-node]')).toBeVisible();
  expect((await graph.boundingBox())!.y).toBe(top);
  const values = async () => {
    await graph.dispatchEvent('diagnostic');
    return JSON.parse((await graph.getAttribute('data-values'))!) as Record<string, string>;
  };
  await expect.poll(async () => (await values())[inverter]).toBe('inactif');
  expect(await values()).toMatchObject({ 'lamp-switch': 'actif', [or.id]: 'actif', 'centre-lamp': 'actif' });
  await page.mouse.click(sx - 80, sy);
  await expect(status).toContainText('relâché');
  await expect.poll(async () => (await values())[inverter]).toBe('actif');
  expect((await values())['lamp-switch']).toBe('inactif');

  // 9. Back to the editor, then « Construire » closes the atelier.
  await switchMode(page);
  await expect(shell).toHaveAttribute('data-automate', 'edit');
  await ateliers.getByRole('button', { name: 'Animer' }).click();
  await expect(shell).toHaveAttribute('data-animate', 'edit', { timeout: 20_000 });
  await expect(shell).not.toHaveAttribute('data-automate');
  await expect(page.locator('[data-auto-dock]')).toBeHidden();
  await ateliers.getByRole('button', { name: 'Automatiser' }).click();
  await expect(shell).toHaveAttribute('data-automate', 'edit');
  await expect(shell).not.toHaveAttribute('data-animate');
  await ateliers.getByRole('button', { name: 'Construire' }).click();
  await expect(shell).not.toHaveAttribute('data-automate');
  await expect(page.locator('[data-auto-dock]')).toBeHidden();
  await expect(page.locator('[data-left-tab="catalog"]')).toBeVisible();
});

test('atelier « Automatiser » : une scène câblée s’ouvre en énigmes, à 1024 × 600 comme à 1440 × 900', async ({ page }) => {
  for (const [width, height] of [[1024, 600], [1440, 900]] as const) {
    await page.setViewportSize({ width, height });
    // A fresh Studio at each size, as a direct link would give.
    await page.goto('./?page=sandbox');
    await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-robot-position', /,/);
    await openTestRoom(page, fixtureRoom('salles/logique'), { start: 'sandbox' });
    await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-robot-position', /,/);
    await switchMode(page);
    await page.locator('[data-automate-mode]').click();
    const graph = page.locator('[data-auto-graph]');
    await expect(graph).toHaveAttribute('data-nodes', '35', { timeout: 20_000 });
    await expect(graph).toHaveAttribute('data-edges', '26');
    await expect(page.locator('[data-auto-group] option')).toHaveCount(7);
    // One puzzle alone.
    const second = (await page.locator('[data-auto-group] option').nth(2).getAttribute('value'))!;
    await page.locator('[data-auto-group]').selectOption(second);
    await expect(graph).toHaveAttribute('data-groups', '1');
    await expect(graph).not.toHaveAttribute('data-nodes', '35');
    // A selection made elsewhere, outside this puzzle, brings the whole graph back.
    await selectEntity(page, (await page.locator('[data-auto-group] option').nth(1).getAttribute('value'))!);
    await expect(page.locator('[data-auto-group]')).toHaveValue('all');
    await expect(graph).toHaveAttribute('data-nodes', '35');
    // The bar and the status line stay inside the window; the page does not scroll.
    const dock = (await page.locator('[data-auto-dock]').boundingBox())!;
    expect(dock.y + dock.height).toBeLessThanOrEqual(height);
    expect(await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight)).toBeLessThanOrEqual(0);
    expect(Number(await graph.getAttribute('data-draw-ms'))).toBeLessThan(50);
  }
});

/** Opens the atelier on a scene of the Lab, in the editor. */
async function openAtelier(page: Page, scene: string) {
  await page.setViewportSize({ width: 1440, height: 900 });
  // The graph is worked on with the panel widened under the settings (q. 580: three columns by default).
  await page.addInitScript(() => { if (!localStorage.getItem('agi-r.automation-editor.v1')) localStorage.setItem('agi-r.automation-editor.v1', JSON.stringify({ wide: true })); });
  await openTestRoom(page, fixtureRoom(`salles/${scene}`), { start: 'sandbox' });
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-robot-position', /,/);
  await switchMode(page);
  await page.getByRole('group', { name: 'Ateliers' }).getByRole('button', { name: 'Automatiser' }).click();
  await expect(page.locator('.studio-shell')).toHaveAttribute('data-automate', 'edit', { timeout: 20_000 });
}
/** What the graph says of itself, and a click on a node wherever it stands (the graph is scrolled to it). */
function graphOf(page: Page) {
  const graph = page.locator('[data-auto-graph]');
  const read = async <T>(name: string) => {
    await graph.dispatchEvent('diagnostic');
    return JSON.parse((await graph.getAttribute(name))!) as T;
  };
  const ports = () => read<Ports>('data-ports');
  const place = async (id: string) => {
    const node = (await ports())[id]!;
    return node.out ? [node.out[0] - 60, node.out[1]] as const : [Object.values(node.in)[0]![0] + 60, Object.values(node.in)[0]![1] - 17] as const;
  };
  return {
    graph, ports,
    values: () => read<Record<string, string>>('data-values'),
    async press(id: string) {
      const box = (await graph.boundingBox())!;
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      for (let turn = 0; turn < 20; turn++) {
        const [x, y] = await place(id);
        const deltaX = x < 14 ? -100 : x > box.width - 14 ? 100 : 0;
        const deltaY = y < 14 ? -100 : y > box.height - 14 ? 100 : 0;
        if (!deltaX && !deltaY) break;
        // Scroll on both axes with the normal graph handler. The caller may be holding Maj
        // for its click, so do not feed that modifier into the scroll.
        await graph.dispatchEvent('wheel', { deltaX, deltaY, cancelable: true });
        await page.waitForTimeout(80);
      }
      const [x, y] = await place(id);
      await page.mouse.click(box.x + x, box.y + y);
    },
  };
}

test('atelier « Automatiser » : actions nommées, animations lancées par une règle, « est inactif », commandes du jeu pendant le test', async ({ page }, testInfo) => {
  await openAtelier(page, 'anim-eclairage');
  const view = page.locator('canvas[data-robot-model]');
  const shell = page.locator('.studio-shell');
  const status = page.locator('[data-auto-message]');
  const from = page.locator('[data-auto-from]');
  const when = page.locator('[data-auto-when]');
  const to = page.locator('[data-auto-to]');
  const { graph, ports, values, press } = graphOf(page);
  await expect(graph).toHaveAttribute('data-nodes', '13');
  await expect(graph).toHaveAttribute('data-edges', '6');

  // 1. After « alors »: actions said by what they do, objects first, then the animations.
  await from.selectOption('alarm-switch');
  await expect(when.locator('option')).toHaveText(['est actif', 'est inactif', 'est actif depuis…', 'est inactif depuis…', 'a été déclenché…']);
  expect(await to.locator('optgroup').evaluateAll(groups => groups.map(group => (group as HTMLOptGroupElement).label))).toEqual(['Objets de la salle', 'Animations, cinématiques, robot']);
  await expect(to.locator('option[value="neon-a/in"]')).toHaveText('Allumer « Néon A (lumière réelle) »');
  await expect(to.locator('option[value="power/start"]')).toHaveText('Lancer « Séquence d’allumage » (séquence) — déjà : Mise sous tension');
  await expect(to.locator('option[value="@chenillard/stop"]')).toHaveText('Arrêter « Chenillard » (animation)');

  // 2. An animation nothing commanded: the rule makes its controller backstage, as one step.
  await to.selectOption('@chenillard/stop');
  await page.locator('[data-auto-link]').click();
  await expect(status).toContainText('Quand « Alarme » est actif : Arrêter « Chenillard » (animation) (bloc ajouté en coulisses : « Contrôle · Chenillard »)');
  await expect(graph).toHaveAttribute('data-nodes', '14');
  await expect(graph).toHaveAttribute('data-edges', '7');
  await expect(graph).toHaveAttribute('data-chosen', 'controle-chenillard');
  // A controller shows « démarrer, arrêter »; « toutes les entrées » unfolds its other commands.
  expect(Object.keys((await ports())['controle-chenillard']!.in)).toEqual(['start', 'stop']);
  await page.locator('[data-auto-all]').click();
  expect(Object.keys((await ports())['controle-chenillard']!.in)).toEqual(['start', 'stop', 'reset', 'pause', 'enable', 'reverse', 'speed', 'progress']);
  await page.locator('[data-auto-all]').click();
  expect(Object.keys((await ports())['controle-chenillard']!.in)).toHaveLength(2);

  // 3. « est inactif »: an inverter is made once for that source.
  await from.selectOption('power-switch');
  await when.selectOption('off');
  await to.selectOption('@neon-panne/stop');
  await page.locator('[data-auto-link]').click();
  await expect(status).toContainText('Quand « Mise sous tension » est inactif : Arrêter « Néon défectueux » (animation) (blocs ajoutés en coulisses : « Inverse · Mise sous tension », « Contrôle · Néon défectueux »)');
  await expect(graph).toHaveAttribute('data-nodes', '16');
  await expect(graph).toHaveAttribute('data-edges', '9');

  // 4. The state of an animation as a condition; Ctrl+Z takes the whole rule back.
  await from.selectOption('@allumage');
  await expect(when.locator('option')).toHaveText(['est terminée', 'n’est pas terminée', 'est en cours', 'n’est pas en cours']);
  await when.selectOption('done');
  // A rule the room refuses says why in the atelier, and changes nothing: that light is animated already.
  await to.selectOption('emergency-light/in');
  await page.locator('[data-auto-link]').click();
  await expect(status).toContainText('Refusé — ');
  await expect(status).toContainText('Cette lumière est déjà commandée par un signal');
  await expect(graph).toHaveAttribute('data-nodes', '16');
  await to.selectOption('alarm/reset');
  await page.locator('[data-auto-link]').click();
  await expect(status).toContainText('Quand « Séquence d’allumage » (séquence) est terminée : Remettre au début « Alarme et éclairage de secours » (animation) (bloc ajouté en coulisses : « Fin · Séquence d’allumage »)');
  await expect(graph).toHaveAttribute('data-nodes', '17');
  await expect(graph).toHaveAttribute('data-edges', '10');
  await shot(page, testInfo, '03-regles');
  await page.locator('[data-edit-undo]').click();
  await expect(graph).toHaveAttribute('data-nodes', '16');
  await expect(graph).toHaveAttribute('data-edges', '9');

  // 5. The document: ordinary blocks and links; an animation that is only stopped still starts alone.
  const room = await exportRoom(page) as Awaited<ReturnType<typeof exportRoom>> & { animations: { clips: { id: string; autoplay?: boolean }[] } };
  const made = room.entities.filter(entity => ['controle-chenillard', 'controle-neon-panne'].includes(entity.id) || entity.label === 'Inverse · Mise sous tension');
  expect(made.map(entity => [entity.backstage, entity.mechanism!.type])).toEqual([[true, 'animation'], [true, 'not'], [true, 'animation']]);
  const inverter = made[1]!.id;
  expect(room.links).toEqual(expect.arrayContaining([
    { from: 'alarm-switch', to: 'controle-chenillard', input: 'stop' }, { from: 'power-switch', to: inverter, input: 'in' }, { from: inverter, to: 'controle-neon-panne', input: 'stop' },
  ]));
  expect(room.animations.clips.find(clip => clip.id === 'chenillard')!.autoplay).toBe(true);

  // 6. While the level plays: the commands of the game replace the rule.
  await switchMode(page);
  await expect(shell).toHaveAttribute('data-automate', 'test');
  await expect(page.locator('[data-auto-rule]')).toBeHidden();
  await expect(page.locator('[data-auto-test]')).toBeVisible();
  // The switch is off: its inverter stops the defective neon at once; the chaser runs alone.
  await expect(view).toHaveAttribute('data-animation-clips', /neon-panne:idle chenillard:playing/);
  const pause = page.locator('[data-auto-pause]');
  await expect(page.locator('[data-auto-step]')).toBeDisabled();
  await pause.click();
  await expect(pause).toHaveAttribute('aria-pressed', 'true');
  await expect(pause).toHaveText('Reprendre');
  await expect(status).toContainText('Jeu en pause');
  await page.locator('[data-auto-step]').click();
  await pause.click();
  await expect(pause).toHaveAttribute('aria-pressed', 'false');
  await page.locator('[data-auto-speed]').selectOption('2');
  await expect(view).toHaveAttribute('data-time-scale', '2');

  // 7. « Lancer… »: a clip its controller holds back is started by what triggers it — and the new rule stops the chaser.
  expect(await page.locator('[data-auto-play] option').allInnerTexts()).toEqual(['Lancer…', 'Séquence d’allumage', 'Néon défectueux', 'Chenillard', 'Alarme et éclairage de secours']);
  await page.locator('[data-auto-play]').selectOption('alarme');
  await expect(status).toContainText('« Alarme et éclairage de secours » lancée par ce qui la déclenche : « Alarme » est tenu actif (⚑)');
  await expect(view).toHaveAttribute('data-animation-clips', /chenillard:idle alarme:playing/);
  expect(await values()).toMatchObject({ 'alarm-switch': 'actif', alarm: 'actif' });

  // 8. A controller picked in the graph: its commands come in the bar.
  const strip = page.locator('[data-auto-node]');
  await press('controle-chenillard');
  await expect(strip.locator('strong')).toHaveText('Contrôle · Chenillard');
  await expect(strip.getByRole('button')).toHaveText(['Lancer', 'Arrêter', 'Pause', 'Début']);
  await expect(strip.locator('[data-auto-node-value]')).toHaveText('en attente');
  await strip.getByRole('button', { name: 'Lancer' }).click();
  await expect(status).toContainText('« Chenillard » lancée à la main');
  await expect(strip.locator('[data-auto-node-value]')).toContainText('en cours à');
  await strip.getByRole('button', { name: 'Pause' }).click();
  await expect(strip.locator('[data-auto-node-value]')).toContainText('en pause à');
  await strip.getByRole('button', { name: 'Arrêter' }).click();
  await expect(strip.locator('[data-auto-node-value]')).toHaveText('en attente');

  // 9. A yes/no node: forced from the bar, released from the bar.
  await press('alarm-switch');
  await expect(status).toContainText('« Alarme » relâché');
  await expect(strip.getByRole('button')).toHaveText(['Actif', 'Inactif', 'Relâcher']);
  await expect(strip.locator('[data-auto-node-value]')).toHaveText('inactif');
  await expect(view).toHaveAttribute('data-animation-clips', /alarme:idle/);
  await strip.getByRole('button', { name: 'Actif', exact: true }).click();
  await expect(strip.locator('[data-auto-node-value]')).toHaveText('actif ⚑ forcé');
  await expect(view).toHaveAttribute('data-animation-clips', /alarme:playing/);
  await shot(page, testInfo, '04-test-commandes');
  await strip.getByRole('button', { name: 'Relâcher' }).click();
  await expect(strip.locator('[data-auto-node-value]')).toHaveText('inactif');

  // 10. Back to the editor: the rule comes back, nothing of the test is left in the room.
  await switchMode(page);
  await expect(shell).toHaveAttribute('data-automate', 'edit');
  await expect(page.locator('[data-auto-test]')).toBeHidden();
  await expect(page.locator('[data-auto-rule]')).toBeVisible();
  await expect(graph).toHaveAttribute('data-nodes', '16');
});

test('atelier « Automatiser » : pendant le test, un nombre se tient à une valeur et une animation qui suit son signal se lance par lui', async ({ page }) => {
  await openAtelier(page, 'anim-convoyeur');
  const view = page.locator('canvas[data-robot-model]');
  const status = page.locator('[data-auto-message]');
  const strip = page.locator('[data-auto-node]');
  const { values, press } = graphOf(page);
  await switchMode(page);
  await expect(page.locator('.studio-shell')).toHaveAttribute('data-automate', 'test');

  // A selector emits a number: it is held at the value typed in the bar.
  await press('speed-selector');
  await expect(status).toContainText('« Vitesse du convoyeur » émet un nombre');
  const before = (await values())['speed-selector'];
  await strip.locator('[data-auto-number]').fill('2');
  await strip.getByRole('button', { name: 'Tenir' }).click();
  await expect(status).toContainText('« Vitesse du convoyeur » tenu à cran 2 (⚑)');
  await expect(strip.locator('[data-auto-node-value]')).toHaveText('cran 2 ⚑ forcé');
  // The gear after it follows: 2 × 0,4.
  await expect.poll(async () => (await values()).speed).toBe('0.8');
  await strip.getByRole('button', { name: 'Relâcher' }).click();
  await expect.poll(async () => (await values())['speed-selector']).toBe(before);

  // « Barrière » follows its switch: starting it holds the switch; stopping it gives the switch back.
  await page.locator('[data-auto-play]').selectOption('barriere');
  await expect(status).toContainText('« Barrière » est tenu actif (⚑)');
  await expect(view).toHaveAttribute('data-animation-clips', /barriere:(playing|done)/);
  expect((await values())['barrier-switch']).toBe('actif');
  await press('barrier-ctrl');
  await strip.getByRole('button', { name: 'Arrêter' }).click();
  await expect(status).toContainText('arrêtée');
  await expect.poll(async () => (await values())['barrier-switch']).toBe('inactif');
  await expect(view).toHaveAttribute('data-animation-clips', /barriere:idle/);
});

test('atelier « Automatiser » : un bloc de la palette s’insère sur le fil sélectionné, ou se branche à la sortie du nœud', async ({ page }, testInfo) => {
  await openAtelier(page, 'lampe');
  const { graph, ports } = graphOf(page);
  const status = page.locator('[data-auto-message]');
  const menu = page.locator('[data-auto-menu]');
  const pickWire = async () => {
    const box = (await graph.boundingBox())!;
    const [x, y] = Object.values((await ports())['centre-lamp']!.in)[0]!;
    await page.mouse.click(box.x + x - 12, box.y + y);
    await expect(status).toContainText('Fil sélectionné');
  };
  await expect(graph).toHaveAttribute('data-nodes', '4');
  await expect(graph).toHaveAttribute('data-edges', '1');

  // 1. A wire is picked: the blocks that fit it say so; a comparator reads a number and does not.
  await pickWire();
  await page.locator('[data-auto-family="time"]').click();
  await expect(menu.locator('[data-auto-where]')).toHaveText('Fil « Interrupteur de la lampe → Lampe centrale » sélectionné : le bloc s’y insère s’il convient.');
  await expect(menu.locator('[data-auto-block="hold"]')).toHaveAttribute('data-how', 'insert');
  await expect(menu.locator('[data-auto-entry="Temps"] > em')).toHaveText('s’insère sur le fil');
  await expect(menu.locator('[data-auto-entry="Temps"] [role="menuitem"]')).toHaveText(['Après N s', 'Pendant N s', 'Toutes les N s']);
  await shot(page, testInfo, '05-palette');
  await page.locator('[data-auto-family="numbers"]').click();
  await expect(menu.locator('[data-auto-block="compare"]')).toHaveAttribute('data-how', 'free');
  await expect(menu.locator('[data-auto-block="to-number"]')).toHaveAttribute('data-how', 'append');
  // The menu closes on a press elsewhere, and the wire stays picked.
  await page.locator('[data-auto-count]').click();
  await expect(menu).toBeHidden();
  await expect(page.locator('[data-auto-cut]')).toBeEnabled();

  // 2. The timer takes the place of the wire, in one step: switch → timer → lamp.
  await page.locator('[data-auto-family="time"]').click();
  await menu.locator('[data-auto-block="hold"]').click();
  await expect(graph).toHaveAttribute('data-nodes', '5');
  await expect(graph).toHaveAttribute('data-edges', '2');
  const timer = (await graph.getAttribute('data-chosen'))!;
  // The block is named as its button in the palette.
  await expect(status).toHaveText(`« Attente » inséré entre « Interrupteur de la lampe » et « Lampe centrale », en coulisses. Ses réglages sont à droite.`);
  // No wire is picked any more; the block is: the same button removes it.
  await expect(page.locator('[data-auto-cut]')).toHaveText('Retirer le bloc');
  await expect(page.locator('[data-auto-cut]')).toBeEnabled();

  // 3. The timer is selected: the next block is fed by its output, and asks for its other input.
  await page.locator('[data-auto-family="conditions"]').click();
  await expect(menu.locator('[data-auto-where]')).toHaveText('« Attente » sélectionné : le bloc se branche à sa sortie s’il convient.');
  await menu.locator('[data-auto-block="and"]').click();
  await expect(graph).toHaveAttribute('data-edges', '3');
  const gate = (await graph.getAttribute('data-chosen'))!;
  await expect(status).toContainText('branché à la sortie de « Attente », en coulisses. Reliez son autre entrée (b). Tirez ensuite un fil de sa sortie.');

  // 4. The document: two backstage blocks and three ordinary links.
  let room = await exportRoom(page);
  expect(room.entities.filter(entity => entity.backstage).map(entity => entity.id).sort()).toEqual([gate, timer].sort());
  expect(room.links).toEqual(expect.arrayContaining([
    { from: 'lamp-switch', to: timer, input: 'in' }, { from: timer, to: 'centre-lamp', input: 'in' }, { from: timer, to: gate, input: 'a' },
  ]));
  expect(room.links).toHaveLength(3);

  // 5. One step of history each: the room is back as it was.
  await page.locator('[data-edit-undo]').click();
  await expect(graph).toHaveAttribute('data-edges', '2');
  await page.locator('[data-edit-undo]').click();
  await expect(graph).toHaveAttribute('data-nodes', '4');
  await expect(graph).toHaveAttribute('data-edges', '1');
  room = await exportRoom(page);
  expect(room.links).toEqual([{ from: 'lamp-switch', to: 'centre-lamp', input: 'in' }]);

  // 6. In a narrow window the families fold into one « + Bloc » button that lists them all; the bar keeps its two lines.
  await page.setViewportSize({ width: 1024, height: 600 });
  await expect(page.locator('[data-auto-palette] button:visible')).toHaveCount(1);
  await page.getByRole('button', { name: 'Ajouter un bloc' }).click();
  await expect(menu.locator('.auto-menu-family')).toHaveText(['Conditions', 'Mémoire', 'Temps', 'Nombres', 'Jeu']);
  await expect(menu.locator('[data-auto-block]')).toHaveCount(20);
  // After the blocks, the way to « Animer »: a sequence is not a block (AT-20).
  await expect(menu.getByRole('menuitem').last()).toHaveText('Ouvrir « Animer »');
  expect((await page.locator('.auto-bar').boundingBox())!.height).toBeLessThanOrEqual(72);
  expect(await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight)).toBeLessThanOrEqual(0);
  await page.keyboard.press('ArrowDown');
  await expect(menu.locator('[data-auto-block="or"]')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
});

test('atelier « Automatiser » : durée et valeur dans la phrase, bloc « Combiner » changé sur place, blocs de temps et de comptage en jeu', async ({ page }, testInfo) => {
  await openAtelier(page, 'automates');
  const { graph, values, press } = graphOf(page);
  const status = page.locator('[data-auto-message]');
  const menu = page.locator('[data-auto-menu]');
  const undo = page.locator('[data-edit-undo]');
  // Seven puzzles: four cells and the three lamps the level drives by itself.
  await expect(graph).toHaveAttribute('data-nodes', '23');
  await expect(graph).toHaveAttribute('data-edges', '16');
  await expect(graph).toHaveAttribute('data-groups', '7');
  await page.locator('[data-auto-family="time"]').click();
  await shot(page, testInfo, '06-blocs');
  await page.keyboard.press('Escape');

  // 1. A yes/no sets a number: the sentence asks for the two values and makes a « Valeur » block.
  await page.locator('[data-auto-from]').selectOption('fast-switch');
  await expect(page.locator('[data-auto-valued]')).toBeHidden();
  await page.locator('[data-auto-to]').selectOption('product/b');
  await expect(page.locator('[data-auto-valued]')).toBeVisible();
  await expect(page.locator('[data-auto-gate]')).toBeHidden();
  await page.locator('[data-auto-high]').fill('4');
  await page.locator('[data-auto-low]').fill('2');
  await page.locator('[data-auto-link]').click();
  await expect(status).toContainText('Quand « Interrupteur « rapide » » est actif : Régler « Valeur × cran » (b) à 4 (sinon 2), à la place de « Bouton à trois crans »');
  await expect(graph).toHaveAttribute('data-nodes', '24');
  await undo.click();
  await expect(graph).toHaveAttribute('data-nodes', '23');

  // 2. « pendant 2 s »: the duration shows when asked; a pulse timer is made with the OR gate, in one step.
  await page.locator('[data-auto-from]').selectOption('count-button');
  await page.locator('[data-auto-to]').selectOption('flip-lamp/in');
  // How long the action holds is asked from « + … »: the choice then stands after the action.
  await expect(page.locator('[data-auto-during]')).toBeHidden();
  await expect(page.locator('[data-auto-hold]')).toBeHidden();
  await page.locator('[data-auto-add]').selectOption('during');
  await expect(page.locator('[data-auto-hold]')).toHaveValue('during');
  await page.locator('[data-auto-during]').fill('2');
  await page.locator('[data-auto-gate]').selectOption('or');
  await shot(page, testInfo, '07-duree');
  await page.locator('[data-auto-link]').click();
  await expect(status).toContainText('Quand « Allumée, éteinte » est actif ou « Bouton « +1 » » est actif (pendant 2 s) : Allumer « Voyant à bascule ». Une porte OU a été ajoutée en coulisses (bloc ajouté en coulisses : « Pendant 2 s · Bouton « +1 » »)');
  await expect(graph).toHaveAttribute('data-nodes', '25');
  await undo.click();
  await expect(graph).toHaveAttribute('data-nodes', '23');
  await expect(graph).toHaveAttribute('data-edges', '16');

  // 3. A « Combiner » block changes its rule in place.
  const combine = page.locator('[data-auto-combine]');
  await expect(combine).toBeHidden();
  await page.locator('[data-auto-family="conditions"]').click();
  await menu.locator('[data-auto-block="and"]').click();
  await expect(combine).toBeVisible();
  await expect(combine).toHaveValue('and');
  await combine.selectOption('xor');
  await expect(status).toContainText('« Une seule » est maintenant actif quand une seule de ses entrées l’est.');
  let room = await exportRoom(page);
  expect(room.entities.filter(entity => entity.mechanism?.type === 'xor').map(entity => entity.label)).toEqual(['Une seule']);
  await undo.click();
  await undo.click();
  await expect(graph).toHaveAttribute('data-nodes', '23');
  room = await exportRoom(page);
  expect(room.links).toHaveLength(16);

  // 4. The level plays: a beacon blinks by itself, the level says it has started.
  await switchMode(page);
  await expect(page.locator('.studio-shell')).toHaveAttribute('data-automate', 'test');
  await expect.poll(async () => (await values())['running-lamp']).toBe('actif');
  // (At normal speed: the graph reads the values four times a second, the beacon changes twice.)
  // Read every 130 ms: the default pace of a poll settles at one reading a second, the very
  // cycle of the beacon, and could then see the same half of it every time.
  const seen = new Set<string>();
  await expect.poll(async () => { seen.add((await values()).beacon!); return seen.size; }, { timeout: 8_000, intervals: [130] }).toBe(2);
  await page.locator('[data-auto-speed]').selectOption('2');
  // The door opens for four seconds of the game, although the plate stays held.
  await press('pulse-plate');
  await expect.poll(async () => (await values())['pulse-door']).toBe('actif');
  await expect.poll(async () => (await values())['pulse-door'], { timeout: 10_000 }).toBe('inactif');
  expect((await values())['pulse-plate']).toContain('actif');
  // Each arrival flips the lamp; each press counts.
  await press('flip-plate');
  await expect.poll(async () => (await values())['flip-lamp']).toBe('actif');
  await press('flip-plate');
  await press('flip-plate');
  await expect.poll(async () => (await values())['flip-lamp']).toBe('inactif');
  for (let index = 0; index < 3; index++) {
    await press('count-button');
    await expect.poll(async () => (await values()).total).toContain(String(index + 1));
    await press('count-button');
  }
  await expect.poll(async () => (await values())['three-lamp']).toBe('actif');
});

test('atelier « Automatiser » : phrase à plusieurs conditions, seuil, « N fois », « sinon » ; règles relues, points à vérifier, bloc retiré, graphe en grand, « Pourquoi ce nœud ? »', async ({ page }, testInfo) => {
  await openAtelier(page, 'automates');
  const { graph, values, press } = graphOf(page);
  const status = page.locator('[data-auto-message]');
  const undo = page.locator('[data-edit-undo]');
  const rules = page.locator('[data-auto-rules]');
  const read = page.locator('[data-auto-read]');
  const cut = page.locator('[data-auto-cut]');
  const details = async () => {
    await graph.dispatchEvent('diagnostic');
    return JSON.parse((await graph.getAttribute('data-details'))!) as Record<string, string>;
  };
  await expect(graph).toHaveAttribute('data-nodes', '23');
  await expect(page.locator('[data-auto-count]')).toHaveText('23 nœuds · 16 fils · salle 29/500 objets, 16/150 fils');
  // 0. Each block writes its setting on its node, not the name of its type.
  expect(await details()).toMatchObject({ pulse: 'pendant 4 s', three: '= 3', six: '≥ 6', blinker: 'toutes les 1 s', product: 'A × B', started: 'le niveau a commencé', 'all-done': 'objectifs atteints' });

  // 1. One sentence: « N fois », a number read by a value to reach, « ou », « et le garder », « sinon ».
  const first = page.locator('[data-auto-term="when"]').first();
  const step = page.locator('[data-auto-term="do"]').first();
  await first.locator('[data-auto-from]').selectOption('count-button');
  await expect(first.locator('[data-auto-times]')).toBeHidden();
  await first.locator('[data-auto-when]').selectOption('times');
  await first.locator('[data-auto-times]').fill('2');
  await page.locator('[data-auto-add]').selectOption('or');
  const second = page.locator('[data-auto-term="when"][data-index="1"]');
  await second.locator('[data-auto-from]').selectOption('total');
  // A number: it commands by its value, or becomes a yes/no by a value to reach.
  await expect(second.locator('[data-auto-when] option')).toHaveText(['par sa valeur', 'vaut', 'vaut au moins', 'vaut au plus', 'est entre', 'vaut autant que…', 'vaut au moins autant que…', 'vaut au plus autant que…']);
  await expect(second.locator('[data-auto-compared]')).toBeHidden();
  await second.locator('[data-auto-when]').selectOption('at-least');
  await second.locator('[data-auto-value]').fill('5');
  await step.locator('[data-auto-to]').selectOption('beacon/in');
  await page.locator('[data-auto-add]').selectOption('keep');
  await expect(step.locator('[data-auto-hold]')).toHaveValue('keep');
  await step.locator('[data-auto-gate]').selectOption('replace');
  await page.locator('[data-auto-add]').selectOption('else');
  const other = page.locator('[data-auto-term="else"]');
  await other.locator('[data-auto-to]').selectOption('product-lamp/in');
  await other.locator('[data-auto-gate]').selectOption('or');
  // The sentence grew by one line of the bar, no more.
  expect((await page.locator('.auto-bar').boundingBox())!.height).toBeLessThanOrEqual(104);
  await shot(page, testInfo, '08-phrase');
  await page.locator('[data-auto-link]').click();
  await expect(status).toHaveText('Quand « Bouton « +1 » » a été déclenché 2 fois ou « Total des appuis » vaut au moins 5 : Allumer « Balise clignotante » et le garder, à la place de « Clignoteur 1 s ». Sinon : Allumer « Voyant « 6 ou plus » ». Une porte OU a été ajoutée en coulisses (5 blocs ajoutés en coulisses). Ctrl+Z pour revenir.');
  // A counter of times, a comparator, a gate, a memory, an inverter, and the gate of « sinon »: one step of history.
  await expect(graph).toHaveAttribute('data-nodes', '29');
  await expect(page.locator('[data-auto-count]')).toContainText('salle 35/500 objets');
  // The bar is back to one condition and one action.
  await expect(page.locator('.auto-term')).toHaveCount(2);
  let room = await exportRoom(page);
  expect(room.entities.filter(entity => entity.backstage && !['pulse', 'flip', 'total', 'three', 'speed', 'product', 'six', 'blinker', 'started', 'all-done'].includes(entity.id)).map(entity => entity.mechanism?.type).sort())
    .toEqual(['compare', 'latch', 'not', 'or', 'or', 'sequence']);
  const keep = room.entities.find(entity => entity.label === 'Garde · Balise clignotante')!.id;
  const either = room.links.find(link => link.to === keep)!.from;
  expect(room.links).toEqual(expect.arrayContaining([{ from: either, to: keep, input: 'set' }, { from: keep, to: 'beacon', input: 'in' }]));

  // 2. The rules read back, puzzle by puzzle; a sentence shows its wire in the graph.
  await expect(rules).toBeHidden();
  await read.click();
  await expect(rules).toBeVisible();
  await expect(rules.locator('[data-auto-sentence]')).toHaveCount(7);
  await expect(rules.locator('[data-auto-sentence="pulse-door/in"]')).toHaveText('Quand « Plaque de la porte » est actif : Ouvrir « Porte temporisée » pendant 4 s');
  await expect(rules.locator('[data-auto-sentence="flip-lamp/in"]')).toHaveText('Quand « Plaque à bascule » est actif : Allumer « Voyant à bascule » en l’inversant à chaque fois');
  await expect(rules.locator('[data-auto-sentence="beacon/in"]')).toHaveText('Quand « Bouton « +1 » » a été déclenché 2 fois ou « Total des appuis » vaut au moins 5 : Allumer « Balise clignotante » et le garder');
  await expect(rules.locator('[data-auto-sentence="product-lamp/in"]')).toHaveText('Quand « Valeur × cran » vaut au moins 6 ou (« Bouton « +1 » » n’a pas été déclenché 2 fois et « Total des appuis » vaut moins de 5) : Allumer « Voyant « 6 ou plus » »');
  await shot(page, testInfo, '09-regles');
  await rules.locator('[data-auto-sentence="beacon/in"]').click();
  await expect(rules).toBeHidden();
  await expect(read).toHaveAttribute('aria-pressed', 'false');
  await expect(status).toContainText('Règle — Quand « Bouton « +1 » » a été déclenché 2 fois');
  await expect(cut).toHaveText('Couper le fil');
  await expect(cut).toBeEnabled();

  // 3. A block is removed from the graph: the wire it stood on is sewn back. « Suppr » does the same.
  await selectEntity(page, keep);
  await expect(graph).toHaveAttribute('data-chosen', keep);
  await expect(cut).toHaveText('Retirer le bloc');
  await cut.click();
  await expect(status).toContainText('« Garde · Balise clignotante » retiré : « 2 fois · Bouton « +1 » OU Total des appuis ≥ 5 » commande de nouveau « Balise clignotante » directement.');
  await expect(graph).toHaveAttribute('data-nodes', '28');
  room = await exportRoom(page);
  expect(room.links).toEqual(expect.arrayContaining([{ from: either, to: 'beacon', input: 'in' }]));
  await undo.click();
  await expect(graph).toHaveAttribute('data-nodes', '29');

  // 4. What looks unfinished is counted on « Règles » and listed on top; a line shows its block.
  // The beacon was taken from its blinker: the blinker now commands nothing, and that is said.
  const badge = page.locator('[data-auto-warnings]');
  await expect(badge).toHaveText('1');
  await graph.click({ position: { x: 5, y: 5 } });
  await page.locator('[data-auto-family="conditions"]').click();
  await page.locator('[data-auto-menu] [data-auto-block="not"]').click();
  const loose = (await graph.getAttribute('data-chosen'))!;
  await expect(badge).toHaveText('3');
  await read.click();
  await expect(rules.locator('.auto-warnings h4')).toHaveText('À vérifier (3)');
  await expect(rules.locator('[data-auto-warn]')).toHaveText([
    '« Clignoteur 1 s » ne commande rien : son résultat ne sert à aucune règle.',
    '« Inverser (NON) » : son entrée « entrée » n’est pas reliée.', '« Inverser (NON) » ne commande rien : son résultat ne sert à aucune règle.',
  ]);
  await rules.locator('[data-auto-warn]').nth(1).click();
  await expect(rules).toBeHidden();
  await expect(graph).toHaveAttribute('data-chosen', loose);
  await cut.click();
  await expect(status).toContainText('« Inverser (NON) » retiré.');
  await expect(badge).toHaveText('1');
  await expect(graph).toHaveAttribute('data-nodes', '29');

  // The split layout is available with the 2D plan.
  await page.locator('[data-auto-plan-toggle]').click();
  const height = async (selector: string) => (await page.locator(selector).boundingBox())!.height;
  const before = await height('[data-auto-graph]');
  await page.locator('[data-auto-big]').click();
  await expect(page.locator('.studio-shell')).toHaveAttribute('data-auto-large', '');
  await expect.poll(() => height('.stage')).toBeLessThanOrEqual(112);
  expect(await height('[data-auto-graph]')).toBeGreaterThan(before + 150);
  expect(await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight)).toBeLessThanOrEqual(0);
  await shot(page, testInfo, '11-grand');

  // 6. The level plays, the graph still large: two presses light the beacon, and it stays.
  await switchMode(page);
  await expect(page.locator('.studio-shell')).toHaveAttribute('data-automate', 'test');
  expect(await height('[data-auto-graph]')).toBeGreaterThan(300);
  // « Pourquoi ce nœud ? »: while it is on, a click explains and forces nothing.
  const why = page.locator('[data-auto-why]');
  const box = page.locator('[data-auto-why-box]');
  await expect(box).toBeHidden();
  await why.click();
  await expect(why).toHaveAttribute('aria-pressed', 'true');
  await expect(box).toContainText('Cliquez un nœud du graphe');
  // The explanation stands beside the graph, which keeps every column in sight once fitted.
  await page.locator('[data-auto-fit]').click();
  await press('beacon');
  await expect(box.locator('h4')).toHaveText('Pourquoi « Balise clignotante » ?');
  await expect(box.locator('[data-why-summary]')).toHaveAttribute('data-why-summary', 'blocking');
  await expect(box).toContainText('Garde · Balise clignotante');
  expect((await values()).beacon).toBe('inactif');
  await shot(page, testInfo, '10-pourquoi');
  await page.locator('[data-auto-why-close]').click();
  await expect(box).toBeHidden();
  await expect(why).toHaveAttribute('aria-pressed', 'false');
  for (let index = 0; index < 2; index++) {
    await press('count-button');
    await expect.poll(async () => (await values()).total).toContain(String(index + 1));
    await press('count-button');
  }
  await expect.poll(async () => (await values()).beacon).toBe('actif');
  // The rules while the level plays: those whose condition holds are marked.
  await read.click();
  await expect(rules.locator('[data-auto-sentence="beacon/in"]')).toHaveAttribute('data-active', 'true');
  await expect(rules.locator('[data-auto-sentence="pulse-door/in"]')).not.toHaveAttribute('data-active', 'true');
  await read.click();
  // Back to the editor: the explanation and the marks go with the test.
  await switchMode(page);
  await expect(page.locator('.studio-shell')).toHaveAttribute('data-automate', 'edit');
  await expect(why).toBeHidden();
  await page.locator('[data-auto-big]').click();
  await expect(page.locator('.studio-shell')).not.toHaveAttribute('data-auto-large', '');
});

test('atelier « Automatiser » : portes à plus de deux entrées, « au moins 2 », un nombre comparé à un autre, fil lâché sur une porte', async ({ page }, testInfo) => {
  await openAtelier(page, 'combinaisons');
  const { graph, ports, values, press } = graphOf(page);
  const status = page.locator('[data-auto-message]');
  const undo = page.locator('[data-edit-undo]');
  const rules = page.locator('[data-auto-rules]');
  const read = page.locator('[data-auto-read]');
  const details = async () => {
    await graph.dispatchEvent('diagnostic');
    return JSON.parse((await graph.getAttribute('data-details'))!) as Record<string, string>;
  };
  await expect(graph).toHaveAttribute('data-nodes', '14');
  await expect(graph).toHaveAttribute('data-edges', '16');
  await expect(graph).toHaveAttribute('data-groups', '2');
  // 0. A gate says its rule, a comparator the number it is compared with; a free fourth input is folded.
  expect(await details()).toMatchObject({ two: 'au moins 2', single: 'une seule', all: 'toutes', enough: '≥ Seuil : 2 ou 3' });
  expect(Object.keys((await ports()).two!.in)).toEqual(['a', 'b', 'c']);
  expect(Object.keys((await ports()).enough!.in)).toEqual(['in', 'with']);
  await read.click();
  await expect(rules.locator('[data-auto-sentence]')).toHaveText([
    'Quand au moins 2 de ces 3 conditions sont vraies : « Interrupteur A » est actif, « Interrupteur B » est actif, « Interrupteur C » est actif : Allumer « Voyant « deux sur trois » »',
    'Quand une seule de ces 3 conditions est vraie : « Interrupteur A » est actif, « Interrupteur B » est actif, « Interrupteur C » est actif : Allumer « Voyant « une seule » »',
    'Quand « Interrupteur A » est actif et « Interrupteur B » est actif et « Interrupteur C » est actif : Ouvrir « Porte « les trois » »',
    'Quand « Bouton à trois crans » vaut au moins autant que « Seuil : 2 ou 3 » : Allumer « Voyant « assez haut » »',
  ]);
  await shot(page, testInfo, '12-combiner');
  await read.click();
  await expect(rules).toBeHidden();

  // 1. A wire dropped on a gate whose shown inputs are taken: it opens the next one.
  const at = async ([x, y]: readonly number[]) => {
    const box = (await graph.boundingBox())!;
    return [box.x + x!, box.y + y!] as const;
  };
  let places = await ports();
  // (The gate « une seule » is the source: it stands in sight, where the second puzzle is below the fold.)
  const [x1, y1] = await at(places.single!.out!);
  const [x2, y2] = await at([places.two!.out![0] - 60, places.two!.out![1]]);
  await page.mouse.move(x1, y1);
  await page.mouse.down();
  await page.mouse.move((x1 + x2) / 2, (y1 + y2) / 2, { steps: 4 });
  await page.mouse.move(x2, y2, { steps: 4 });
  await page.mouse.up();
  await expect(graph).toHaveAttribute('data-edges', '17');
  await expect(status).toContainText('(d)');
  places = await ports();
  expect(Object.keys(places.two!.in)).toEqual(['a', 'b', 'c', 'd']);
  await undo.click();
  await expect(graph).toHaveAttribute('data-edges', '16');

  // 2. « Combiner » on the node: how many inputs it takes, without touching a wire.
  const combine = page.locator('[data-auto-combine]');
  // Its list takes the place of the families of the palette: the bar keeps its height, so the graph stays under the pointer — on a narrow panel too.
  for (const size of [{ width: 1024, height: 600 }, { width: 1440, height: 900 }]) {
    await page.setViewportSize(size);
    await selectEntity(page, 'two-lamp');
    await expect(combine).toBeHidden();
    await page.waitForTimeout(150);
    const top = (await graph.boundingBox())!.y;
    await selectEntity(page, 'two');
    await expect(combine).toBeVisible();
    await expect(page.locator('[data-auto-family="logic"]')).toBeHidden();
    await expect(page.locator('[data-auto-family=""]')).toBeVisible();
    await page.waitForTimeout(150);
    expect((await graph.boundingBox())!.y).toBe(top);
  }
  await expect(combine).toHaveValue('or:2');
  await expect(combine.locator('option')).toHaveCount(5);
  await combine.selectOption('or:3');
  await expect(status).toContainText('Ses fils n’ont pas changé.');
  expect((await details()).two).toBe('au moins 3');
  let room = await exportRoom(page) as unknown as { entities: { id: string; backstage?: boolean; mechanism?: { type: string; atLeast?: number; mode?: string } }[]; links: { from: string; to: string; input: string }[] };
  expect(room.entities.find(entity => entity.id === 'two')!.mechanism).toEqual({ type: 'or', atLeast: 3 });
  await undo.click();
  expect((await details()).two).toBe('au moins 2');

  // 3. The sentence: three conditions, two of which are enough — one gate, not a chain.
  const first = page.locator('[data-auto-term="when"]').first();
  const step = page.locator('[data-auto-term="do"]').first();
  await first.locator('[data-auto-from]').selectOption('switch-a');
  await page.locator('[data-auto-add]').selectOption('or');
  const second = page.locator('[data-auto-term="when"][data-index="1"]');
  await second.locator('[data-auto-from]').selectOption('switch-b');
  // « Au moins N » needs a third condition to mean something.
  await expect(second.locator('[data-auto-join] option')).toHaveText(['et', 'ou']);
  await page.locator('[data-auto-add]').selectOption('or');
  const third = page.locator('[data-auto-term="when"][data-index="2"]');
  await third.locator('[data-auto-from]').selectOption('high-switch');
  await expect(second.locator('[data-auto-join] option')).toHaveText(['et', 'ou', 'ou — 2 au moins']);
  await second.locator('[data-auto-join]').selectOption('least-2');
  await expect(third.locator('[data-auto-join]')).toHaveValue('least-2');
  await step.locator('[data-auto-to]').selectOption('single-lamp/in');
  await step.locator('[data-auto-gate]').selectOption('replace');
  await page.locator('[data-auto-link]').click();
  await expect(status).toContainText('Quand au moins 2 de ces 3 conditions sont vraies : « Interrupteur A » est actif, « Interrupteur B » est actif, « Interrupteur « seuil haut » » est actif : Allumer « Voyant « une seule » », à la place de « Une seule » (bloc ajouté en coulisses : « Au moins 2 de 3 · Interrupteur A… »). Ctrl+Z pour revenir.');
  await expect(graph).toHaveAttribute('data-nodes', '15');
  room = await exportRoom(page) as unknown as typeof room;
  const made = room.entities.filter(entity => entity.backstage && !['two', 'single', 'all', 'threshold', 'enough'].includes(entity.id));
  expect(made.map(entity => entity.mechanism)).toEqual([{ type: 'or', atLeast: 2 }]);
  expect(room.links.filter(link => link.to === made[0]!.id)).toEqual([
    { from: 'switch-a', to: made[0]!.id, input: 'a' }, { from: 'switch-b', to: made[0]!.id, input: 'b' }, { from: 'high-switch', to: made[0]!.id, input: 'c' },
  ]);
  await undo.click();
  await expect(graph).toHaveAttribute('data-nodes', '14');

  // 4. The sentence: a number against another number.
  await first.locator('[data-auto-from]').selectOption('level-button');
  await expect(first.locator('[data-auto-other]')).toBeHidden();
  await first.locator('[data-auto-when]').selectOption('at-most-as');
  await expect(first.locator('[data-auto-other]')).toBeVisible();
  await expect(first.locator('[data-auto-compared]')).toBeHidden();
  await expect(first.locator('[data-auto-other] option')).toHaveText(['Choisir un nombre…', 'Seuil : 2 ou 3']);
  await first.locator('[data-auto-other]').selectOption('threshold');
  await step.locator('[data-auto-to]').selectOption('single-lamp/in');
  await step.locator('[data-auto-gate]').selectOption('replace');
  await shot(page, testInfo, '13-autant-que');
  await page.locator('[data-auto-link]').click();
  await expect(status).toContainText('Quand « Bouton à trois crans » vaut au plus autant que « Seuil : 2 ou 3 » : Allumer « Voyant « une seule » »');
  room = await exportRoom(page) as unknown as typeof room;
  const compared = room.entities.filter(entity => entity.backstage && entity.mechanism?.type === 'compare' && entity.id !== 'enough');
  expect(compared.map(entity => entity.mechanism!.mode)).toEqual(['at-most']);
  expect(room.links.filter(link => link.to === compared[0]!.id)).toEqual(expect.arrayContaining([
    { from: 'level-button', to: compared[0]!.id, input: 'in' }, { from: 'threshold', to: compared[0]!.id, input: 'with' },
  ]));
  await undo.click();
  await expect(graph).toHaveAttribute('data-nodes', '14');

  // 5. In play: one switch, then two, then three; the button against the threshold that moves.
  await switchMode(page);
  await expect(page.locator('.studio-shell')).toHaveAttribute('data-automate', 'test');
  const lit = async () => { const now = await values(); return [now['single-lamp'], now['two-lamp'], now['all-door']]; };
  await press('switch-a');
  await expect.poll(lit).toEqual(['actif', 'inactif', 'inactif']);
  await press('switch-c');
  await expect.poll(lit).toEqual(['inactif', 'actif', 'inactif']);
  await press('switch-b');
  await expect.poll(lit).toEqual(['inactif', 'actif', 'actif']);
  await expect.poll(async () => (await values())['enough-lamp']).toBe('inactif');
  // The button emits a number: it is held at cran 2, the threshold while its switch is down.
  await press('level-button');
  const strip = page.locator('[data-auto-node]');
  await strip.locator('[data-auto-number]').fill('2');
  await strip.getByRole('button', { name: 'Tenir' }).click();
  await expect.poll(async () => (await values())['enough-lamp']).toBe('actif');
  // The threshold rises to 3: cran 2 is no longer enough.
  await press('high-switch');
  await expect.poll(async () => (await values())['enough-lamp']).toBe('inactif');
});

test('atelier « Automatiser » : zoom du graphe, amont et aval au survol, recherche d’un nœud, bloc glissé de la palette', async ({ page }, testInfo) => {
  await openAtelier(page, 'automates');
  const { graph, ports } = graphOf(page);
  const status = page.locator('[data-auto-message]');
  const undo = page.locator('[data-edit-undo]');
  const menu = page.locator('[data-auto-menu]');
  const zoom = page.locator('[data-auto-zoom="reset"]');
  const fit = page.locator('[data-auto-fit]');
  const box = (await graph.boundingBox())!;
  const at = ([x, y]: readonly number[]) => [box.x + x!, box.y + y!] as const;
  /** Where a node stands on screen: the middle of its title. */
  const head = async (id: string) => { const node = (await ports())[id]!; return at([node.out![0] - 60, node.out![1]]); };
  await expect(graph).toHaveAttribute('data-nodes', '23');

  // 1. Zoom: Ctrl + wheel around the pointer, the buttons of the status line, the keys of the graph.
  await expect(zoom).toHaveText('100 %');
  const wide = (await ports())['pulse-door']!.in.in![0] - (await ports())['pulse-plate']!.out![0];
  await page.mouse.move(box.x + 300, box.y + 120);
  await page.keyboard.down('Control');
  await page.mouse.wheel(0, 100);
  await page.keyboard.up('Control');
  await expect(graph).toHaveAttribute('data-scale', '0.83');
  await expect(zoom).toHaveText('83 %');
  // The drawing shrank: the same two ports stand closer.
  const narrow = (await ports())['pulse-door']!.in.in![0] - (await ports())['pulse-plate']!.out![0];
  expect(narrow).toBeLessThan(wide * 0.9);
  await page.locator('[data-auto-zoom="out"]').click();
  await expect(zoom).toHaveText('69 %');
  await zoom.click();
  await expect(graph).toHaveAttribute('data-scale', '1.00');
  // « Ajuster » follows the width; a zoom chosen by hand leaves it.
  await fit.click();
  await expect(fit).toHaveAttribute('aria-pressed', 'true');
  // Seven columns do not fit this panel at full size: the drawing is scaled down to its width.
  await expect(graph).not.toHaveAttribute('data-scale', '1.00');
  const fitted = Number((await graph.getAttribute('data-scale'))!);
  expect(fitted).toBeLessThan(1);
  await expect(zoom).toHaveText(`${Math.round(fitted * 100)} %`);
  // The zoom goes on from the scale shown, whatever chose it.
  await page.locator('[data-auto-zoom="in"]').click();
  await expect(fit).toHaveAttribute('aria-pressed', 'false');
  await expect(graph).toHaveAttribute('data-scale', Math.min(1.6, fitted * 1.2).toFixed(2));
  await graph.focus();
  await page.keyboard.press('0');
  await expect(zoom).toHaveText('100 %');
  await page.keyboard.press('+');
  await expect(zoom).toHaveText('120 %');
  await page.keyboard.press('-');
  await expect(zoom).toHaveText('100 %');
  // The choice is kept for the next visit.
  await page.locator('[data-auto-zoom="out"]').click();
  await expect(zoom).toHaveText('83 %');
  await expect.poll(() => page.evaluate(() => { const kept = JSON.parse(localStorage.getItem('agi-r.automation-editor.v1')!) as { zoom: number; fit: boolean }; return `${kept.zoom.toFixed(2)} ${kept.fit}`; })).toBe('0.83 false');
  await zoom.click();
  await page.mouse.move(box.x + 300, box.y + 120);
  await page.mouse.wheel(0, -2000);

  // 2. The pointer rests on a node: what feeds it and what it feeds stand out, the rest fades.
  await expect(graph).toHaveAttribute('data-trace', '');
  let [x, y] = await head('pulse');
  await page.mouse.move(x, y);
  await page.mouse.move(x + 2, y);
  await expect(graph).toHaveAttribute('data-trace', 'pulse:1:1');
  await shot(page, testInfo, '14-amont-aval');
  // A node wired to nothing has no path; leaving the graph clears it.
  await page.mouse.move(box.x + 4, box.y + 4);
  await expect(graph).toHaveAttribute('data-trace', '');

  // 3. Search: Ctrl+F goes to the field; the nodes found stand out, Entrée walks through them.
  const find = page.locator('[data-auto-find]');
  const found = page.locator('[data-auto-found]');
  await graph.focus();
  await page.keyboard.press('Control+f');
  await expect(find).toBeFocused();
  await page.keyboard.type('VOYANT');
  await expect(found).toHaveText('1/6');
  await expect(graph).toHaveAttribute('data-found', '6');
  await shot(page, testInfo, '15-chercher');
  await page.keyboard.press('Enter');
  await expect(graph).toHaveAttribute('data-chosen', 'flip-lamp');
  await expect(status).toHaveText('1/6 — « Voyant à bascule ».');
  await page.keyboard.press('Enter');
  await expect(graph).toHaveAttribute('data-chosen', 'three-lamp');
  await expect(found).toHaveText('2/6');
  await page.keyboard.press('Shift+Enter');
  await expect(graph).toHaveAttribute('data-chosen', 'flip-lamp');
  // By the setting written on the node, and by the name of the type.
  await find.fill('≥ 6');
  await expect(found).toHaveText('1/1');
  await page.keyboard.press('Enter');
  await expect(graph).toHaveAttribute('data-chosen', 'six');
  await find.fill('comparateur');
  await expect(found).toHaveText('1/2');
  await find.fill('introuvable');
  await expect(found).toHaveText('aucun');
  await expect(graph).toHaveAttribute('data-found', '0');
  await find.press('Escape');
  await expect(find).toHaveValue('');
  await expect(graph).toHaveAttribute('data-found', '');
  await expect(graph).toBeFocused();
  // The view « Règles » has no drawing to search or to zoom.
  await page.locator('[data-auto-read]').click();
  await expect(page.locator('[data-auto-tools]')).toBeHidden();
  await page.locator('[data-auto-read]').click();
  await expect(page.locator('[data-auto-tools]')).toBeVisible();

  // 4. A block dragged from the palette: on a wire it is inserted, on a node it takes its output.
  await graph.click({ position: { x: 5, y: 5 } });
  await page.mouse.wheel(0, -2000);
  const drag = async (family: string, block: string, to: readonly number[], drop = true) => {
    await page.locator(`[data-auto-family="${family}"]`).click();
    const item = (await menu.locator(`[data-auto-block="${block}"]`).boundingBox())!;
    await page.mouse.move(item.x + item.width / 2, item.y + item.height / 2);
    await page.mouse.down();
    await page.mouse.move(item.x + item.width / 2 + 10, item.y + item.height / 2 + 12, { steps: 3 });
    await expect(page.locator('[data-auto-ghost]')).toHaveCount(1);
    await expect(menu).toBeHidden();
    await page.mouse.move(to[0]!, to[1]!, { steps: 6 });
    if (drop) await page.mouse.up();
  };
  let places = await ports();
  const from = places['flip-plate']!.out!;
  const into = places.flip!.in.toggle!;
  await drag('time', 'pulse', at([(from[0] + into[0]) / 2, (from[1] + into[1]) / 2]), false);
  await expect(status).toHaveText(/^Relâchez : « Pendant N s » s’insère sur le fil « .+ »\.$/);
  await shot(page, testInfo, '16-glisser');
  await page.mouse.up();
  await expect(page.locator('[data-auto-ghost]')).toHaveCount(0);
  await expect(graph).toHaveAttribute('data-nodes', '24');
  await expect(graph).toHaveAttribute('data-edges', '17');
  let room = await exportRoom(page);
  const pulse = room.entities.find(entity => entity.label === 'Impulsion')!.id;
  expect(room.links).toEqual(expect.arrayContaining([{ from: 'flip-plate', to: pulse, input: 'in' }, { from: pulse, to: 'flip', input: 'toggle' }]));
  expect(room.links.some(link => link.from === 'flip-plate' && link.to === 'flip')).toBe(false);
  await undo.click();
  await expect(graph).toHaveAttribute('data-nodes', '23');
  await expect(graph).toHaveAttribute('data-edges', '16');
  // On a node that emits: the block is fed by its output.
  [x, y] = await head('pulse');
  await drag('conditions', 'not', [x, y], false);
  await expect(status).toHaveText('Relâchez : « Inverser (NON) » se branche à la sortie de « Ouverte 4 s ».');
  await page.mouse.up();
  await expect(graph).toHaveAttribute('data-edges', '17');
  room = await exportRoom(page);
  const not = room.entities.find(entity => entity.label === 'Inverser (NON)')!.id;
  expect(room.links).toEqual(expect.arrayContaining([{ from: 'pulse', to: not, input: 'in' }]));
  await undo.click();
  await expect(graph).toHaveAttribute('data-nodes', '23');
  // A comparator reads a number: on a yes/no wire it does not fit, and says so before the drop.
  places = await ports();
  await drag('numbers', 'compare', at([(places['flip-plate']!.out![0] + places.flip!.in.toggle![0]) / 2, (places['flip-plate']!.out![1] + places.flip!.in.toggle![1]) / 2]), false);
  await expect(status).toHaveText('« Comparer » ne convient pas ici : relâché, il attendra dans « Non reliés ».');
  // Échap gives up; so does a release outside the graph.
  await page.keyboard.press('Escape');
  await expect(page.locator('[data-auto-ghost]')).toHaveCount(0);
  await page.mouse.up();
  await expect(graph).toHaveAttribute('data-nodes', '23');
  const stage = (await page.locator('.stage').boundingBox())!;
  await drag('conditions', 'not', [stage.x + 60, stage.y + 60]);
  await expect(status).toHaveText('« Inverser (NON) » relâché hors du graphe : rien n’est changé.');
  await expect(graph).toHaveAttribute('data-nodes', '23');
  // A press without a move is still a click: the block goes by what is selected.
  await page.locator('[data-auto-family="conditions"]').click();
  await menu.locator('[data-auto-block="not"]').click();
  await expect(graph).toHaveAttribute('data-nodes', '24');
});

test('atelier « Automatiser » : une règle se modifie depuis sa phrase — durée, seuil, comparaison, cible — et se supprime avec ses blocs', async ({ page }, testInfo) => {
  await openAtelier(page, 'automates');
  const { graph } = graphOf(page);
  const status = page.locator('[data-auto-message]');
  const rules = page.locator('[data-auto-rules]');
  const read = page.locator('[data-auto-read]');
  const form = rules.locator('[data-auto-form]');
  const sentence = (key: string) => rules.locator(`[data-auto-sentence="${key}"]`);
  const pencil = (key: string) => rules.locator(`[data-auto-edit="${key}"]`);
  const focused = (attribute: string) => page.evaluate(name => document.activeElement?.getAttribute(name) ?? null, attribute);
  const details = async () => {
    await graph.dispatchEvent('diagnostic');
    return JSON.parse((await graph.getAttribute('data-details'))!) as Record<string, string>;
  };

  // 1. Each sentence has its pencil; it opens the sentence into its own form, the keyboard on its first setting.
  await read.click();
  await expect(rules.locator('[data-auto-sentence]')).toHaveCount(7);
  await expect(rules.locator('[data-auto-edit]')).toHaveCount(7);
  await pencil('pulse-door/in').click();
  await expect(form).toHaveAttribute('data-auto-form', 'pulse-door/in');
  await expect(form).toContainText('Quand « Plaque de la porte » est actif :');
  await expect(rules.locator('[data-auto-sentence]')).toHaveCount(6);
  const seconds = form.locator('[data-auto-field="seconds"]');
  await expect(seconds).toHaveValue('4');
  await expect(seconds).toBeFocused();
  // Every lamp of this room is commanded already: nothing else for this rule to command.
  await expect(form.locator('[data-auto-target]')).toBeDisabled();

  // 2. A duration changed where it is said: the block changes, the form stays, the keyboard too.
  await seconds.fill('6');
  await seconds.press('Enter');
  await expect(status).toHaveText('Règle modifiée — Quand « Plaque de la porte » est actif : Ouvrir « Porte temporisée » pendant 6 s. Ctrl+Z pour revenir.');
  await expect(seconds).toHaveValue('6');
  expect(await focused('data-auto-field')).toBe('seconds');
  // What the room refuses is said, and the form says the room again.
  await seconds.fill('500');
  await seconds.press('Enter');
  await expect(status).toHaveText('Une durée va de 0,1 à 120 s.');
  await expect(seconds).toHaveValue('6');
  // Échap closes the form; the keyboard goes back to the pencil.
  await page.keyboard.press('Escape');
  await expect(form).toHaveCount(0);
  expect(await focused('data-auto-edit')).toBe('pulse-door/in');
  await expect(sentence('pulse-door/in')).toHaveText('Quand « Plaque de la porte » est actif : Ouvrir « Porte temporisée » pendant 6 s');

  // 3. A comparator: its question and its value.
  await pencil('product-lamp/in').click();
  await expect(form.locator('[data-auto-field="mode"] option')).toHaveText(['vaut', 'vaut au moins', 'vaut au plus']);
  await form.locator('[data-auto-field="mode"]').selectOption('at-most');
  await expect(status).toHaveText('Règle modifiée — Quand « Valeur × cran » vaut au plus 6 : Allumer « Voyant « 6 ou plus » ». Ctrl+Z pour revenir.');
  await form.locator('[data-auto-field="value"]').fill('2.5');
  await form.locator('[data-auto-field="value"]').press('Enter');
  await expect(status).toHaveText('Règle modifiée — Quand « Valeur × cran » vaut au plus 2,5 : Allumer « Voyant « 6 ou plus » ». Ctrl+Z pour revenir.');
  await shot(page, testInfo, '17-modifier');
  await form.locator('[data-auto-done]').click();
  await expect(form).toHaveCount(0);

  // 4. A rule deleted: its wire, and the backstage blocks that only served it. One undo step.
  await pencil('three-lamp/in').click();
  await form.locator('[data-auto-delete]').click();
  await expect(status).toHaveText('Règle supprimée — Quand « Total des appuis » vaut 3 : Allumer « Voyant « trois » » (2 blocs en coulisses retirés : « Total égal à 3 », « Total des appuis »). Ctrl+Z pour revenir.');
  await expect(form).toHaveCount(0);
  await expect(rules.locator('[data-auto-sentence]')).toHaveCount(6);
  await expect(page.locator('[data-auto-count]')).toHaveText('21 nœuds · 12 fils · salle 27/500 objets, 12/150 fils');
  await expect(page.locator('[data-auto-warnings]')).toBeHidden();

  // 5. The lamp is free: another rule is moved to it. The form follows the rule.
  await pencil('pulse-door/in').click();
  await expect(form.locator('[data-auto-target] option')).toHaveText(['Ouvrir « Porte temporisée »', 'Allumer « Voyant « trois » »']);
  await form.locator('[data-auto-target]').selectOption('three-lamp/in');
  await expect(status).toHaveText('Règle déplacée — Quand « Plaque de la porte » est actif : Allumer « Voyant « trois » » pendant 6 s (au lieu de : Ouvrir « Porte temporisée »). Ctrl+Z pour revenir.');
  await expect(form).toHaveAttribute('data-auto-form', 'three-lamp/in');
  await expect(form.locator('[data-auto-target]')).toBeFocused();
  await page.keyboard.press('Escape');
  let room = await exportRoom(page);
  expect(room.links).toEqual(expect.arrayContaining([{ from: 'pulse', to: 'three-lamp', input: 'in' }]));
  expect(room.links.some(link => link.to === 'pulse-door')).toBe(false);
  expect(room.entities.some(entity => entity.id === 'total' || entity.id === 'three')).toBe(false);

  // 6. A setting two rules read: the form says so before the change, the status line after it.
  await read.click();
  const first = page.locator('[data-auto-term="when"]').first();
  const step = page.locator('[data-auto-term="do"]').first();
  await first.locator('[data-auto-from]').selectOption('product');
  await first.locator('[data-auto-when]').selectOption('at-most');
  await first.locator('[data-auto-value]').fill('2.5');
  await step.locator('[data-auto-to]').selectOption('pulse-door/in');
  await page.locator('[data-auto-link]').click();
  await expect(status).toContainText('Quand « Valeur × cran » vaut au plus 2,5 : Ouvrir « Porte temporisée »');
  // The same question asked of the same number: one comparator, read by two rules.
  room = await exportRoom(page);
  expect(room.entities.filter(entity => entity.mechanism?.type === 'compare')).toHaveLength(1);
  await read.click();
  await pencil('pulse-door/in').click();
  const value = form.locator('[data-auto-field="value"]');
  await expect(value).toHaveAttribute('data-shared', '1');
  await expect(form.locator('small')).toHaveText('Un réglage souligné sert aussi à d’autres règles : elles changent avec lui.');
  await value.fill('3');
  await value.press('Enter');
  await expect(status).toHaveText('Règle modifiée, et une autre avec elle (même bloc « Produit d’au moins 6 ») — Quand « Valeur × cran » vaut au plus 3 : Ouvrir « Porte temporisée ». Ctrl+Z pour revenir.');
  await expect(sentence('product-lamp/in')).toHaveText('Quand « Valeur × cran » vaut au plus 3 : Allumer « Voyant « 6 ou plus » »');
  await shot(page, testInfo, '18-partage');

  // 7. From the graph: « Montrer » picks the wire of the rule, Entrée on it opens the rule again.
  await form.locator('[data-auto-show]').click();
  await expect(rules).toBeHidden();
  await expect(status).toContainText('Son fil est sélectionné dans le graphe.');
  expect((await details()).six).toBe('≤ 3');
  await graph.focus();
  await page.keyboard.press('Enter');
  await expect(rules).toBeVisible();
  await expect(form).toHaveAttribute('data-auto-form', 'pulse-door/in');
  await expect(status).toHaveText('Règle ouverte : changez ses réglages ou ce qu’elle commande, ou supprimez-la. Échap ou « Terminé » referme.');

  // 8. Every retouch was one step of the history; while the level plays the rules are read, not changed.
  const undo = page.locator('[data-edit-undo]');
  await undo.click();
  await expect(sentence('product-lamp/in')).toHaveText('Quand « Valeur × cran » vaut au plus 2,5 : Allumer « Voyant « 6 ou plus » »');
  await switchMode(page);
  await expect(page.locator('.studio-shell')).toHaveAttribute('data-automate', 'test');
  await expect(rules.locator('[data-auto-sentence]')).toHaveCount(7);
  await expect(rules.locator('[data-auto-edit]')).toHaveCount(0);
  await expect(form).toHaveCount(0);
});

test('atelier « Automatiser » : plusieurs nœuds sélectionnés, un montage dupliqué avec ses fils, copié, collé, ses blocs retirés ensemble', async ({ page }, testInfo) => {
  await openAtelier(page, 'automates');
  const { graph, ports, press } = graphOf(page);
  const status = page.locator('[data-auto-message]');
  const undo = page.locator('[data-edit-undo]');
  const cut = page.locator('[data-auto-cut]');
  const copy = page.locator('[data-auto-copy]');
  const rules = page.locator('[data-auto-rules]');
  const eye = (id: string) => page.locator(`[data-tree-item="${id}"] > .scene-tree-row .scene-tree-eye`);
  const also = async (id: string) => {
    await page.keyboard.down('Shift');
    await press(id);
    await page.keyboard.up('Shift');
  };
  await expect(graph).toHaveAttribute('data-nodes', '23');
  await expect(graph).toHaveAttribute('data-selected', '');
  await expect(copy).toBeDisabled();
  const top = (await graph.boundingBox())!.y;

  // 1. A click selects one node; Maj+clic adds others, the last one being the active one; Maj+clic again takes one out.
  await press('total');
  await expect(graph).toHaveAttribute('data-selected', 'total');
  await expect(copy).toBeEnabled();
  await also('three');
  await also('three-lamp');
  await expect(graph).toHaveAttribute('data-selected', 'three-lamp total three');
  await expect(graph).toHaveAttribute('data-chosen', 'three-lamp');
  await expect(status).toHaveText('3 nœuds sélectionnés : Ctrl+D les duplique avec leurs fils ; Suppr retire les 2 blocs logiques. Maj+clic ajoute ou retire un nœud, Maj+glisser encadre.');
  await expect(cut).toHaveAttribute('title', 'Retirer du câblage les blocs logiques sélectionnés (Suppr) ; les objets de la salle restent');
  await expect(cut).toHaveText('Retirer 2 blocs');
  // The bar did not change height: the graph is where it was.
  expect((await graph.boundingBox())!.y).toBe(top);
  await also('three');
  await expect(graph).toHaveAttribute('data-selected', 'three-lamp total');
  await also('three');
  await expect(graph).toHaveAttribute('data-selected', 'three total three-lamp');
  await shot(page, testInfo, '19-selection');

  // 2. Ctrl+D: the three nodes and the two wires between them; the two buttons feed the copy of the counter too.
  await page.keyboard.press('Control+d');
  await expect(status).toHaveText('3 nœuds dupliqués avec 2 fils entre eux ; 2 fils venus d’ailleurs sont gardés (les copies lisent les mêmes sources). Les copies sont sélectionnées, 25 cm plus loin dans la salle. Ctrl+Z pour revenir.');
  await expect(graph).toHaveAttribute('data-nodes', '26');
  await expect(graph).toHaveAttribute('data-edges', '20');
  await expect(graph).toHaveAttribute('data-selected', 'three-copy-1 total-copy-1 three-lamp-copy-1');
  let room = await exportRoom(page);
  expect(room.entities.filter(entity => entity.id.includes('-copy-')).map(entity => [entity.id, entity.label, entity.backstage === true])).toEqual([
    ['total-copy-1', 'Total des appuis (copie)', true], ['three-copy-1', 'Total égal à 3 (copie)', true], ['three-lamp-copy-1', 'Voyant « trois » (copie)', false],
  ]);
  expect(room.links.slice(16)).toEqual([
    { from: 'count-button', to: 'total-copy-1', input: 'up' }, { from: 'count-reset', to: 'total-copy-1', input: 'reset' },
    { from: 'total-copy-1', to: 'three-copy-1', input: 'in' }, { from: 'three-copy-1', to: 'three-lamp-copy-1', input: 'in' },
  ]);
  // A copy stays out of the 3D view when its model does: the two backstage blocks, not the lamp.
  await expect(eye('total-copy-1')).toHaveAttribute('data-hidden', 'true');
  await expect(eye('three-copy-1')).toHaveAttribute('data-hidden', 'true');
  await expect(eye('three-lamp-copy-1')).toHaveAttribute('data-hidden', 'false');
  // The copy is a rule of its own, read like its model: its own counter, its own lamp.
  await page.locator('[data-auto-read]').click();
  await expect(rules.locator('[data-auto-sentence="three-lamp/in"]')).toHaveText('Quand « Total des appuis » vaut 3 : Allumer « Voyant « trois » »');
  await expect(rules.locator('[data-auto-sentence="three-lamp-copy-1/in"]')).toHaveText('Quand « Total des appuis (copie) » vaut 3 : Allumer « Voyant « trois » (copie) »');
  await shot(page, testInfo, '20-duplique');
  await page.locator('[data-auto-read]').click();
  // One step of the history.
  await undo.click();
  await expect(graph).toHaveAttribute('data-nodes', '23');
  await expect(graph).toHaveAttribute('data-edges', '16');

  // 3. Maj + glisser on the background frames nodes and adds them to the selection; the active node stays the active one.
  await press('flip-lamp');
  const box = (await graph.boundingBox())!;
  // The frame starts 40 px above the door montage: scroll until it starts and ends inside the graph,
  // whatever the height left to the graph under the header.
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  for (let turn = 0; turn < 10; turn++) {
    const at = await ports();
    if (at['pulse-door']!.in.in![1] - 40 > 8 && at['pulse-plate']!.out![1] + 10 < box.height - 8) break;
    await page.mouse.wheel(0, -100);
    await page.waitForTimeout(80);
  }
  const places = await ports();
  const far = [box.x + places['pulse-door']!.in.in![0] + 300, box.y + places['pulse-door']!.in.in![1] - 40] as const;
  await page.keyboard.down('Shift');
  await page.mouse.move(far[0], far[1]);
  await page.mouse.down();
  await page.mouse.move(box.x + places['pulse-plate']!.out![0] - 40, box.y + places['pulse-plate']!.out![1] + 10, { steps: 4 });
  await expect(status).toHaveText('Relâchez : 3 nœuds dans le cadre s’ajoutent à la sélection.');
  await page.mouse.up();
  await page.keyboard.up('Shift');
  await expect(graph).toHaveAttribute('data-selected', 'flip-lamp pulse-plate pulse pulse-door');
  await expect(status).toContainText('4 nœuds sélectionnés');
  // The lamp leaves the selection: the montage of the door stays.
  await also('flip-lamp');
  await expect(graph).toHaveAttribute('data-selected', 'pulse-door pulse-plate pulse');

  // 4. Ctrl+C then Ctrl+V on the graph: pasted with the wires, 25 cm further at each paste.
  await page.keyboard.press('Control+c');
  await expect(status).toHaveText('3 nœuds copiés : Ctrl+V sur le graphe les colle avec leurs fils.');
  await page.keyboard.press('Control+v');
  await expect(status).toHaveText('3 nœuds dupliqués avec 2 fils entre eux. Les copies sont sélectionnées, 25 cm plus loin dans la salle. Ctrl+Z pour revenir.');
  await expect(graph).toHaveAttribute('data-selected', 'pulse-door-copy-1 pulse-plate-copy-1 pulse-copy-1');
  await graph.focus();
  await page.keyboard.press('Control+v');
  await expect(status).toHaveText('3 nœuds dupliqués avec 2 fils entre eux. Les copies sont sélectionnées, 50 cm plus loin dans la salle. Ctrl+Z pour revenir.');
  await expect(graph).toHaveAttribute('data-nodes', '29');
  room = await exportRoom(page);
  expect(room.links.slice(16)).toEqual([
    { from: 'pulse-plate-copy-1', to: 'pulse-copy-1', input: 'in' }, { from: 'pulse-copy-1', to: 'pulse-door-copy-1', input: 'in' },
    { from: 'pulse-plate-copy-2', to: 'pulse-copy-2', input: 'in' }, { from: 'pulse-copy-2', to: 'pulse-door-copy-2', input: 'in' },
  ]);
  await undo.click();
  await undo.click();
  await expect(graph).toHaveAttribute('data-nodes', '23');

  // 5. The button « Dupliquer » does what Ctrl+D does, on what is selected — one node too.
  await press('pulse');
  await copy.click();
  await expect(status).toHaveText('« Ouverte 4 s » dupliqué ; 1 fil venu d’ailleurs est gardé (la copie lit les mêmes sources) ; 1 fil sortant n’est pas copié (l’entrée a déjà son fil). La copie est sélectionnée, 25 cm plus loin dans la salle. Ctrl+Z pour revenir.');
  await expect(graph).toHaveAttribute('data-selected', 'pulse-copy-1');
  await undo.click();

  // 6. Suppr on several nodes: the logic blocks go, each one as alone; the objects of the room stay.
  await press('pulse-plate');
  await also('pulse');
  await also('pulse-door');
  await expect(cut).toHaveText('Retirer le bloc');
  await graph.focus();
  await page.keyboard.press('Delete');
  await expect(status).toHaveText('1 bloc retiré, 1 fil de moins (1 fil recousu). 2 objets de la salle sont gardés : ils se suppriment depuis « Construire ». Ctrl+Z pour revenir.');
  await expect(graph).toHaveAttribute('data-nodes', '22');
  await expect(graph).toHaveAttribute('data-edges', '15');
  await undo.click();
  // Two objects of the room: Suppr is the editor's, and what it refuses is said in the atelier.
  await press('pulse-plate');
  await also('pulse-door');
  await graph.focus();
  await page.keyboard.press('Delete');
  await expect(status).toHaveText('« Porte temporisée » est encore référencé (signal, socle, marquage ou imprimante) : retirez d’abord la référence.');
  await expect(graph).toHaveAttribute('data-nodes', '23');

  // 7. While the level plays a click commands a node: no multiple selection, no duplication.
  await switchMode(page);
  await expect(page.locator('.studio-shell')).toHaveAttribute('data-automate', 'test');
  await expect(copy).toBeHidden();
  await also('pulse-plate');
  await expect(graph).toHaveAttribute('data-selected', 'pulse-plate');
});

test('atelier « Automatiser » : le graphe au clavier, un fil tiré sans souris, renommer sur place, menu du clic droit, repères de famille', async ({ page }, testInfo) => {
  await openAtelier(page, 'automates');
  const { graph, ports, press } = graphOf(page);
  const status = page.locator('[data-auto-message]');
  const undo = page.locator('[data-edit-undo]');
  const context = page.locator('[data-auto-context]');
  const rename = page.locator('[data-auto-rename]');
  const onGraph = () => page.evaluate(() => document.activeElement?.hasAttribute('data-auto-graph') ?? false);
  const entity = async (id: string) => (await exportRoom(page)).entities.find(item => item.id === id)!;
  /** A point of the window on the head of a node, once it is in view. */
  const head = async (id: string) => {
    await press(id);
    const node = (await ports())[id]!;
    const box = (await graph.boundingBox())!;
    const [x, y] = node.out ? [node.out[0] - 60, node.out[1]] : [Object.values(node.in)[0]![0] + 60, Object.values(node.in)[0]![1] - 17];
    return [box.x + x, box.y + y] as const;
  };
  await expect(graph).toHaveAttribute('data-nodes', '23');
  await expect(graph).toHaveAttribute('data-edges', '16');

  // 1. Each family of the palette has its mark, and the bar keeps one row of tools at the widths where the marks made it wrap.
  await expect(page.locator('[data-auto-palette] svg.auto-mark')).toHaveCount(5);
  for (const size of [{ width: 1280, height: 720 }, { width: 1318, height: 800 }, { width: 1440, height: 900 }]) {
    await page.setViewportSize(size);
    await expect.poll(async () => (await page.locator('.auto-bar').boundingBox())!.height).toBeLessThanOrEqual(72);
  }
  const before = await entity('total');

  // 2. Arrows go from node to node: along the signal sideways, down the drawing otherwise. Nothing moves in the room.
  await graph.focus();
  await page.keyboard.press('ArrowRight');
  await expect(graph).toHaveAttribute('data-selected', 'pulse-plate');
  await expect(status).toHaveText('« Plaque de la porte » — Plaque de présence : émet un oui/non.');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await expect(graph).toHaveAttribute('data-selected', 'count-button');
  await page.keyboard.press('ArrowRight');
  await expect(graph).toHaveAttribute('data-selected', 'total');
  await expect(status).toContainText('« Total des appuis » (0 … 5) — Compter : Un nombre qui monte de 1 à chaque déclenchement');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await expect(graph).toHaveAttribute('data-selected', 'three-lamp');
  // At the end of a chain the arrow goes on to the nearest node further right; at the edge it says so.
  await page.keyboard.press('ArrowRight');
  await expect(graph).toHaveAttribute('data-selected', 'product-lamp');
  await page.keyboard.press('ArrowRight');
  await expect(status).toHaveText('Aucun nœud à droite de « Voyant « 6 ou plus » ».');
  await expect(graph).toHaveAttribute('data-selected', 'product-lamp');
  await press('three-lamp');
  await graph.focus();
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowLeft');
  await expect(graph).toHaveAttribute('data-selected', 'total');
  // Maj + arrow adds the node reached, which becomes the active one; Ctrl+A takes the whole drawing; Échap drops it.
  await page.keyboard.press('Shift+ArrowDown');
  await expect(graph).toHaveAttribute('data-selected', 'speed total');
  await expect(status).toHaveText('2 nœuds sélectionnés ; « Valeur : 1 ou 3 » est le nœud actif.');
  await page.keyboard.press('Control+a');
  await expect.poll(async () => (await graph.getAttribute('data-selected'))!.split(' ').length).toBe(23);
  await expect(graph).toHaveAttribute('data-chosen', 'speed');
  await page.keyboard.press('Escape');
  await expect(graph).toHaveAttribute('data-selected', '');

  // 3. Entrée walks the wires of a node; a wire picked that way is cut or opened like one that was clicked.
  await press('total');
  await graph.focus();
  await page.keyboard.press('Enter');
  await expect(graph).toHaveAttribute('data-wire', 'count-button>total.up');
  await expect(status).toContainText('Fil sélectionné — Quand « Bouton « +1 » » est actif : Compter +1 dans « Total des appuis ».');
  await page.keyboard.press('ArrowDown');
  await expect(graph).toHaveAttribute('data-wire', 'count-reset>total.reset');
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowUp');
  await expect(graph).toHaveAttribute('data-wire', 'total>three.in');
  await page.keyboard.press('ArrowLeft');
  await expect(graph).toHaveAttribute('data-wire', '');
  await expect(graph).toHaveAttribute('data-selected', 'total');

  // 4. L pulls a wire from the node: the arrows choose among the inputs that take it, Échap gives up, Entrée wires.
  await page.keyboard.press('l');
  await expect(graph).toHaveAttribute('data-aim', 'three.with');
  await expect(status).toHaveText('Fil de « Total des appuis » vers « Total égal à 3 » (comparé à) — 1/6. Flèches : une autre entrée ; Entrée : relier ; Échap : abandonner.');
  await shot(page, testInfo, '21-fil-au-clavier');
  await page.keyboard.press('ArrowDown');
  await expect(graph).toHaveAttribute('data-aim', 'three.in');
  await expect(status).toContainText('à la place du fil déjà là — 2/6.');
  // While the wire is pulled, « Suppr » removes nothing.
  await page.keyboard.press('Delete');
  await expect(graph).toHaveAttribute('data-nodes', '23');
  await page.keyboard.press('Escape');
  await expect(graph).toHaveAttribute('data-aim', '');
  await expect(status).toHaveText('Fil abandonné : rien n’est changé.');
  await expect(graph).toHaveAttribute('data-edges', '16');
  await expect(graph).toHaveAttribute('data-selected', 'total');
  await page.keyboard.press('l');
  await page.keyboard.press('Enter');
  await expect(graph).toHaveAttribute('data-edges', '17');
  expect((await exportRoom(page)).links).toContainEqual({ from: 'total', to: 'three', input: 'with' });
  await undo.click();
  await expect(graph).toHaveAttribute('data-edges', '16');

  // 5. The keys that move or turn an object in « Construire » do nothing from the graph.
  await press('total');
  await graph.focus();
  await page.keyboard.press('r');
  await expect(status).toHaveText('Sur le graphe, cette touche ne déplace, ne tourne ni ne lie l’objet sélectionné : cliquez la vue 3D pour le faire.');
  await page.keyboard.press('PageUp');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowRight');
  expect(await entity('total')).toEqual(before);

  // 6. F2 renames where the name is read; Échap gives up; a double click does the same.
  await graph.focus();
  await page.keyboard.press('F2');
  await expect(rename).toBeFocused();
  await expect(rename).toHaveValue('Total des appuis');
  await page.keyboard.type('Appuis comptés');
  await page.keyboard.press('Enter');
  await expect(rename).toHaveCount(0);
  await expect(status).toHaveText('« Total des appuis » s’appelle maintenant « Appuis comptés » (Ctrl+Z pour revenir).');
  // The keyboard is back on the graph (read before the room is exported: the export takes the focus).
  expect(await onGraph()).toBe(true);
  expect((await entity('total')).label).toBe('Appuis comptés');
  await undo.click();
  expect((await entity('total')).label).toBe('Total des appuis');
  await graph.focus();
  await page.keyboard.press('F2');
  await page.keyboard.type('Abandonné');
  await page.keyboard.press('Escape');
  await expect(status).toHaveText('« Total des appuis » garde son nom.');
  expect((await entity('total')).label).toBe('Total des appuis');
  const [tx, ty] = await head('total');
  await page.mouse.dblclick(tx, ty);
  await expect(rename).toHaveValue('Total des appuis');
  await page.keyboard.press('Escape');
  // The pointer resting on a node: the tip says what the block is.
  await page.mouse.move(tx + 4, ty + 2);
  await expect(graph).toHaveAttribute('title', /^« Total des appuis » \(0 … 5\) — Compter : .* — clic droit : ce qui peut se faire\.$/);

  // 7. The menu of a node, from the keyboard: what can be done, with the key that does the same.
  await graph.focus();
  await page.keyboard.press('Shift+F10');
  await expect(context).toBeVisible();
  await expect(context.locator('p')).toHaveText('« Total des appuis »');
  expect(await context.locator('button').evaluateAll(items => items.map(item => (item as HTMLElement).dataset.autoDo))).toEqual(['rename', 'wire', 'append', 'copy', 'locate', 'remove']);
  await expect(context.locator('[data-auto-do="rename"]')).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(context.locator('[data-auto-do="wire"]')).toBeFocused();
  await shot(page, testInfo, '22-menu-du-noeud');
  await page.keyboard.press('Escape');
  await expect(context).toHaveCount(0);
  expect(await onGraph()).toBe(true);
  // An object of the room: what cannot be done says why, and does nothing.
  const [lx, ly] = await head('three-lamp');
  await page.mouse.click(lx, ly, { button: 'right' });
  await expect(context.locator('[data-auto-do="remove"]')).toHaveAttribute('aria-disabled', 'true');
  await expect(context.locator('[data-auto-do="remove"]')).toHaveAttribute('title', 'Un objet de la salle se supprime depuis « Construire ».');
  await expect(context.locator('[data-auto-do="wire"]')).toHaveAttribute('title', 'Ce nœud n’émet pas de signal.');
  // (Forced: the test tool itself will not click a line marked as unavailable.)
  await context.locator('[data-auto-do="remove"]').click({ force: true });
  await expect(context).toBeVisible();
  await expect(graph).toHaveAttribute('data-nodes', '23');
  await page.keyboard.press('Escape');

  // 8. The menu of a wire: a NON inserted in one gesture; « Insérer un bloc… » opens the palette clear of the wire.
  await press('pulse');
  const wireAt = async () => {
    const all = await ports();
    const box = (await graph.boundingBox())!;
    return [box.x + (all['pulse-plate']!.out![0] + all.pulse!.in.in![0]) / 2, box.y + (all['pulse-plate']!.out![1] + all.pulse!.in.in![1]) / 2] as const;
  };
  let [wx, wy] = await wireAt();
  await page.mouse.click(wx, wy, { button: 'right' });
  await expect(context.locator('p')).toHaveText('Fil « Plaque de la porte » → « Ouverte 4 s »');
  await expect(graph).toHaveAttribute('data-wire', 'pulse-plate>pulse.in');
  await context.locator('[data-auto-do="invert"]').click();
  await expect(graph).toHaveAttribute('data-nodes', '24');
  await expect(graph).toHaveAttribute('data-edges', '17');
  await expect(status).toContainText('« Inverser (NON) » inséré entre « Plaque de la porte » et « Ouverte 4 s »');
  await undo.click();
  await expect(graph).toHaveAttribute('data-nodes', '23');
  [wx, wy] = await wireAt();
  await page.mouse.click(wx, wy, { button: 'right' });
  await context.locator('[data-auto-do="insert"]').click();
  const palette = page.locator('[data-auto-menu]');
  await expect(palette).toBeVisible();
  await expect(page.locator('[data-auto-where]')).toHaveText('Fil « Plaque de la porte → Ouverte 4 s » sélectionné : le bloc s’y insère s’il convient.');
  await expect(palette).toHaveAttribute('data-clear', 'true');
  const menuBox = (await palette.boundingBox())!;
  expect(wx < menuBox.x || wx > menuBox.x + menuBox.width || wy < menuBox.y || wy > menuBox.y + menuBox.height).toBe(true);
  await page.keyboard.press('Escape');
  await expect(palette).toBeHidden();
  // The background: the whole drawing.
  const box = (await graph.boundingBox())!;
  await page.mouse.click(box.x + box.width - 24, box.y + box.height - 14, { button: 'right' });
  expect(await context.locator('button').evaluateAll(items => items.map(item => (item as HTMLElement).dataset.autoDo))).toEqual(['block', 'all', 'find', 'fit']);
  await context.locator('[data-auto-do="all"]').click();
  await expect.poll(async () => (await graph.getAttribute('data-selected'))!.split(' ').length).toBe(23);
  // Nothing of all this is left in the room.
  await page.keyboard.press('Escape');
  expect((await exportRoom(page)).links).toHaveLength(16);

  // 9. While the level plays: arrows pick a node without forcing it, Espace forces and releases, the menu explains.
  await switchMode(page);
  await expect(page.locator('.studio-shell')).toHaveAttribute('data-automate', 'test');
  await graph.focus();
  await page.keyboard.press('ArrowRight');
  await expect(graph).toHaveAttribute('data-chosen', 'pulse-plate');
  await expect(status).toHaveText('« Plaque de la porte » — Plaque de présence : émet un oui/non.');
  await page.keyboard.press('ArrowDown');
  await expect(graph).toHaveAttribute('data-chosen', 'flip-plate');
  await page.keyboard.press(' ');
  await expect(status).toContainText('« Plaque à bascule » forcé à oui');
  await page.keyboard.press(' ');
  await expect(status).toHaveText('« Plaque à bascule » relâché : il suit de nouveau le jeu.');
  await page.keyboard.press('Shift+F10');
  expect(await context.locator('button').evaluateAll(items => items.map(item => (item as HTMLElement).dataset.autoDo))).toEqual(['why', 'force']);
  await context.locator('[data-auto-do="why"]').click();
  await expect(page.locator('[data-auto-why-box]')).toBeVisible();
  await expect(page.locator('[data-auto-why-box] h4')).toHaveText('Pourquoi « Plaque à bascule » ?');
});

test('pont entre « Automatiser » et « Animer » : d’un contrôleur à son animation, ses règles en phrases dans « Logique », retour au graphe, remarque partagée', async ({ page }, testInfo) => {
  await openAtelier(page, 'anim-eclairage');
  const shell = page.locator('.studio-shell');
  const { graph, ports, press } = graphOf(page);
  const context = page.locator('[data-auto-context]');
  const clip = page.locator('[data-anim-clip]');
  const summary = page.locator('[data-anim-logic-summary]');
  const badge = page.locator('[data-auto-warnings]');
  const head = async (id: string) => {
    await press(id);
    const node = (await ports())[id]!;
    const box = (await graph.boundingBox())!;
    return [box.x + node.out![0] - 60, box.y + node.out![1]] as const;
  };
  await expect(badge).toBeHidden();

  // 1. The menu of a controller leads to its animation; an object of the room has no such line.
  await page.mouse.click(...(await head('power-switch')), { button: 'right' });
  await expect(context.locator('[data-auto-do="locate"]')).toBeVisible();
  await expect(context.locator('[data-auto-do="animate"]')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await page.mouse.click(...(await head('power')), { button: 'right' });
  await expect(context.locator('[data-auto-do="animate"]')).toHaveText('Ouvrir « Séquence d’allumage » dans « Animer »');
  await context.locator('[data-auto-do="animate"]').click();
  await expect(shell).toHaveAttribute('data-animate', 'edit', { timeout: 20_000 });
  await expect(shell).not.toHaveAttribute('data-automate', /./);
  await expect(clip).toHaveValue('allumage');

  // 2. « Logique » reads the wiring of the animation as « Automatiser » does: what commands it, then what reads it.
  await page.locator('[data-anim-tab="logic"]').click();
  await expect(summary).toHaveAttribute('data-anim-logic-summary', '3');
  await expect(summary.locator('li[data-anim-rule="command"]')).toHaveText([
    'Quand « Mise sous tension » est actif : Lancer « Séquence d’allumage » (séquence)', 'Quand « Mise sous tension » est actif : Autoriser « Séquence d’allumage » (séquence)',
  ]);
  await expect(summary.locator('li[data-anim-rule="read"]')).toHaveText(['Quand « Éclairage prêt » est actif : Allumer « Voyant « Éclairage prêt » »']);
  await shot(page, testInfo, '24-animer-logique-en-phrases');
  // The cards below still edit the wiring from here: nothing was taken away.
  await expect(page.locator('[data-anim-controller="power"] [data-anim-input="start"]')).toHaveValue('power-switch');

  // 3. A sentence is a way back: « Automatiser », on the block the rule commands.
  await summary.locator('li[data-anim-rule="read"] button').click();
  await expect(shell).toHaveAttribute('data-automate', 'edit');
  await expect(shell).not.toHaveAttribute('data-animate', /./);
  const lamp = (await graph.getAttribute('data-chosen'))!;
  expect(lamp).not.toBe('power');
  await page.mouse.click(...(await head('power')), { button: 'left' });
  await expect(graph).toHaveAttribute('data-chosen', 'power');

  // 4. A sequence is not a block: the palette says where it is written, and leads to the animation selected.
  await page.locator('[data-auto-family="time"]').click();
  const foot = page.locator('[data-auto-menu] .auto-menu-foot');
  await expect(foot).toContainText('Un enchaînement — faire, attendre, faire — n’est pas un bloc : dans la phrase, choisissez « alors une suite d’actions… »');
  await expect(foot.locator('[data-auto-to-animate]')).toHaveText('Ouvrir « Séquence d’allumage » dans « Animer »');
  await shot(page, testInfo, '25-palette-vers-animer');
  await foot.locator('[data-auto-to-animate]').click();
  await expect(shell).toHaveAttribute('data-animate', 'edit');
  await expect(clip).toHaveValue('allumage');

  // 5. The start wire taken away in « Logique »: both ateliers say it, in the same words.
  await page.locator('[data-anim-tab="logic"]').click();
  await page.locator('[data-anim-controller="power"] [data-anim-input="start"]').selectOption('');
  await expect(summary).toHaveAttribute('data-anim-logic-summary', '2');
  await expect(page.locator('[data-anim-tab="diagnostic"]')).toHaveAttribute('data-count', '1');
  await page.locator('[data-anim-tab="diagnostic"]').click();
  const remark = (await page.locator('[data-advice="no-start-wire"] > span').textContent())!;
  expect(remark).toContain('aucun signal n’arrive sur « Démarrer »');
  await page.locator('[data-anim-tab="logic"]').click();
  await page.locator('[data-anim-to-automate]').click();
  await expect(shell).toHaveAttribute('data-automate', 'edit');
  await expect(graph).toHaveAttribute('data-chosen', 'power');
  await expect(badge).toHaveText('1');
  await page.locator('[data-auto-read]').click();
  await expect(page.locator('[data-auto-rules] [data-auto-warn]')).toHaveText([`${remark} Écrivez « Quand … alors lancer … », ou cochez « Démarre avec le niveau » dans « Animer ».`]);
  await page.locator('[data-edit-undo]').click();
  await expect(badge).toBeHidden();
  await page.locator('[data-auto-read]').click();

  // 6. An animation nothing is wired to: « Logique » says which sentence does it all at once.
  await page.getByRole('group', { name: 'Ateliers' }).getByRole('button', { name: 'Animer' }).click();
  await expect(shell).toHaveAttribute('data-animate', 'edit');
  await clip.selectOption('chenillard');
  await page.locator('[data-anim-tab="logic"]').click();
  await expect(summary).toHaveAttribute('data-anim-logic-summary', '0');
  await expect(summary).toContainText('Dans « Automatiser », la phrase « Quand … alors lancer « Chenillard » » pose le contrôleur et son fil en une fois.');
  await page.locator('[data-anim-to-automate]').click();
  await expect(shell).toHaveAttribute('data-automate', 'edit');

  // 7. While the level plays the way is not offered (an atelier opens the editor, which would end the try);
  // the state of the controller is said in the words of the diagnostic of « Animer ».
  await switchMode(page);
  await expect(shell).toHaveAttribute('data-automate', 'test');
  await page.mouse.click(...(await head('power')), { button: 'right' });
  expect(await context.locator('button').evaluateAll(items => items.map(item => (item as HTMLElement).dataset.autoDo))).toEqual(['why', 'force']);
  await page.keyboard.press('Escape');
  await expect(page.locator('[data-auto-node-value]')).toHaveText('en attente');
});

test('suite d’actions (A13) : « alors une suite d’actions… » écrit une séquence et la règle qui la lance ; relue en phrases, rouverte, modifiée, jouée, supprimée', async ({ page }, testInfo) => {
  await openAtelier(page, 'suites');
  const shell = page.locator('.studio-shell');
  const view = page.locator('canvas[data-robot-model]');
  const status = page.locator('[data-auto-message]');
  const bar = page.locator('[data-auto-rule]');
  const to = bar.locator('[data-auto-to]').first();
  const panel = page.locator('[data-auto-stack]');
  const step = (index: number) => panel.locator(`[data-auto-stack-step="${index}"]`);
  const what = (index: number) => step(index).locator('[data-auto-stack-what]');
  const sentences = page.locator('[data-auto-rules] [data-auto-sentence]');
  const { graph, values, press } = graphOf(page);
  const nodes = Number(await graph.getAttribute('data-nodes'));
  const count = await page.locator('[data-auto-count]').innerText();

  // 1. The scene is written by the same code: its two stacks read as one sentence each, with their steps.
  await page.locator('[data-auto-read]').click();
  await expect(sentences.filter({ hasText: 'Lancer la suite' })).toHaveText([
    'Quand « Interrupteur du sas » est actif : Lancer la suite « Sas » — allumer « Voyant du sas », attendre 1 s, ouvrir « Porte du sas », attendre 3 s, fermer « Porte du sas », attendre 0,5 s, éteindre « Voyant du sas »',
    'Quand « Interrupteur du clignotant » est actif : Lancer la suite « Clignotant » — allumer « Balise », attendre 0,4 s, éteindre « Balise », compter +1 dans « Tours », attendre 0,4 s (3 fois)',
  ]);
  await expect(sentences.filter({ hasText: 'Quand la suite « Sas » le demande' })).toHaveText(['Quand la suite « Sas » le demande : Allumer « Voyant du sas »', 'Quand la suite « Sas » le demande : Ouvrir « Porte du sas »']);
  await page.locator('[data-auto-read]').click();

  // 2. After « alors », first of the list: a stack. Its steps are typed in a panel beside the graph.
  await bar.locator('[data-auto-from]').first().selectOption('free-switch');
  await expect(to.locator('option').nth(1)).toHaveText('une suite d’actions…');
  await expect(panel).toBeHidden();
  await to.selectOption('@stack');
  await expect(panel).toBeVisible();
  await expect(panel.locator('[data-auto-stack-title]')).toHaveText('Nouvelle suite d’actions');
  await expect(panel.locator('[data-auto-stack-name]')).toHaveValue('Suite 1');
  await expect(panel.locator('[data-auto-stack-save]')).toBeHidden();
  expect(await what(0).locator('optgroup').evaluateAll(groups => groups.map(group => (group as HTMLOptGroupElement).label))).toEqual(['Attendre', 'Objets de la salle', 'Mémoires et compteurs', 'Animations', 'Sons']);
  // An input something commands already says so; a held input gives « allumer » and « éteindre ».
  await expect(what(0).locator('option[value="set:hall-door/in:0"]')).toHaveText('Fermer « Porte du sas » — déjà : Sas · sortie 2');
  await expect(what(0).locator('option[value="wait-clip:sas"]')).toHaveText('Attendre la fin de « Sas » (séquence)');
  // An empty step is said, nothing is written.
  await page.locator('[data-auto-link]').click();
  await expect(status).toHaveText('Choisissez ce que fait chaque étape, ou retirez celle qui est vide (×).');
  await what(0).selectOption('set:free-door/in:1');
  await panel.locator('[data-auto-stack-add]').click();
  await expect(what(1)).toBeFocused();
  await what(1).selectOption('set:free-lamp/in:1');
  await panel.locator('[data-auto-stack-add]').click();
  await what(2).selectOption('wait');
  await step(2).locator('[data-auto-stack-seconds]').fill('0.5');
  await panel.locator('[data-auto-stack-add]').click();
  await what(3).selectOption('sound:success');
  await panel.locator('[data-auto-stack-add]').click();
  await what(4).selectOption('wait-signal');
  await expect(step(4).locator('[data-auto-stack-signal] option').first()).toHaveText('Interrupteur du sas');
  await step(4).locator('[data-auto-stack-signal]').selectOption('free-switch');
  await step(4).locator('[data-auto-stack-value]').selectOption('0');
  await panel.locator('[data-auto-stack-add]').click();
  await what(5).selectOption('set:free-door/in:0');
  // The lamp first, then the door: a step goes up.
  await step(1).locator('[data-auto-stack-act="up"]').click();
  await expect(what(0)).toHaveValue('set:free-lamp/in:1');
  await expect(what(0)).toBeFocused();
  await panel.locator('[data-auto-stack-name]').fill('Ouverture');
  await shot(page, testInfo, '26-suite-d-actions');
  await page.locator('[data-auto-link]').click();
  const said = 'allumer « Voyant libre », ouvrir « Porte libre », attendre 0,5 s, jouer le son « réussite », attendre que « Interrupteur libre » soit inactif, fermer « Porte libre »';
  await expect(status).toHaveText(`Quand « Interrupteur libre » est actif : Lancer la suite « Ouverture » — ${said} (bloc ajouté en coulisses : « Contrôle · Ouverture »). La suite est une séquence d’« Animer », portée par 2 autres blocs en coulisses. Ctrl+Z pour revenir.`);
  await expect(panel).toBeHidden();
  await expect(to).toHaveValue('');
  // One controller and one reading block per input commanded, all backstage.
  await expect(graph).toHaveAttribute('data-nodes', String(nodes + 3));
  type Clip = { id: string; label: string; loop: string; repeat?: number; duration: number; tracks: { type: string; events?: unknown[] }[] };
  const exported = async () => await exportRoom(page) as unknown as { entities: { id: string; label: string; backstage?: boolean }[]; animations: { clips: Clip[] } };
  const room = await exported();
  const clip = room.animations.clips.find(item => item.id === 'ouverture')!;
  expect(clip).toMatchObject({ label: 'Ouverture', duration: 0.55, loop: 'none' });
  expect(clip.tracks.map(track => track.type)).toEqual(['signal', 'signal', 'events']);
  expect(room.entities.filter(entity => entity.backstage && entity.label.includes('Ouverture')).map(entity => entity.label).sort()).toEqual(['Contrôle · Ouverture', 'Ouverture · sortie 1', 'Ouverture · sortie 2']);

  // 3. « Règles » reads it back, and the pencil of its sentence opens its steps again.
  await page.locator('[data-auto-read]').click();
  const line = page.locator('[data-auto-rules] li').filter({ hasText: 'Lancer la suite « Ouverture »' });
  await expect(line.locator('[data-auto-sentence]')).toHaveText(`Quand « Interrupteur libre » est actif : Lancer la suite « Ouverture » — ${said}`);
  await shot(page, testInfo, '27-suite-en-phrases');
  await line.locator('[data-auto-edit]').click();
  await page.locator('[data-auto-form] [data-auto-stack-edit]').click();
  await expect(panel).toBeVisible();
  await expect(page.locator('[data-auto-rules]')).toBeHidden();
  await expect(panel.locator('[data-auto-stack-title]')).toHaveText('Suite d’actions');
  await expect(panel.locator('[data-auto-stack-step]')).toHaveCount(6);
  await expect(what(3)).toHaveValue('sound:success');
  await expect(step(4).locator('[data-auto-stack-signal]')).toHaveValue('free-switch');
  await expect(step(4).locator('[data-auto-stack-value]')).toHaveValue('0');
  // What the stack commands itself is not « already commanded ».
  await expect(what(0).locator('option[value="set:free-lamp/in:1"]')).toHaveText('Allumer « Voyant libre »');
  // The sound goes, the stack runs twice.
  await step(3).locator('[data-auto-stack-act="drop"]').click();
  await panel.locator('[data-auto-stack-repeat]').selectOption('times');
  await panel.locator('[data-auto-stack-count]').fill('2');
  await shot(page, testInfo, '28-suite-rouverte');
  await panel.locator('[data-auto-stack-save]').click();
  await expect(status).toHaveText('Suite « Ouverture » modifiée — allumer « Voyant libre », ouvrir « Porte libre », attendre 0,5 s, attendre que « Interrupteur libre » soit inactif, fermer « Porte libre » (2 fois). Ctrl+Z pour revenir.');
  await expect(panel).toBeHidden();
  await expect(graph).toHaveAttribute('data-nodes', String(nodes + 3));
  // One undo step each: the sound is back, then the stack is gone, then both again.
  await page.locator('[data-edit-undo]').click();
  expect((await exported()).animations.clips.find(item => item.id === 'ouverture')!.tracks.at(-1)!.events).toHaveLength(2);
  await page.locator('[data-edit-redo]').click();
  expect((await exported()).animations.clips.find(item => item.id === 'ouverture')).toMatchObject({ loop: 'loop', repeat: 2 });

  // 4. The menu of its controller opens the stack too; Escape closes the panel and changes nothing.
  const controller = (await exported()).entities.find(entity => entity.label === 'Contrôle · Ouverture')!.id;
  await press(controller);
  await page.keyboard.press('Shift+F10');
  await page.locator('[data-auto-context] [data-auto-do="stack"]').click();
  await expect(panel).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(panel).toBeHidden();

  // 5. In play: the lamp and the door at once, the door shut once the switch is released, then a second turn.
  await switchMode(page);
  await expect(shell).toHaveAttribute('data-automate', 'test');
  await press('free-switch');
  await expect.poll(async () => (await values())['free-door']).toBe('actif');
  expect(await values()).toMatchObject({ 'free-lamp': 'actif', [controller]: 'actif' });
  await expect(view).toHaveAttribute('data-animation-clips', /ouverture:playing/);
  // Held at « attendre que l’interrupteur soit inactif »: the door stays open as long as the switch is on.
  await page.waitForTimeout(900);
  expect(await values()).toMatchObject({ 'free-door': 'actif' });
  // Released: the first turn ends, the second meets a switch already off and runs to its end.
  await press('free-switch');
  await expect(view).toHaveAttribute('data-animation-clips', /ouverture:done/);
  expect((await values())['free-door']).not.toBe('actif');

  // 6. Back in the atelier: deleting the rule that starts the stack takes the stack with it.
  await switchMode(page);
  await expect(shell).toHaveAttribute('data-automate', 'edit');
  await page.locator('[data-auto-read]').click();
  await line.locator('[data-auto-edit]').click();
  await page.locator('[data-auto-form] [data-auto-delete]').click();
  await expect(status).toContainText('la suite « Ouverture » est retirée avec ses 3 blocs en coulisses');
  await page.locator('[data-auto-read]').click();
  await expect(graph).toHaveAttribute('data-nodes', String(nodes));
  await expect(page.locator('[data-auto-count]')).toHaveText(count, { useInnerText: true });
  expect((await exported()).animations.clips.map(item => item.id)).toEqual(['sas', 'clignotant']);
});

test('atelier « Automatiser » en trois colonnes : réglages sur toute la hauteur, panneau élargi à la demande (q. 580)', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.addInitScript(() => localStorage.setItem('agi-r.automation-editor.v1', JSON.stringify({ wide: false })));
  await openTestRoom(page, fixtureRoom('salles/lampe'), { start: 'sandbox' });
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-robot-position', /,/);
  await switchMode(page);
  await page.getByRole('group', { name: 'Ateliers' }).getByRole('button', { name: 'Automatiser' }).click();
  await expect(page.locator('.studio-shell')).toHaveAttribute('data-automate', 'edit', { timeout: 20_000 });
  const box = async (selector: string) => (await page.locator(selector).first().boundingBox())!;
  let [left, side, dock] = [await box('.studio-left'), await box('.studio-right'), await box('[data-auto-dock]')];
  expect(Math.abs(side.height - left.height)).toBeLessThanOrEqual(2);
  expect(dock.x + dock.width).toBeLessThanOrEqual(side.x);
  await page.locator('[data-auto-plan-toggle]').click();
  await page.locator('button[data-auto-wide]').click();
  await expect(page.locator('button[data-auto-wide]')).toHaveAttribute('aria-pressed', 'true');
  [left, side, dock] = [await box('.studio-left'), await box('.studio-right'), await box('[data-auto-dock]')];
  expect(Math.abs(dock.x + dock.width - (side.x + side.width))).toBeLessThanOrEqual(2);
  expect(side.y + side.height).toBeLessThanOrEqual(dock.y);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('agi-r.automation-editor.v1') ?? '{}').wide)).toBe(true);
});
