// Textures importées : un PNG est gardé en WebP sans perte quand c'est plus léger (ADR 0099).
import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { openFiles, readLevelFile, selectEntity } from './helpers';

const FILES = ['affiche.png', 'brique.png', 'cafe.png', 'logo.png', 'texte.png', 'icone.png', 'chat.jpg'];

test('les images importées sont allégées sans changer un seul pixel', async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto('./?page=studio&scene=noir');
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-robot-position', /,/);
  await page.getByRole('button', { name: 'Nouvelle scène' }).click();
  await page.locator('[data-new-template]').evaluate(details => { (details as HTMLDetailsElement).open = true; });
  await page.getByLabel(/^Modèle de salle/).selectOption('empty');
  await page.getByRole('button', { name: 'Créer et éditer' }).click();
  await openFiles(page, 'Ressources');
  if (process.env.AGI_R_CPU_SLOWDOWN) {
    const session = await page.context().newCDPSession(page);
    await session.send('Emulation.setCPUThrottlingRate', { rate: Number(process.env.AGI_R_CPU_SLOWDOWN) });
  }
  const originals = FILES.map(name => ({ name, buffer: readFileSync(`tests/fixtures/images/${name}`) }));
  await page.locator('#texture-file').setInputFiles(originals.map(({ name, buffer }) => ({ name, mimeType: name.endsWith('.jpg') ? 'image/jpeg' : 'image/png', buffer })));
  const started = Date.now();
  const status = page.locator('[data-texture-status]');
  await expect(status).toContainText(`${FILES.length} texture(s) importée(s)`, { timeout: 60_000 });
  const elapsed = Date.now() - started;
  await expect(status).toContainText('Sans perte :');

  // Each stored texture against its original file, both decoded like the renderer does.
  const report = await page.evaluate(async (files: { name: string; data: string }[]) => {
    const records = await new Promise<{ label: string; bytes: Blob }[]>((resolve, reject) => {
      const request = indexedDB.open('agi-r-assets');
      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        const read = request.result.transaction('textures').objectStore('textures').getAll();
        read.onsuccess = () => { resolve(read.result); request.result.close(); };
      };
    });
    const pixels = async (blob: Blob) => {
      const bitmap = await createImageBitmap(blob);
      const canvas = document.createElement('canvas');
      canvas.width = bitmap.width;
      canvas.height = bitmap.height;
      const context = canvas.getContext('2d')!;
      context.drawImage(bitmap, 0, 0);
      return context.getImageData(0, 0, canvas.width, canvas.height).data;
    };
    return Promise.all(files.map(async file => {
      const original = Uint8Array.from(atob(file.data), char => char.charCodeAt(0));
      const stored = records.find(record => record.label === file.name.replace(/\.\w+$/, ''))!;
      const [a, b] = await Promise.all([pixels(new Blob([original])), pixels(stored.bytes)]);
      return { name: file.name, type: stored.bytes.type, before: original.byteLength, after: stored.bytes.size, same: a.length === b.length && a.every((value, i) => value === b[i]) };
    }));
  }, originals.map(({ name, buffer }) => ({ name, data: buffer.toString('base64') })));

  for (const item of report) {
    expect(item.same, item.name).toBe(true);
    expect(item.after, item.name).toBeLessThanOrEqual(item.before);
  }
  const byName = Object.fromEntries(report.map(item => [item.name, item]));
  // The JPEG is kept as it is (lossless WebP would be four times larger).
  expect(byName['chat.jpg']).toMatchObject({ type: 'image/jpeg', after: byName['chat.jpg']!.before });
  // Photos and materials shrink; the whole PNG set by at least a quarter.
  for (const name of ['brique.png', 'cafe.png', 'logo.png', 'texte.png']) expect(byName[name]!.type, name).toBe('image/webp');
  const png = report.filter(item => item.name.endsWith('.png'));
  const total = (key: 'before' | 'after') => png.reduce((sum, item) => sum + item[key], 0);
  expect(total('after')).toBeLessThan(total('before') * 0.75);
  console.log(`import ${elapsed} ms\n` + report.map(item => `${item.name} ${item.before} → ${item.after} ${item.type}`).join('\n'));
});

test('le fichier pour le jeu réduit une image trop grande à 1024 px en gardant ses proportions', async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto('./?page=studio&scene=noir');
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-robot-position', /,/);
  await page.getByRole('button', { name: 'Nouvelle scène' }).click();
  await page.locator('[data-new-template]').evaluate(details => { (details as HTMLDetailsElement).open = true; });
  await page.getByLabel(/^Modèle de salle/).selectOption('empty');
  await page.getByRole('button', { name: 'Créer et éditer' }).click();
  const resources = await openFiles(page, 'Ressources');
  // A 2048 × 1365 poster with a readable code: the size a creator may bring from a camera or a scan.
  const poster = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 2048;
    canvas.height = 1365;
    const g = canvas.getContext('2d')!;
    g.fillStyle = '#d8cfb0';
    g.fillRect(0, 0, 2048, 1365);
    g.fillStyle = '#202020';
    g.font = 'bold 360px sans-serif';
    g.fillText('4719', 420, 820);
    return canvas.toDataURL('image/png').split(',')[1]!;
  });
  await page.locator('#texture-file').setInputFiles({ name: 'affiche-grande.png', mimeType: 'image/png', buffer: Buffer.from(poster, 'base64') });
  const status = page.locator('[data-texture-status]');
  await expect(status).toContainText('1 texture(s) importée(s)', { timeout: 60_000 });
  await expect(status).toContainText('réduite(s) à 1024 px dans le fichier pour le jeu');
  const id = (await page.locator('[data-texture-list] li').first().textContent())!.match(/tex-[0-9a-f]{16}/)![0];
  await resources.getByRole('button', { name: 'Fermer' }).click();
  await selectEntity(page, 'north');
  await page.locator('[data-surface-face]').selectOption('');
  await page.locator(`.image-picker[data-picker="surface-material"] button[data-value="${id}"]`).click();

  const exporting = await openFiles(page, 'Exporter');
  const pending = page.waitForEvent('download');
  await exporting.getByRole('button', { name: 'Exporter pour le jeu' }).click();
  const download = await pending;
  expect(download.suggestedFilename()).toMatch(/-jeu\.agir$/);
  const level = readLevelFile((await download.path())!);
  await exporting.getByRole('button', { name: 'Fermer' }).click();
  await expect(page.locator('[data-edit-status]')).toContainText('affiche-grande 2048×1365 → 1024×683');
  // Same id (the room names it), smaller picture, proportions kept.
  expect(level.images).toHaveLength(1);
  expect(level.images[0]!.id).toBe(id);
  const size = await page.evaluate(async data => {
    const bitmap = await createImageBitmap(new Blob([new Uint8Array(data)]));
    return [bitmap.width, bitmap.height];
  }, [...level.images[0]!.bytes]);
  expect(size).toEqual([1024, 683]);
  // The Lab keeps its original.
  await openFiles(page, 'Ressources');
  await expect(page.locator('[data-texture-list] li').first()).toContainText('2048');
});

test('les textures importées avant le WebP sont optimisées une fois, sans changer d’identifiant ni de pixel', async ({ page }) => {
  test.setTimeout(90_000);
  // Noir, not the default Complexe: three Studio openings, each drawing Complexe, overran 90 s on a slow runner.
  await page.goto('./?page=studio&scene=noir');
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-robot-position', /,/);
  // Two textures stored as before ADR 0099: PNG bytes, no « optimized » mark; and a JPEG.
  const seeded = ['brique.png', 'logo.png', 'chat.jpg'].map((name, index) => ({
    id: `tex-00000000000000${index}${index}`, label: name.replace(/\.\w+$/, ''), type: name.endsWith('.jpg') ? 'image/jpeg' : 'image/png',
    data: readFileSync(`tests/fixtures/images/${name}`).toString('base64'),
  }));
  await page.evaluate(async records => {
    const database = await new Promise<IDBDatabase>((resolve, reject) => {
      // At its current version (the page opened it): the Meshs atelier's stores came after v3.
      const request = indexedDB.open('agi-r-assets');
      request.onupgradeneeded = () => {
        for (const name of ['kit-packs', 'textures', 'models']) if (!request.result.objectStoreNames.contains(name)) request.result.createObjectStore(name);
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    // Decoded first: a transaction closes at the first await.
    const decoded = await Promise.all(records.map(async record => {
      const bytes = Uint8Array.from(atob(record.data), char => char.charCodeAt(0));
      return { record, bytes, bitmap: await createImageBitmap(new Blob([bytes])) };
    }));
    const transaction = database.transaction('textures', 'readwrite');
    for (const { record, bytes, bitmap } of decoded) {
      transaction.objectStore('textures').put({
        id: record.id, label: record.label, bytes: new Blob([bytes], { type: record.type }),
        width: bitmap.width, height: bitmap.height, importedAt: '2026-01-01T00:00:00.000Z',
      }, record.id);
    }
    await new Promise(resolve => { transaction.oncomplete = resolve; });
    database.close();
  }, seeded);
  await page.reload();
  const status = page.locator('[data-texture-status]');
  // Only the two PNG: a JPEG is never converted.
  await expect(status).toHaveText(/^2 texture\(s\) existante\(s\) optimisée\(s\) sans perte : \d+ Kio → \d+ Kio\.$/, { timeout: 60_000 });

  const read = (comparePixels = true) => page.evaluate(async ({ files, comparePixels }) => {
    const records = await new Promise<{ id: string; label: string; bytes: Blob; importedAt: string; optimized?: boolean }[]>((resolve, reject) => {
      const request = indexedDB.open('agi-r-assets');
      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        const all = request.result.transaction('textures').objectStore('textures').getAll();
        all.onsuccess = () => { resolve(all.result); request.result.close(); };
      };
    });
    const pixels = async (blob: Blob) => {
      const bitmap = await createImageBitmap(blob);
      const canvas = document.createElement('canvas');
      canvas.width = bitmap.width;
      canvas.height = bitmap.height;
      const context = canvas.getContext('2d')!;
      context.drawImage(bitmap, 0, 0);
      return context.getImageData(0, 0, canvas.width, canvas.height).data;
    };
    return Promise.all(files.map(async file => {
      const stored = records.find(record => record.id === file.id)!;
      const [a, b] = comparePixels
        ? await Promise.all([pixels(new Blob([Uint8Array.from(atob(file.data), char => char.charCodeAt(0))])), pixels(stored.bytes)])
        : [new Uint8ClampedArray(), new Uint8ClampedArray()];
      return {
        id: stored.id, label: stored.label, importedAt: stored.importedAt, optimized: stored.optimized, type: stored.bytes.type,
        size: stored.bytes.size, before: atob(file.data).length, same: a.length === b.length && a.every((value, i) => value === b[i]),
      };
    }));
  }, { files: seeded, comparePixels });
  const after = await read();
  for (const [index, item] of after.entries()) {
    expect(item, seeded[index]!.label).toMatchObject({ id: seeded[index]!.id, label: seeded[index]!.label, importedAt: '2026-01-01T00:00:00.000Z', same: true });
  }
  expect(after.map(item => item.type)).toEqual(['image/webp', 'image/webp', 'image/jpeg']);
  expect(after[0]!.size).toBeLessThan(after[0]!.before);
  expect(after[2]!.size).toBe(after[2]!.before);
  // Done once: the next visit has nothing left to do.
  await page.reload();
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-robot-position', /,/);
  await expect(status).not.toContainText('existante');
  // Sizes only: the pixels were compared above.
  expect((await read(false)).map(item => item.size)).toEqual(after.map(item => item.size));
});
