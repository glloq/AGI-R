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

  // 3. A logic block is added backstage, in « Non reliés ».
  await page.locator('[data-auto-add]').selectOption('not');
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
  await expect(status).toContainText('« Interrupteur de la lampe » commande');
  // The lamp is already commanded: the rule offers both sources (AND), either (OR), or the new one alone.
  await page.locator('[data-auto-from]').selectOption(inverter);
  await page.locator('[data-auto-to]').selectOption('centre-lamp/in');
  await expect(page.locator('[data-auto-gate]')).toBeVisible();
  await page.locator('[data-auto-gate]').selectOption('or');
  await page.locator('[data-auto-link]').click();
  await expect(status).toContainText('une porte OU a été ajoutée en coulisses');
  await expect(graph).toHaveAttribute('data-nodes', '6');
  await expect(graph).toHaveAttribute('data-edges', '4');
  await shot(page, testInfo, '01-graphe');

  // 5. A wire pulled with the mouse; a refused one says why and changes nothing.
  await page.locator('[data-auto-add]').selectOption('and');
  await expect(graph).toHaveAttribute('data-nodes', '7');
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
  await expect(page.locator('[data-auto-add]')).toBeHidden();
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
