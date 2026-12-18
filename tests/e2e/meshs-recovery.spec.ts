// Brouillon de secours de l'atelier Meshs (docs/53 § 15 bis) : le travail non enregistré survit à un
// rechargement de la page ; il est proposé à la réouverture (Reprendre / Écarter), effacé une fois
// enregistré.
import { expect, test } from '@playwright/test';
import { showMeshControl } from './helpers';

test('Meshs : brouillon de secours — recharger la page sans enregistrer, puis reprendre ou écarter', async ({ page }) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 1600, height: 900 });
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  const open = async () => {
    await page.goto('./?page=sandbox&atelier=meshs');
    await expect(page.locator('[data-mesh-dock]')).toBeVisible({ timeout: 20_000 });
  };
  await open();
  await expect(page.locator('[data-mesh-drafts]')).toBeHidden();
  await showMeshControl(page, page.locator('[data-mesh-primitive="box"]'));
  await page.locator('[data-mesh-primitive="box"]').dblclick();
  await showMeshControl(page, page.locator('[data-mesh-primitive="cylinder"]'));
  await page.locator('[data-mesh-primitive="cylinder"]').dblclick();
  // Read once both pieces are counted: the status line is redrawn after the second click.
  await expect(page.locator('[data-mesh-status]')).toContainText('2 élément(s)');
  const triangles = await page.locator('[data-mesh-status]').getAttribute('data-triangles');
  const label = (await page.locator('[data-mesh-title]').textContent())!.split(' · ')[0]!;
  await expect(page.locator('[data-mesh-dock]')).toHaveAttribute('data-dirty', 'true');
  // The draft is written once the changes pause (1.5 s); the reload comes after.
  await page.waitForTimeout(2200);
  await open();
  const offer = page.locator('[data-mesh-draft]');
  await expect(offer).toHaveCount(1);
  await expect(offer).toContainText(`« ${label} » · 2 élément(s)`);
  await expect(page.locator('[data-mesh-message]')).toContainText('travail non enregistré');
  await offer.getByRole('button', { name: 'Reprendre' }).click();
  await expect(page.locator('[data-mesh-drafts]')).toBeHidden();
  await expect(page.locator('[data-mesh-status]')).toHaveAttribute('data-triangles', triangles!);
  await expect(page.locator('[data-mesh-title]')).toContainText(`${label} · r1 •`);
  await expect(page.locator('[data-mesh-message]')).toContainText('repris');

  // Saved: the draft goes; a reload offers nothing.
  await page.keyboard.press('Control+s');
  await expect(page.locator('[data-mesh-message]')).toContainText('enregistré (révision');
  await expect(page.locator('[data-mesh-dock]')).toHaveAttribute('data-dirty', 'false');
  await page.waitForTimeout(300);
  await open();
  await expect(page.locator('[data-mesh-draft]')).toHaveCount(0);

  // A new change, a reload, « Écarter »: the draft goes, the saved revision stays.
  await showMeshControl(page, page.locator('[data-mesh-primitive="box"]'));
  await page.locator('[data-mesh-primitive="box"]').dblclick();
  await page.waitForTimeout(2200);
  await open();
  await expect(offer).toHaveCount(1);
  await offer.getByRole('button', { name: 'Écarter' }).click();
  await expect(page.locator('[data-mesh-drafts]')).toBeHidden();
  await expect(page.locator('[data-mesh-message]')).toContainText('écarté');
  await open();
  await expect(page.locator('[data-mesh-draft]')).toHaveCount(0);

  // At most 8 drafts: with 10 older ones (one damaged) in the store, the next write keeps the 8 newest.
  await showMeshControl(page, page.locator('[data-mesh-primitive="box"]'));
  await page.locator('[data-mesh-primitive="box"]').dblclick();
  await page.waitForTimeout(2200);
  const store = (action: string) => page.evaluate(async action => {
    const db = await new Promise<IDBDatabase>((ok, ko) => { const r = indexedDB.open('agi-r-assets'); r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); });
    const run = <T>(mode: IDBTransactionMode, act: (s: IDBObjectStore) => IDBRequest<T>) => new Promise<T>(ok => { const t = db.transaction('mesh-drafts', mode); const q = act(t.objectStore('mesh-drafts')); t.oncomplete = () => ok(q.result); });
    if (action === 'fill') {
      const [record] = await run('readonly', s => s.getAll()) as { asset: { id: string } }[];
      for (let i = 0; i < 9; i++) {
        const id = `ast-${String(i).padStart(16, '0')}`;
        await run('readwrite', s => s.put({ asset: { ...record!.asset, id }, at: `2026-01-0${i + 1}T00:00:00.000Z` }, id));
      }
      await run('readwrite', s => s.put({ asset: { broken: true }, at: 'jamais' }, 'ast-ffffffffffffffff'));
    }
    const keys = (await run('readonly', s => s.getAllKeys())).map(String).sort();
    db.close();
    return keys;
  }, action);
  expect(await store('fill')).toHaveLength(11);
  await showMeshControl(page, page.locator('[data-mesh-primitive="box"]'));
  await page.locator('[data-mesh-primitive="box"]').dblclick();
  await expect.poll(async () => (await store('read')).length, { timeout: 5000 }).toBe(8);
  const kept = await store('read');
  // The two oldest and the damaged one went.
  expect(kept).not.toContain('ast-0000000000000000');
  expect(kept).not.toContain('ast-0000000000000001');
  expect(kept).not.toContain('ast-ffffffffffffffff');
  expect(errors).toEqual([]);
});
