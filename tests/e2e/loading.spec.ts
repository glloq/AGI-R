// Chargement, WebGL et benchmark.
import { chooseScene, fixtureRoom, openTestRoom, robotPosition, turnSteps } from './helpers';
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
  let resumeImport!: () => void;
  const runtime = new Promise<void>(resolve => { resumeImport = resolve; });
  await page.route(/\/assets\/lab-[^/]+\.js$/, async route => {
    await runtime;
    await route.continue();
  });
  try {
    const requestedRuntime = page.waitForRequest(/\/assets\/lab-[^/]+\.js$/);
    // The classic screen and its « Chargement » choice (`?boot=classique`; the Neural Boot has none).
    await page.goto('./?page=sandbox&scene=complexe&boot=classique', { waitUntil: 'commit' });
    await requestedRuntime;
    const boot = page.getByRole('region', { name: 'Démarrage du R-01' });
    await expect(boot).toContainText('Chargement du moteur');
    await expect(page.locator('canvas[data-robot-model]')).toHaveCount(0);
    await boot.getByRole('combobox', { name: 'Chargement', exact: true }).selectOption('eco');
    resumeImport();
    const canvas = page.locator('canvas[data-robot-model]');
    await expect(canvas).toHaveAttribute('data-loading-mode', 'eco');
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

test('démarrage V5 : plein écran animé au premier chargement, carte compacte ensuite', async ({ page }) => {
  // Every time #boot becomes visible: compact or not, its width against the window, transmission shown.
  await page.addInitScript(() => {
    const shows: { compact: boolean; wide: boolean; transmission: boolean }[] = [];
    (window as unknown as { bootShows: typeof shows }).bootShows = shows;
    document.addEventListener('DOMContentLoaded', () => {
      const boot = document.getElementById('boot')!;
      const record = () => {
        if (boot.hidden) return;
        shows.push({
          compact: boot.classList.contains('boot--compact'),
          wide: boot.getBoundingClientRect().width >= window.innerWidth - 1,
          transmission: !boot.querySelector<HTMLElement>('.boot-transmission')!.hidden,
        });
      };
      record();
      new MutationObserver(record).observe(boot, { attributes: true, attributeFilter: ['hidden'] });
    });
  });
  let resumeImport!: () => void;
  const runtime = new Promise<void>(resolve => { resumeImport = resolve; });
  await page.route(/\/assets\/lab-[^/]+\.js$/, async route => {
    await runtime;
    await route.continue();
  });
  try {
    // The classic screen (kept behind `?boot=classique`; the Lab opens on its Neural Boot by default).
    await page.goto('./?page=sandbox&scene=noir&boot=classique', { waitUntil: 'commit' });
    const boot = page.getByRole('region', { name: 'Démarrage du R-01' });
    const screen = page.locator('#boot-logo-screen');
    await expect(boot).toContainText('Chargement du moteur');
    await expect(screen).toHaveClass(/\brun\b/);
    await expect(page.locator('#boot')).not.toHaveClass(/boot--compact/);
    // A fictional transmission is shown at once, apart from the real status.
    const transmission = page.locator('[data-boot-transmission]');
    await expect(transmission).not.toBeEmpty();
    await expect(page.locator('[data-boot-message]')).toHaveText('Chargement du moteur…');
    resumeImport();
    await expect(page.locator('canvas[data-robot-model]')).toBeVisible();
    await expect(boot).toBeHidden();
    await expect(screen).toHaveClass(/\bdone\b/);
    await expect(screen).not.toHaveClass(/\brun\b/);
    await expect(page.locator('#boot')).toHaveClass(/boot--compact/);
    // Later load (another scene): compact card over the view, no transmission before 1.5 s.
    await chooseScene(page, 'complexe');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Complexe');
    await expect(boot).toBeHidden();
    const shows = await page.evaluate(() => (window as unknown as { bootShows: { compact: boolean; wide: boolean; transmission: boolean }[] }).bootShows);
    expect(shows[0]).toMatchObject({ compact: false, wide: true });
    const later = shows.slice(1);
    expect(later.length).toBeGreaterThan(0);
    for (const show of later) expect(show).toEqual({ compact: true, wide: false, transmission: false });
  } finally {
    resumeImport();
  }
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
  await page.goto('./?page=sandbox&scene=noir');
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-robot-position', /,/);
  const boot = page.getByRole('region', { name: 'Démarrage du R-01' });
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

test('démarrage V5 : mouvement réduit, logo directement stabilisé', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  // The classic screen, kept behind `?boot=classique`.
  await page.goto('./?page=sandbox&scene=noir&boot=classique');
  await openTestRoom(page, fixtureRoom('salles/switch'), { start: 'sandbox' });
  const screen = page.locator('#boot-logo-screen');
  await expect(screen).toHaveClass(/\bdone\b/);
  await expect(screen).not.toHaveClass(/\brun\b/);
});

test('affiche la récupération WebGL et reprend après restauration du contexte', async ({ page }) => {
  await page.goto('./?page=sandbox');
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-model', 'lowpoly');
  const boot = page.getByRole('region', { name: 'Démarrage du R-01' });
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
  await openTestRoom(page, fixtureRoom('salles/optics'), { start: 'sandbox' });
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
  test.setTimeout((process.env.CI ? 600_000 : 300_000) * Math.max(1, count / 50));
  // The two example maps: six lit rooms, cables, pipes and floor lines, then the dark basement.
  const rooms: [string, string][] = [['complexe', 'Complexe'], ['noir', 'Noir']];
  const heading = page.getByRole('heading', { level: 1 });
  const canvas = page.locator('canvas[data-robot-model]');
  const open = async ([key, title]: [string, string]) => {
    await chooseScene(page, key);
    await expect(heading).toHaveText(title);
    await expect(canvas).toHaveCount(1);
    await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  };
  const cdp = await page.context().newCDPSession(page);
  const measure = async () => {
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
    await expect(runner.locator('[data-bench-status]')).toContainText(`${id} terminé : 1 passe(s)`, { timeout: 60_000 });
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
