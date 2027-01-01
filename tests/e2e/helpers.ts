/** Shared Playwright helpers: robot orientation, approach and waypoint navigation. */
import { expect, type Locator, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';

/**
 * Current room schema version, read from the source (importing the schema module would load its
 * JSON content, which the test runner cannot import): exports are checked against it.
 */
// v98 plus one per conversion listed in src/content/schema-version.ts (docs/80 MD-4), read as text:
// the module itself is not loaded here.
const migrationOrder = readFileSync('src/content/schema-version.ts', 'utf8');
export const ROOM_SCHEMA_VERSION = Number(/SCHEMA_BASE_VERSION = (\d+)/.exec(migrationOrder)![1])
  + (/MIGRATION_ORDER[^=]*= \[([^\]]*)\]/.exec(migrationOrder)![1]!.match(/['"][^'"]+['"]/g) ?? []).length;
import { resolveLabScene } from '../../src/content/lab-catalog';
import { hooks } from './ui';

export const east = -Math.PI / 2;
export const west = Math.PI / 2;

/**
 * Waits until the heading stops changing (the chassis keeps turning briefly after a key): the
 * same heading after at least three simulation ticks. Two reads a few milliseconds apart are not
 * enough on a slow runner, where one frame (and its attributes) lasts 200 ms.
 */
async function settleHeading(page: Page) {
  const canvas = page.locator('canvas[data-robot-model]');
  const ticks = async () => Number(await canvas.getAttribute('data-simulation-ticks'));
  for (let tries = 0; tries < 20; tries++) {
    const heading = await canvas.getAttribute('data-robot-heading');
    const start = await ticks();
    for (let wait = 0; wait < 150 && await ticks() - start < 3; wait++) await page.waitForTimeout(20);
    if (await canvas.getAttribute('data-robot-heading') === heading) return;
  }
}

export async function face(page: Page, heading: number, paused = false) {
  const canvas = page.locator('canvas[data-robot-model]');
  const error = async () => {
    const angle = Number(await canvas.getAttribute('data-robot-heading')) - heading;
    return Math.atan2(Math.sin(angle), Math.cos(angle));
  };
  const initial = await error();
  if (Math.abs(initial) < 0.17) return;
  const direction = Math.sign(initial);
  // Physical AZERTY Q (rotate left) is KeyA on the US layout used by Playwright.
  const key = direction > 0 ? 'd' : 'KeyA';
  await page.keyboard.down(key);
  try {
    if (paused) {
      // Budget in simulated time, not wall time: slow CI runners render each step more slowly
      // but the robot turns exactly as far per simulated second.
      let remaining = direction * await error();
      for (let elapsed = 0; elapsed < 8000 && remaining >= 0.16; elapsed += 33) {
        await page.clock.runFor(33);
        remaining = direction * await error();
      }
      expect(remaining, `heading ${heading.toFixed(2)}`).toBeLessThan(0.16);
    } else {
      // Budget in simulated time too (4 s of ticks): a slow software renderer (CI) drops ticks,
      // so R-01 turns more slowly in wall time but just as far per simulated second.
      const ticks = async () => Number(await canvas.getAttribute('data-simulation-ticks'));
      const start = await ticks();
      const deadline = Date.now() + 25_000;
      let remaining = direction * await error();
      while (remaining >= 0.16 && await ticks() - start < 120 && Date.now() < deadline) {
        await page.waitForTimeout(20);
        remaining = direction * await error();
      }
      expect(remaining, `heading ${heading.toFixed(2)}`).toBeLessThan(0.16);
    }
  } finally {
    await page.keyboard.up(key);
  }
  if (paused) {
    await page.clock.runFor(233);
    return;
  }
  await page.waitForTimeout(233);
  // The heading is read once per drawn frame: R-01 may have turned past the target before the key
  // was released. Short taps bring it back within the tolerance.
  // A tap lasts one simulation tick, whatever the frame rate: a wall-clock tap is missed between
  // two slow frames or caught for several ticks (CI).
  const ticks = async () => Number(await canvas.getAttribute('data-simulation-ticks'));
  for (let taps = 0; taps < 30; taps++) {
    const remaining = await error();
    if (Math.abs(remaining) < 0.16) return;
    const tap = remaining > 0 ? 'd' : 'KeyA';
    // A one-tick tap turns R-01 by about 0.007 rad (it accelerates at 6 rad/s²): a slow runner
    // overshoots by half a radian before the key is released. Hold for as many ticks as the error
    // needs (about 0.0033·n² while held plus the braking), from 1 to 10.
    const hold = Math.max(1, Math.min(10, Math.round(Math.sqrt(Math.abs(remaining) / 0.006))));
    const start = await ticks();
    await page.keyboard.down(tap);
    try {
      for (let wait = 0; wait < 400 && await ticks() - start < hold; wait++) await page.waitForTimeout(5);
    } finally {
      await page.keyboard.up(tap);
    }
    await settleHeading(page);
  }
  // A tap turns about as much as the tolerance: accept a little more rather than oscillate.
  expect(Math.abs(await error()), `heading ${heading.toFixed(2)}`).toBeLessThan(0.25);
}

/**
 * Follows the signal trace of the Lab from now on: the last state of every entity it names, kept
 * after the trace (twelve lines, newest first) has scrolled it out. Call it after the page is
 * loaded; read the states with `signalState`.
 */
export async function followSignals(page: Page) {
  await page.locator('[data-trace]').waitFor({ state: 'attached' });
  await page.evaluate(() => {
    const states: Record<string, string> = {};
    (window as unknown as { __signalStates: Record<string, string> }).__signalStates = states;
    const trace = document.querySelector('[data-trace]')!;
    const read = () => {
      // Newest first: the first line that names an entity gives its current state.
      const seen = new Set<string>();
      for (const line of (trace.textContent ?? '').split('\n')) {
        const cut = line.lastIndexOf(' · ');
        if (cut < 0) continue;
        const id = line.slice(0, cut);
        if (seen.has(id)) continue;
        seen.add(id);
        states[id] = line.slice(cut + 3);
      }
    };
    read();
    new MutationObserver(read).observe(trace, { childList: true, characterData: true, subtree: true });
  });
}

/** Last state traced for the entity whose id ends with `suffix` (after `followSignals`). */
export const signalState = (page: Page, suffix: string) => page.evaluate(end => {
  const states = (window as unknown as { __signalStates?: Record<string, string> }).__signalStates ?? {};
  const id = Object.keys(states).find(key => key.endsWith(end));
  return id === undefined ? undefined : states[id];
}, suffix);

/** Turns by short taps until the heading is within `tolerance` (fine aim, e.g. a projection). */
export async function aim(page: Page, heading: number, tolerance = 0.04) {
  const canvas = page.locator('canvas[data-robot-model]');
  const error = async () => {
    const angle = Number(await canvas.getAttribute('data-robot-heading')) - heading;
    return Math.atan2(Math.sin(angle), Math.cos(angle));
  };
  await face(page, heading);
  for (let tries = 0; tries < 60; tries++) {
    const remaining = await error();
    if (Math.abs(remaining) < tolerance) return;
    const key = remaining > 0 ? 'd' : 'KeyA';
    await page.keyboard.down(key);
    await page.waitForTimeout(Math.abs(remaining) > 0.3 ? 120 : 35);
    await page.keyboard.up(key);
    await page.waitForTimeout(90);
  }
  expect(Math.abs(await error()), `heading ${heading.toFixed(2)}`).toBeLessThan(tolerance);
}

/** Waits until R-01 has stopped (same position on two reads a tenth of a second apart). */
async function settle(page: Page) {
  const canvas = page.locator('canvas[data-robot-model]');
  let previous = '';
  for (let tries = 0; tries < 40; tries++) {
    const now = await canvas.getAttribute('data-robot-position') ?? '';
    if (now === previous) return;
    previous = now;
    await page.waitForTimeout(100);
  }
}

/**
 * Drives forward along `heading` until the status line offers `prompt`, then stops there. Once
 * the key is released R-01 still coasts a little: past a small control (or onto a neighbour in a
 * presentation room), it backs up in short taps until the prompt is offered again. A RegExp
 * prompt tells close labels apart (« Interrupteur » and « Interrupteur d’armement »).
 */
export async function approachPrompt(page: Page, heading: number, prompt: string | RegExp) {
  // Aimed finely, not only faced: on a slow renderer (CI) the coarse turn overshoots by 10° and
  // more, and in a presentation room R-01 then stops at the next station.
  await aim(page, heading, 0.08);
  const status = page.locator('[data-status]');
  const offered = async () => {
    const text = await status.textContent() ?? '';
    return typeof prompt === 'string' ? text.includes(prompt) : prompt.test(text);
  };
  await page.keyboard.down('w');
  try {
    // Checked every 20 ms, not with expect's growing intervals (up to 1 s): at full speed R-01
    // can drive past a small control between two slow checks. Real time: a slow software
    // renderer (CI) drops ticks and R-01 advances slower, hence the generous limit.
    const deadline = Date.now() + 15_000;
    while (!await offered() && Date.now() < deadline) await page.waitForTimeout(20);
  } finally {
    await page.keyboard.up('w');
  }
  await settle(page);
  for (let tries = 0; tries < 15 && !await offered(); tries++) {
    await page.keyboard.down('s');
    await page.waitForTimeout(100);
    await page.keyboard.up('s');
    await settle(page);
  }
  await expect(status).toContainText(prompt);
  await untilDrawn(page); // as in `stepUp`
}

export async function driveUntil(page: Page, prompt: string, limit = 4000) {
  const status = page.locator('[data-status]');
  await page.keyboard.down('w');
  try {
    for (let elapsed = 0; elapsed < limit && !(await status.textContent())?.includes(prompt); elapsed += 100) {
      await page.clock.runFor(100);
    }
  } finally {
    await page.keyboard.up('w');
  }
  await page.clock.runFor(400);
  await expect(status).toContainText(prompt);
}

export async function robotPosition(page: Page) {
  const [x, , z] = (await page.locator('canvas[data-robot-model]').getAttribute('data-robot-position'))!.split(',').map(Number);
  return { x: x!, z: z! };
}

/**
 * Drives straight ahead on the paused clock, pushing what is in front by contact (ADR 0086),
 * until `done` holds for the robot's position (checked every 50 ms of simulation); then lets go
 * and waits `settle` ms for R-01 to coast to a stop (0: the caller drives on at once).
 */
export async function pushUntil(page: Page, done: (here: { x: number; z: number }) => boolean, limit = 8000, settle = 400) {
  await page.keyboard.down('w');
  try {
    for (let elapsed = 0; elapsed < limit && !done(await robotPosition(page)); elapsed += 50) await page.clock.runFor(50);
  } finally {
    await page.keyboard.up('w');
  }
  if (settle > 0) await page.clock.runFor(settle);
  expect(done(await robotPosition(page)), 'poussée').toBe(true);
}

/**
 * Waits until the browser has really drawn the frames sent so far, by reading one pixel back. On the
 * paused clock the frames are sent as fast as the page computes them, not as fast as they are drawn:
 * in software rendering, a drive across a room leaves up to 34 s of them waiting (measured on GitHub's
 * runners), and the next room is only prepared once they are through. That wait then ran out the 30 s
 * of `untilPlayable`, on the slowest processors only (docs/114). Before leaving a room, not at every
 * waypoint: there it made the long drives up to 2.5 times slower, past their time (PR 624).
 */
export async function untilDrawn(page: Page) {
  await page.locator('canvas[data-robot-model]').evaluate((canvas: HTMLCanvasElement) => {
    const gl = canvas.getContext('webgl2');
    gl?.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
  });
}

/**
 * Turns towards a floor point and drives there on the paused clock (waypoint navigation). Each
 * leg stops at the closest approach, then the robot re-aims: small heading errors never add up.
 */
export async function goTo(page: Page, x: number, z: number, limit = 6000) {
  const distance = async () => {
    const here = await robotPosition(page);
    return Math.hypot(x - here.x, z - here.z);
  };
  for (let leg = 0; leg < 4 && await distance() > 0.15; leg++) {
    const start = await robotPosition(page);
    await face(page, Math.atan2(-(x - start.x), -(z - start.z)), true);
    let best = await distance();
    await page.keyboard.down('w');
    try {
      for (let elapsed = 0; elapsed < limit; elapsed += 50) {
        await page.clock.runFor(50);
        const now = await distance();
        if (now < 0.1 || now > best + 0.02) break;
        best = Math.min(best, now);
      }
    } finally {
      await page.keyboard.up('w');
    }
    await page.clock.runFor(400);
  }
  expect(await distance(), `waypoint ${x}, ${z}`).toBeLessThan(0.3);
}

export async function faceTowards(page: Page, x: number, z: number, prompt?: string) {
  const here = await robotPosition(page);
  await face(page, Math.atan2(-(x - here.x), -(z - here.z)), true);
  if (prompt) await stepUp(page, `E · ${prompt}`);
}

/** On the paused clock: a control answers an arm's length away (MAINS-6), R-01 steps up straight on until the status offers it. */
export async function stepUp(page: Page, offer: string) {
  const status = page.locator('[data-status]');
  const offered = async () => (await status.textContent())?.includes(offer);
  await page.clock.runFor(100);
  for (let tap = 0; tap < 12 && !await offered(); tap++) {
    await page.keyboard.down('w');
    await page.clock.runFor(100);
    await page.keyboard.up('w');
    await page.clock.runFor(200);
  }
  await expect(status).toContainText(offer);
  // What follows is awaited in real time: the frames of the drive are drawn first (docs/236). The
  // catalogue's pictures, read back one by one, used to do it by accident.
  await untilDrawn(page);
}

/** Opens the « Réglages » dialog of a page (« Réglages du Lab » in AGI-R Studio, HJ-2), runs `change`, then closes it. */
export async function settings(page: Page, change: (dialog: Locator) => Promise<unknown>) {
  await openSettings(page);
  const dialog = page.locator(hooks.dialog.reglagesLab);
  await change(dialog);
  await dialog.getByRole('button', { name: 'Fermer' }).click();
}

/** « Contrôles du test », beside the view while a level is tested in the Lab. */
export async function openTestControls(page: Page) {
  const button = page.locator(hooks.open.controlesTest);
  await button.waitFor();
  if (await button.getAttribute('aria-pressed') !== 'true') await button.click();
  await page.locator('[data-test-panel]').waitFor();
}

/** The « Réglages » dialog: from the Lab's bar, or on a page of the game from the gear of its view. */
export async function openSettings(page: Page) {
  const gear = page.locator('.game-shell--bare [data-game-settings-button]');
  const bar = page.locator(hooks.open.reglagesLab);
  await gear.or(bar).first().waitFor({ state: 'attached' });
  // While a level is tested in the Lab, the gear is behind « Contrôles du test » (controles-test.spec.ts).
  if (!await gear.count()) return await bar.isVisible() ? bar.click() : bar.dispatchEvent('click');
  await gear.click();
  await page.locator('[data-more-settings]').click();
}

export async function setProfile(page: Page, profile: 'eco' | 'normal' | 'fluid') {
  await settings(page, dialog => dialog.locator('[data-profile]').selectOption(profile));
}

/** Opens a file dialog of the header (« Charger », « Exporter » or « Ressources »: imported textures and models). */
export async function openFiles(page: Page, name: 'Charger' | 'Exporter' | 'Ressources') {
  const dialog = page.locator(name === 'Charger' ? hooks.dialog.charger : name === 'Exporter' ? hooks.dialog.exporter : 'dialog[data-assets]');
  // « Ressources » opens from the top of the catalogue (edit mode), the others from the header.
  const opener = name === 'Ressources' ? page.getByRole('button', { name: 'Textures et modèles importés…' }) : page.locator(name === 'Charger' ? hooks.open.charger : hooks.open.exporter);
  if (!await dialog.isVisible()) await opener.click();
  return dialog;
}

/** Opens a scene, or a station of a presentation room (former scene keys), from the menus. */
export async function selectStation(page: Page, key: string) {
  const target = resolveLabScene(key);
  if (!target) throw new Error(`Scène inconnue : ${key}`);
  await chooseScene(page, target.scene.key, target.station);
}

/** « Charger » (header): picks a scene, and a station of it, then closes the dialog. */
export async function chooseScene(page: Page, scene: string, station?: string) {
  const dialog = page.locator(hooks.dialog.charger);
  if (!await dialog.isVisible()) await page.locator(hooks.open.charger).click();
  // « Charger » condensed (lot OUTILS-2): a click on the level's name opens it and closes the window.
  if (!station) {
    await dialog.locator(`[data-load-level="${scene}"]`).click();
    await expect(dialog).toBeHidden();
    return;
  }
  // A station of a presentation room: the scene chosen, then its station, then « Fermer ».
  await dialog.locator('[data-scene]').evaluate((select, value) => {
    (select as HTMLSelectElement).value = value;
    select.dispatchEvent(new Event('change'));
  }, scene);
  await dialog.getByLabel('Station', { exact: true }).selectOption(station);
  await dialog.getByRole('button', { name: 'Fermer' }).click();
}

/**
 * Coordinates of a station of a presentation room: tests written for the original setup give
 * its coordinates (`start` is where the robot started there); this maps them to the room, from
 * where the robot starts now. Stations are only translated, never turned.
 */
export async function stationFrame(page: Page, start: readonly [number, number]) {
  const here = await robotPosition(page);
  const dx = here.x - start[0];
  const dz = here.z - start[1];
  return (x: number, z: number): [number, number] => [x + dx, z + dz];
}

/**
 * The room with a control moved beside R-01's start, at (`dx`, `dz`) from it: at arm's length
 * (MAINS-6), so that a test that aims from there works it without moving.
 */
export function handy<R extends object>(room: R, id: string, dx: number, dz: number): R {
  const { spawn, entities } = room as unknown as { spawn: [number, number, number]; entities: { id: string; position: [number, number, number] }[] };
  if (!entities.some(entity => entity.id === id)) throw new Error(`Commande inconnue : ${id}`);
  return { ...room, entities: entities.map(entity => (entity.id === id ? { ...entity, position: [spawn[0] + dx, entity.position[1], spawn[2] + dz] } : entity)) };
}

/** The room with R-01 starting `ahead` metres nearer to what it faces (−z): within an arm's length of it (MAINS-6). */
export function nearer<R extends object>(room: R, ahead: number): R {
  const { spawn } = room as unknown as { spawn: [number, number, number] };
  return { ...room, spawn: [spawn[0], spawn[1], spawn[2] - ahead] };
}

/** Types in the scene tree search (hidden or not: the tree may be on its other tab). */
async function treeSearch(page: Page, text: string) {
  await page.locator('[data-tree-filter]').evaluate((input: HTMLInputElement, value) => {
    input.value = value;
    input.dispatchEvent(new Event('input'));
  }, text);
}

/**
 * Chooses an entity of the edited room as an author does without the view: found by the scene
 * tree search, then its row clicked. '' deselects (Échap in the view).
 */
export async function selectEntity(page: Page, id: string) {
  if (!id) {
    await page.locator('canvas[data-robot-model]').focus();
    await page.keyboard.press('Escape');
    await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-edit-selection', '');
    return;
  }
  await treeSearch(page, id);
  const row = page.locator(`[data-tree-item="${id}"] > .scene-tree-row`);
  await expect(row).toHaveCount(1);
  await row.evaluate((element: HTMLElement) => element.click());
  await treeSearch(page, '');
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-edit-selection', id);
}

/**
 * R-01's settings for the level (greg 2026-12-11): its row of the scene tree opens them in the
 * inspector (start, capsule, modes, capabilities, battery, idle reactions). The room is edited.
 */
export async function openRobotSettings(page: Page) {
  const row = page.locator('[data-tree-item="robot"] > .scene-tree-row');
  await row.evaluate((element: HTMLElement) => element.click());
  const panel = page.locator('[data-robot-settings]');
  await expect(panel).toBeVisible();
  await expect(page.locator('[data-tree-item="robot"]')).toHaveAttribute('aria-selected', 'true');
  return panel;
}

/** Whether the edited room has an entity with this id (scene tree search). */
export async function entityCount(page: Page, id: string) {
  await treeSearch(page, id);
  const count = await page.locator(`[data-tree-item="${id}"]`).count();
  await treeSearch(page, '');
  return count;
}

/**
 * Focus panel of a crank or lever (docs/22): E opens it with the step control focused, the arrows
 * move `steps` steps (negative: back), Échap closes it and gives the keyboard back to the view.
 * `clock`: the page clock is paused, run it so the queued actions reach a tick.
 */
export async function turnSteps(page: Page, steps: number, clock = false) {
  await page.keyboard.press('e');
  const panel = page.locator('dialog.focus-panel');
  await expect(panel).toBeVisible();
  await expect(panel.getByRole('slider')).toBeFocused();
  for (let step = 0; step < Math.abs(steps); step++) await page.keyboard.press(steps > 0 ? 'ArrowRight' : 'ArrowLeft');
  if (clock) await page.clock.runFor(100);
  await page.keyboard.press('Escape');
  await expect(panel).toHaveCount(0);
  await expect(page.locator('canvas[data-robot-model]')).toBeFocused();
}

/** Runs an action on the selection from the bar over the view (Copier, Coller, Cacher, Bloquer le déplacement…). */
export async function editorAction(page: Page, name: string) {
  await page.locator('.editor-topbar').getByRole('button', { name, exact: true }).click();
}

/** F in the view: frames the selection (or the room). */
export async function frameSelection(page: Page) {
  await page.locator('canvas[data-robot-model]').focus();
  await page.keyboard.press('f');
}

/** Chooses a tool of the view (Sélection, Déplacer, Tourner, Échelle). */
export async function editorTool(page: Page, name: 'Sélection' | 'Déplacer' | 'Tourner' | 'Échelle') {
  await page.locator('.editor-tools').getByRole('button', { name, exact: true }).click();
}

/**
 * With a paused clock (`page.clock`), frames only run when the test advances time: advances it
 * until the room is playable (`canvas[data-robot-model]` is set at the first frame, after the
 * shaders of that frame have compiled, docs/32 § 6, C3).
 */
export async function untilPlayable(page: Page) {
  const canvas = page.locator('canvas[data-robot-model]');
  await expect.poll(async () => {
    if (await canvas.count()) return true;
    await page.clock.runFor(50).catch(() => page.waitForTimeout(50));
    return (await canvas.count()) > 0;
  }, { timeout: 30_000 }).toBe(true);
  // The game and the player pages boot R-01 first, the robot held (CX-2, RB-1, RB-2, under 4 s):
  // the clock runs by large steps (each step draws frames, slow in software rendering).
  await expect.poll(async () => {
    const boot = await canvas.getAttribute('data-robot-boot');
    if (boot !== 'wait' && boot !== 'on') return true;
    await page.clock.runFor(boot === 'on' ? 1000 : 200).catch(() => page.waitForTimeout(200));
    return false;
  }, { timeout: 120_000 }).toBe(true);
}

/**
 * A downloaded level file: a room alone (`.json`), or the binary `.agir` (ADR 0100: header
 * "AGIR", JSON chunk, BIN chunk), split here without the app's code (the Lab checks it).
 * `start` is where each resource begins in the file, to alter it in a test.
 */
export function readLevelFile(path: string) {
  const bytes = new Uint8Array(readFileSync(path));
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (view.getUint32(0, true) !== 0x52494741) {
    return { binary: false as const, room: JSON.parse(new TextDecoder().decode(bytes)), images: [], models: [], bytes };
  }
  const jsonLength = view.getUint32(12, true);
  const contents = JSON.parse(new TextDecoder().decode(bytes.subarray(20, 20 + jsonLength)));
  const bin = 20 + jsonLength + 8;
  const part = <T extends { offset: number; length: number }>(item: T) => ({ ...item, start: bin + item.offset, bytes: bytes.slice(bin + item.offset, bin + item.offset + item.length) });
  return {
    binary: true as const, room: contents.room,
    images: (contents.images as { id: string; label: string; offset: number; length: number }[]).map(part),
    models: (contents.models as { id: string; label: string; offset: number; length: number; manifest: unknown }[]).map(part),
    bytes,
  };
}

/**
 * « Éditer » / « Tester ». While the level plays, the docks of « Animer » and « Orchestrer » start
 * folded (the game first); the tests that use their test tools unfold them, as an author would.
 */
export async function switchMode(page: Page) {
  const mode = page.locator('[data-edit-mode]');
  const editing = await mode.getAttribute('aria-pressed') === 'true';
  await mode.click();
  if (!editing) return;
  // The loading window is painted before the switch (docs/154): a frozen clock lets that frame pass.
  await expect.poll(async () => {
    if (await mode.getAttribute('aria-pressed') === 'false') return 'false';
    await page.clock.runFor(100).catch(() => undefined);
    return mode.getAttribute('aria-pressed');
  }).toBe('false');
  for (const selector of ['[data-auto-collapse]', '[data-anim-collapse]']) {
    const fold = page.locator(selector);
    if (await fold.isVisible() && await fold.getAttribute('aria-pressed') === 'true') {
      await fold.click();
      await expect(fold).toHaveAttribute('aria-pressed', 'false');
    }
  }
}

/**
 * A machine too slow for its profile, on any runner: once `slowDrawing(page, ms)` is called,
 * every image drawn holds the page for at least `ms`. Without it the verdict depended on the
 * speed of the machine that plays the test (software rendering holds « Normal » on a fast
 * runner, and nothing is to be changed there). An image is a burst of draw calls: the first call
 * after a silence of 8 ms starts one. The hook is installed before the page loads and does
 * nothing until then, so the room loads at its own speed.
 */
type Slowed = Window & { __slowDrawing?: number };
export function installSlowDrawing(page: Page) {
  return page.addInitScript(() => {
    let last = 0;
    const gl = WebGL2RenderingContext.prototype as unknown as Record<string, (...rest: unknown[]) => unknown>;
    for (const name of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) {
      const draw = gl[name]!;
      gl[name] = function (this: unknown, ...rest) {
        const least = (window as Slowed).__slowDrawing ?? 0;
        const start = performance.now();
        while (least && start - last > 8 && performance.now() - start < least) { /* busy, like a slow renderer */ }
        last = performance.now();
        return draw.apply(this, rest);
      };
    }
  });
}
export const slowDrawing = (page: Page, ms: number) => page.evaluate(least => { (window as Slowed).__slowDrawing = least; }, ms);

/**
 * The storage of a first visit: the suite otherwise starts every page with the adaptive resolution
 * switched off (playwright.config.ts), so that an image never depends on the speed of the runner.
 */
export const FIRST_VISIT = { cookies: [], origins: [] };

/**
 * Opens a test room in the Lab without the scene catalogue (EX-4): a room document (a fixture of
 * `tests/e2e/fixtures/`, read with `fixtureRoom`, or an object written in the test), loaded by
 * « Charger » → « Ouvrir un fichier de niveau » as an author would. A room file opens in the
 * editor; unless `edit`, « Tester » then plays it, as `?scene=` used to.
 */
export async function openTestRoom(page: Page, room: { readonly title: string } & Record<string, unknown>, { edit = false, atelier, start = 'studio' }: { edit?: boolean; atelier?: 'construire' | 'animer' | 'automatiser' | 'terminaux' | 'meshs' | 'sons' | 'personnages'; start?: 'studio' | 'sandbox' } = {}) {
  // A test may have installed (and paused) the page clock: each wait runs it a little.
  const until = async (ready: () => Promise<boolean>) => expect.poll(async () => {
    if (await ready()) return true;
    await page.clock.runFor(250).catch(() => page.waitForTimeout(50));
    return ready();
  }, { timeout: 30_000, intervals: [50] }).toBe(true);
  const placed = () => page.evaluate(() => /,/.test(document.querySelector('canvas[data-robot-model]')?.getAttribute('data-robot-position') ?? ''));
  if (!/[?&]page=(studio|sandbox)/.test(page.url())) {
    // The empty room the Lab opens on first: the room to test replaces it.
    await page.goto(`./?page=${start}&scene=vide`);
    await until(placed);
  }
  const dialog = await openFiles(page, 'Charger');
  // A second room in the same page: what the first one said must not answer for it.
  await page.evaluate(() => document.querySelector('[data-edit-status]')?.replaceChildren());
  await dialog.locator('[data-room-file]').setInputFiles({ name: 'salle-de-test.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(room)) });
  await until(() => page.evaluate(() => (document.querySelector('[data-edit-status]')?.textContent ?? '').includes('ouvert en édition')));
  if (await dialog.isVisible()) await dialog.getByRole('button', { name: 'Fermer' }).click();
  if (atelier) {
    const key = ({ construire: 'construire', animer: 'animer', automatiser: 'orchestrer', terminaux: 'zia', meshs: 'meshs', sons: 'sons', personnages: 'personnages' } as const)[atelier];
    const button = page.locator(hooks.atelier[key]);
    // The bar is rebuilt with the loaded room: click again until the atelier is the pressed one.
    await expect(async () => {
      if (await button.getAttribute('aria-pressed') !== 'true') await button.click();
      await expect(button).toHaveAttribute('aria-pressed', 'true', { timeout: 1000 });
    }).toPass({ timeout: 20_000 });
  } else if (!edit) {
    await switchMode(page);
    await until(placed);
    // Every start in play boots R-01 first (RB-2, under 4 s, the robot held).
    await until(() => page.evaluate(() => !/^(wait|on)$/.test(document.querySelector('canvas[data-robot-model]')?.getAttribute('data-robot-boot') ?? '')));
    // The keys drive R-01 at once, as after a direct link.
    await page.locator('canvas[data-robot-model]').focus();
  }
}

/** A room fixture of `tests/e2e/fixtures/` (a JSON room document; the Lab migrates an older one). */
export function fixtureRoom(name: string): { title: string } & Record<string, unknown> {
  return JSON.parse(readFileSync(`tests/e2e/fixtures/${name}.json`, 'utf8'));
}

/**
 * A room fixture without its slab shell (floor, ceiling, walls): its plan 2D then opens on the
 * default room of 6 × 5 m, 2,6 m high, instead of a plan read from the old shell (BUGS-1).
 */
export function shelllessRoom(name: string, shell = ['floor', 'ceiling', 'west', 'east', 'north', 'south']) {
  const room = fixtureRoom(name) as ReturnType<typeof fixtureRoom> & { entities: { id: string }[] };
  return { ...room, entities: room.entities.filter(item => !shell.includes(item.id)) };
}

/**
 * The game starts behind its Neural Boot (lot NB): the player holds Z (KeyW) and the ball flies to
 * the cube, which opens once the room is really ready; the boot gives the view to the game when the
 * iris closes. Resolves once the boot is gone and the room no longer held.
 */
export async function enterThroughBoot(page: Page) {
  await expect(page.locator('#neural-boot')).toBeAttached();
  // A key pressed before the engine listens is never seen: wait for its first frame.
  await expect.poll(() => page.evaluate(() => Number(document.documentElement.dataset.neuralFirstFrame ?? 0))).toBeGreaterThan(0);
  await page.locator('body').focus().catch(() => undefined);
  await page.keyboard.down('KeyW');
  try {
    await expect(page.locator('#neural-boot')).toHaveCount(0, { timeout: 60_000 });
  } finally {
    await page.keyboard.up('KeyW');
  }
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-held', 'false');
}

/**
 * The site's game/ folder answered by another game than the published one (the level 01, large): the
 * former campaign « Complexe R-01 » (seven rooms, tests/fixtures/campagne-r01) for the tests that
 * cross rooms, or one empty room (tests/fixtures/jeu-n1) for those that look at the player itself.
 * Call before `goto`.
 */
export async function serveCampaignFixture(page: Page, game: 'campagne-r01' | 'jeu-n1' = 'campagne-r01') {
  await page.route(/\/game\/(campaign\.json|levels\/[^/?]+\.json)(\?.*)?$/, route => {
    const name = new URL(route.request().url()).pathname.split('/game/')[1]!;
    return route.fulfill({ body: readFileSync(`tests/fixtures/${game}/${name}`), contentType: 'application/json' });
  });
}

/**
 * Meshs (docs/106): the left column shows one of « Bibliothèque », « Éléments », « Outils »; the
 * view's settings fold into « ⋯ » when the bar is narrow. Makes `control` visible: chooses the tab
 * that holds it, or opens « ⋯ ».
 */
export async function showMeshControl(page: Page, control: ReturnType<Page['locator']>) {
  const first = control.first();
  for (let attempt = 0; attempt < 6; attempt++) {
    if (await first.isVisible()) return;
    const where = await first.evaluate(element => element.closest('[data-mesh-more]') ? 'more'
      : element.closest('.mesh-library') ? 'library' : element.closest('.mesh-tree-box') ? 'tree' : element.closest('.mesh-tools-box') ? 'tools' : '');
    // Caught while its pane was being redrawn (out of the page for a moment): looked at again.
    if (!where) { await page.waitForTimeout(150); continue; }
    if (where === 'more') await page.locator('[data-mesh-view-bar] [data-mesh-more] > summary').click();
    else await page.locator(`[data-mesh-left-tab="${where}"]`).click();
    // A redraw of the panels may land between the check and the click: checked again.
    await first.waitFor({ state: 'visible', timeout: 2_000 }).catch(() => undefined);
  }
}

/**
 * AUTO-4e.5 (docs/97): « Orchestrer » opens on the graph. A test of the « Réactions » or
 * « Câblage avancé » views starts on them as before (the view the room calls for), unless it
 * chose a view itself.
 */
export async function automationWithoutGraph(page: Page) {
  await page.addInitScript(() => {
    const key = 'agi-r.automation-editor.v1';
    try {
      const stored = JSON.parse(localStorage.getItem(key) ?? '{}') as Record<string, unknown>;
      if (!('classic' in stored)) localStorage.setItem(key, JSON.stringify({ ...stored, classic: true }));
    } catch { /* The default layout. */ }
  });
}

/** ORCH-CLAIR (docs/174): « Orchestrer » opens on sentences; a test of the nodes starts on « Schéma », as an author who chose it. */
export async function schemaMode(page: Page) {
  await page.addInitScript(() => {
    const key = 'agi-r.automation-editor.v1';
    try {
      const stored = JSON.parse(localStorage.getItem(key) ?? '{}') as Record<string, unknown>;
      if (!('mode' in stored)) localStorage.setItem(key, JSON.stringify({ ...stored, mode: 'schema' }));
    } catch { /* The default layout. */ }
  });
}

/**
 * « Outils » of Construire (lot OUTILS-2): the tool's family on the left, then the tool in its row
 * (by its key, `data-tool-tile`, or by its name).
 */
export async function openTool(left: Locator, tool: string) {
  const byName = left.locator('[data-tool-tile] > span').getByText(tool, { exact: true }).locator('xpath=..');
  const tile = left.locator(`[data-tool-tile="${tool}"]`).or(byName).first();
  await left.locator(`[data-tool-family="${await tile.getAttribute('data-tool-of')}"]`).click();
  await tile.click();
}

/** « Mesures » of the chosen room (PIECES-25), folded until asked for. */
export async function openMeasures(page: Page) {
  await page.locator('[data-room-measures]').evaluate((box: HTMLDetailsElement) => { box.open = true; });
}

/** A fold of the « Pièces » tool or of its room's card, by its `data-…` name (PIECES-29). */
export async function openFold(page: Page, name: string) {
  await page.locator(`details[${name}]`).evaluate((box: HTMLDetailsElement) => { box.open = true; });
}

/** The view from above, where every floor shows: from the side, a click on a wall in front of a place is a click on the wall (CONDUITS-22). */
export async function fromAbove(page: Page) {
  await page.getByRole('button', { name: 'Dessus', exact: true }).click();
  await page.waitForTimeout(600);
}
