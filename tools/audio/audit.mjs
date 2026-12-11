import { chromium } from '@playwright/test';

const browser = await chromium.launch({ executablePath: process.env.AGI_R_CHROMIUM });
try {
  const page = await browser.newPage();
  await page.goto(process.argv[2] ?? 'http://127.0.0.1:5173/');
  const report = await page.evaluate(async () => {
    const { SoundPlayer } = await import('/src/audio/sound-player.ts');
    const { Speakers } = await import('/src/runtime/announcements.ts');
    const { spatialSoundGain } = await import('/src/audio/occlusion.ts');
    const counts = { buffers: 0, bytes: 0, sources: 0, peakVoices: 0 };
    const createBuffer = AudioContext.prototype.createBuffer;
    AudioContext.prototype.createBuffer = function (channels, frames, rate) {
      counts.buffers++;
      counts.bytes += channels * frames * 4;
      return createBuffer.call(this, channels, frames, rate);
    };
    const createSource = AudioContext.prototype.createBufferSource;
    const disconnect = AudioBufferSourceNode.prototype.disconnect;
    let active = 0;
    AudioContext.prototype.createBufferSource = function () {
      counts.sources++;
      counts.peakVoices = Math.max(counts.peakVoices, ++active);
      return createSource.call(this);
    };
    AudioBufferSourceNode.prototype.disconnect = function (...args) {
      active--;
      return disconnect.apply(this, args);
    };
    function noise(durationAt) {
      Object.assign(counts, { buffers: 0, bytes: 0, sources: 0, peakVoices: 0 });
      const player = new SoundPlayer(() => true);
      const start = performance.now();
      for (let i = 0; i < 180; i++) {
        player.play('thud', i * 120, 1, {
          pitch: 1, gain: 1, layers: [{ seconds: durationAt(i), cutoff: 220, gain: 0.2 }],
        });
      }
      const elapsedMs = performance.now() - start;
      player.dispose();
      return { ...counts, elapsedMs };
    }
    const entities = Array.from({ length: 16 }, (_, i) => ({
      id: `speaker-${i}`, label: `Speaker ${i}`, mechanism: { type: 'speaker', seconds: 4, tones: '', message: 'Test' },
    }));
    const speakers = new Speakers(entities);
    const quiet = () => false;
    let outputs = speakers.advance(0.05, quiet);
    let announcements = speakers.current;
    let outputChanges = 0;
    let hudChanges = 0;
    const idleStart = performance.now();
    for (let i = 0; i < 10_000; i++) {
      const next = speakers.advance(0.05, quiet);
      const hud = speakers.current;
      if (next !== outputs) outputChanges++;
      if (hud !== announcements) hudChanges++;
      outputs = next;
      announcements = hud;
    }
    const idle = { ticks: 10_000, speakerCount: entities.length, outputChanges, hudChanges, elapsedMs: performance.now() - idleStart };
    const wall = { id: 'wall', structure: 'wall', position: [1, 1, 0], size: [0.2, 2, 4], solid: true };
    const door = { ...wall, id: 'door', mechanism: { type: 'door' } };
    const source = { id: 'source', position: [0, 1, 0], soundReach: 4 };
    return {
      sample: noise(i => i % 2 ? 0.18 : 0.07),
      variable: noise(i => 0.05 + (i % 40) * 0.025),
      idle,
      propagation: {
        wall: spatialSoundGain(source, [2, 1, 0], [wall], quiet),
        doorOpen: spatialSoundGain(source, [2, 1, 0], [door], () => true),
        beyondReach: spatialSoundGain(source, [5, 1, 0], [], quiet),
      },
    };
  });
  console.log(JSON.stringify({ chromium: browser.version(), ...report }, null, 2));
} finally {
  await browser.close();
}
