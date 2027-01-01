// Atelier d’animation du Studio (docs/39, docs/40) : parcours complet, tailles de fenêtre, scènes de référence.
import { expect, test, type Page } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { ROOM_SCHEMA_VERSION, approachPrompt, editorTool, fixtureRoom, frameSelection, openFiles, openTestRoom, selectEntity, switchMode } from './helpers';
import { hooks } from './ui';

/**
 * Screenshots of the interface: attached to the test, and written to AGI_R_ANIM_SHOTS when it is
 * set (how the pictures of docs/40-guide-animations.md are refreshed).
 */
const shots = process.env.AGI_R_ANIM_SHOTS;
async function shot(page: Page, testInfo: { outputPath: (name: string) => string; attach: (name: string, options: { path: string; contentType: string }) => Promise<void> }, name: string) {
  const path = shots ? `${shots}/${name}.jpg` : testInfo.outputPath(`${name}.jpg`);
  if (shots) mkdirSync(shots, { recursive: true });
  await page.screenshot({ path, type: 'jpeg', quality: 82 });
  await testInfo.attach(name, { path, contentType: 'image/jpeg' });
}

async function animate(page: Page, scene: string) {
  await openTestRoom(page, fixtureRoom(`salles/${scene}`), { start: 'sandbox' });
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  // « Animer » belongs to the editor: while the level plays the header only offers « Éditer ».
  await expect(page.locator('[data-animate-mode]')).toBeHidden();
  await switchMode(page);
  await page.locator('[data-animate-mode]').click();
  await expect(page.locator('[data-anim-dock]')).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('.studio-shell')).toHaveAttribute('data-animate', 'edit');
  return canvas;
}

const seek = async (page: Page, seconds: number) => {
  await page.locator('[data-anim-time]').fill(String(seconds));
  await page.locator('[data-anim-time]').press('Enter');
};
const tab = (page: Page, name: 'behaviours' | 'timeline' | 'robot' | 'logic' | 'diagnostic') => page.locator(`[data-anim-tab="${name}"]`).click();
const exportRoom = async (page: Page) => {
  const dialog = await openFiles(page, 'Exporter');
  const pending = page.waitForEvent('download');
  await dialog.locator('[data-room-export]').click();
  const stream = await (await pending).createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(chunk as Buffer);
  await dialog.locator(hooks.fermer).click();
  return Buffer.concat(chunks).toString('utf8');
};

interface Exported {
  entities: { id: string; mechanism?: { type: string; clip?: string } }[];
  links: { from: string; to: string; input?: string }[];
  animations: { clips: { id: string; loop: string; duration: number; tracks: { type: string; property?: string; params?: Record<string, unknown>; keys?: { t: number; v: unknown }[] }[] }[] };
}

test.describe('atelier d’animation', () => {
  test.use({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: shots ? 2 : 1 });

  test('déplacer puis poser une clé suffit, avec les deux boutons de clé (greg, 2026-12-22)', async ({ page }) => {
    test.setTimeout(120_000);
    const canvas = await animate(page, 'lampe');
    const before = JSON.parse(await exportRoom(page)) as Omit<Exported, 'entities'> & { entities: { id: string; position: number[] }[] };
    await selectEntity(page, 'table-top');
    await page.locator('[data-anim-dock] [data-anim-new]').click();
    await tab(page, 'timeline');
    const tracks = page.locator('[data-anim-heads] [data-anim-track]');
    const waiting = page.locator('.studio-shell[data-anim-posing]');
    // A first key where the object stands: nothing moved, the button still writes one.
    await page.locator('[data-anim-key]').click();
    await expect(tracks).toHaveCount(1);
    // Moved at 1 s: « ◆ » of the track writes the waiting pose; at 2 s, « Poser une clé » does the same.
    for (const [seconds, key] of [[1, '[data-anim-add-item]'], [2, '[data-anim-key]']] as const) {
      await seek(page, seconds);
      await canvas.focus();
      await page.keyboard.press('ArrowRight');
      await expect(waiting).toHaveCount(1);
      await page.locator(key).click();
      await expect(waiting).toHaveCount(0);
    }
    await expect(tracks).toHaveCount(1);
    // Ctrl+Z takes back a waiting pose first, not the last key.
    await canvas.focus();
    await page.keyboard.press('ArrowRight');
    await expect(waiting).toHaveCount(1);
    await page.keyboard.press('Control+z');
    await expect(waiting).toHaveCount(0);

    const after = JSON.parse(await exportRoom(page)) as typeof before;
    const keys = after.animations.clips.at(-1)!.tracks[0]!.keys!;
    expect(keys.map(key => key.t)).toEqual([0, 1, 2]);
    expect(keys[0]!.v).toEqual([0, 0, 0]);
    expect(new Set(keys.map(key => JSON.stringify(key.v))).size).toBe(3);
    // The room itself did not move.
    const at = (room: typeof before) => room.entities.find(entity => entity.id === 'table-top')!.position;
    expect(at(after)).toEqual(at(before));

    await page.locator('[data-anim-go="start"]').click();
    await page.locator('[data-anim-go="play"]').click();
    await expect(canvas).toHaveAttribute('data-animated-visuals', /^[1-9]/);
  });

  test('aller à un instant : tapé à côté de la règle, ou en tirant le trait rouge (greg, 2026-12-22)', async ({ page }) => {
    test.setTimeout(120_000);
    await animate(page, 'lampe');
    await selectEntity(page, 'table-top');
    await page.locator('[data-anim-dock] [data-anim-new]').click();
    await tab(page, 'timeline');
    await page.locator('[data-anim-key]').click();
    await page.locator('[data-anim-do="fit"]').click();
    const time = page.locator('[data-anim-time]');
    const goTo = page.locator('[data-anim-goto]');
    await goTo.fill('1');
    await goTo.press('Enter');
    await expect(time).toHaveValue('1');
    // The line is grabbed over a track, away from any key, and pulled.
    const canvas = page.locator('[data-anim-timeline]');
    const duration = Number(/[\d.]+/.exec((await page.locator('[data-anim-duration]').textContent())!.replace(',', '.'))![0]);
    const box = (await canvas.boundingBox())!;
    const x = (seconds: number) => box.x + 10 + seconds * (box.width - 32) / duration;
    await page.mouse.move(x(1), box.y + 37);
    await page.mouse.down();
    await page.mouse.move(x(1.25), box.y + 37, { steps: 4 });
    await page.mouse.move(x(1.5), box.y + 37, { steps: 4 });
    await page.mouse.up();
    await expect(time).toHaveValue('1.5');
    await expect(goTo).toHaveValue('1.5');
    // Past the end: placed at the end, and said.
    await goTo.fill('999');
    await goTo.press('Enter');
    await expect(time).toHaveValue(String(duration));
    await expect(page.locator('[data-anim-message]')).toContainText('allongez sa « Durée »');
  });

  test('parcours complet : comportement, pistes, poses, timeline, déclencheur, test, annulation, export, réimport et jeu réel', async ({ page }, testInfo) => {
    test.setTimeout(240_000);
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('dialog', dialog => void dialog.accept());
    // An action that cannot be done fails at once instead of waiting for the whole test budget.
    page.setDefaultTimeout(15_000);

    // 1–3. The Studio, a scene of the catalogue, the mode « Animer ».
    const canvas = await animate(page, 'lampe');
    const shell = page.locator('.studio-shell');
    await expect(page.locator('[data-anim-tab="timeline"]')).toBeVisible();

    // 4. An object.
    await selectEntity(page, 'table-top');
    await page.locator('[data-left-tab="animations"]').click();

    // 5. A behaviour of the library: it makes its own animation, opened at once.
    await tab(page, 'behaviours');
    await shot(page, testInfo, '01-comportements');
    await page.locator('[data-anim-preset="shuttle"]').click();
    await tab(page, 'timeline');
    const tracks = page.locator('[data-anim-heads] [data-anim-track]');
    await expect(tracks).toHaveCount(1);
    await expect(tracks.first()).toHaveAttribute('data-type', 'behaviour');
    const clipId = await page.locator('[data-anim-clip]').inputValue();
    expect(clipId).not.toBe('');

    // 6. Its parameters, from the inspector built from the behaviour's declaration.
    await tracks.first().locator('.anim-head-name').click();
    const period = page.locator('[data-anim-track-settings] [data-key="param.period"]').first();
    await period.fill('2');
    await period.press('Enter');
    await expect(page.locator('[data-anim-track-settings] [data-key="param.period"]').first()).toHaveValue('2');

    // 7. The effect, in the scene itself.
    await page.locator('[data-anim-go="start"]').click();
    await page.locator('[data-anim-go="play"]').click();
    await expect(page.locator('[data-anim-go="play"]')).toHaveAttribute('data-playing', 'true');
    await expect(canvas).toHaveAttribute('data-animated-visuals', /^[1-9]/);
    await expect.poll(async () => Number(await page.locator('[data-anim-time]').inputValue()), { timeout: 15_000 }).toBeGreaterThan(0.3);
    await page.locator('[data-anim-go="stop"]').click();
    await expect(page.locator('[data-anim-go="play"]')).not.toHaveAttribute('data-playing', 'true');
    await expect(page.locator('[data-anim-time]')).toHaveValue('0');

    // 8. A track of keys.
    await page.locator('[data-anim-add]').selectOption('keys:material.emission');
    await expect(tracks).toHaveCount(2);

    // 9. Poses captured in the view: move the play head, turn the object, key (no mode to turn on).
    for (const seconds of [1, 2]) {
      await seek(page, seconds);
      await canvas.focus();
      await page.keyboard.press('Shift+R');
      await expect(page.locator('[data-anim-key]')).toHaveClass(/is-waiting/);
      if (seconds === 1) await shot(page, testInfo, '02-pose-en-attente');
      await page.locator('[data-anim-key]').click();
      await expect(page.locator('[data-anim-key]')).not.toHaveClass(/is-waiting/);
    }
    await expect(tracks).toHaveCount(3);
    await expect(page.locator('[data-anim-heads] [data-anim-track][data-type="keys"]')).toHaveCount(2);

    // 10. The timeline: every key of the pose track, nudged one snap step to the right.
    await page.locator('[data-anim-do="fit"]').click();
    await tracks.nth(2).locator('.anim-head-name').click();
    const timeline = page.locator('[data-anim-timeline]');
    await timeline.focus();
    await page.keyboard.press('Control+a');
    await page.keyboard.press('ArrowRight');
    await shot(page, testInfo, '03-timeline');

    // 11. A trigger: the animation no longer starts with the level, a controller starts it from the switch of the room.
    // The inspector shows the selected keys and their track first: the animation's own settings are folded below.
    const settings = page.locator('[data-anim-clip-settings]');
    if (!await settings.evaluate(element => (element as HTMLDetailsElement).open)) await settings.locator(':scope > summary').click();
    const autoplay = settings.locator('[data-key="clip.autoplay"]');
    await expect(autoplay).toBeChecked();
    await autoplay.uncheck();
    await expect(page.locator('[data-anim-clip-settings] [data-key="clip.autoplay"]')).not.toBeChecked();
    await tab(page, 'logic');
    await page.locator('[data-anim-add-controller]').click();
    const controller = page.locator('[data-anim-controller]');
    await expect(controller).toHaveCount(1);
    await controller.locator('[data-anim-input="start"]').selectOption('lamp-switch');
    await expect(controller.locator('[data-anim-input="start"]')).toHaveValue('lamp-switch');
    await shot(page, testInfo, '04-logique');

    // 12–13. The sequence, tried from the preview by forcing the controller's input.
    await controller.locator('[data-anim-force$=":start"]').selectOption('true');
    await expect(page.locator('[data-anim-go="play"]')).toHaveAttribute('data-playing', 'true');
    await tab(page, 'diagnostic');
    await expect(page.locator(`[data-anim-state="${clipId}"]`)).toContainText('en lecture');
    await expect(page.locator('[data-anim-forced-list]')).toContainText('oui');
    await page.locator('[data-anim-go="stop"]').click();
    await tab(page, 'logic');
    await controller.locator('[data-anim-force$=":start"]').selectOption('');

    // 15–16. Undo, redo (the last change of the document is the link of the trigger).
    await page.locator('[data-edit-undo]').click();
    await expect(controller.locator('[data-anim-input="start"]')).toHaveValue('');
    await page.locator('[data-edit-redo]').click();
    await expect(controller.locator('[data-anim-input="start"]')).toHaveValue('lamp-switch');

    // 12–14. The same in the real simulation: pause, one tick, a forced signal, restart.
    await switchMode(page);
    await expect(shell).toHaveAttribute('data-animate', 'test');
    await expect(canvas).toHaveAttribute('data-animation-clips', /:idle$/);
    await page.locator('[data-anim-test-pause]').click();
    const before = Number(await canvas.getAttribute('data-simulation-ticks'));
    await page.locator('[data-anim-test-step]').click();
    await expect.poll(async () => Number(await canvas.getAttribute('data-simulation-ticks'))).toBe(before + 1);
    await page.locator('[data-anim-test-force]').selectOption({ label: 'Interrupteur de la lampe = oui' });
    await expect(page.locator('[data-anim-forced-list]')).toContainText('Interrupteur de la lampe');
    await page.locator('[data-anim-test-step]').click();
    await page.locator('[data-anim-test-step]').click();
    await page.locator('[data-anim-test-step]').click();
    await expect(canvas).toHaveAttribute('data-animation-clips', /:playing$/);
    await shot(page, testInfo, '05-test');
    await page.locator('[data-anim-test-restart]').click();
    await expect(canvas).toHaveAttribute('data-animation-clips', /:idle$/);
    await expect(page.locator('[data-anim-forced-list]')).toContainText('Aucun signal forcé');
    await switchMode(page);
    await expect(shell).toHaveAttribute('data-animate', 'edit');

    // 17. Export.
    await page.locator('[data-animate-mode]').click();
    await expect(shell).not.toHaveAttribute('data-animate', /./);
    const exported = await exportRoom(page);
    const room = JSON.parse(exported) as Exported;
    expect(room.animations.clips).toHaveLength(1);
    const clip = room.animations.clips[0]!;
    expect(clip.id).toBe(clipId);
    expect(clip.loop).toBe('loop');
    expect(clip.tracks.map(track => `${track.type}:${track.property}`)).toEqual(['behaviour:motion.offset', 'keys:material.emission', 'keys:transform.rotation']);
    expect(clip.tracks[0]!.params).toMatchObject({ period: 2 });
    // The rest pose at 0, then the two captured poses, all moved by one snap step (0.05 s).
    expect(clip.tracks[2]!.keys!.map(key => key.t)).toEqual([0.05, 1.05, 2.05]);
    expect(clip.tracks[2]!.keys!.map(key => (key.v as number[])[1])).toEqual([0, 10, 20]);
    const block = room.entities.find(entity => entity.mechanism?.type === 'animation')!;
    expect(block.mechanism!.clip).toBe(clip.id);
    expect(room.links).toContainEqual({ from: 'lamp-switch', to: block.id, input: 'start' });

    // 18. Re-import in a fresh Studio (the light « noir » scene: no Complexe still dressing itself
    // behind the loaded file): the document comes back identical.
    await page.goto('./?page=sandbox&scene=noir');
    await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-robot-position', /,/);
    const load = await openFiles(page, 'Charger');
    await load.locator('[data-room-file]').setInputFiles({ name: 'animee.json', mimeType: 'application/json', buffer: Buffer.from(exported) });
    const again = page.locator('canvas[data-robot-model]');
    await expect(again).toHaveAttribute('data-animation-clips', `${clip.id}:idle`, { timeout: 20_000 });
    expect(JSON.parse(await exportRoom(page))).toEqual(room);

    // 19. The real level (a loaded room opens in the editor: « Tester » plays it): R-01 presses the switch, the animation plays.
    if (await load.isVisible()) await load.locator(hooks.fermer).click();
    if (await page.locator('[data-edit-mode]').getAttribute('aria-pressed') === 'true') await switchMode(page);
    await expect(page.locator('.studio-shell')).toHaveAttribute('data-mode', 'play');
    await again.focus();
    await approachPrompt(page, 1.107, 'Interrupteur de la lampe');
    await page.keyboard.press('e');
    await expect(again).toHaveAttribute('data-animation-clips', `${clip.id}:playing`);
    await expect(page.locator('[data-trace]')).toContainText(`${block.id} · actif`);
    expect(errors).toEqual([]);
  });

  test('un comportement en deux gestes : réglages à côté de la liste, lampe visible, coût affiché, déclencheur qui décoche le départ automatique', async ({ page }) => {
    test.setTimeout(120_000);
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    page.setDefaultTimeout(15_000);
    const canvas = await animate(page, 'lampe');
    const message = page.locator('[data-anim-message]');
    await expect(canvas).toHaveAttribute('data-edit-light', 'work');

    // One object, one click: the list says what each behaviour costs and why one is refused.
    await selectEntity(page, 'centre-lamp');
    await tab(page, 'behaviours');
    await expect(page.locator('[data-anim-preset="neon"]')).toHaveAttribute('data-cost', 'low');
    await expect(page.locator('[data-anim-preset="fan"]')).toHaveAttribute('data-cost', 'high');
    await expect(page.locator('[data-anim-preset="shuttle"]')).toBeDisabled();
    await expect(page.locator('[data-anim-preset="shuttle"]')).toHaveAttribute('title', /Indisponible ici/);
    await page.locator('[data-anim-preset="neon"]').click();
    await expect(page.locator('[data-anim-go="play"]')).toHaveAttribute('data-playing', 'true');
    // A lamp shows nothing under the work light: the view lights the lamps, and says so on the line of feedback.
    await expect(canvas).toHaveAttribute('data-edit-light', 'lit');
    await expect(message).toContainText('créée');
    await expect(message).toContainText('Lampes allumées');
    expect((await message.boundingBox())!.width).toBeGreaterThan(400);

    // Its settings are beside the list, and the preview follows them while it plays.
    const side = page.locator('[data-anim-behaviour-settings]');
    const fault = side.locator('[data-key="param.fault"]');
    await expect(fault).toBeVisible();
    await fault.fill('0.8');
    await fault.press('Enter');
    await expect(page.locator('[data-anim-track-settings] [data-key="param.fault"]')).toHaveValue('0.8');
    await expect(page.locator('[data-anim-go="play"]')).toHaveAttribute('data-playing', 'true');
    // The inspector opens on the track; the timeline names whose track it is.
    await expect(page.locator('[data-anim-inspector] > :first-child')).toHaveAttribute('data-anim-track-settings', /./);
    await tab(page, 'timeline');
    await expect(page.locator('[data-anim-heads] [data-anim-track]').first()).toContainText('Lampe centrale');
    await page.locator('[data-anim-go="stop"]').click();

    // A start signal on an animation that starts with the level: the box is unchecked with the link, in one undo step.
    await tab(page, 'logic');
    const autoplay = page.locator('[data-key="logic.autoplay"]');
    await expect(autoplay).toBeChecked();
    await page.locator('[data-anim-add-controller]').click();
    const controller = page.locator('[data-anim-controller]');
    await expect(controller.locator('[data-anim-input="pause"]')).toBeHidden();
    await controller.locator('[data-anim-input="start"]').selectOption('lamp-switch');
    await expect(autoplay).not.toBeChecked();
    await expect(message).toContainText('décoché');
    await page.locator('[data-edit-undo]').click();
    await expect(autoplay).toBeChecked();
    await expect(controller.locator('[data-anim-input="start"]')).toHaveValue('');
    await controller.locator('[data-anim-more-inputs] summary').click();
    await expect(controller.locator('[data-anim-input="pause"]')).toBeVisible();

    // The lighting of the view is a setting of the mode.
    await page.locator('[data-left-tab="animations"]').click();
    await expect(page.locator('[data-key="view.light"]')).toHaveValue('lit');
    await page.locator('[data-key="view.light"]').selectOption('work');
    await expect(canvas).toHaveAttribute('data-edit-light', 'work');
    // The view stands on what the animation animates: a camera taken from it is inside the room.
    await expect(page.locator('[data-anim-view]')).toHaveValue('subject');
    await page.locator('[data-anim-library]').getByRole('button', { name: 'Caméra depuis la vue' }).click();
    await expect(page.locator('[data-anim-camera-row]')).toHaveCount(1);
    await expect(page.locator('[data-anim-camera-outside]')).toHaveCount(0);
    // From above the view is over the ceiling: a camera taken there is outside the room, and says so.
    await page.locator('[data-anim-view]').selectOption('top');
    await page.locator('[data-anim-library]').getByRole('button', { name: 'Caméra depuis la vue' }).click();
    await expect(page.locator('[data-anim-camera-row]')).toHaveCount(2);
    await expect(page.locator('[data-anim-camera-outside]')).toBeVisible();
    // The camera is made where the view is going, not where the last image left it (the view
    // eases to its new framing): both gestures in one task, no image drawn between them.
    const viewThenCamera = (view: string) => page.evaluate(value => {
      const select = document.querySelector<HTMLSelectElement>('[data-anim-view]')!;
      select.value = value;
      select.dispatchEvent(new Event('change', { bubbles: true }));
      document.querySelector<HTMLButtonElement>('[data-anim-add-camera]')!.click();
    }, view);
    await viewThenCamera('subject');
    await expect(page.locator('[data-anim-camera-row]')).toHaveCount(3);
    await expect(page.locator('[data-anim-camera-outside]')).toHaveCount(0);
    await viewThenCamera('top');
    await expect(page.locator('[data-anim-camera-row]')).toHaveCount(4);
    await expect(page.locator('[data-anim-camera-outside]')).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('budget du niveau, comportement ajouté à l’animation ouverte, conflit marqué sur la piste, pose sur les trois axes, contrôleur en coulisses', async ({ page }) => {
    test.setTimeout(150_000);
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    page.setDefaultTimeout(15_000);
    const canvas = await animate(page, 'lampe');
    const message = page.locator('[data-anim-message]');
    const budget = page.locator('[data-anim-budget]');
    // No animation: no cost to show. The mode opens on the ready-made behaviours.
    await expect(budget).toBeHidden();
    await expect(page.locator('[data-anim-tab="behaviours"]')).toHaveAttribute('aria-selected', 'true');

    // A continuous behaviour: the level's cost is measured and stays in sight.
    await selectEntity(page, 'table-top');
    await page.locator('[data-anim-preset="fan"]').click();
    await expect(budget).toBeVisible();
    await expect(budget).toHaveAttribute('data-cost', 'high');
    expect(Number(await budget.getAttribute('data-rest'))).toBeGreaterThan(19);
    await expect(budget).toHaveAttribute('title', /Mesuré en rejouant le niveau/);

    // A second behaviour as one more track of the open animation: no new clip, same playback.
    await page.locator('[data-key="behaviour.into"]').selectOption('open');
    await page.locator('[data-anim-preset="pendulum"]').click();
    await expect(message).toContainText('ajouté à « Ventilateur · Table »');
    await expect(page.locator('[data-anim-clip] option')).toHaveCount(1);
    await expect(page.locator('[data-anim-go="play"]')).toHaveAttribute('data-playing', 'true');
    await page.locator('[data-anim-go="stop"]').click();

    // Both tracks turn the same object: each head says so, with the rule, and leads to the diagnostic.
    await tab(page, 'timeline');
    const marks = page.locator('[data-anim-heads] [data-anim-conflict]');
    await expect(marks).toHaveCount(2);
    await expect(marks.first()).toHaveAttribute('title', /Table · Rotation : écrit aussi par la piste .* la piste la plus basse l’emporte/);
    await marks.first().click();
    await expect(page.locator('[data-anim-tab="diagnostic"]')).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('[data-anim-conflicts]')).toHaveAttribute('data-anim-conflicts', '1');
    // One undo takes the added behaviour away, and the mark with it.
    await page.locator('[data-edit-undo]').click();
    await tab(page, 'timeline');
    await expect(marks).toHaveCount(0);

    // A pose about each axis: the three rings of the turn tool set the pose by the Rotation step.
    await page.locator('[data-anim-dock] [data-anim-new]').click();
    await selectEntity(page, 'table-top');
    await frameSelection(page);
    await editorTool(page, 'Tourner');
    await expect(canvas).toHaveAttribute('data-edit-gizmo', 'rotate');
    const view = (await canvas.boundingBox())!;
    const centre = [view.x + view.width / 2, view.y + view.height / 2] as const;
    const found = new Map<string, readonly [number, number]>();
    for (let radius = 10; radius <= 140 && found.size < 3; radius += 4) {
      for (let angle = 0; angle < 360 && found.size < 3; angle += 12) {
        const point = [centre[0] + radius * Math.cos(angle * Math.PI / 180), centre[1] + radius * Math.sin(angle * Math.PI / 180)] as const;
        await page.mouse.move(point[0], point[1]);
        const hot = /rotate:([xyz])/.exec(await canvas.getAttribute('data-edit-gizmo') ?? '')?.[1];
        if (hot && !found.has(hot)) found.set(hot, point);
      }
    }
    expect([...found.keys()].sort()).toEqual(['x', 'y', 'z']);
    for (const axis of ['x', 'z'] as const) {
      await page.mouse.click(...found.get(axis)!);
      await expect(message).toContainText(`rotation ${axis.toUpperCase()} de +10°`);
    }
    await page.keyboard.press('Enter');
    await expect(message).toContainText('clé(s) posée(s)');

    // A controller is added backstage: it is in the document, not in the picture.
    await tab(page, 'logic');
    await page.locator('[data-anim-add-controller]').click();
    await expect(message).toContainText('en coulisses');
    type Piece = Exported['entities'][number] & { backstage?: boolean; yaw?: number; tilt?: number[]; angle?: number };
    const room = JSON.parse(await exportRoom(page)) as Omit<Exported, 'entities'> & { schemaVersion: number; entities: Piece[] };
    expect(room.schemaVersion).toBe(ROOM_SCHEMA_VERSION);
    const block = room.entities.find(entity => entity.mechanism?.type === 'animation')!;
    expect(block.backstage).toBe(true);
    // The pose is in the clip; the room itself was not turned.
    const posed = room.animations.clips.at(-1)!.tracks.find(track => track.property === 'transform.rotation')!;
    expect(posed.keys![0]!.v).toEqual([10, 0, 10]);
    const table = room.entities.find(entity => entity.id === 'table-top')!;
    expect([table.yaw, table.tilt, table.angle]).toEqual([undefined, undefined, undefined]);
    // Hidden in the edit view (the tree's eye shows it), and left out of the game.
    await page.locator('[data-left-tab="tree"]').click();
    await page.locator('[data-tree-filter]').fill(block.id);
    await expect(page.locator(`[data-tree-item="${block.id}"] .scene-tree-eye`).first()).toHaveAttribute('data-hidden', 'true');
    await switchMode(page);
    await expect(page.locator('.studio-shell')).toHaveAttribute('data-animate', 'test');
    await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-backstage', '1');
    expect(errors).toEqual([]);
  });

  test('fenêtre réorganisée : bouton en édition seulement, animations par usage, volet Robot, vues de l’aperçu, test du niveau', async ({ page }, testInfo) => {
    test.setTimeout(150_000);
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    const canvas = await animate(page, 'lampe');
    const shell = page.locator('.studio-shell');
    const box = async (selector: string) => (await page.locator(selector).first().boundingBox())!;
    const usage = (name: string) => page.locator(`[data-anim-usage="${name}"]`);

    // 1. The window in three columns (NL-4, q. 580): library on the left and settings of the animation
    //    on the right over the whole height, the small view and the dock under it in the middle;
    //    nothing of the room editor's panels.
    await expect(page.locator('[data-left-tab="catalog"]')).toBeHidden();
    await expect(page.locator('[data-left-tab="tree"]')).toBeVisible();
    await expect(page.locator('[data-sandbox-editor]')).toBeHidden();
    let [left, view, side, dock] = [await box('.studio-left'), await box('.stage'), await box('.studio-right'), await box('[data-anim-dock]')];
    expect(Math.abs(left.y + left.height - (dock.y + dock.height))).toBeLessThanOrEqual(2);
    expect(Math.abs(side.y + side.height - (dock.y + dock.height))).toBeLessThanOrEqual(2);
    expect(view.x + view.width).toBeLessThanOrEqual(side.x);
    expect(dock.y).toBeGreaterThanOrEqual(view.y + view.height);
    expect(dock.x + dock.width).toBeLessThanOrEqual(side.x);
    expect(dock.height).toBeGreaterThan(view.height * 1.2);
    // « Élargir »: the dock also takes the width under the settings, which keep the view's height; kept for the next visit.
    await page.locator('button[data-anim-wide]').click();
    await expect(page.locator('button[data-anim-wide]')).toHaveAttribute('aria-pressed', 'true');
    [left, view, side, dock] = [await box('.studio-left'), await box('.stage'), await box('.studio-right'), await box('[data-anim-dock]')];
    expect(Math.abs(side.height - view.height)).toBeLessThanOrEqual(2);
    expect(Math.abs(dock.x + dock.width - (side.x + side.width))).toBeLessThanOrEqual(2);
    await page.locator('button[data-anim-wide]').click();
    await expect(page.locator('button[data-anim-wide]')).toHaveAttribute('aria-pressed', 'false');
    expect(Math.abs((await box('.studio-right')).height - (await box('.studio-left')).height)).toBeLessThanOrEqual(2);
    expect(await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight)).toBeLessThanOrEqual(1);
    // The editor's tools lie in a row over the low view, inside it.
    const tools = await box('.editor-tools');
    expect(tools.height).toBeLessThan(50);
    expect(tools.y + tools.height).toBeLessThan(view.y + view.height);

    // 2. The library by usage: five usages, empty, each with its « + ».
    for (const name of ['ambience', 'mechanism', 'sequence', 'cinematic', 'robot']) await expect(usage(name)).toHaveAttribute('data-count', '0');
    await selectEntity(page, 'table-top');
    await page.locator('[data-left-tab="animations"]').click();
    await page.locator('[data-anim-new-usage="ambience"]').click();
    await expect(page.locator('[data-anim-tab="behaviours"]')).toHaveAttribute('aria-selected', 'true');
    // The empty animation just made is the one a behaviour fills: no second animation appears.
    await expect(page.locator('[data-key="behaviour.into"]')).toHaveValue('open');
    await page.locator('[data-anim-preset="shuttle"]').click();
    await expect(page.locator('[data-anim-clip] option')).toHaveCount(1);
    await expect(usage('ambience')).toHaveAttribute('data-count', '1');
    await expect(page.locator('[data-anim-duration]')).toHaveText('/ 4 s');

    // 3. The view goes where the animation is: on the table and its stroke, from the side, then from above.
    await expect(page.locator('[data-anim-view]')).toHaveValue('subject');
    await expect(canvas).toHaveAttribute('data-orbit-pitch', '0.55');
    await expect.poll(async () => Number(await canvas.getAttribute('data-orbit-distance'))).toBeLessThan(4);
    await page.locator('[data-anim-view]').selectOption('top');
    await expect(canvas).toHaveAttribute('data-orbit-pitch', '1.55');
    await page.locator('[data-anim-view]').selectOption('free');
    await expect(page.locator('[data-anim-reframe]')).toBeDisabled();
    await expect(canvas).toHaveAttribute('data-orbit-pitch', '1.55');
    await page.locator('[data-anim-view]').selectOption('subject');
    await expect(canvas).toHaveAttribute('data-orbit-pitch', '0.55');
    await shot(page, testInfo, '06-fenetre');

    // 4. The robot: an animation made for it opens on its pane; actions are added and set in place.
    await page.locator('[data-anim-new-usage="robot"]').click();
    await expect(page.locator('[data-anim-tab="robot"]')).toHaveAttribute('aria-selected', 'true');
    const rows = page.locator('[data-anim-robot-row]');
    await expect(rows).toHaveCount(1);
    await seek(page, 1);
    // The route of R-01 is drawn in the view once it has a destination: a leg, a post and a cross (4 segments).
    const guides = Number(await canvas.getAttribute('data-animation-guides'));
    await page.locator('[data-anim-robot-add="goto"]').click();
    await expect(canvas).toHaveAttribute('data-animation-guides', String(guides + 4));
    await expect(rows).toHaveCount(2);
    const drive = page.locator('[data-anim-robot-row][data-do="goto"]');
    await expect(drive).toHaveClass(/is-chosen/);
    await drive.locator('[data-key="robot.1.to.0"]').fill('1.5');
    await drive.locator('[data-key="robot.1.to.0"]').press('Enter');
    await expect(drive).toHaveAttribute('title', /vers X 1\.5 · Z /);
    // « Objet sélectionné » : the destination is where the selected table stands.
    await drive.getByRole('button', { name: 'Objet sélectionné' }).click();
    await expect(drive).not.toHaveAttribute('title', /vers X 1\.5 · Z /);
    // « Dans la vue » : armed, then Échap gives up; armed again, a click in the view is the destination.
    const pick = page.locator('[data-anim-robot-pick="1"]');
    await pick.click();
    await expect(pick).toHaveAttribute('aria-pressed', 'true');
    await page.keyboard.press('Escape');
    await expect(page.locator('[data-anim-robot-pick="1"]')).toHaveAttribute('aria-pressed', 'false');
    const before = await drive.getAttribute('title');
    await page.locator('[data-anim-robot-pick="1"]').click();
    const stage = (await page.locator('.stage canvas').first().boundingBox())!;
    await page.mouse.click(stage.x + stage.width * 0.3, stage.y + stage.height * 0.75);
    await expect(page.locator('[data-anim-robot-pick="1"]')).toHaveAttribute('aria-pressed', 'false');
    await expect(drive).not.toHaveAttribute('title', before!);
    await expect(page.locator('.anim-status')).toContainText('Destination : X');
    // That destination dragged in the view: the post is under the click; the route follows, the release writes.
    const spot = { x: stage.x + stage.width * 0.3, y: stage.y + stage.height * 0.75 };
    await page.mouse.move(spot.x + 30, spot.y - 40);
    await page.mouse.move(spot.x, spot.y - 2);
    await expect(page.locator('[data-anim-robot-list]')).toHaveAttribute('data-anim-robot-hover', '1');
    const placed = await drive.getAttribute('title');
    const drawn = await canvas.getAttribute('data-animation-guides');
    await page.mouse.down();
    await expect(page.locator('[data-anim-pane="robot"]')).toHaveAttribute('data-anim-robot-dragging', '1');
    await page.mouse.move(spot.x + 60, spot.y - 30, { steps: 4 });
    await expect(drive).toHaveAttribute('title', placed!);
    await expect(canvas).toHaveAttribute('data-animation-guides', drawn!);
    await page.mouse.up();
    await expect(page.locator('[data-anim-pane="robot"]')).not.toHaveAttribute('data-anim-robot-dragging', /./);
    await expect(drive).not.toHaveAttribute('title', placed!);
    const dragged = await drive.getAttribute('title');
    // Échap during a drag gives it back.
    await page.mouse.move(spot.x + 60, spot.y - 32);
    await expect(page.locator('[data-anim-robot-list]')).toHaveAttribute('data-anim-robot-hover', '1');
    await page.mouse.down();
    await page.mouse.move(spot.x - 40, spot.y + 10, { steps: 3 });
    await page.keyboard.press('Escape');
    await page.mouse.up();
    await expect(page.locator('.anim-status')).toContainText('Trajet : rien changé.');
    await expect(drive).toHaveAttribute('title', dragged!);
    // « Se tourner » at 2 s: an arrow on that destination (90°: towards −X), turned by its tip.
    await seek(page, 2);
    await page.locator('[data-anim-robot-add="turn"]').click();
    const turn = page.locator('[data-anim-robot-row][data-do="turn"]');
    await expect(turn).toHaveAttribute('title', /cap 90°/);
    await expect(canvas).toHaveAttribute('data-animation-guides', String(Number(drawn) + 3));
    // The tip, found by hovering around the destination (synthetic moves, nothing pressed).
    const tipAt = await page.evaluate(({ x, y }) => {
      const target = document.querySelector('.stage canvas')!;
      const list = () => document.querySelector<HTMLElement>('[data-anim-robot-list]');
      for (let r = 16; r <= 200; r += 6) {
        for (let a = 0; a < 48; a++) {
          const px = x + Math.cos(a / 48 * Math.PI * 2) * r;
          const py = y + Math.sin(a / 48 * Math.PI * 2) * r;
          target.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: px, clientY: py, buttons: 0 }));
          if (list()?.dataset.animRobotHover === '2') return { x: px, y: py };
        }
      }
      return undefined;
    }, { x: spot.x + 60, y: spot.y - 32 });
    expect(tipAt).toBeDefined();
    await page.mouse.move(tipAt!.x, tipAt!.y);
    await page.mouse.down();
    await expect(page.locator('[data-anim-pane="robot"]')).toHaveAttribute('data-anim-robot-dragging', '2');
    // Dragged a quarter turn round the destination: the heading changes on release only.
    await page.mouse.move(spot.x + 60 + (spot.y - 32 - tipAt!.y), spot.y - 32 + (tipAt!.x - spot.x - 60), { steps: 6 });
    await expect(turn).toHaveAttribute('title', /cap 90°/);
    await page.mouse.up();
    await expect(page.locator('.anim-status')).toContainText('Cap : ');
    await expect(turn).not.toHaveAttribute('title', /cap 90°/);
    await turn.getByRole('button', { name: 'Supprimer cette action' }).click();
    await expect(turn).toHaveCount(0);
    // « Regarder » at 2 s: a line of sight from the eye (a segment and a cross), aimed by a click.
    await page.locator('[data-anim-robot-add="look"]').click();
    const look = page.locator('[data-anim-robot-row][data-do="look"]');
    await expect(look).toHaveAttribute('title', /: 0° de côté, 0° en hauteur/);
    await expect(canvas).toHaveAttribute('data-animation-guides', String(Number(drawn) + 4));
    await page.locator('[data-anim-robot-aim="2"]').click();
    await expect(page.locator('[data-anim-robot-aim="2"]')).toHaveAttribute('aria-pressed', 'true');
    await page.mouse.move(stage.x + stage.width * 0.7, stage.y + stage.height * 0.4, { steps: 3 });
    await expect(look).toHaveAttribute('title', /: 0° de côté, 0° en hauteur/);
    await page.mouse.click(stage.x + stage.width * 0.7, stage.y + stage.height * 0.4);
    await expect(page.locator('.anim-status')).toContainText('R-01 regarde ce point');
    await expect(look).not.toHaveAttribute('title', /: 0° de côté, 0° en hauteur/);
    await expect(page.locator('[data-anim-robot-aim="2"]')).toHaveAttribute('aria-pressed', 'false');
    await look.getByRole('button', { name: 'Supprimer cette action' }).click();
    await expect(look).toHaveCount(0);
    // « Actionner » with the destination sent 6 m away: out of reach, a red line in the view and a
    // remark in the diagnostic; removed, both go.
    await drive.locator('[data-key="robot.1.to.0"]').fill('-6');
    await drive.locator('[data-key="robot.1.to.0"]').press('Enter');
    await expect(drive).toHaveAttribute('title', /vers X -6/);
    // 6 m away, the straight leg crosses a fixed solid of the room: red beyond it, a cross (§ 10.3).
    const moved = Number(drawn) + 4;
    await expect(canvas).toHaveAttribute('data-animation-guides', String(moved));
    await tab(page, 'diagnostic');
    await expect(page.locator('[data-anim-advice] > li[data-advice="route-blocked"]')).toHaveCount(1);
    await tab(page, 'robot');
    await page.locator('[data-anim-robot-add="interact"]').click();
    const press = page.locator('[data-anim-robot-row][data-do="interact"]');
    await expect(press).toHaveCount(1);
    await expect(canvas).toHaveAttribute('data-animation-guides', String(moved + 1));
    await tab(page, 'diagnostic');
    const far = page.locator('[data-anim-advice] > li[data-advice="out-of-reach"]');
    await expect(far).toContainText('R-01 actionne');
    // « Approcher » settles it: an « Aller à » onto the object just before; undone by Ctrl+Z.
    await far.locator('[data-advice-fix="approach"]').click();
    await expect(page.locator('.anim-status')).toContainText('R-01 s’approche de');
    await expect(far).toHaveCount(0);
    await tab(page, 'robot');
    await expect(page.locator('[data-anim-robot-row][data-do="goto"]')).toHaveCount(2);
    await page.locator('[data-edit-undo]').click();
    await expect(page.locator('[data-anim-robot-row][data-do="goto"]')).toHaveCount(1);
    // « Dans la vue » on « Actionner »: the floor is refused (said, nothing written); an object
    // that is actioned is taken. Found by trying the view, one click per armed press.
    const object = page.locator('[data-anim-robot-object]');
    const line = page.locator('.anim-status');
    const titled = await press.getAttribute('title');
    await object.click();
    await expect(object).toHaveAttribute('aria-pressed', 'true');
    await page.mouse.click(stage.x + stage.width * 0.3, stage.y + stage.height * 0.75);
    await expect(line).toContainText(/s’actionne/);
    await expect(press).toHaveAttribute('title', titled!);
    let taken = false;
    for (let row = 0; row < 6 && !taken; row++) {
      for (let column = 0; column < 9 && !taken; column++) {
        await page.locator('[data-anim-robot-object]').click();
        await page.mouse.click(stage.x + stage.width * (0.06 + column * 0.11), stage.y + stage.height * (0.1 + row * 0.15));
        taken = /R-01 actionnera/.test(await line.textContent() ?? '');
      }
    }
    expect(taken).toBe(true);
    await press.getByRole('button', { name: 'Supprimer cette action' }).click();
    await expect(press).toHaveCount(0);
    await tab(page, 'diagnostic');
    await expect(page.locator('[data-anim-advice] > li[data-advice="out-of-reach"]')).toHaveCount(0);
    await tab(page, 'robot');
    await seek(page, 3);
    await page.locator('[data-anim-robot-add="lamp"]').click();
    await expect(rows).toHaveCount(3);
    await rows.nth(2).getByRole('button', { name: 'Supprimer cette action' }).click();
    await expect(rows).toHaveCount(2);
    await page.locator('[data-key="robot.lock"]').selectOption('move');
    await expect(usage('robot')).toHaveAttribute('data-count', '1');
    // The same actions are items of the timeline's robot track.
    await tab(page, 'timeline');
    await expect(page.locator('[data-anim-track][data-type="robot"]')).toHaveCount(1);
    await tab(page, 'robot');
    await shot(page, testInfo, '07-robot');

    // 5. A cinematic comes with its camera track and its first camera, and the view can look through it.
    await page.locator('[data-anim-new-usage="cinematic"]').click();
    await expect(page.locator('[data-anim-tab="timeline"]')).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('[data-anim-track][data-type="camera"]')).toHaveCount(1);
    await expect(page.locator('[data-anim-camera-row]')).toHaveCount(1);
    await page.locator('[data-anim-view]').selectOption('camera');
    await expect(page.locator('.anim-view')).toHaveAttribute('data-view', 'camera');
    await expect(page.locator('[data-anim-reframe]')).toBeDisabled();
    await page.locator('[data-anim-view]').selectOption('subject');
    for (const [name, count] of [['ambience', '1'], ['mechanism', '0'], ['sequence', '0'], ['cinematic', '1'], ['robot', '1']] as const) await expect(usage(name)).toHaveAttribute('data-count', count);

    // 6. The document: three clips, each what its usage promised.
    const exported = JSON.parse(await exportRoom(page)) as { animations: { clips: { autoplay: boolean; loop: string; cinematic?: { lock: string }; tracks: { type: string; actions?: { do: string }[] }[] }[]; cameras: unknown[] } };
    const [ambience, robot, cinematic] = exported.animations.clips;
    expect(ambience).toMatchObject({ autoplay: true, loop: 'loop' });
    expect(ambience!.tracks.map(track => track.type)).toEqual(['behaviour']);
    expect(robot!.tracks[0]!.actions!.map(action => action.do)).toEqual(['react', 'goto']);
    expect(robot!.cinematic).toMatchObject({ lock: 'move' });
    expect(cinematic!.tracks.map(track => track.type)).toEqual(['camera']);
    expect(exported.animations.cameras).toHaveLength(1);

    // 7. While the level plays the header has no « Animer »; the view comes first, the test tools under it.
    await switchMode(page);
    await expect(shell).toHaveAttribute('data-animate', 'test');
    await expect(page.locator('[data-animate-mode]')).toBeHidden();
    await expect(page.locator('[data-anim-view]')).toBeHidden();
    await expect.poll(async () => (await box('.stage')).height).toBeGreaterThan((await box('[data-anim-dock]')).height * 1.4);
    const status = await box('.anim-status');
    expect(status.y + status.height).toBeLessThanOrEqual(900);
    await switchMode(page);
    await expect(shell).toHaveAttribute('data-animate', 'edit');
    // 8. Closing the mode gives the editor back: catalogue, object inspector, a view of full height.
    await page.locator('[data-animate-mode]').click();
    await expect(shell).not.toHaveAttribute('data-animate', /./);
    await expect(page.locator('[data-left-tab="catalog"]')).toBeVisible();
    await expect(page.locator('[data-anim-dock]')).toBeHidden();
    expect((await box('.stage')).height).toBeGreaterThan(600);
    expect(errors).toEqual([]);
  });

  test('finitions : conseils du diagnostic avec leur geste, solide qui tourne, courbe d’interpolation, confirmation sans boîte du navigateur', async ({ page }, testInfo) => {
    test.setTimeout(150_000);
    const errors: string[] = [];
    const dialogs: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    // The browser's own dialog must never be asked for: one that shows up fails the test.
    page.on('dialog', dialog => { dialogs.push(dialog.message()); void dialog.dismiss(); });
    page.setDefaultTimeout(15_000);
    await animate(page, 'lampe');
    const diagnostic = page.locator('[data-anim-tab="diagnostic"]');
    const advice = page.locator('[data-anim-advice] > li');
    const rows = page.locator('[data-anim-clip-row]');

    // 1. Nothing to say of a room without animation: no count on the tab.
    await expect(diagnostic).not.toHaveAttribute('data-count', /./);
    await tab(page, 'diagnostic');
    await expect(page.locator('[data-anim-pane="diagnostic"]')).toContainText('Rien à signaler');

    // 2. An animation just made changes nothing yet: one remark, said on the tab whatever pane is shown.
    await selectEntity(page, 'table-top');
    await page.locator('[data-left-tab="animations"]').click();
    await page.locator('[data-anim-new-usage="mechanism"]').click();
    await expect(rows).toHaveCount(1);
    await expect(diagnostic).toHaveAttribute('data-count', '1');

    // 3. The table is solid and changes size: with a track, the animation is also told nothing starts it.
    await tab(page, 'timeline');
    await page.locator('[data-anim-key-value="transform.scale"]').click();
    await seek(page, 2);
    await page.locator('[data-anim-key-value="transform.scale"]').click();
    await expect(diagnostic).toHaveAttribute('data-count', '2');
    await expect(diagnostic).toHaveAttribute('aria-label', 'Diagnostic, 2 remarques');
    await tab(page, 'diagnostic');
    await expect(advice).toHaveCount(2);
    await expect(advice.nth(0)).toHaveAttribute('data-advice', 'never-starts');
    await expect(advice.nth(0)).toContainText('Rien ne lance « Mécanisme 1 » : elle ne jouera jamais.');
    await expect(advice.nth(1)).toHaveAttribute('data-advice', 'solid-turn');
    await expect(advice.nth(1)).toContainText('« Table » est solide et change de taille à l’image seulement');
    await expect(advice.nth(1)).toContainText('« Déplacement »');
    await shot(page, testInfo, '08-diagnostic-conseils');

    // 4. The gesture of the second remark: its track, opened on the timeline, says the same where it is set.
    await advice.nth(1).locator('[data-advice-fix="open"]').click();
    await expect(page.locator('[data-anim-tab="timeline"]')).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('[data-anim-track-advice="solid-turn"]')).toContainText('son obstacle reste où le niveau le pose');

    // 5. A key between the two, selected: its interpolation is drawn next to the choice and follows it.
    await seek(page, 1);
    await page.locator('[data-anim-add-item]').first().click();
    const item = page.locator('[data-anim-item]');
    await expect(item.locator('[data-anim-curve]')).toHaveAttribute('data-anim-curve', 'linear');
    const straight = await item.locator('.anim-curve-line').getAttribute('d');
    await item.locator('[data-key="item.ease"]').selectOption('bounce');
    await expect(item.locator('[data-anim-curve]')).toHaveAttribute('data-anim-curve', 'bounce');
    expect(await item.locator('.anim-curve-line').getAttribute('d')).not.toBe(straight);
    await expect(item.locator('[data-key="item.ease"]')).toHaveValue('bounce');
    await shot(page, testInfo, '09-courbe-interpolation');

    // 6. The first remark: « La relier à un signal » opens the pane where it is done; a controller without a
    //    wire on « Démarrer » is another remark, not a silence.
    await tab(page, 'diagnostic');
    await advice.nth(0).locator('[data-advice-fix="wire"]').click();
    await expect(page.locator('[data-anim-tab="logic"]')).toHaveAttribute('aria-selected', 'true');
    await page.locator('[data-anim-add-controller]').click();
    await expect(page.locator('[data-anim-controller]')).toHaveCount(1);
    await tab(page, 'diagnostic');
    await expect(advice.nth(0)).toHaveAttribute('data-advice', 'no-start-wire');
    await expect(advice.nth(0)).toContainText('aucun signal n’arrive sur « Démarrer »');

    // 7. Deleting an animation a block commands is asked in place: what goes with it, « Annuler » first.
    const trash = rows.first().getByRole('button', { name: 'Supprimer' });
    await trash.click();
    const ask = page.locator('[data-anim-confirm]');
    await expect(ask).toHaveAttribute('role', 'alertdialog');
    await expect(ask).toContainText('Supprimer « Mécanisme 1 » ?');
    await expect(ask).toContainText('1 bloc(s) de signal');
    await expect(ask.locator('[data-anim-confirm-no]')).toBeFocused();
    await shot(page, testInfo, '10-confirmation');
    await page.keyboard.press('Escape');
    await expect(ask).toHaveCount(0);
    await expect(trash).toBeFocused();
    await expect(rows).toHaveCount(1);

    // 8. The other gesture of the remark: « Démarrer avec le niveau », one undo step, the remark is gone.
    await advice.nth(0).locator('[data-advice-fix="autoplay"]').click();
    await expect(page.locator('[data-anim-message]')).toContainText('démarre maintenant avec le niveau');
    await expect(advice).toHaveCount(1);
    await expect(diagnostic).toHaveAttribute('data-count', '1');

    // 9. Saying yes deletes the animation and its controller; Ctrl+Z brings both back.
    await rows.first().getByRole('button', { name: 'Supprimer' }).click();
    await ask.locator('[data-anim-confirm-yes]').click();
    await expect(rows).toHaveCount(0);
    await expect(diagnostic).not.toHaveAttribute('data-count', /./);
    await page.locator('[data-edit-undo]').click();
    await expect(rows).toHaveCount(1);
    await expect(diagnostic).toHaveAttribute('data-count', '1');
    expect(dialogs).toEqual([]);
    expect(errors).toEqual([]);
  });

  test('l’aperçu ne modifie pas la salle : lecture, déplacement de la tête, arrêt, puis export identique', async ({ page }) => {
    test.setTimeout(120_000);
    await openTestRoom(page, fixtureRoom('salles/anim-cellule'), { start: 'sandbox' });
    await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-robot-position', /,/);
    const before = JSON.parse(await exportRoom(page)) as unknown;
    await switchMode(page);
    await page.locator('[data-animate-mode]').click();
    await expect(page.locator('[data-anim-dock]')).toBeVisible({ timeout: 20_000 });
    await page.locator('[data-anim-clip]').selectOption('cycle');
    await seek(page, 2.3);
    await page.locator('[data-anim-go="play"]').click();
    await expect.poll(async () => Number(await page.locator('[data-anim-time]').inputValue()), { timeout: 15_000 }).toBeGreaterThan(2.6);
    await page.locator('[data-anim-go="stop"]').click();
    // Nothing to undo: the preview never wrote to the document.
    await expect(page.locator('[data-edit-undo]')).toBeDisabled();
    await page.locator('[data-animate-mode]').click();
    expect(JSON.parse(await exportRoom(page))).toEqual(before);
  });
});

for (const [width, height] of [[1024, 600], [1280, 720], [1366, 768], [1920, 1080]] as const) {
  test(`le mode « Animer » reste utilisable en ${width} × ${height}`, async ({ browser }, testInfo) => {
    test.setTimeout(90_000);
    const context = await browser.newContext({ viewport: { width, height }, baseURL: testInfo.project.use.baseURL! });
    const page = await context.newPage();
    // The timeline as the main surface: the panel widened under the settings (q. 580).
    await page.addInitScript(() => localStorage.setItem('agi-r.animation-editor.v2', JSON.stringify({ wide: true, place: 'centre', detail: true })));
    const canvas = await animate(page, 'anim-cellule');
    await page.locator('[data-anim-clip]').selectOption('cycle');
    // A room that has animations opens on the timeline.
    await expect(page.locator('[data-anim-tab="timeline"]')).toHaveAttribute('aria-selected', 'true');
    // Transport, record and tabs are reachable; the view keeps a usable height; the page does not scroll sideways.
    for (const selector of ['[data-anim-go="play"]', 'button[data-anim-key]', '[data-anim-tab="diagnostic"]', '[data-anim-place]']) {
      await expect(page.locator(selector)).toBeVisible();
    }
    const view = (await canvas.boundingBox())!;
    expect(view.height).toBeGreaterThanOrEqual(190);
    expect(view.width).toBeGreaterThan(300);
    const timeline = (await page.locator('[data-anim-timeline]').boundingBox())!;
    // The timeline is the main surface of the mode: more than half the window wide, and a dock at least as high as the view.
    expect(timeline.width).toBeGreaterThan(width * 0.5);
    const dock = (await page.locator('[data-anim-dock]').boundingBox())!;
    expect(dock.height).toBeGreaterThanOrEqual(view.height);
    // What belongs to the room editor is out of the way: no catalogue tab, no object inspector.
    await expect(page.locator('[data-left-tab="catalog"]')).toBeHidden();
    await expect(page.locator('[data-sandbox-editor]')).toBeHidden();
    await expect(page.locator('[data-anim-inspector]')).toBeVisible();
    await expect(page.locator('[data-anim-view]')).toBeVisible();
    // Each bar of the dock holds on one line, and the line of feedback is in sight under the panes.
    for (const bar of await page.locator('[data-anim-dock] .anim-bar').all()) expect((await bar.boundingBox())!.height).toBeLessThan(40);
    await expect(page.locator('[data-anim-message]')).toBeVisible();
    // The dock ends inside the window whatever stands above the view, the timeline's tools hold on one line, and the handles of the side panels stand beside the view.
    const status = (await page.locator('.anim-status').boundingBox())!;
    expect(status.y + status.height).toBeLessThanOrEqual(height);
    await tab(page, 'timeline');
    expect((await page.locator('.anim-tools').boundingBox())!.height).toBeLessThan(40);
    const dockTop = (await page.locator('[data-anim-dock]').boundingBox())!.y;
    for (const edge of await page.locator('.studio-edge').all()) {
      const box = (await edge.boundingBox())!;
      expect(box.y + box.height).toBeLessThanOrEqual(dockTop);
    }
    // On a narrow window the library is folded to leave the room to the view and the timeline; its edge button brings it back.
    if (width < 1100) {
      await expect(page.locator('.studio-shell')).toHaveAttribute('data-hide-left', '');
      await page.locator('[data-toggle-panel="left"]').click();
      // The objects first (CHOIX-30), the animations beside them.
      await expect(page.locator('[data-tree-filter]')).toBeVisible();
      await page.locator('[data-left-tab="animations"]').click();
      await expect(page.locator('[data-anim-clip-row]').first()).toBeVisible();
      await page.locator('[data-toggle-panel="left"]').click();
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);
    expect(await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight)).toBeLessThanOrEqual(1);
    await shot(page, testInfo, `taille-${width}x${height}`);
    // The header's button gives the whole centre to the animations: the view goes to the inspector, nothing of the dock is folded.
    await page.locator('[data-anim-place]').click();
    await expect(page.locator('.studio-right .anim-preview .stage')).toBeVisible();
    expect((await page.locator('[data-anim-dock]').boundingBox())!.height).toBeGreaterThan(dock.height + 150);
    // …and brings the view back over the timeline.
    await page.locator('[data-anim-place]').click();
    await expect(page.locator('.studio-center .stage')).toBeVisible();
    expect(Math.abs((await canvas.boundingBox())!.height - view.height)).toBeLessThanOrEqual(2);
    await expect(page.locator('[data-anim-tab="timeline"]')).toBeVisible();
    await context.close();
  });
}

test('les scènes de référence s’ouvrent, animent leurs visuels et retrouvent le repos quand rien ne bouge', async ({ page }) => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  const expected: Record<string, RegExp> = {
    'anim-eclairage': /^1[0-9]$/, 'anim-convoyeur': /^[1-9]$/, 'anim-cellule': /^[1-9]$/, 'anim-sequence': /^[1-9]$/,
    'anim-cinematique': /^[1-9]$/, 'anim-charge': /^125$/, 'anim-enigme': /^[1-9]$/,
  };
  for (const [scene, visuals] of Object.entries(expected)) {
    await openTestRoom(page, fixtureRoom(`salles/${scene}`), { start: 'sandbox' });
    const canvas = page.locator('canvas[data-robot-model]');
    await expect(canvas, scene).toHaveAttribute('data-robot-position', /,/);
    await expect(canvas, scene).toHaveAttribute('data-animated-visuals', visuals);
  }
  // No ambient loop in these two: once the level is loaded nothing is drawn any more.
  for (const scene of ['anim-cinematique', 'anim-charge']) {
    await openTestRoom(page, fixtureRoom(`salles/${scene}`), { start: 'sandbox' });
    await expect(page.locator('canvas[data-robot-model]'), scene).toHaveAttribute('data-render-state', 'idle', { timeout: 15_000 });
  }
  // An ambient loop keeps the picture alive (the chaser of ANIM-01).
  await openTestRoom(page, fixtureRoom('salles/anim-eclairage'), { start: 'sandbox' });
  const lit = page.locator('canvas[data-robot-model]');
  await expect(lit).toHaveAttribute('data-robot-position', /,/);
  await page.waitForTimeout(1500);
  await expect(lit).toHaveAttribute('data-render-state', 'active');
  expect(errors).toEqual([]);
});

test('en jeu, la mise sous tension d’ANIM-01 joue sa séquence et révèle la consigne', async ({ page }) => {
  test.setTimeout(90_000);
  await openTestRoom(page, fixtureRoom('salles/anim-eclairage'), { start: 'sandbox' });
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-animation-clips', 'allumage:idle alarme:idle');
  // Its three animation blocks are backstage: they drive the sequence, none is drawn.
  await expect(canvas).toHaveAttribute('data-backstage', '3');
  await canvas.focus();
  await approachPrompt(page, Math.atan2(1.2, 0.8), 'Mise sous tension');
  await page.keyboard.press('e');
  await expect(canvas).toHaveAttribute('data-animation-clips', 'allumage:playing alarme:idle');
  await expect(canvas).toHaveAttribute('data-animation-clips', 'allumage:done alarme:idle', { timeout: 20_000 });
  await expect(page.locator('[data-trace]')).toContainText('consigne · actif');
  await expect(page.locator('[data-trace]')).toContainText('work-light · actif');
});

test('un bloc logique en coulisses est caché dans l’éditeur, se remet en scène depuis l’inspecteur, et le jeu suit', async ({ page }) => {
  test.setTimeout(90_000);
  await openTestRoom(page, fixtureRoom('salles/anim-eclairage'), { start: 'sandbox' });
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-backstage', '3');
  await switchMode(page);
  // The editor hides backstage blocks when it opens the room; the tree lists them, eye closed.
  await page.locator('[data-left-tab="tree"]').click();
  await page.locator('[data-tree-filter]').fill('alarm');
  await expect(page.locator('[data-tree-item="alarm"] .scene-tree-eye').first()).toHaveAttribute('data-hidden', 'true');
  await page.locator('[data-tree-filter]').fill('');
  await selectEntity(page, 'alarm');
  const presence = page.locator('section[data-backstage]');
  await expect(presence).toHaveAttribute('data-backstage', 'true');
  await expect(presence.locator('input[type="checkbox"]')).toBeChecked();
  // Unchecked, it is a visible module of the room again: one block less is kept out of the game's picture.
  await presence.locator('input[type="checkbox"]').uncheck();
  await expect(page.locator('section[data-backstage]')).toHaveAttribute('data-backstage', 'false');
  await switchMode(page);
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-backstage', '2');
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-animation-clips', 'allumage:idle alarme:idle');
});

test('courbes d’une piste de clés : glisser un point règle la clé (une étape), flèches, Échap, piste verrouillée', async ({ page }) => {
  test.setTimeout(120_000);
  page.setDefaultTimeout(15_000);
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.setViewportSize({ width: 1440, height: 900 });
  await animate(page, 'lampe');
  const message = page.locator('[data-anim-message]');
  await tab(page, 'timeline');
  await page.locator('[data-anim-dock] [data-anim-new]').click();
  await selectEntity(page, 'table-top');
  // Two keys of « Déplacement » at 0 s and 1 s (the same value): a keys track.
  const keyButton = page.locator('[data-anim-property="motion.offset"] button[title^="Poser une clé"]');
  await keyButton.click();
  await seek(page, 1);
  await keyButton.click();
  const tracks = page.locator('[data-anim-heads] [data-anim-track]');
  await expect(tracks).toHaveCount(1);
  await tracks.first().locator('.anim-head-name').click();
  const settings = page.locator('[data-anim-track-settings]');
  await expect(settings.locator('[data-anim-track-curves]')).toHaveAttribute('data-anim-track-curves', '3');
  // 2 keys × X, Y, Z.
  await expect(settings.locator('[data-anim-track-dot]')).toHaveCount(6);
  // Y alone (the three curves are flat at 0 and lie on one another).
  await settings.locator('[data-anim-track-curve="1"]').click();
  await expect(settings.locator('[data-anim-track-dot]')).toHaveCount(2);
  const dot = settings.locator('[data-anim-track-dot="1:1"]');
  await expect(dot).toHaveAttribute('aria-valuenow', '0');
  await dot.scrollIntoViewIfNeeded();

  // Dragged up by a fifth of the graph (a flat curve spans ±0.25 m over 90 % of it): 0.1 m.
  const plot = (await settings.locator('[data-anim-track-curves]').boundingBox())!;
  const box = (await dot.boundingBox())!;
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x, y - plot.height * 0.1, { steps: 3 });
  await page.mouse.move(x, y - plot.height * 0.2, { steps: 3 });
  await expect(dot).toHaveAttribute('aria-valuenow', '0.1');
  await page.mouse.up();
  await expect(message).toContainText('Clé à 1 s : Y à 0.1 m');
  // Written as the key's value; the key chosen (its section shows it).
  await expect(page.locator('[data-anim-item]').getByRole('spinbutton', { name: 'Y' })).toHaveValue('0.1');
  await expect(settings.locator('[data-anim-track-dot="1:1"]')).toHaveAttribute('aria-valuenow', '0.1');
  // One undo step.
  await page.keyboard.press('Control+z');
  await expect(page.locator('[data-anim-track-settings] [data-anim-track-dot="1:1"]')).toHaveAttribute('aria-valuenow', '0');

  // The keyboard: ↑ by a step (0.05 m), ← to the first key's point, ↓ there.
  await page.locator('[data-anim-track-settings] [data-anim-track-dot="1:1"]').focus();
  await page.keyboard.press('ArrowUp');
  await expect(page.locator('[data-anim-track-settings] [data-anim-track-dot="1:1"]')).toHaveAttribute('aria-valuenow', '0.05');
  await expect(page.locator('[data-anim-track-settings] [data-anim-track-dot="1:1"]')).toBeFocused();
  await page.keyboard.press('ArrowLeft');
  await expect(page.locator('[data-anim-track-settings] [data-anim-track-dot="0:1"]')).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(page.locator('[data-anim-track-settings] [data-anim-track-dot="0:1"]')).toHaveAttribute('aria-valuenow', '-0.05');
  await expect(message).toContainText('Clé à 0 s : Y à -0.05 m');

  // Échap during a drag: nothing written.
  const first = page.locator('[data-anim-track-settings] [data-anim-track-dot="0:1"]');
  // The inspector scrolls: the point brought into its visible part first.
  await first.scrollIntoViewIfNeeded();
  const start = (await first.boundingBox())!;
  await page.mouse.move(start.x + start.width / 2, start.y + start.height / 2);
  await page.mouse.down();
  await page.mouse.move(start.x + start.width / 2, start.y - plot.height * 0.3, { steps: 4 });
  await expect(first).not.toHaveAttribute('aria-valuenow', '-0.05');
  await page.keyboard.press('Escape');
  await page.mouse.up();
  await expect(message).toContainText('Courbe : rien changé');
  await expect(page.locator('[data-anim-track-settings] [data-anim-track-dot="0:1"]')).toHaveAttribute('aria-valuenow', '-0.05');

  // A click on the graph: the play head at that instant (the clip lasts 2 s: half-way, 1 s).
  const graph = page.locator('[data-anim-track-settings] [data-anim-track-curves]');
  await graph.scrollIntoViewIfNeeded();
  const area = (await graph.boundingBox())!;
  await page.mouse.click(area.x + area.width * 0.75, area.y + area.height * 0.2);
  await expect(page.locator('[data-anim-time]')).toHaveValue('1.5');

  // A locked track: its points say so and change nothing.
  await page.locator('[data-anim-track-settings] [data-key="track.locked"]').check();
  const locked = page.locator('[data-anim-track-settings] [data-anim-track-dot="1:1"]');
  await expect(locked).toHaveAttribute('aria-disabled', 'true');
  await locked.focus();
  await page.keyboard.press('ArrowUp');
  await expect(message).toContainText('Piste verrouillée');
  await expect(page.locator('[data-anim-track-settings] [data-anim-track-dot="1:1"]')).toHaveAttribute('aria-valuenow', '0.05');
  expect(errors).toEqual([]);
});
