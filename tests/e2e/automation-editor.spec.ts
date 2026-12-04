// Atelier « Automatiser » du Studio (docs/41 § 5) : le câblage de la salle en graphe. Règle en
// phrase, bloc logique, fil tiré à la souris, fil coupé, sélection liée à la vue, valeurs en direct.
import { expect, test, type Page } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { openFiles, selectEntity } from './helpers';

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
  await page.goto('./?page=sandbox&scene=lampe');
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
  await page.locator('[data-edit-mode]').click();
  await expect(ateliers.getByRole('button')).toHaveText(['Construire', 'Animer', 'Automatiser']);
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
  await expect(page.locator('[data-auto-count]')).toHaveText('4 nœuds · 1 fil');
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
  await expect(menu.getByRole('menuitem')).toHaveText([/^Toutes \(ET\)/, /^Au moins une \(OU\)/, /^Une seule/, /^Inverser \(NON\)/]);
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
  await expect(status).toContainText('Quand « Interrupteur de la lampe » est actif : Envoyer à « ');
  // The lamp is already commanded: the rule offers both sources (AND), either (OR), or the new one alone.
  await page.locator('[data-auto-from]').selectOption(inverter);
  await page.locator('[data-auto-to]').selectOption('centre-lamp/in');
  await expect(page.locator('[data-auto-gate]')).toBeVisible();
  await page.locator('[data-auto-gate]').selectOption('or');
  await page.locator('[data-auto-link]').click();
  // The rule is read back in words: the inverter says its source is inactive.
  await expect(status).toContainText('Quand « Interrupteur de la lampe » est inactif ou « Interrupteur de la lampe » est actif : Allumer « Lampe centrale ». Une porte OU a été ajoutée en coulisses');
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
  expect(or.label).toBe('Interrupteur de la lampe OU Inverseur');
  expect(room.links).toEqual(expect.arrayContaining([
    { from: 'lamp-switch', to: inverter, input: 'in' },
    { from: 'lamp-switch', to: or.id, input: 'a' }, { from: inverter, to: or.id, input: 'b' }, { from: or.id, to: 'centre-lamp', input: 'in' },
  ]));
  expect(room.links).toHaveLength(4);

  // 8. While the level plays the graph stays under it, with the live values.
  await page.locator('[data-edit-mode]').click();
  await expect(shell).toHaveAttribute('data-automate', 'test');
  await expect(page.locator('[data-auto-rule]')).toBeHidden();
  await expect(page.locator('[data-auto-palette]')).toBeHidden();
  // Switch off: the inverter is on, so are the OR gate and the lamp (and the markings the lamp shows).
  await expect(graph).toHaveAttribute('data-active', /^[3-5]$/);
  await shot(page, testInfo, '02-test');
  // A press on the switch forces it: everything is on but the inverter; a second press releases it.
  places = await ports();
  const [sx, sy] = await at(places['lamp-switch']!.out!);
  await page.mouse.click(sx - 80, sy);
  await expect(status).toContainText('forcé à oui');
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
  await page.locator('[data-edit-mode]').click();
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
    await page.goto('./?page=sandbox&scene=logique');
    await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-robot-position', /,/);
    await page.locator('[data-edit-mode]').click();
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
  await page.goto(`./?page=sandbox&scene=${scene}`);
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-robot-position', /,/);
  await page.locator('[data-edit-mode]').click();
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
        const [, y] = await place(id);
        if (y > 14 && y < box.height - 14) break;
        await page.mouse.wheel(0, y > 14 ? 100 : -100);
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
  await expect(when.locator('option')).toHaveText(['est actif', 'est inactif']);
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
  await page.locator('[data-edit-mode]').click();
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
  await page.locator('[data-edit-mode]').click();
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
  await page.locator('[data-edit-mode]').click();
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
  await expect(status).toHaveText(`« Minuterie » inséré entre « Interrupteur de la lampe » et « Lampe centrale », en coulisses. Ses réglages sont à droite.`);
  await expect(page.locator('[data-auto-cut]')).toBeDisabled();

  // 3. The timer is selected: the next block is fed by its output, and asks for its other input.
  await page.locator('[data-auto-family="conditions"]').click();
  await expect(menu.locator('[data-auto-where]')).toHaveText('« Minuterie » sélectionné : le bloc se branche à sa sortie s’il convient.');
  await menu.locator('[data-auto-block="and"]').click();
  await expect(graph).toHaveAttribute('data-edges', '3');
  const gate = (await graph.getAttribute('data-chosen'))!;
  await expect(status).toContainText('branché à la sortie de « Minuterie », en coulisses. Reliez son autre entrée (b). Tirez ensuite un fil de sa sortie.');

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
  await expect(menu.getByRole('menuitem')).toHaveCount(19);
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
  await expect(status).toContainText('Quand « Interrupteur « rapide » » est actif : Envoyer à « Valeur × cran » (b) à 4 (sinon 2), à la place de « Bouton à trois crans »');
  await expect(graph).toHaveAttribute('data-nodes', '24');
  await undo.click();
  await expect(graph).toHaveAttribute('data-nodes', '23');

  // 2. « pendant 2 s »: the durations show on demand; a pulse timer is made with the OR gate, in one step.
  await page.locator('[data-auto-from]').selectOption('count-button');
  await expect(page.locator('[data-auto-during]')).toBeHidden();
  await page.locator('[data-auto-time]').click();
  await page.locator('[data-auto-during]').fill('2');
  await page.locator('[data-auto-to]').selectOption('flip-lamp/in');
  await page.locator('[data-auto-gate]').selectOption('or');
  await shot(page, testInfo, '07-duree');
  await page.locator('[data-auto-link]').click();
  await expect(status).toContainText('Quand « Bouton « +1 » » est actif ou « Allumée, éteinte » est actif : Allumer « Voyant à bascule » pendant 2 s. Une porte OU a été ajoutée en coulisses (bloc ajouté en coulisses : « Pendant 2 s · Bouton « +1 » »)');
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
  await expect(status).toContainText('« Porte OU exclusif » est maintenant actif quand une seule de ses entrées l’est.');
  let room = await exportRoom(page);
  expect(room.entities.filter(entity => entity.mechanism?.type === 'xor').map(entity => entity.label)).toEqual(['Porte OU exclusif']);
  await undo.click();
  await undo.click();
  await expect(graph).toHaveAttribute('data-nodes', '23');
  room = await exportRoom(page);
  expect(room.links).toHaveLength(16);

  // 4. The level plays: a beacon blinks by itself, the level says it has started.
  await page.locator('[data-edit-mode]').click();
  await expect(page.locator('.studio-shell')).toHaveAttribute('data-automate', 'test');
  await expect.poll(async () => (await values())['running-lamp']).toBe('actif');
  // (At normal speed: the graph reads the values four times a second, the beacon changes twice.)
  const seen = new Set<string>();
  await expect.poll(async () => { seen.add((await values()).beacon!); return seen.size; }, { timeout: 8_000 }).toBe(2);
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
