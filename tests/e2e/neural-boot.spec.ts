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

test('la salle ne joue pas avant le transfert : le robot attend sous le mini-monde', async ({ page }) => {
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
  // A room whose start writes a checkpoint at once (N1's empty room has nothing to save yet).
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
  // Two rooms are needed: the former seven-room campaign (the published game is N1 alone), patched.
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

test('le Lab s’ouvre sur son propre Neural Boot (vert, jaune, rouge), qui s’efface seul quand le Lab est prêt', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(String(error)));
  // The Lab's engine is held back: its boot alone runs meanwhile.
  let release = () => {};
  const held = new Promise<void>(resolve => { release = resolve; });
  await page.route(/\/assets\/lab-[^/]+\.js$/, async route => {
    await held;
    await route.continue();
  });
  await page.goto('./studio/?page=sandbox&scene=noir', { waitUntil: 'commit' });
  await expect.poll(() => page.evaluate(() => Number(document.documentElement.dataset.neuralFirstFrame ?? 0))).toBeGreaterThan(0);
  const shown = await page.evaluate(() => {
    const root = document.querySelector('#neural-boot')!.shadowRoot!;
    return { title: root.querySelector('#levelTitle')!.textContent, text: root.querySelector('#loretext')!.textContent, brand: root.querySelector('#lorebar')!.textContent };
  });
  // The engine binds the final asterisk with a no-break space.
  expect({ ...shown, text: shown.text?.replace(/\s/g, ' ') }).toEqual({ title: 'LAB // ATELIER DE CRÉATION', text: 'Préparation des ateliers : construire, animer, automatiser… *', brand: 'Zindustries Lab' });
  await expect(page.locator('#boot')).toBeHidden();
  release();
  // Ready: no cube to enter in the Lab, the boot is freed.
  await expect(page.locator('#neural-boot')).toHaveCount(0, { timeout: 60_000 });
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-robot-position', /,/);
  // Its canvases lived in its shadow root: the host gone, they are gone too.
  expect(await page.evaluate(() => [...document.querySelectorAll('*')].some(node => node.shadowRoot?.querySelector('#scene')))).toBe(false);
  expect(errors).toEqual([]);
});

test('allumage industriel : un déblocage tardif démarre la charge complète avant le flash', async ({ page }) => {
  // A deterministic, silent Web Audio probe: the real boot is drawn, but audio stays suspended
  // until the test explicitly permits resume. No dependence on Chromium's autoplay policy.
  await page.addInitScript(() => {
    class DeferredAudioContext extends EventTarget {
      state = 'suspended';
      sampleRate = 48000;
      currentTime = 0;
      destination = {};
      createBuffer(numberOfChannels: number, length: number, sampleRate: number) {
        const samples = new Float32Array(length);
        if (sampleRate === 16000) document.documentElement.dataset.testIgnitionPcm = String(length);
        return { numberOfChannels, length, sampleRate, getChannelData: () => samples,
          copyToChannel: (data: Float32Array) => samples.set(data) };
      }
      createGain() {
        return { gain: { value: 1, setTargetAtTime(value: number) { this.value = value; } },
          connect() { /* silent */ }, disconnect() { /* silent */ } };
      }
      createBufferSource() {
        return { buffer: null as { sampleRate: number } | null, onended: null,
          connect() { /* silent */ }, disconnect() { /* silent */ }, stop() { /* silent */ },
          start(_when: number, offset = 0) {
            if (this.buffer?.sampleRate === 16000) {
              const data = document.documentElement.dataset;
              data.testIgnitionPlayed = String(Number(data.testIgnitionPlayed ?? 0) + 1);
              data.testIgnitionOffset = String(offset);
            }
          } };
      }
      async resume() {
        if (document.documentElement.dataset.testUnlockAudio === 'yes' && this.state !== 'running') {
          this.state = 'running';
          document.documentElement.dataset.testAudioRunning = 'yes';
          this.dispatchEvent(new Event('statechange'));
        }
      }
      async close() { this.state = 'closed'; }
    }
    Object.defineProperty(window, 'AudioContext', { configurable: true, value: DeferredAudioContext });
  });
  let release = () => {};
  const held = new Promise<void>(resolve => { release = resolve; });
  await page.route(/\/assets\/three-[^/]+\.js$/, async route => {
    await held;
    await route.continue();
  });
  try {
    await page.goto('./', { waitUntil: 'commit' });
    await expect.poll(() => page.evaluate(() => Number(document.documentElement.dataset.neuralFirstFrame ?? 0))).toBeGreaterThan(0);
    await expect.poll(() => page.evaluate(() => document.documentElement.dataset.testIgnitionPcm)).toBe('34720');
    // Loading is independent; the ignition clock stays at zero while autoplay is blocked.
    await page.waitForTimeout(1800);
    const scene = page.locator('#neural-boot #scene');
    await expect(scene).toHaveAttribute('data-ignition-state', 'waiting');
    await expect(page.getByRole('button', { name: 'Démarrer avec le son' })).toBeVisible();
    await page.evaluate(() => { document.documentElement.dataset.testUnlockAudio = 'yes'; });
    await page.keyboard.press('Space');
    await expect.poll(() => page.evaluate(() => document.documentElement.dataset.testAudioRunning)).toBe('yes');
    await expect.poll(() => page.evaluate(() => document.documentElement.dataset.testIgnitionPlayed)).toBe('1');
    expect(await page.evaluate(() => document.documentElement.dataset.testIgnitionOffset)).toBe('0');
    await expect(scene).toHaveAttribute('data-ignition-state', 'flashed', { timeout: 5000 });
    await page.keyboard.press('Space');
    expect(await page.evaluate(() => document.documentElement.dataset.testIgnitionPlayed)).toBe('1');
    await expect(page.locator('#neural-boot')).toBeVisible();
  } finally { release(); }
});
