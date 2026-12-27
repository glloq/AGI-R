// Neural Boot V77 (lot NB, docs/neural-boot-v77-integration.md § 7): the mini-world before the engine,
// the cube closed until the room is really ready, the room held until the hand-over, everything freed.
import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { enterThroughBoot, serveCampaignFixture, untilPlayable } from './helpers';

/** The engine's metrics, read in the boot's shadow root through its canvas (the handle is not global). */
const bootState = (page: Page) => page.evaluate(() => {
  const root = document.querySelector('#neural-boot')?.shadowRoot;
  const canvas = root?.querySelector<HTMLCanvasElement>('#scene');
  return canvas ? { width: canvas.width, height: canvas.height, host: canvas.dataset.hostPhase ?? null, locked: root!.querySelector('.nb-body')!.classList.contains('boot-locked') } : null;
});

test('le mini-monde est dessiné avant que Three.js soit demandé, le cube reste fermé tant que la salle n’est pas prête', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(String(error)));
  // The engine's chunk is held back: the boot alone runs meanwhile.
  let release = () => {};
  const held = new Promise<void>(resolve => { release = resolve; });
  let threeRequested = false;
  await page.route(/\/assets\/three-[^/]+\.js$/, async route => {
    threeRequested = true;
    await held;
    await route.continue();
  });
  await page.goto('./');
  await expect.poll(() => page.evaluate(() => Number(document.documentElement.dataset.neuralFirstFrame ?? 0))).toBeGreaterThan(0);
  const first = await bootState(page);
  expect(first).not.toBeNull();
  expect(first!.width).toBeGreaterThan(100);
  // The ball flies to the cube: closed, it pushes back (no hand-over without a ready room).
  await page.keyboard.down('KeyW');
  await page.waitForTimeout(5000);
  expect(await page.locator('#neural-boot').count()).toBe(1);
  expect(await page.evaluate(() => document.documentElement.dataset.neuralReadyAt)).toBeUndefined();
  expect(threeRequested).toBe(true);
  release();
  // Ready, then entered: the room was drawn and held under the boot until then.
  await expect(page.locator('#neural-boot')).toHaveCount(0, { timeout: 60_000 });
  await page.keyboard.up('KeyW');
  const marks = await page.evaluate(() => ({ ...document.documentElement.dataset }));
  expect(Number(marks.neuralReadyAt)).toBeLessThanOrEqual(Number(marks.neuralTransferAt));
  await untilPlayable(page);
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-held', 'false');
  // Everything of the boot is gone: its host, its canvases; the game's view has the focus.
  expect(await page.evaluate(() => document.querySelectorAll('canvas').length)).toBe(await page.locator('.stage canvas').count());
  await expect(page.locator('canvas[data-robot-model]')).toBeFocused();
  expect(errors).toEqual([]);
});

test('la zone autour du cube : on y attend, et on est envoyé seul dans le monde dès que la salle est prête (BOOT-2, docs/121)', async ({ page }) => {
  // The light game (one empty room): what is looked at is the player, not the level.
  await serveCampaignFixture(page, 'jeu-n1');
  // The room's file is held back: the boot waits, the player waits in the zone.
  let release = () => {};
  const held = new Promise<void>(resolve => { release = resolve; });
  await page.route(/\/game\/levels\/[^/?]+\.json(\?.*)?$/, async route => {
    await held;
    await route.fallback();
  });
  await page.goto('./');
  await expect.poll(() => page.evaluate(() => Number(document.documentElement.dataset.neuralFirstFrame ?? 0))).toBeGreaterThan(0);
  const note = () => page.evaluate(() => {
    const element = document.querySelector('#neural-boot')?.shadowRoot?.getElementById('zoneNote');
    return element && !element.hidden ? element.dataset.state ?? null : null;
  });
  await page.locator('body').focus().catch(() => undefined);
  // Pushed back by the closed cube, the ball stays in the zone: the note says it waits there.
  await page.keyboard.down('KeyW');
  await expect.poll(note, { timeout: 30_000 }).toBe('inside');
  await page.keyboard.up('KeyW');
  await page.waitForTimeout(500);
  expect(await page.locator('#neural-boot').count()).toBe(1);
  // No key held: the room ready, the player is sent into it alone.
  release();
  await expect(page.locator('#neural-boot')).toHaveCount(0, { timeout: 60_000 });
  await untilPlayable(page);
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-held', 'false');
});

test('la salle ne joue pas avant le transfert : le robot attend sous le mini-monde', async ({ page }) => {
  // The light game (one empty room): what is looked at is the player, not the level.
  await serveCampaignFixture(page, 'jeu-n1');
  await page.goto('./');
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-held', 'true', { timeout: 60_000 });
  await expect.poll(() => page.evaluate(() => document.documentElement.dataset.neuralReadyAt ?? null), { timeout: 30_000 }).not.toBeNull();
  // Two seconds later, the room is still held (no simulation, no input): the boot still covers it.
  await page.waitForTimeout(2000);
  await expect(canvas).toHaveAttribute('data-held', 'true');
  await expect(page.locator('#neural-boot')).toBeVisible();
  await enterThroughBoot(page);
});

test('une partie sauvegardée : l’accueil passe par-dessus le mini-monde, qui attend le choix', async ({ page }) => {
  // A room whose start writes a checkpoint at once (the empty room N1 has nothing to save yet).
  await serveCampaignFixture(page);
  await page.goto('./');
  await enterThroughBoot(page);
  await expect(page.locator('[data-checkpoint]')).toHaveText('Progression sauvegardée.');
  await page.reload();
  const home = page.locator('#neural-boot [data-game-home]');
  await expect(home).toBeVisible({ timeout: 30_000 });
  // The ball and the camera wait: the boot's controls are greyed while the choice is open.
  await expect.poll(async () => (await bootState(page))?.locked).toBe(true);
  expect(await page.evaluate(() => document.documentElement.dataset.neuralReadyAt)).toBeUndefined();
  await home.getByRole('button', { name: 'Continuer' }).click();
  await expect(page.locator('[data-game-home]')).toBeHidden();
  // The screen went back to the game's stage, the ball flies again.
  await expect(page.locator('.stage [data-game-home]')).toHaveCount(1);
  await expect.poll(async () => (await bootState(page))?.locked).toBe(false);
  await enterThroughBoot(page);
  await expect(page.locator('[data-checkpoint]')).toHaveText('Progression restaurée.');
});

test('?boot=classique garde l’ancien écran de démarrage et son accueil', async ({ page }) => {
  // The light game (one empty room): what is looked at is the player, not the level.
  await serveCampaignFixture(page, 'jeu-n1');
  await page.goto('./?boot=classique');
  await expect(page.locator('#neural-boot')).toHaveCount(0);
  const home = page.locator('[data-game-home]');
  await expect(home).toBeVisible({ timeout: 30_000 });
  await home.getByRole('button', { name: 'Nouvelle partie' }).click();
  await untilPlayable(page);
  await expect(page.locator('canvas[data-robot-model]')).not.toHaveAttribute('data-held', 'true');
  await expect(page.locator('#boot')).toBeHidden();
});

test('passer dans la salle suivante rouvre le mini-monde, avec le titre et le message de la salle (q. 391, 392, 394)', async ({ page }) => {
  // The reference room's exit opened, R-01 placed beside it (behind the gate); the annex has its own boot settings.
  const files = new Map<string, string>();
  const patch = (id: string, room: Record<string, unknown>) => {
    if (id === 'reference') {
      room.spawn = [0, 0, -1.25];
      room.entities = (room.entities as { id: string; mechanism?: Record<string, unknown> }[])
        .map(entity => entity.id === 'annex-exit' ? { ...entity, mechanism: { ...entity.mechanism, locked: false } } : entity);
    }
    if (id === 'annex') {
      const settings = (room.settings ?? {}) as Record<string, unknown>;
      const loading = (settings.loading ?? { mode: 'mix', transmissions: [] }) as Record<string, unknown>;
      room.settings = { ...settings, loading: { ...loading, boot: { title: 'Annexe de test', text: 'Message de l’annexe', orb: 'Bleu' } } };
    }
    return JSON.stringify(room);
  };
  // Two rooms are needed: the former seven-room campaign (the published game has one level), patched.
  const fixture = 'tests/fixtures/campagne-r01';
  await page.route('**/game/campaign.json', async route => {
    const manifest = JSON.parse(readFileSync(`${fixture}/campaign.json`, 'utf8')) as { levels: { id: string; file: string; bytes: number }[] };
    for (const level of manifest.levels) {
      const text = patch(level.id, JSON.parse(readFileSync(`${fixture}/${level.file}`, 'utf8')));
      files.set(level.file, text);
      level.bytes = new TextEncoder().encode(text).length;
    }
    await route.fulfill({ json: manifest });
  });
  await page.route('**/game/levels/*.json', route => {
    const file = `levels/${new URL(route.request().url()).pathname.split('/').pop()}`;
    const text = files.get(file);
    return text ? route.fulfill({ body: text, contentType: 'application/json' }) : route.continue();
  });
  await page.goto('./');
  // The ball enters the cube.
  await expect.poll(() => page.evaluate(() => Number(document.documentElement.dataset.neuralFirstFrame ?? 0))).toBeGreaterThan(0);
  await page.locator('body').focus().catch(() => undefined);
  await page.keyboard.down('KeyW');
  await expect.poll(() => page.evaluate(() => document.documentElement.dataset.neuralTransferAt ?? null), { timeout: 60_000 }).not.toBeNull();
  await page.keyboard.up('KeyW');
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-held', 'false');
  await untilPlayable(page);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Atelier de référence');
  // R-01 uses the open exit just ahead (E): a new boot covers the game, the annex is built behind it, held.
  await canvas.focus();
  await expect(canvas).toHaveAttribute('data-target', 'annex-exit', { timeout: 20_000 });
  await page.keyboard.press('e');
  // The room's results first (« Niveau terminé »), then the next room.
  await page.getByRole('button', { name: 'Continuer' }).click();
  await expect(page.locator('#neural-boot')).toBeAttached({ timeout: 20_000 });
  const shown = () => page.evaluate(() => {
    const root = document.querySelector('#neural-boot')?.shadowRoot;
    return { title: root?.querySelector('#levelTitle')?.textContent ?? null, text: root?.querySelector('#loretext')?.textContent ?? null };
  });
  await expect.poll(shown).toEqual({ title: 'Annexe de test', text: 'Message de l’annexe' });
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/annexe/i, { timeout: 30_000 });
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-held', 'true');
  // The player enters the cube: the annex starts, the boot is freed (one game canvas left).
  await enterThroughBoot(page);
  expect(await page.evaluate(() => document.querySelectorAll('canvas').length)).toBe(await page.locator('.stage canvas').count());
  await expect(page.locator('[data-progress]')).toContainText('Salle 2/7');
});

test('derrière le Neural Boot, le niveau ne parle ni ne joue ; quitté, il se tait aussitôt', async ({ page }) => {
  // N1 with a humming speaker, and ZIA who speaks for long as soon as the level starts.
  const level = JSON.parse(readFileSync('tests/fixtures/jeu-n1/levels/niveau-n1.json', 'utf8'));
  level.entities.push({ id: 'hp', label: 'HP', position: [1.5, 0.9, 2], size: [0.3, 0.2, 0.2], color: '#3a3f44', solid: false,
    soundLoop: { kind: 'machine', gain: 1 }, mechanism: { type: 'speaker', message: 'Bip.', tones: '12', seconds: 2 } });
  level.reactions = [{ id: 'accueil', label: 'Accueil', when: [{ on: 'level-starts' }], rerun: 'ignore',
    do: [{ do: 'zia', text: 'Bonjour R-01. Je te parle longtemps, pour que tu m’entendes encore quand le niveau recommence, et même un peu après cela.' }] }];
  const body = JSON.stringify(level);
  const campaign = JSON.parse(readFileSync('tests/fixtures/jeu-n1/campaign.json', 'utf8'));
  campaign.levels[0].bytes = Buffer.byteLength(body);
  await page.route(/\/game\/campaign\.json/, route => route.fulfill({ json: campaign }));
  await page.route(/\/game\/levels\/[^/]+\.json/, route => route.fulfill({ body, contentType: 'application/json' }));
  // The voices (samples longer than 2 s played once) still going.
  await page.addInitScript(() => {
    const voices = new Set<AudioScheduledSourceNode>();
    Object.assign(window, { voices });
    const { start, stop } = AudioBufferSourceNode.prototype;
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (!this.loop && (this.buffer?.duration ?? 0) > 2) {
        voices.add(this);
        this.addEventListener('ended', () => voices.delete(this));
      }
      start.apply(this, args);
    };
    AudioBufferSourceNode.prototype.stop = function (...args) {
      voices.delete(this);
      stop.apply(this, args);
    };
  });
  const voices = () => page.evaluate(() => (window as unknown as { voices: Set<unknown> }).voices.size);
  const canvas = page.locator('canvas[data-robot-model]');
  const silentBehindBoot = async () => {
    await expect(canvas).toHaveAttribute('data-held', 'true', { timeout: 60_000 });
    await page.waitForTimeout(2000);
    expect(await canvas.evaluate(node => {
      const { held, simulationTicks, soundCues, ziaSpoken, soundLoops } = (node as HTMLElement).dataset;
      return { held, simulationTicks, soundCues, ziaSpoken, soundLoops: soundLoops || undefined };
    })).toEqual({ held: 'true', simulationTicks: '0', soundCues: undefined, ziaSpoken: undefined, soundLoops: undefined });
    await expect(page.locator('[data-zia-notify]')).toBeHidden();
  };
  await page.goto('./');
  await silentBehindBoot();
  await enterThroughBoot(page);
  // The player is there: ZIA's first message is heard and read.
  await expect(canvas).toHaveAttribute('data-zia-spoken', '1:zia', { timeout: 30_000 });
  await expect(page.locator('[data-zia-notify]')).toBeVisible();
  expect(await voices()).toBe(1);
  // Restarted while she speaks: her voice stops as the boot comes, long before the new room is built.
  await page.locator('[data-game-settings-button]').click();
  await page.locator('[data-restart-room]').click();
  expect(await page.evaluate(() => {
    document.querySelector<HTMLButtonElement>('[data-restart-room]')!.click();
    return { boot: document.querySelectorAll('#neural-boot').length, voices: (window as unknown as { voices: Set<unknown> }).voices.size };
  })).toEqual({ boot: 1, voices: 0 });
  await silentBehindBoot();
  await enterThroughBoot(page);
  await expect(canvas).toHaveAttribute('data-zia-spoken', '1:zia', { timeout: 30_000 });
});
