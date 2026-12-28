// Lot ZIA-CHERCHE-1 (docs/226, greg 2026-12-28) : chercher un nœud, en choisir plusieurs, les déplacer et les retirer.
import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { openTestRoom } from './helpers';

test.use({ viewport: { width: 1366, height: 768 } });

const say = (id: string, text: string, next: string) => ({ kind: 'say', id, channel: 'notify', text, next });
const dialogues = [
  { id: 'accueil', label: 'Accueil', nodes: [
    { kind: 'start', id: 'depart', next: 'un' }, say('un', 'Bonjour, robot.', 'deux'), say('deux', 'Le code est sur l’étagère.', 'trois'),
    say('trois', 'Prends la clé.', 'quatre'), say('quatre', 'Une étagère de plus.', 'cinq'), say('cinq', 'Au revoir.', 'fin'), { kind: 'end', id: 'fin' }] },
  { id: 'atelier', label: 'Atelier', who: 'roux', nodes: [{ kind: 'start', id: 'depart', next: 'un' }, say('un', 'Range cette étagère !', 'fin'), { kind: 'end', id: 'fin' }] },
];
async function open(page: Page) {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, { ...JSON.parse(readFileSync('tests/e2e/fixtures/veilleuse.json', 'utf8')), title: 'Chercher', dialogues }, { atelier: 'terminaux' });
  await page.locator('[data-term-tab="ia-dialogues"]').click();
  const graph = page.locator('[data-dlg-graph]');
  await expect(graph.locator('[data-dlg-node]')).toHaveCount(7);
  return { graph, node: (id: string) => graph.locator(`[data-dlg-node="${id}"]`), field: page.locator('[data-dlg-search]'), count: page.locator('[data-dlg-search-count]'), picked: page.locator('[data-dlg-picked]') };
}
const place = async (node: ReturnType<Page['locator']>) => /translate\((\S+) (\S+)\)/.exec(await node.getAttribute('transform') ?? '')!.slice(1).map(Number) as [number, number];

test('chercher un mot éclaire les nœuds, Entrée passe au suivant, un autre dialogue s’ouvre dessus', async ({ page }) => {
  const { graph, node, field, count } = await open(page);
  await node('depart').click();
  await page.keyboard.press('Control+f');
  await expect(field).toBeFocused();
  await page.keyboard.type('ETAGERE');
  await expect(count).toHaveText('2');
  await expect(graph.locator('.is-found')).toHaveCount(2);
  await expect(graph.locator('.is-dimmed')).toHaveCount(5);
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-dlg-inspector="deux"]')).toBeVisible();
  await expect(count).toHaveText('1/2');
  await expect(field).toBeFocused();
  // The next one was out of the view: the graph brings it in, at the same zoom.
  const zoom = await page.locator('[data-dlg-zoom]').textContent();
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-dlg-inspector="quatre"]')).toBeVisible();
  await expect.poll(async () => {
    const [box, view] = [(await node('quatre').boundingBox())!, (await graph.boundingBox())!];
    return box.x >= view.x && box.x + box.width <= view.x + view.width + 8;
  }).toBe(true);
  await expect(page.locator('[data-dlg-zoom]')).toHaveText(zoom!);
  await page.locator('[data-dlg-search-elsewhere="atelier"]').click();
  await expect(graph).toHaveAttribute('data-dlg-graph', 'atelier');
  await expect(page.locator('[data-dlg-inspector="un"]')).toBeVisible();
  await expect(page.locator('[data-cast-who="roux"]')).toHaveAttribute('aria-pressed', 'true');
  await field.press('Escape');
  await expect(field).toHaveValue('');
  await expect(graph.locator('.is-dimmed')).toHaveCount(0);
});

test('Maj + clic : deux nœuds se déplacent ensemble, se retirent ensemble, une seule annulation', async ({ page }) => {
  const { graph, node, picked } = await open(page);
  await node('un').click();
  await node('deux').click({ modifiers: ['Shift'] });
  await expect(picked).toHaveAttribute('data-dlg-picked', '2');
  const before = [await place(node('un')), await place(node('deux')), await place(node('trois'))];
  const box = (await node('deux').boundingBox())!;
  await page.mouse.move(box.x + 60, box.y + 45);
  await page.mouse.down();
  await page.mouse.move(box.x + 60, box.y + 145, { steps: 5 });
  await page.mouse.up();
  await expect.poll(async () => (await place(node('un')))[1]).toBeGreaterThan(before[0]![1] + 60);
  const after = [await place(node('un')), await place(node('deux')), await place(node('trois'))];
  expect(after[1]![1] - before[1]![1]).toBeCloseTo(after[0]![1] - before[0]![1], 0);
  expect(after[2]).toEqual(before[2]);
  await expect(picked).toHaveAttribute('data-dlg-picked', '2');
  await page.keyboard.press('Delete');
  await expect(graph.locator('[data-dlg-node]')).toHaveCount(5);
  await page.keyboard.press('Control+z');
  await expect(graph.locator('[data-dlg-node]')).toHaveCount(7);
});

test('Choisir plusieurs : un cadre sur le fond, tous les trouvés, le départ reste toujours', async ({ page }) => {
  const { graph, node, field, picked } = await open(page);
  await page.locator('[data-dlg-tool-pick]').click();
  const [first, last, view] = [(await node('depart').boundingBox())!, (await node('un').boundingBox())!, (await graph.boundingBox())!];
  await page.mouse.move(Math.max(view.x + 4, first.x - 12), first.y - 14);
  await page.mouse.down();
  await page.mouse.move(last.x + 40, last.y + last.height + 14, { steps: 5 });
  await page.mouse.up();
  await expect(picked).toHaveAttribute('data-dlg-picked', '2');
  // The mode adds with a plain click, and takes back.
  await node('deux').click();
  await expect(picked).toHaveAttribute('data-dlg-picked', '3');
  await node('deux').click();
  await expect(picked).toHaveAttribute('data-dlg-picked', '2');
  await page.locator('[data-dlg-picked-remove]').click();
  await expect(graph.locator('[data-dlg-node]')).toHaveCount(6);
  await expect(node('depart')).toHaveCount(1);
  await page.keyboard.press('Escape');
  await expect(page.locator('[data-dlg-tool-pick]')).toHaveAttribute('aria-pressed', 'false');
  await field.fill('étagère');
  await page.locator('[data-dlg-search-pick]').click();
  await expect(picked).toHaveAttribute('data-dlg-picked', '2');
  if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT });
  await page.locator('[data-dlg-tool-remove]').click();
  await expect(graph.locator('[data-dlg-node]')).toHaveCount(4);
});
