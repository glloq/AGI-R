// Neural Boot V77 (lot NB, docs/neural-boot-v77-integration.md): the engine of the game's boot screen
// is generated from the validated reference page, never edited by hand, and keeps its contract.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { expect, test, vi } from 'vitest';
// @ts-expect-error a plain ES module of the tools, without types
import { extract, SOURCE, TARGET } from '../tools/neural-boot-extract.mjs';

/** Git blob id of a file (`git hash-object`): the reference recorded in the integration plan. */
const blob = (path: string) => {
  const bytes = readFileSync(path);
  return createHash('sha1').update(`blob ${bytes.byteLength}\0`).update(bytes).digest('hex');
};

test('les références V77 sont intactes (empreintes du plan d’intégration)', () => {
  expect(blob('public/demos/AGI-R_NeuralBoot_V77_runtime.html')).toBe('b86dcfec75b3483eb6037101755a460cb80920f2');
  expect(blob('public/demos/AGI-R_NeuralBoot_V77_optim.html')).toBe('db01d2ea5cf71b9656d6693033095d017bebd059');
});

test('le moteur du Neural Boot est exactement celui extrait de la référence V77', () => {
  const generated = (extract as (html: string) => string)(readFileSync(SOURCE as string, 'utf8'));
  expect(readFileSync(TARGET as string, 'utf8')).toBe(generated);
});

test('le moteur extrait ne touche ni au document ni aux globales de la page', () => {
  const engine = readFileSync(TARGET as string, 'utf8');
  expect(engine).not.toMatch(/window\.NeuralBoot|document\.(body|getElementById|querySelector)/);
  expect(engine).not.toMatch(/agi-neural-transfer/);
  // Styles of the shadow root only: no rule for html, body or the page's elements outside it.
  const css = /NEURAL_BOOT_CSS = `([\s\S]*?)`;/.exec(engine)![1]!;
  expect(css).not.toMatch(/(^|[},])\s*(html|body)\b/);
  // The contract of the prototype (§ 5) plus the pause of inputs.
  for (const name of ['setLoadStatus', 'setLevelTitle', 'setFPS', 'setQuality', 'unlockAudio', 'runLoadSteps', 'authorizeStart', 'getMetrics', 'reset', 'dispose', 'setInputPaused', 'setLoreText']) {
    expect(engine).toContain(name);
  }
  // FPS 12/10/8 under load and its three resolutions are the reference's own.
  expect(engine).toContain('[8,9,10,11,12]');
});

test('les réglages du Neural Boot du premier niveau passent dans le manifeste du paquet de jeu', async () => {
  const { campaignManifest, campaignRooms } = await import('../src/content/campaign');
  const { gamePackageOf } = await import('../src/content/game-export');
  const { readGamePackage } = await import('../src/content/game-package');
  const manifest = campaignManifest as { entry: string };
  const rooms = (campaignRooms as { id: string; settings?: Record<string, unknown> }[]).map(room => room.id !== manifest.entry ? room
    : { ...room, settings: { ...room.settings, loading: { mode: 'mix', transmissions: [], boot: { light: 'Bleu', orb: '#ff8800', effect: 'fireflies', rays: true } } } });
  const built = gamePackageOf(rooms, campaignManifest);
  expect(readGamePackage(JSON.parse(JSON.stringify(built.manifest))).boot).toEqual({ light: 'Bleu', orb: '#ff8800', effect: 'fireflies', rays: true });
  // Without settings, nothing is added: the published package keeps its bytes.
  expect(gamePackageOf(campaignRooms, campaignManifest).manifest).not.toHaveProperty('boot');
  // A colour that is neither a theme nor #rrggbb is refused at the boundary.
  const { roomSchema } = await import('../src/content/room-migrations');
  const entry = rooms.find(room => room.id === manifest.entry)!;
  expect(roomSchema.safeParse({ ...entry, settings: { ...entry.settings, loading: { mode: 'mix', transmissions: [], boot: { light: 'rgb(1,2,3)' } } } }).success).toBe(false);
});

test('réglages d’un niveau vers le moteur : titre dédié (q. 394), sinon celui de la salle ; message du panneau', async () => {
  const { bootConfig } = await import('../src/loading/neural-boot/index');
  expect(bootConfig({ light: 'Bleu', orb: '#ff8800', effect: 'fireflies', rays: true, title: 'Puits 01', text: 'Bonjour R-01' }, 'Salle'))
    .toEqual({ lightColor: 'Bleu', orbColor: '#ff8800', orbFx: 'fireflies', cubeRays: true, levelTitle: 'Puits 01', text: 'Bonjour R-01' });
  expect(bootConfig(undefined, 'Atelier de référence')).toEqual({ levelTitle: 'Atelier de référence' });
  expect(bootConfig({ title: '  ' }, undefined)).toEqual({});
  // Title and message are bounded at the boundary (60 and 160 signs).
  const { neuralBootSettingsSchema } = await import('../src/content/neural-boot-settings');
  expect(neuralBootSettingsSchema.safeParse({ title: 'x'.repeat(61) }).success).toBe(false);
  expect(neuralBootSettingsSchema.safeParse({ text: 'x'.repeat(161) }).success).toBe(false);
  expect(neuralBootSettingsSchema.safeParse({ title: 'Puits 01', text: 'Bonjour' }).success).toBe(true);
});

test('transmissions internes du panneau Zindustries (q. 392) : premier message 6 s, puis ceux du niveau, puis ceux du jeu', async () => {
  vi.useFakeTimers();
  try {
    vi.stubGlobal('document', { hidden: false });
    const { rotateLore } = await import('../src/loading/neural-boot-lore');
    const shown: string[] = [];
    let alive = true;
    const lore = rotateLore(text => shown.push(text), () => alive);
    lore.level({ mode: 'mix', texts: ['Un', 'Deux'] });
    vi.advanceTimersByTime(5999);
    expect(shown).toEqual([]);
    vi.advanceTimersByTime(1);
    vi.advanceTimersByTime(6000);
    expect(shown).toEqual(['Un', 'Deux']);
    vi.advanceTimersByTime(6000);
    expect(shown).toHaveLength(3);
    expect(['Un', 'Deux']).not.toContain(shown[2]);
    // The boot is gone: the rotation ends by itself.
    alive = false;
    vi.advanceTimersByTime(60_000);
    expect(shown).toHaveLength(3);
  } finally {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  }
});

test('respiration du Neural Boot : rien sans boot qui la demande, 450 ms sinon (greg, 2026-12-13)', async () => {
  vi.useFakeTimers();
  try {
    const dataset: Record<string, string> = {};
    vi.stubGlobal('document', { hidden: false, documentElement: { dataset } });
    const { breathe, BOOT_BREATH_MS, bootPacing } = await import('../src/loading/browser');
    expect(bootPacing()).toBe(false);
    let done = false;
    await breathe().then(() => { done = true; });
    expect(done).toBe(true);
    dataset.neuralPace = '';
    done = false;
    const pending = breathe().then(() => { done = true; });
    await vi.advanceTimersByTimeAsync(BOOT_BREATH_MS - 1);
    expect(done).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    await pending;
    expect(done).toBe(true);
  } finally {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  }
});

// V8 validated mix; independent of visual frame rate and chunk boundaries.
test('allumage V8 : signal déterministe, 1,6 s de charge, sans écrêtage', async () => {
  const { renderIgnition, fillIgnition, sampleRate, flashTime, duration, ignitionOffset, ignitionPulse } =
    await import('../src/loading/neural-boot/ignition-audio.js');
  const pcm = renderIgnition();
  expect(sampleRate).toBe(16000);
  expect(flashTime).toBe(1.6);
  expect(duration).toBeCloseTo(2.17);
  expect(pcm.length).toBe(34720);
  expect(pcm[25000]).toBeCloseTo(-0.11483687907457352, 6);
  expect(Math.max(...pcm.map(Math.abs))).toBeCloseTo(0.8279199004173279, 6);
  expect(pcm.every(Number.isFinite)).toBe(true);
  const chunked = new Float32Array(pcm.length);
  const iterator = fillIgnition(chunked);
  while (!iterator.next().done) { /* step the same generator as runtime */ }
  expect(chunked).toEqual(pcm);
  expect(ignitionOffset(.5)).toBe(.5);
  expect(ignitionOffset(-1)).toBe(0);
  expect(ignitionOffset(1.6)).toBeUndefined();
  expect(ignitionOffset(4)).toBeUndefined();
  let phase = 0;
  for (let i=0; i<=25600; i++) {
    const t=i/sampleRate;
    phase+=2*Math.PI*(3+24*(t/flashTime)**2)*.5/sampleRate;
    if (i%1600===0) expect(ignitionPulse(t+1e-9)).toBeCloseTo(.2+.8*Math.sin(phase)**6, 8);
  }
});
