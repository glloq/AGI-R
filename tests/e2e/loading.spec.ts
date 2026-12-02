// Chargement, WebGL et benchmark.
import { chooseScene, settings, selectStation, turnSteps } from './helpers';
import { expect, test } from '@playwright/test';

test('valide la scène Studio et fournit des mesures exportables', async ({ page }, testInfo) => {
  await page.goto('./?page=atelier');
  await page.getByText('Fichiers, JSON et catalogue', { exact: true }).click();
  const data = page.getByLabel('Salle JSON v4');
  await data.fill('{"schemaVersion":99}');
  await page.getByRole('button', { name: 'Jouer ici' }).click();
  await expect(page.locator('[data-result]')).toContainText('schemaVersion');
  await expect(page.locator('canvas[data-robot-model]')).toHaveCount(0);
  await page.goto('./#/benchmark');
  await expect(page.locator('[data-metrics]')).toContainText(/"fps": \d/);
  await expect(page.locator('[data-metrics]')).toContainText(/"firstPlayableMs": \d/);
  await expect(page.locator('[data-metrics]')).toContainText('"peakReservedBytes"');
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

test('charge le R-01 de 38 cm dans le Player et réutilise le GLB dans le Lab', async ({ page }) => {
  // The detailed GLB is opt-in since the low-poly R-01 became the default.
  await page.addInitScript(() => localStorage.setItem('agi-r-robot-detail-v1', 'detailed'));
  let requests = 0;
  page.on('request', request => {
    if (request.url().endsWith('/r01-v4-1.glb')) requests++;
  });
  await page.goto('./#/play');
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-model', 'r01-v4-1');
  await expect(canvas).toHaveAttribute('data-robot-size', /^[\d.]+,0\.380,[\d.]+$/);
  await page.goto('./#/lab');
  await expect(canvas).toHaveAttribute('data-robot-model', 'r01-v4-1');
  await expect(canvas).toHaveCount(1);
  expect(requests).toBe(1);
});

test('conserve la scène jouable si le GLB du robot est indisponible', async ({ page }) => {
  // The detailed GLB is opt-in since the low-poly R-01 became the default.
  await page.addInitScript(() => localStorage.setItem('agi-r-robot-detail-v1', 'detailed'));
  await page.route('**/r01-v4-1.glb', route => route.abort());
  await page.goto('./#/lab');
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-robot-model', 'fallback');
  await expect(page.locator('[data-hud]')).toContainText('FPS');
});

test('affiche le démarrage avant le moteur et joue en économique pendant le transfert du GLB', async ({ page }) => {
  // The detailed GLB is opt-in since the low-poly R-01 became the default.
  await page.addInitScript(() => localStorage.setItem('agi-r-robot-detail-v1', 'detailed'));
  let resumeImport!: () => void;
  let resumeModel!: () => void;
  const runtime = new Promise<void>(resolve => { resumeImport = resolve; });
  const model = new Promise<void>(resolve => { resumeModel = resolve; });
  await page.route(/\/assets\/lab-[^/]+\.js$/, async route => {
    await runtime;
    await route.continue();
  });
  await page.route('**/r01-v4-1.glb', async route => {
    await model;
    await route.continue();
  });
  try {
    const requestedRuntime = page.waitForRequest(/\/assets\/lab-[^/]+\.js$/);
    await page.goto('./?page=sandbox&scene=optics', { waitUntil: 'commit' });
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
    await expect(canvas).toHaveAttribute('data-robot-model', 'loading');
    await canvas.focus();
    await turnSteps(page, 1);
    await expect(page.locator('[data-trace]')).toContainText('receiver · actif');
    resumeModel();
    await expect(canvas).toHaveAttribute('data-robot-model', 'r01-v4-1');
  } finally {
    resumeImport();
    resumeModel();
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
    await page.goto('./?page=sandbox&scene=switch', { waitUntil: 'commit' });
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
    await chooseScene(page, 'optique');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Rayons, miroirs et filtres');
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
  await page.goto('./?page=sandbox&scene=switch');
  const boot = page.getByRole('region', { name: 'Démarrage du R-01' });
  await expect(boot).toBeHidden();
  // The catalogue is not shown in play: no second WebGL context for its pictures (C4).
  await expect(page.locator('[data-catalog-item] img[src]')).toHaveCount(0);
  const start = await page.evaluate(() => performance.now());
  await chooseScene(page, 'optique');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Rayons, miroirs et filtres');
  await expect(boot).toBeHidden();
  const end = await page.evaluate(() => performance.now());
  // Two seconds of play after « ready ».
  await page.waitForTimeout(2000);
  const { shown, freeze } = await page.evaluate(({ start, end }) => {
    const frames = (window as unknown as { bootFrames: [number, boolean][] }).bootFrames;
    const load = frames.filter(([time]) => time >= start && time <= end);
    const after = frames.filter(([time]) => time > end);
    let freeze = 0;
    for (let i = 1; i < after.length; i++) freeze = Math.max(freeze, after[i]![0] - after[i - 1]![0]);
    return { shown: load.filter(([, visible]) => visible).length, freeze };
  }, { start, end });
  expect(shown).toBeGreaterThanOrEqual(2);
  // Software rendering on CI: a generous bound, far below the 1–2 s of the former warm-up.
  expect(freeze).toBeLessThan(600);
});

test('démarrage V5 : mouvement réduit, logo directement stabilisé', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./?page=sandbox&scene=switch');
  const screen = page.locator('#boot-logo-screen');
  await expect(screen).toHaveClass(/\bdone\b/);
  await expect(screen).not.toHaveClass(/\brun\b/);
});

test('affiche la récupération WebGL et reprend après restauration du contexte', async ({ page }) => {
  // The detailed GLB is opt-in since the low-poly R-01 became the default.
  await page.addInitScript(() => localStorage.setItem('agi-r-robot-detail-v1', 'detailed'));
  await page.goto('./?page=sandbox');
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-model', 'r01-v4-1');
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

test('joue avec le modèle léger sans télécharger le GLB et garde les signaux optiques', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('agi-r-robot-detail-v1', 'light'));
  let requests = 0;
  page.on('request', request => {
    if (request.url().endsWith('/r01-v4-1.glb')) requests++;
  });
  await page.goto('./?page=sandbox&scene=optics');
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-model', 'fallback');
  await canvas.focus();
  await turnSteps(page, 1);
  await expect(page.locator('[data-trace]')).toContainText('receiver · actif');
  expect(requests).toBe(0);
});

test('annule le téléchargement du robot quand la scène suivante utilise le modèle léger', async ({ page }) => {
  // The detailed GLB is opt-in since the low-poly R-01 became the default.
  await page.addInitScript(() => localStorage.setItem('agi-r-robot-detail-v1', 'detailed'));
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  const asset = '**/r01-v4-1.glb';
  await page.route(asset, async route => {
    await gate;
    await route.abort().catch(() => undefined);
  });
  const requested = page.waitForRequest(request => request.url().endsWith('/r01-v4-1.glb'));
  try {
    await page.goto('./?page=sandbox');
    await requested;
    await settings(page, dialog => dialog.getByLabel('Modèle du robot à la prochaine scène').selectOption('light'));
    await selectStation(page, 'optics');
    const canvas = page.locator('canvas[data-robot-model]');
    await expect(canvas).toHaveCount(1);
    await expect(canvas).toHaveAttribute('data-robot-model', 'fallback');
    await page.getByRole('button', { name: 'Réglages', exact: true }).click();
    await expect(page.locator('[data-load-details]')).toContainText('0 en cours');
    await page.getByRole('dialog', { name: 'Réglages' }).getByRole('button', { name: 'Fermer' }).click();
    await canvas.focus();
    await turnSteps(page, 1);
    await expect(page.locator('[data-trace]')).toContainText('receiver · actif');
  } finally {
    release();
  }
});

test('endurance : 50 changements de salle sans croissance de mémoire, de canvas ni de textures', async ({ page }) => {
  // AGI_R_ENDURANCE sets a longer series (e.g. 150) to tell a slow leak from heap noise.
  const count = Number(process.env.AGI_R_ENDURANCE ?? 50);
  test.setTimeout((process.env.CI ? 600_000 : 300_000) * Math.max(1, count / 50));
  const rooms: [string, string][] = [
    ['lumieres', 'Lumières et marquages'], ['photo', 'Photo et secrets visuels'], ['hauteurs', 'Hauteurs et passerelles'],
    ['plateformes', 'Plateformes, ascenseurs et mezzanine'], ['portes', 'Portes et commandes'],
  ];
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
  await page.goto('./?page=studio&scene=portes');
  await expect(heading).toHaveText('Portes et commandes');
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
    expect(report.commit).toMatch(/^[0-9a-f]{7}$|^inconnu$/);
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
