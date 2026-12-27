// Studio et pipeline Blender.
import { expect, test } from '@playwright/test';
import { approachPrompt, east, fixtureRoom, openTestRoom, ROOM_SCHEMA_VERSION, west } from './helpers';

test('exporte et réimporte le GLB sans écraser les liaisons JSON', async ({ page }, testInfo) => {
  await page.goto('./?page=atelier');
  await page.getByText('Fichiers, JSON et catalogue', { exact: true }).click();
  const room = page.getByLabel('Salle JSON v4');
  const before = await room.inputValue();
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Exporter GLB' }).click();
  const source = testInfo.outputPath('reference.glb');
  await (await pending).saveAs(source);
  const blender = process.env.AGI_R_BLENDER;
  let model = source;
  if (blender) {
    const { execFileSync } = await import('node:child_process');
    model = testInfo.outputPath('blender.glb');
    execFileSync(blender, [
      '--background', '--python-exit-code', '1',
      '--python', 'tools/blender/roundtrip.py', '--', source, model,
    ], { timeout: 20_000 });
  }
  // Pass the bytes directly: Playwright drops files whose output path contains accented characters.
  const { readFileSync } = await import('node:fs');
  await page.getByLabel('Importer un GLB').setInputFiles({
    name: 'reference.glb', mimeType: 'model/gltf-binary', buffer: readFileSync(model),
  });
  await expect(page.locator('[data-model]')).toContainText('11 racines identifiées');
  await expect(room).toHaveValue(before);
  await expect(page.locator('canvas[data-robot-model]')).toHaveCount(0);
  await page.getByRole('button', { name: 'Jouer ici' }).click();
  await expect(page).toHaveURL(/page=studio-test$/);
  await expect(page.locator('canvas[data-robot-model]')).toBeVisible();
  await expect(room).toHaveCount(0);
  await page.locator('canvas[data-robot-model]').focus();
  await approachPrompt(page, -Math.PI / 4, /E · Interrupteur$/);
  await page.keyboard.press('e');
  await expect(page.locator('[data-trace]')).toContainText('gate · actif');
  await page.getByRole('link', { name: 'Retour au plan 2D' }).click();
  await expect(page.getByRole('heading', { name: 'Plan 2D et fichiers', level: 1 })).toBeVisible();
  await page.getByText('Fichiers, JSON et catalogue', { exact: true }).click();
  await expect(page.locator('[data-model]')).toContainText('Modèle GLB restauré');
  await expect(room).toHaveValue(before);
  await expect(page.locator('canvas[data-robot-model]')).toHaveCount(0);
  const reexport = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Exporter GLB' }).click();
  expect((await reexport).suggestedFilename()).toBe('reference.glb');
});

test('exporte le pack de kit low poly, le réimporte et l’utilise pour jouer la salle', async ({ page }, testInfo) => {
  await page.goto('./?page=atelier');
  await page.getByText('Fichiers, JSON et catalogue', { exact: true }).click();
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Exporter le pack de kit GLB' }).click();
  const download = await pending;
  expect(download.suggestedFilename()).toBe('agi-r-kit-v1.glb');
  const source = testInfo.outputPath('kit.glb');
  await download.saveAs(source);
  let pack = source;
  const blender = process.env.AGI_R_BLENDER;
  if (blender) {
    const { execFileSync } = await import('node:child_process');
    pack = testInfo.outputPath('kit-blender.glb');
    execFileSync(blender, [
      '--background', '--python-exit-code', '1',
      '--python', 'tools/blender/kit_roundtrip.py', '--', source, pack,
    ], { timeout: 60_000 });
  }
  const { readFileSync } = await import('node:fs');
  await page.getByLabel('Importer un pack de kit GLB').setInputFiles({
    name: 'kit.glb', mimeType: 'model/gltf-binary', buffer: readFileSync(pack),
  });
  await expect(page.locator('[data-kit]')).toContainText(/Pack de kit chargé · \d+ assets remplacés/);
  await page.getByRole('button', { name: 'Jouer ici' }).click();
  await expect(page).toHaveURL(/page=studio-test$/);
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toBeVisible();
  await expect(canvas).toHaveAttribute('data-draw-calls', /\d+/);
  await page.getByRole('link', { name: 'Retour au plan 2D' }).click();
  await page.getByText('Fichiers, JSON et catalogue', { exact: true }).click();
  await expect(page.locator('[data-kit]')).toContainText('Pack de kit restauré');
});

test('active le pack de kit pour le Sandbox après le premier rendu puis le désactive', async ({ page }) => {
  await page.goto('./?page=atelier');
  await page.getByText('Fichiers, JSON et catalogue', { exact: true }).click();
  await expect(page.locator('[data-kit-active]')).toContainText('Aucun pack actif');
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Exporter le pack de kit GLB' }).click();
  const { readFile } = await import('node:fs/promises');
  const bytes = await readFile(await (await pending).path());
  await page.getByLabel('Importer un pack de kit GLB').setInputFiles({ name: 'atelier-kit.glb', mimeType: 'model/gltf-binary', buffer: bytes });
  await expect(page.locator('[data-kit]')).toContainText('Pack de kit chargé');
  await page.getByRole('button', { name: 'Activer ce pack dans le Sandbox et le Player' }).click();
  await expect(page.locator('[data-kit-active]')).toContainText('Pack actif dans le jeu : atelier-kit.glb');
  await openTestRoom(page, fixtureRoom('salles/switch'), { start: 'sandbox' });
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-kit-pack', /^[1-9]\d*$/);
  await canvas.focus();
  await approachPrompt(page, -Math.PI / 4, /E · Interrupteur$/);
  await page.keyboard.press('e');
  await expect(page.locator('[data-trace]')).toContainText('gate · actif');
  await page.goto('./?page=atelier');
  await page.getByText('Fichiers, JSON et catalogue', { exact: true }).click();
  await page.getByRole('button', { name: 'Désactiver le pack actif' }).click();
  await expect(page.locator('[data-kit-active]')).toContainText('Aucun pack actif');
  await openTestRoom(page, fixtureRoom('salles/switch'), { start: 'sandbox' });
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-render-state', /idle|active/);
  await expect(page.locator('canvas[data-robot-model]')).not.toHaveAttribute('data-kit-pack', /.*/);
});

test('ajoute un décor low poly depuis le Studio et choisit son modèle', async ({ page }) => {
  await page.goto('./?page=atelier');
  await page.getByLabel('Élément').selectOption('kit:barrel');
  await page.getByRole('button', { name: 'Ajouter un élément' }).click();
  await page.getByText('Fichiers, JSON et catalogue', { exact: true }).click();
  const editor = page.getByLabel('Salle JSON v4');
  await expect(editor).toHaveValue(/"model": "barrel"/);
  await page.getByLabel('Entité', { exact: true }).selectOption('barrel-1');
  await page.getByLabel('Modèle low poly').selectOption('cable-reel');
  await page.getByRole('button', { name: 'Appliquer les paramètres' }).click();
  await expect(editor).toHaveValue(/"model": "cable-reel"/);
});

test('ouvre le modèle temporisé dans Studio et inspecte les ports utilisés', async ({ page }) => {
  // A walk of R-01 to two buttons, then 4 s of the timed button: over the 30 s of a local run in
  // software rendering (the CI gives 120 s), like the other long walks.
  test.setTimeout(process.env.CI ? 120_000 : 60_000);
  await page.goto('./?page=atelier');
  await page.getByText('Fichiers, JSON et catalogue', { exact: true }).click();
  // The timed room, pasted as JSON (the « Exemple » list now offers the example maps only).
  await page.getByLabel('Salle JSON v4').fill(JSON.stringify(fixtureRoom('salles/timed'), null, 2));
  await expect(page.getByLabel('Salle JSON v4')).toHaveValue(/"timed-button"/);
  await page.getByText('Catalogue des mécanismes et ports', { exact: true }).click();
  await expect(page.locator('[data-catalog]')).toContainText('and · entrées a (boolean), b (boolean)');
  await page.getByRole('button', { name: 'Jouer ici' }).click();
  // « Jouer ici » validates, then opens the test page at once: arriving there is the proof that the
  // room was valid (the « Salle validée » message of the page being left may already be gone).
  await expect(page).toHaveURL(/page=studio-test/);
  const canvas = page.locator('canvas[data-robot-model]');
  await canvas.focus();
  await approachPrompt(page, west, 'armement');
  await page.keyboard.press('e');
  await expect(page.locator('[data-trace]')).toContainText('enable · actif');
  await approachPrompt(page, east, 'Bouton temporisé');
  await page.keyboard.press('e');
  await expect(page.locator('[data-trace]')).toContainText('gate · actif');
  // The 4 s of the button are simulated ones: under 5 images a second the clock plays 0.1 s per image
  // (EngineClock), so a slow runner takes over 8 real seconds. Counted in ticks (30 a second), 5 s.
  const ticks = async () => Number(await canvas.getAttribute('data-simulation-ticks'));
  const pressed = await ticks();
  await expect.poll(ticks, { timeout: 40_000 }).toBeGreaterThan(pressed + 150);
  await expect(page.locator('[data-trace]')).toContainText('gate · inactif');
});

test('importe une salle JSON validée et exporte le schéma pour l’éditeur', async ({ page }) => {
  await page.goto('./?page=atelier');
  await page.getByText('Fichiers, JSON et catalogue', { exact: true }).click();
  const editor = page.getByLabel('Salle JSON v4');
  const initial = await editor.inputValue();
  const file = page.getByLabel('Importer une salle JSON');
  await file.setInputFiles({ name: 'invalid.json', mimeType: 'application/json', buffer: Buffer.from('{}') });
  await expect(page.locator('[data-result]')).toContainText('schemaVersion');
  await expect(editor).toHaveValue(initial);
  const next = JSON.parse(initial);
  next.title = 'Exemple local';
  const json = JSON.stringify(next);
  await file.setInputFiles({ name: 'room.json', mimeType: 'application/json', buffer: Buffer.from(json) });
  await expect(editor).toHaveValue(json);
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Exporter le schéma JSON' }).click();
  const download = await pending;
  expect(download.suggestedFilename()).toBe('agi-r-room-v4.schema.json');
  const stream = await download.createReadStream();
  const chunks = [];
  for await (const chunk of stream) chunks.push(chunk);
  const schema = JSON.parse(Buffer.concat(chunks).toString());
  expect(schema.properties.links).toBeDefined();
  expect(schema.properties.schemaVersion.const).toBe(ROOM_SCHEMA_VERSION);
});

test('construit et joue une salle fermée depuis les formulaires du Studio', async ({ page }) => {
  await page.goto('./?page=atelier');
  await page.getByText('Fichiers, JSON et catalogue', { exact: true }).click();
  await page.getByRole('button', { name: 'Créer le niveau fermé' }).click();
  const editor = page.getByLabel('Salle JSON v4');
  await expect(editor).toHaveValue(/"ceiling"/);
  const piece = page.getByLabel('Élément', { exact: true });
  const add = page.getByRole('button', { name: 'Ajouter un élément' });
  await piece.selectOption('switch');
  await add.click();
  await page.getByLabel('Entité', { exact: true }).selectOption('switch-1');
  await page.getByLabel('X (m)', { exact: true }).fill('-0.25');
  await page.getByRole('button', { name: 'Appliquer les paramètres' }).click();
  await expect(editor).toHaveValue(/-0.25/);
  await page.getByRole('button', { name: 'Annuler' }).click();
  await expect(editor).not.toHaveValue(/-0.25/);
  await page.getByRole('button', { name: 'Rétablir' }).click();
  await expect(editor).toHaveValue(/-0.25/);
  await piece.selectOption('door');
  await add.click();
  await page.getByLabel('Source', { exact: true }).selectOption('switch-1');
  await page.getByLabel('Destination', { exact: true }).selectOption('door-1/in');
  await page.getByRole('button', { name: 'Relier les signaux' }).click();
  await page.getByRole('button', { name: 'Jouer ici' }).click();
  await expect(page).toHaveURL(/page=studio-test$/);
  await page.locator('canvas[data-robot-model]').focus();
  await approachPrompt(page, 0, 'Interrupteur');
  await page.keyboard.press('e');
  await expect(page.locator('[data-trace]')).toContainText('door-1 · actif');
});

test('insère une porte avec console imbriquée et teste son câblage sans édition JSON', async ({ page }) => {
  await page.goto('./?page=atelier');
  await page.getByText('Fichiers, JSON et catalogue', { exact: true }).click();
  await page.getByRole('button', { name: 'Créer le niveau fermé' }).click();
  await page.getByLabel('Prefab', { exact: true }).selectOption('gate');
  await page.getByRole('button', { name: 'Insérer le prefab câblé ou décoratif' }).click();
  const editor = page.getByLabel('Salle JSON v4');
  await expect(editor).toHaveValue(/gate-1-console-switch/);
  await page.getByRole('button', { name: 'Annuler', exact: true }).click();
  await expect(editor).not.toHaveValue(/gate-1-console-switch/);
  await page.getByRole('button', { name: 'Rétablir', exact: true }).click();
  await page.getByRole('button', { name: 'Jouer ici' }).click();
  await page.locator('canvas[data-robot-model]').focus();
  await expect(page.locator('[data-status]')).toContainText('Interrupteur de console');
  await page.keyboard.press('e');
  await expect(page.locator('[data-trace]')).toContainText('gate-1-console-lamp · actif');
  await expect(page.locator('[data-trace]')).toContainText('gate-1-door · actif');
});

test('modifie le seuil du prefab de poids depuis Studio', async ({ page }) => {
  await page.goto('./?page=atelier');
  await page.getByText('Fichiers, JSON et catalogue', { exact: true }).click();
  await page.getByRole('button', { name: 'Créer le niveau fermé' }).click();
  await page.getByLabel('Prefab', { exact: true }).selectOption('weighted-gate');
  await page.getByRole('button', { name: 'Insérer le prefab câblé ou décoratif' }).click();
  await page.getByLabel('Entité', { exact: true }).selectOption('weighted-gate-1-plate');
  await page.getByLabel('Seuil de la plaque').fill('3');
  await page.getByRole('button', { name: 'Appliquer les paramètres' }).click();
  await expect(page.getByLabel('Salle JSON v4')).toHaveValue(/"threshold": 3/);
  await page.getByRole('button', { name: 'Annuler', exact: true }).click();
  await expect(page.getByLabel('Seuil de la plaque')).toHaveValue('2');
});

test('édite le matériau, duplique et supprime un élément depuis l’atelier Studio', async ({ page }) => {
  await page.goto('./?page=atelier');
  await expect(page.locator('.studio-map canvas[data-plan]')).toBeVisible();
  await expect(page.locator('canvas[data-robot-model]')).toHaveCount(0);
  await expect(page.locator('[data-studio-advanced]')).not.toHaveAttribute('open');
  await page.getByRole('button', { name: 'Créer le niveau fermé' }).click();
  await page.getByLabel('Entité', { exact: true }).selectOption('west');
  await expect(page.getByLabel('Finition')).toHaveValue('industrial-wall');
  await page.getByRole('button', { name: 'Ajouter un élément' }).click();
  await page.getByLabel('Entité', { exact: true }).selectOption('block-1');
  await page.getByLabel('Largeur de l’objet').fill('0.4');
  await page.getByLabel('Finition').selectOption('industrial-wall');
  await page.getByRole('button', { name: 'Appliquer les paramètres' }).click();
  await page.getByRole('button', { name: 'Dupliquer', exact: true }).click();
  await expect(page.getByLabel('Entité', { exact: true })).toHaveValue('block-1-copy-1');
  await expect(page.getByLabel('Largeur de l’objet')).toHaveValue('0.4');
  await expect(page.getByLabel('Finition')).toHaveValue('industrial-wall');
  await page.getByRole('button', { name: 'Supprimer', exact: true }).click();
  await expect(page.getByLabel('Entité', { exact: true }).locator('option[value="block-1-copy-1"]')).toHaveCount(0);
});

test('déplace un objet sur le plan avec la grille, annule le glissé et déplace au clavier', async ({ page }) => {
  await page.goto('./?page=atelier');
  await page.getByRole('button', { name: 'Créer le niveau fermé' }).click();
  await page.getByRole('button', { name: 'Ajouter un élément' }).click();
  const plan = page.locator('canvas[data-plan]');
  await plan.scrollIntoViewIfNeeded();
  const box = (await plan.boundingBox())!;
  const scale = 296 / 4.3;
  const x = box.x + (320 + 0.6 * scale) * box.width / 640;
  const y = box.y + (160 - 0.6 * scale) * box.height / 320;
  const dx = scale * box.width / 640;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + dx * 0.63, y, { steps: 5 });
  await page.mouse.up();
  const position = page.getByLabel('X (m)', { exact: true });
  await expect(page.getByLabel('Entité', { exact: true })).toHaveValue('block-1');
  await expect(position).toHaveValue('1.25');
  await page.getByRole('button', { name: 'Annuler', exact: true }).click();
  await expect(position).toHaveValue('0.6');
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + dx * 0.63, y, { steps: 5 });
  await page.keyboard.press('Escape');
  await page.mouse.up();
  await expect(position).toHaveValue('0.6');
  await plan.press('ArrowRight');
  await expect(position).toHaveValue('0.85');
});

test('ajoute une rampe, un ascenseur et un plafonnier depuis le menu des éléments', async ({ page }) => {
  await page.goto('./?page=atelier');
  await page.getByText('Fichiers, JSON et catalogue', { exact: true }).click();
  const editor = page.getByLabel('Salle JSON v4');
  for (const kind of ['ramp', 'lift', 'ceiling-light']) {
    await page.getByLabel('Élément').selectOption(kind);
    await page.getByRole('button', { name: 'Ajouter un élément' }).click();
  }
  await expect(editor).toHaveValue(/"shape": "ramp"/);
  await expect(editor).toHaveValue(/"type": "elevator"/);
  await expect(editor).toHaveValue(/"style": "ceiling"/);
  await expect(editor).toHaveValue(new RegExp(`"schemaVersion": ${ROOM_SCHEMA_VERSION}`));
});

test('habille la face intérieure d’un mur et tourne un bloc d’un quart de tour depuis l’inspecteur', async ({ page }) => {
  await page.goto('./?page=atelier');
  await page.getByRole('button', { name: 'Créer le niveau fermé' }).click();
  await page.getByText('Fichiers, JSON et catalogue', { exact: true }).click();
  const editor = page.getByLabel('Salle JSON v4');
  await page.getByLabel('Entité', { exact: true }).selectOption('north');
  await page.getByLabel(/^Face réglée/).selectOption('');
  await page.getByLabel(/^Matériau /).selectOption('concrete');
  await page.getByRole('button', { name: 'Appliquer les paramètres' }).click();
  await page.getByLabel(/^Face réglée/).selectOption('south');
  await page.getByLabel(/^Matériau /).selectOption('brick');
  await page.getByLabel('Motif (m)').fill('0.6');
  await page.getByRole('button', { name: 'Appliquer les paramètres' }).click();
  await expect(editor).toHaveValue(/"material": "concrete"[\s\S]*"south": \{\s*"material": "brick",\s*"scale": 0.6/);
  await page.getByLabel('Élément').selectOption('surfaced-block');
  await page.getByRole('button', { name: 'Ajouter un élément' }).click();
  await page.getByLabel('Entité', { exact: true }).selectOption('surfaced-block-1');
  await page.getByLabel('Largeur de l’objet').fill('1');
  await page.getByRole('button', { name: 'Appliquer les paramètres' }).click();
  await page.getByRole('button', { name: 'Tourner ¼' }).click();
  await expect(page.getByLabel('Largeur de l’objet')).toHaveValue('0.6');
  await expect(page.getByLabel('Profondeur de l’objet')).toHaveValue('1');
  await expect(editor).toHaveValue(/"yaw": 1/);
});

test('importe une texture, l’applique à un mur, exporte puis réimporte le pack et joue la salle texturée', async ({ page }, testInfo) => {
  await page.goto('./?page=atelier');
  await page.getByRole('button', { name: 'Créer le niveau fermé' }).click();
  await page.getByText('Fichiers, JSON et catalogue', { exact: true }).click();
  const data = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 64;
    const g = canvas.getContext('2d')!;
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
      g.fillStyle = (x + y) % 2 ? '#b5502e' : '#2e6fb5';
      g.fillRect(x * 16, y * 16, 16, 16);
    }
    return canvas.toDataURL('image/png').split(',')[1]!;
  });
  await page.locator('#texture-file').setInputFiles({ name: 'rouille.png', mimeType: 'image/png', buffer: Buffer.from(data, 'base64') });
  const status = page.locator('[data-texture-status]');
  await expect(status).toContainText('1 texture(s) importée(s)');
  const row = page.locator('[data-texture-list] li');
  await expect(row).toContainText(/rouille · 64×64 · tex-[0-9a-f]{16}/);
  const id = (await row.textContent())!.match(/tex-[0-9a-f]{16}/)![0];
  await page.getByLabel('Entité', { exact: true }).selectOption('north');
  await page.getByLabel(/^Matériau /).selectOption({ label: 'Texture · rouille' });
  await page.getByRole('button', { name: 'Appliquer les paramètres' }).click();
  const editor = page.getByLabel('Salle JSON v4');
  await expect(editor).toHaveValue(new RegExp(`"material": "${id}"`));
  // The room GLB carries the painted faces: UVs and their pictures (the imported one is 64 px).
  const glbDownload = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Exporter GLB' }).click();
  const { readFileSync: readGlb } = await import('node:fs');
  const glb = readGlb((await (await glbDownload).path())!);
  const jsonLength = glb.readUInt32LE(12);
  const gltf = JSON.parse(glb.subarray(20, 20 + jsonLength).toString('utf8'));
  const binary = glb.subarray(20 + jsonLength + 8);
  expect(gltf.meshes.some((mesh: { primitives: { attributes: Record<string, number> }[] }) =>
    mesh.primitives.some(primitive => 'TEXCOORD_0' in primitive.attributes))).toBe(true);
  const widths = (gltf.images as { bufferView: number }[]).map(image => {
    const view = gltf.bufferViews[image.bufferView];
    return binary.readUInt32BE((view.byteOffset ?? 0) + 16);
  });
  expect(widths).toContain(64);

  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Exporter le pack de textures GLB' }).click();
  const pack = testInfo.outputPath('textures.glb');
  await (await pending).saveAs(pack);
  await page.getByRole('button', { name: 'Retirer rouille' }).click();
  await expect(row).toHaveCount(0);
  let edited = pack;
  const blender = process.env.AGI_R_BLENDER;
  if (blender) {
    const { execFileSync } = await import('node:child_process');
    edited = testInfo.outputPath('textures-blender.glb');
    execFileSync(blender, [
      '--background', '--python-exit-code', '1',
      '--python', 'tools/blender/texture_roundtrip.py', '--', pack, edited,
    ], { timeout: 30_000 });
  }
  // Bytes rather than a path: setInputFiles mishandles accented output paths.
  const { readFileSync } = await import('node:fs');
  await page.locator('#texture-pack-file').setInputFiles({ name: 'textures.glb', mimeType: 'model/gltf-binary', buffer: readFileSync(edited) });
  await expect(status).toContainText('Pack de textures importé · 1 texture(s)');
  await expect(row).toContainText(id);

  await page.getByRole('button', { name: 'Jouer ici' }).click();
  await expect(page).toHaveURL(/page=studio-test$/);
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-imported-textures', '1');
});
