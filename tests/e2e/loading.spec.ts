// Chargement, WebGL et benchmark.
import { chooseScene, fixtureRoom, nearer, openTestRoom, robotPosition, turnSteps } from './helpers';
import { expect, test } from '@playwright/test';

test('valide la scène Studio et fournit des mesures exportables', async ({ page }, testInfo) => {
  await page.goto('./?page=atelier');
  await page.getByText('Fichiers, JSON et catalogue', { exact: true }).click();
  const data = page.getByLabel('Salle JSON v4');
  await data.fill('{"schemaVersion":999}');
  await page.getByRole('button', { name: 'Jouer ici' }).click();
  await expect(page.locator('[data-result]')).toContainText('schemaVersion');
  await expect(page.locator('canvas[data-robot-model]')).toHaveCount(0);
  await page.goto('./#/benchmark');
  await expect(page.locator('[data-metrics]')).toContainText(/"fps": \d/);
  await expect(page.locator('[data-metrics]')).toContainText(/"firstPlayableMs": \d/);
  await expect(page.locator('[data-metrics]')).toContainText('"delayP95"');
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Exporter JSON' }).click();
  const measurement = await download;
  expect(measurement.suggestedFilename()).toBe('agi-r-mesures.json');
  await measurement.saveAs(testInfo.outputPath('agi-r-mesures.json'));
  const csv = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Exporter CSV' }).click();
  expect((await csv).suggestedFilename()).toBe('agi-r-mesures.csv');
});

test('explique explicitement l’absence de WebGL 2', async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
      value(this: HTMLCanvasElement, type: string, ...args: unknown[]) {
        return type === 'webgl2' ? null : Reflect.apply(original, this, [type, ...args]);
      },
    });
  });
  await page.goto('./#/play');
  await expect(page.getByRole('alert')).toContainText('WebGL 2 est requis');
});

test('affiche le démarrage avant le moteur et joue en chargement économique', async ({ page }) => {
  // The choice of « Réglages du Lab » (« Chargement de la prochaine scène »), kept in the browser.
  await page.addInitScript(() => localStorage.setItem('agi-r-loading-v1', 'eco'));
  let resumeImport!: () => void;
  const runtime = new Promise<void>(resolve => { resumeImport = resolve; });
  await page.route(/\/assets\/lab-[^/]+\.js$/, async route => {
    await runtime;
    await route.continue();
  });
  try {
    const requestedRuntime = page.waitForRequest(/\/assets\/lab-[^/]+\.js$/);
    await page.goto('./?page=sandbox&scene=complexe', { waitUntil: 'commit' });
    await requestedRuntime;
    const boot = page.getByRole('region', { name: 'Chargement du Lab' });
    await expect(boot).toContainText('Moteur et interface');
    await expect(page.locator('canvas[data-robot-model]')).toHaveCount(0);
    resumeImport();
    const canvas = page.locator('canvas[data-robot-model]');
    // Complexe's shaders are compiled before the canvas shows: 7 s with a software GPU, more on a slow runner.
    await expect(canvas).toHaveAttribute('data-loading-mode', 'eco', { timeout: 30_000 });
    await expect(boot).toBeHidden();
    await expect(page.locator('[data-profile]')).toHaveValue('normal');
    await expect(canvas).toHaveAttribute('data-robot-model', 'lowpoly');
    // Playable at once in the economical loading: R-01 rolls forward.
    await canvas.focus();
    const start = await robotPosition(page);
    await page.keyboard.down('w');
    await expect.poll(async () => {
      const here = await robotPosition(page);
      return Math.hypot(here.x - start.x, here.z - start.z);
      // A slow runner still compiles Complexe's materials in the first seconds of play.
    }, { timeout: process.env.CI ? 20_000 : 5_000 }).toBeGreaterThan(0.2);
    await page.keyboard.up('w');
  } finally {
    resumeImport();
  }
});

test('fenêtre de chargement du Lab : le cube, les vraies étapes, et rien pour une attente courte (docs/154)', async ({ page }) => {
  let resumeImport!: () => void;
  const runtime = new Promise<void>(resolve => { resumeImport = resolve; });
  await page.route(/\/assets\/lab-[^/]+\.js$/, async route => {
    await runtime;
    await route.continue();
  });
  const boot = page.locator('#boot');
  try {
    await page.goto('./studio/?page=sandbox&scene=vide', { waitUntil: 'commit' });
    await expect(boot.locator('.lab-cube')).toBeVisible();
    await expect(page.locator('#neural-boot')).toHaveCount(0);
    // Real steps: what is still being fetched, and what has arrived.
    await expect(boot.locator('[data-load-log]')).toContainText('[>>] Moteur et interface');
    await expect(boot.locator('[data-load-log]')).toContainText('[OK] Mécanismes et sons');
    // Nothing is known of this load yet: no time announced.
    await expect(boot.locator('[data-load-time]')).toBeEmpty();
  } finally {
    resumeImport();
  }
  await expect(page.locator('canvas[data-robot-model]')).toBeVisible();
  await expect(boot).toBeHidden();
  // The warm-up of the shaders keeps a slow machine busy: a wait of its own, not the one measured below.
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-shader-warmup', 'done', { timeout: 150_000 });
  // Each load leaves its time in this browser: a long one is announced the next time, a short one silent.
  const times = () => page.evaluate(() => JSON.parse(localStorage.getItem('agi-r-lab-load-times') ?? '{}') as Record<string, number>);
  const [key] = Object.keys(await times()).filter(name => name.startsWith('page'));
  expect(key).toBeDefined();
  await page.evaluate(() => {
    const seen: string[] = [];
    (window as unknown as { shows: string[] }).shows = seen;
    const boot = document.querySelector<HTMLElement>('#boot')!;
    new MutationObserver(() => { if (!boot.hidden) seen.push(boot.querySelector('[data-load-time]')!.textContent!); })
      .observe(boot, { attributes: true, attributeFilter: ['hidden'] });
  });
  const shows = () => page.evaluate(() => (window as unknown as { shows: string[] }).shows.splice(0));
  const edit = page.locator('[data-edit-mode]');
  const ready = () => expect(page.locator('.stage canvas[data-robot-model]')).toHaveAttribute('data-robot-model', 'lowpoly');
  const keyed = (kind: string) => expect.poll(async () => Object.keys(await times()).find(name => name.startsWith(kind))).toBeDefined();
  await edit.click();
  await keyed('edit:');
  await ready();
  expect(await shows()).toEqual(['']);
  await edit.click();
  await ready();
  await expect(boot).toBeHidden();
  await shows();
  // As on a slow computer: 6 s last time.
  await page.evaluate(() => {
    const times = JSON.parse(localStorage.getItem('agi-r-lab-load-times')!) as Record<string, number>;
    localStorage.setItem('agi-r-lab-load-times', JSON.stringify(Object.fromEntries(Object.keys(times).map(name => [name, 6000]))));
  });
  await edit.click();
  await expect(edit).toHaveAttribute('aria-pressed', 'true');
  await expect(boot).toBeHidden();
  expect(await shows()).toEqual(['environ 6 s']);
});

test('la carte de chargement est réellement peinte et la page ne gèle pas après « prêt »', async ({ page }) => {
  // Frame callbacks with the loading screen visible: shown then hidden inside one frozen task, it
  // never reached the screen (docs/32 § 6, C1). The page then stays responsive (C2).
  await page.addInitScript(() => {
    const frames: [number, boolean][] = [];
    (window as unknown as { bootFrames: typeof frames }).bootFrames = frames;
    const loop = (time: number) => {
      const boot = document.getElementById('boot');
      frames.push([time, Boolean(boot && !boot.hidden)]);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  });
  await page.goto('./?page=sandbox&scene=vide');
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-robot-position', /,/);
  const boot = page.getByRole('region', { name: 'Chargement du Lab' });
  await expect(boot).toBeHidden();
  // The catalogue is not shown in play: no second WebGL context for its pictures (C4).
  await expect(page.locator('[data-catalog-item] img[src]')).toHaveCount(0);
  const start = await page.evaluate(() => performance.now());
  await chooseScene(page, 'complexe');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Complexe');
  await expect(boot).toBeHidden();
  const end = await page.evaluate(() => performance.now());
  // Two seconds of play after « ready ».
  await page.waitForTimeout(2000);
  const { shown, freeze, median } = await page.evaluate(({ start, end }) => {
    const frames = (window as unknown as { bootFrames: [number, boolean][] }).bootFrames;
    const load = frames.filter(([time]) => time >= start && time <= end);
    const after = frames.filter(([time]) => time > end);
    let freeze = 0;
    const gaps: number[] = [];
    for (let i = 1; i < after.length; i++) gaps.push(after[i]![0] - after[i - 1]![0]);
    for (const gap of gaps) freeze = Math.max(freeze, gap);
    gaps.sort((a, b) => a - b);
    const median = gaps[Math.floor(gaps.length / 2)] ?? 0;
    return { shown: load.filter(([, visible]) => visible).length, freeze, median };
  }, { start, end });
  expect(shown).toBeGreaterThanOrEqual(2);
  // Software rendering: one frame already takes 150–250 ms, and the imported models swapped in
  // after « ready » cost two or three of them (profiled 2026-12-18: rebuilt statics + first draw
  // of the new materials). The bound follows the machine's own frame time, capped below the
  // 1–2 s of the former warm-up.
  expect(freeze).toBeLessThan(Math.min(1400, Math.max(600, 5 * median)));
});

test('fenêtre de chargement du Lab : mouvement réduit, le cube ne tourne pas', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./studio/?page=sandbox&scene=vide', { waitUntil: 'commit' });
  await expect.poll(() => page.locator('.lab-cube > div').evaluate(cube => getComputedStyle(cube).animationName)).toBe('none');
});

test('affiche la récupération WebGL et reprend après restauration du contexte', async ({ page }) => {
  await page.goto('./?page=sandbox');
  const canvas = page.locator('canvas[data-robot-model]');
  // Nothing is checked here but the start: about 10 s without a graphics card, more on a slow runner.
  await expect(canvas).toHaveAttribute('data-robot-model', 'lowpoly', { timeout: 45_000 });
  const boot = page.getByRole('region', { name: 'Chargement du Lab' });
  await canvas.evaluate(element => {
    const extension = (element as HTMLCanvasElement).getContext('webgl2')?.getExtension('WEBGL_lose_context');
    if (!extension) throw new Error('Extension de test WebGL indisponible.');
    Reflect.set(window, 'agiRestoreContext', () => extension.restoreContext());
    extension.loseContext();
  });
  await expect(boot).toContainText('Contexte WebGL perdu');
  await page.evaluate(() => Reflect.get(window, 'agiRestoreContext')());
  await expect(boot).toBeHidden();
  await canvas.focus();
  await page.keyboard.down('d');
  await expect.poll(async () => Number(await canvas.getAttribute('data-robot-heading'))).toBeLessThan(-0.1);
  await page.keyboard.up('d');
});

test('joue avec le R-01 low poly dès la première image, ne télécharge que le modèle du robot bêta et garde les signaux optiques', async ({ page }) => {
  // RB-BETA: the beta R-01 (one GLB, after the first frame) is the only model a room without
  // imported models fetches.
  let requests = 0;
  let robot = 0;
  page.on('request', request => {
    if (/r01-beta\.glb(\?|$)/.test(request.url())) robot++;
    else if (/\.(glb|gltf)(\?|$)/.test(request.url())) requests++;
  });
  await openTestRoom(page, nearer(fixtureRoom('salles/optics'), 0.25), { start: 'sandbox' });
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-model', 'lowpoly');
  await canvas.focus();
  await turnSteps(page, 1);
  await expect(page.locator('[data-trace]')).toContainText('receiver · actif');
  expect(requests).toBe(0);
  expect(robot).toBeLessThanOrEqual(1);
});

test('endurance : 50 changements de salle sans croissance de mémoire, de canvas ni de textures', async ({ page }) => {
  // AGI_R_ENDURANCE sets a longer series (e.g. 150) to tell a slow leak from heap noise.
  const count = Number(process.env.AGI_R_ENDURANCE ?? 50);
  // Since the lamp's warm-up (LAMPE-1) the series takes about 11 minutes on a usual runner and has
  // gone past 15 on a slow one: what it checks is memory, not speed.
  test.setTimeout((process.env.CI ? 1_500_000 : 300_000) * Math.max(1, count / 50));
  // Two example maps: six lit rooms, cables, pipes and floor lines, then one light room.
  const rooms: [string, string][] = [['complexe', 'Complexe'], ['cubes', 'Atelier des cubes']];
  const heading = page.getByRole('heading', { level: 1 });
  const canvas = page.locator('canvas[data-robot-model]');
  const open = async ([key, title]: [string, string]) => {
    await chooseScene(page, key);
    await expect(heading).toHaveText(title);
    // The first visit of a room loads its code, kit and pictures: over 10 s before its view on a slow runner.
    await expect(canvas).toHaveCount(1, { timeout: 60_000 });
    await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  };
  const cdp = await page.context().newCDPSession(page);
  const measure = async () => {
    // The imported robot first: its arrival starts the warm-up again after a first « done ».
    await expect(canvas).toHaveAttribute('data-robot-skin', 'beta', { timeout: 60_000 });
    // The warm-up draws what the room may need later (the lamp's shadow map, LAMPE-1): same state both times.
    await expect(canvas).toHaveAttribute('data-shader-warmup', 'done', { timeout: 150_000 });
    await expect(canvas).toHaveAttribute('data-texture-bytes', /^\d+$/, { timeout: 20_000 });
    await cdp.send('HeapProfiler.collectGarbage');
    const { usedSize } = await cdp.send('Runtime.getHeapUsage');
    // Geometries and textures alive in the WebGL context, now kept for the whole visit (docs/32
    // § 6, C5), read once the room is settled: the series ends in the room it started from.
    await expect(canvas).toHaveAttribute('data-gpu-memory', /^\d+,\d+$/, { timeout: 20_000 });
    await page.waitForTimeout(1500);
    return { heap: usedSize, textures: Number(await canvas.getAttribute('data-texture-bytes')), canvases: await page.locator('canvas').count(), gpu: await canvas.getAttribute('data-gpu-memory') };
  };
  await page.goto('./?page=studio&scene=complexe');
  await expect(heading).toHaveText('Complexe');
  // Warm-up: every room once (code chunks, kit, pictures and the robot GLB are cached after it).
  for (const room of rooms) await open(room);
  const before = await measure();
  for (let transition = 0; transition < count; transition++) await open(rooms[transition % rooms.length]!);
  const after = await measure();
  console.log('endurance', JSON.stringify({ before, after }));
  test.info().annotations.push({ type: 'endurance', description: JSON.stringify({ before, after }) });
  expect(after.canvases).toBe(before.canvases);
  expect(after.textures).toBe(before.textures);
  expect(after.gpu).toBe(before.gpu);
  // Growth after garbage collection stays under 16 Mio (heap noise, caches of a few kilobytes).
  expect(after.heap - before.heap).toBeLessThan(16 * 1024 * 1024);
});

test('scénarios B03 et B05 en essai court : passe mesurée, critères, export JSON et CSV', async ({ page }) => {
  test.setTimeout(process.env.CI ? 240_000 : 120_000);
  await page.goto('./#/benchmark');
  await expect(page.locator('[data-metrics]').first()).toContainText(/"fps"/, { timeout: 30_000 });
  const runner = page.locator('[data-bench-runner]');
  await runner.getByLabel('Protocole').selectOption('short');
  const { readFileSync } = await import('node:fs');
  for (const id of ['B03', 'B05']) {
    await runner.getByLabel('Scénario').selectOption(id);
    await runner.getByRole('button', { name: 'Lancer le scénario' }).click();
    // A slow runner prepares the map's shaders for up to 25 s before the measurement starts.
    await expect(runner.locator('[data-bench-status]')).toContainText(`${id} terminé : 1 passe(s)`, { timeout: 100_000 });
    await expect(runner.locator('[data-bench-results] tbody tr')).toHaveCount(1);
    const pending = page.waitForEvent('download');
    await runner.getByRole('button', { name: 'Exporter le scénario JSON' }).click();
    const download = await pending;
    expect(download.suggestedFilename()).toBe(`agi-r-${id.toLowerCase()}-short.json`);
    const report = JSON.parse(readFileSync((await download.path())!, 'utf8'));
    expect(report).toMatchObject({ format: 'agi-r-benchmark', scenario: id, protocol: 'short', qualification: 'NON QUALIFIÉ' });
    // git abbreviates to 7 characters or more as the history grows.
  expect(report.commit).toMatch(/^[0-9a-f]{7,12}$|^inconnu$/);
    const [run] = report.runs;
    expect(run.frames).toBeGreaterThan(5);
    expect(run.fps).toBeGreaterThan(0);
    expect(typeof run.normalGateMet).toBe('boolean');
    if (id === 'B05') {
      // One room change in 10 s of measurement (every 6 s), its load time recorded.
      expect(run.transitions).toBeGreaterThanOrEqual(1);
      expect(run.loadMsMax).toBeGreaterThan(0);
    } else expect(run.lostTicks).toBeGreaterThanOrEqual(0);
    const csvPending = page.waitForEvent('download');
    await runner.getByRole('button', { name: 'Exporter le scénario CSV' }).click();
    const csv = readFileSync((await (await csvPending).path())!, 'utf8');
    expect(csv.split('\n')[0]).toContain('intervalP95');
    expect(csv.trim().split('\n')).toHaveLength(2);
  }
});
