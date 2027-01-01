// MUSIQUE-1 (docs/136) : une musique à quatre pistes dans Sons, sur un haut-parleur posé sur le plan.
import { expect, test, type Page } from '@playwright/test';
import { editMode, hooks } from './ui';

/** Five parts of a few notes, one of them drums: one more than a music keeps. */
function fiveParts() {
  const word = (value: number) => [24, 16, 8, 0].map(shift => (value >> shift) & 255);
  const track = (name: string, channel: number, count: number) => [0, 0xff, 3, name.length, ...Buffer.from(name),
    ...Array.from({ length: count }, (_, k) => [0, 0x90 | channel, 40 + k, 90, 0x81, 0x70, 0x80 | channel, 40 + k, 0]).flat(), 0, 0xff, 0x2f, 0];
  const tracks = [track('Chant', 0, 8), track('Accords', 1, 7), track('Basse', 2, 6), track('Contre-chant', 3, 2), track('Batterie', 9, 4)];
  return Buffer.from([0x4d, 0x54, 0x68, 0x64, ...word(6), 0, 1, 0, tracks.length, 1, 224, ...tracks.flatMap(data => [0x4d, 0x54, 0x72, 0x6b, ...word(data.length), ...data])]);
}

/** « Ajouter » → « Musique de fond », laid on the plan: a speaker with the ready tune, chosen. */
async function addMusic(page: Page) {
  const dock = page.locator(hooks.sons.dock);
  await dock.locator('[data-sound-add]').click();
  await page.locator('.sound-add').getByRole('button', { name: 'Musique de fond' }).click();
  await dock.locator('.sound-map').click({ position: { x: 110, y: 420 } });
}

test('Sons › Musique : un MIDI importé, les trois styles, une piste changée, l’écoute et le retrait', async ({ page }) => {
  test.setTimeout(process.env.CI ? 120_000 : 90_000);
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('./studio/?page=studio&scene=vide&atelier=sons');
  const dock = page.locator(hooks.sons.dock);
  await expect(dock).toBeVisible({ timeout: 25_000 });
  await addMusic(page);
  const panel = page.locator('[data-panel="right"] [data-music-panel]');
  await expect(panel.locator('[data-music-style]')).toHaveValue('atelier');
  await expect(panel.locator('[data-music-summary]')).toContainText('598 notes · 1 min 00');
  await panel.locator('[data-music-file]').setInputFiles({ name: 'cinq.mid', mimeType: 'audio/midi', buffer: fiveParts() });
  await expect(panel.locator('.music-title')).toHaveText('cinq');
  await expect(panel.locator('.music-track b')).toHaveText(['Chant', 'Accords', 'Basse', 'Batterie']);
  // The part left out can take a place.
  await panel.locator('[data-music-part="1"]').selectOption({ label: 'Contre-chant (2 notes)' });
  await expect(panel.locator('.music-track b')).toHaveText(['Chant', 'Contre-chant', 'Basse', 'Batterie']);
  await panel.locator('[data-music-style]').selectOption('console');
  await expect(panel.locator('[data-music-instrument="0"]')).toHaveValue('console');
  await panel.locator('[data-music-instrument="0"]').selectOption({ label: 'Clarinette basse' });
  await expect(panel.locator('[data-music-instrument="0"]')).toHaveValue('clarinette-basse');
  await panel.locator('[data-music-instrument="1"]').selectOption({ label: 'Piano préparé' });
  await expect(panel.locator('[data-music-instrument="1"]')).toHaveValue('piano-prepare');
  await expect(panel.locator('[data-music-style]')).toHaveValue('');
  await panel.locator('[data-music-mute="3"]').click();
  await expect(panel.locator('[data-music-mute="3"]')).toHaveAttribute('aria-pressed', 'false');
  await panel.locator('[data-music-play]').click();
  await expect(panel.locator('[data-music-play]')).toHaveAttribute('aria-pressed', 'true');
  await panel.locator('[data-music-play]').click();
  await expect(panel.locator('[data-music-play]')).toHaveAttribute('aria-pressed', 'false');
  await panel.locator('[data-music-file]').setInputFiles({ name: 'texte.mid', mimeType: 'audio/midi', buffer: Buffer.from('pas une partition') });
  await expect(panel.locator('[data-music-report]')).toHaveText('Ce fichier n’est pas un MIDI (.mid).');
  await expect(panel.locator('.music-title')).toHaveText('cinq');
  await panel.locator('[data-music-remove]').click();
  await expect(panel.locator('[data-music-ready]')).toBeVisible();
  await expect(page.locator('[data-panel="right"] [data-tune-composer]')).toBeVisible();
  await page.locator('[data-edit-undo]').click();
  await expect(panel.locator('.music-title')).toHaveText('cinq');

  // A single held note is enough to witness dedicated MIDI timbre import.
  const held = Buffer.from([77, 84, 104, 100, 0, 0, 0, 6, 0, 0, 0, 1, 1, 224,
    77, 84, 114, 107, 0, 0, 0, 16, 0, 192, 42, 0, 144, 48, 96, 129, 112, 128, 48, 0, 0, 255, 47, 0]);
  await panel.locator('[data-music-file]').setInputFiles({ name: 'instrument.mid', mimeType: 'audio/midi', buffer: held });
  await expect(panel.locator('[data-music-instrument="0"]')).toHaveValue('violoncelle');
  await panel.locator('[data-music-instrument="0"]').selectOption('cordes');
  await panel.locator('[data-music-instrument="0"]').selectOption({ label: 'Violoncelle' });
  await panel.locator('[data-music-play]').click();
  await expect(panel.locator('[data-music-play]')).toHaveAttribute('aria-pressed', 'true');
});

test('Sons › Ajouter : une musique de fond posée sur le plan joue la musique prête', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('./studio/?page=studio&scene=cubes&atelier=sons');
  const dock = page.locator(hooks.sons.dock);
  await expect(dock).toBeVisible({ timeout: 25_000 });
  await addMusic(page);
  const right = page.locator('[data-panel="right"]');
  await expect(right.locator('.music-title')).toHaveText('La ronde de nuit');
  await expect(right.locator('[data-music-loop]')).toHaveValue('loop');
  // What it is there for comes first; the objectives it may follow open from here (NOUVEL-AUTEUR).
  await expect(right.locator('[data-music-play]')).toBeInViewport();
  await right.locator('[data-music-follow]').selectOption('objectives');
  await right.locator('[data-music-objectives]').click();
  const settings = page.locator('dialog.level-dialog');
  const steps = settings.locator('[data-objective-signal]');
  await expect(settings.locator('[data-objective-add]')).toBeVisible();
  const before = await steps.count();
  await settings.locator('[data-objective-add]').click();
  await settings.locator('[data-objective-add]').click();
  await expect(steps).toHaveCount(before + 2);
  const watched = await steps.evaluateAll(all => all.map(item => (item as HTMLSelectElement).value));
  expect(new Set(watched).size).toBe(watched.length);
  await page.keyboard.press('Escape');
  await expect(settings).toBeHidden();
  await right.locator('[data-music-follow]').selectOption('off');
  await expect(dock.locator('.sound-pins button[data-kind="continuous"][aria-pressed="true"]')).toHaveCount(1);
  for (const [i, id] of ['violoncelle', 'clarinette-basse', 'piano-prepare'].entries()) {
    await right.locator(`[data-music-instrument="${i}"]`).selectOption(id);
  }
  // Tested at once, the speaker placed in the room where R-01 starts: the game's own engine plays it.
  const canvas = page.locator('canvas[data-music]');
  await editMode(page).click();
  await expect(canvas).toHaveAttribute('data-music', /^(?!none$)/, { timeout: 30_000 });
});

test('Sons › Musique : une musique prête cherchée, écoutée, puis choisie en un clic', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  const asked: string[] = [];
  page.on('request', request => { if (/\.mid(\?|$)/.test(request.url())) asked.push(request.url()); });
  await page.goto('./studio/?page=studio&scene=vide&atelier=sons');
  const dock = page.locator(hooks.sons.dock);
  await expect(dock).toBeVisible({ timeout: 25_000 });
  await addMusic(page);
  const panel = page.locator('[data-panel="right"] [data-music-panel]');
  const tunes = panel.locator('[data-tunes]');
  await tunes.locator(':scope > summary').click();
  await expect(tunes.locator('[data-tune-use="all"] small')).toHaveText('161');
  await expect(tunes.locator('[data-tune-mood]')).toHaveCount(21);
  await expect(tunes.locator('[data-tune-pick]')).toHaveCount(0);
  await tunes.locator('[data-tune-search]').fill('ENIGME calcul');
  await expect(tunes.locator('[data-tune-pick]')).toHaveCount(1);
  expect(asked).toEqual([]);

  // Heard: one file asked, nothing in the level.
  const listen = tunes.locator('[data-tune-listen="calcul-critique"]');
  await listen.click();
  await expect(listen).toHaveAttribute('aria-pressed', 'true');
  await expect(panel.locator('.music-title')).toHaveText('La ronde de nuit');
  await expect(panel.locator('[data-music-play]')).toHaveAttribute('aria-pressed', 'false');
  await expect(tunes.locator('[data-tune-search]')).toHaveValue('ENIGME calcul');
  await listen.click();
  await expect(listen).toHaveAttribute('aria-pressed', 'false');

  // Chosen: in the level with its arrangement, heard at once, undone in one step.
  await tunes.locator('[data-tune-pick="calcul-critique"]').click();
  await expect(panel.locator('.music-title')).toHaveText('Calcul critique');
  await expect(panel.locator('[data-music-loop]')).toHaveValue('loop');
  await expect(panel.locator('[data-music-play]')).toHaveAttribute('aria-pressed', 'true');
  await expect(tunes.locator('[data-tune-pick="calcul-critique"]')).toHaveAttribute('aria-pressed', 'true');
  expect(asked).toHaveLength(1);
  await page.locator('[data-edit-undo]').click();
  await expect(panel.locator('.music-title')).toHaveText('La ronde de nuit');

  // A signal plays once: no loop, and its button comes back by itself.
  await tunes.locator('[data-tune-search]').fill('');
  await tunes.locator('[data-tune-use="une-fois"]').click();
  await expect(tunes.locator('[data-tune-mood]')).toHaveCount(13);
  await tunes.locator('[data-tune-mood="Validation"] > summary').click();
  await tunes.locator('[data-tune-pick="rx-midi-ok-retro"]').click();
  await expect(panel.locator('[data-music-loop]')).toHaveValue('once');
  await expect(panel.locator('[data-music-play]')).toHaveAttribute('aria-pressed', 'false', { timeout: 10_000 });
});

test('Sons › Bibliothèque › Musiques MIDI : tout le catalogue par ambiance, écouté sans haut-parleur, posé sur le plan', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  const asked: string[] = [];
  page.on('request', request => { if (/\.mid(\?|$)/.test(request.url())) asked.push(request.url()); });
  await page.goto('./studio/?page=studio&scene=vide&atelier=sons');
  const dock = page.locator(hooks.sons.dock);
  await expect(dock).toBeVisible({ timeout: 25_000 });
  const left = page.locator(hooks.sons.left);
  await left.locator(hooks.sons.tab.bibliotheque).click();
  await left.locator(hooks.sons.musiques).click();
  const tunes = left.locator('[data-library-tunes]');
  await expect(left.locator('[data-library-search]')).toBeHidden();
  await expect(tunes.locator('[data-tune-use="all"] small')).toHaveText('161');
  await expect(tunes.locator('[data-tune-mood]')).toHaveCount(21);
  await expect(tunes.locator('[data-tune-target]')).toContainText('un clic sur le plan');
  // The music of a place and the short answers to an event are two parts.
  await expect(tunes.locator('[data-tune-part="boucle"] [data-tune-mood]')).toHaveCount(8);
  await expect(tunes.locator('[data-tune-part="une-fois"] [data-tune-mood]')).toHaveCount(13);
  // Every file is there, by its mood.
  const counts = await tunes.locator('[data-tune-mood] > summary small').allTextContents();
  expect(counts.reduce((sum, text) => sum + Number(text), 0)).toBe(161);
  expect(asked).toEqual([]);

  // Heard with nothing chosen: one file asked, nothing in the level.
  await tunes.locator('[data-tune-search]').fill('ENIGME calcul');
  const listen = tunes.locator('[data-tune-listen="calcul-critique"]');
  await listen.click();
  await expect(listen).toHaveAttribute('aria-pressed', 'true');
  const speakers = dock.locator('.sound-pins button[data-kind="continuous"]');
  const before = await speakers.count();

  // Chosen: the next click on the plan lays a speaker that plays it.
  await tunes.locator('[data-tune-pick="calcul-critique"]').click();
  await expect(dock.locator('.sound-placement')).toContainText('Calcul critique');
  await dock.locator('.sound-map').click({ position: { x: 110, y: 420 } });
  const title = page.locator('[data-panel="right"] [data-music-panel] .music-title');
  await expect(title).toHaveText('Calcul critique');
  await expect(speakers).toHaveCount(before + 1);
  await expect(tunes.locator('[data-tune-pick="calcul-critique"]')).toHaveAttribute('aria-pressed', 'true');
  expect(asked).toHaveLength(1);
  // The library music still plays: its button stops it.
  await listen.click();
  await expect(listen).toHaveAttribute('aria-pressed', 'false');

  // With this speaker chosen, a click replaces its music; undone in one step.
  await expect(tunes.locator('[data-tune-target]')).toContainText('le haut-parleur choisi');
  await tunes.locator('[data-tune-search]').fill('');
  await tunes.locator('[data-tune-use="une-fois"]').click();
  await expect(tunes.locator('[data-tune-part="boucle"]')).toHaveCount(0);
  await tunes.locator('[data-tune-mood="Validation"] > summary').click();
  await tunes.locator('[data-tune-pick="rx-midi-ok-retro"]').click();
  await expect(title).not.toHaveText('Calcul critique');
  await expect(speakers).toHaveCount(before);
  await page.locator('[data-edit-undo]').click();
  await expect(title).toHaveText('Calcul critique');
});

test('Sons › Musique : une musique par couches, ses pistes entrent avec un avancement que l’on écoute étape par étape', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('./studio/?page=studio&scene=complexe&atelier=sons');
  await expect(page.locator(hooks.sons.dock)).toBeVisible({ timeout: 25_000 });
  await addMusic(page);
  const panel = page.locator('[data-panel="right"] [data-music-panel]');
  await panel.locator('[data-tunes] > summary').click();
  await panel.locator('[data-tune-search]').fill('Quart de nuit');
  await panel.locator('[data-tune-pick="quart-de-nuit-z4"]').click();
  await expect(panel.locator('.music-title')).toHaveText('Quart de nuit');
  await expect(panel.locator('[data-music-from]')).toHaveCount(0);

  // Complexe has three objectives: one more track at each.
  await panel.locator('[data-music-follow]').selectOption('objectives');
  await expect(panel.locator('[data-music-from]')).toHaveCount(4);
  // The bass waits: small speakers hardly play it alone.
  await expect(panel.locator('[data-music-from="0"]')).toHaveValue('1');
  await expect(panel.locator('[data-music-from="1"]')).toHaveValue('');
  await expect(panel.locator('[data-music-from="3"]')).toHaveValue('3');
  await expect(panel.locator('[data-music-warning]')).toHaveCount(0);
  await panel.locator('[data-music-stage="1"]').click();
  await expect(panel.locator('[data-music-stage="1"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(panel.locator('[data-music-play]')).toHaveAttribute('aria-pressed', 'true');

  // A switch of the level turns a track on and off: its memory and its reaction are written at once.
  const plays = panel.locator('[data-music-flag="2"]');
  const button = await plays.locator('option[value^="switch:"]').first().getAttribute('value');
  await plays.selectOption(button!);
  await expect(plays).toHaveValue(/^flag:piste-1$/);
  await plays.selectOption('');
  await expect(plays).toHaveValue('');

  // The other levels of the game may count too, and the measure is the author's.
  await panel.locator('[data-music-follow]').selectOption('whole');
  await expect(panel.locator('[data-music-from="3"]')).toHaveValue('3');
  await panel.locator('[data-music-bar]').fill('3');
  await panel.locator('[data-music-bar]').press('Tab');
  await expect(panel.locator('[data-music-bar]')).toHaveValue('3');
  await panel.locator('[data-music-follow]').selectOption('objectives');

  // Too far for this level: it says so, and one undo takes it back.
  const last = panel.locator('[data-music-from="3"]');
  await last.fill('9');
  await last.press('Tab');
  await expect(panel.locator('[data-music-warning="3"]')).toContainText('3 objectifs');
  await page.locator('[data-edit-undo]').click();
  await expect(panel.locator('[data-music-warning]')).toHaveCount(0);
});
