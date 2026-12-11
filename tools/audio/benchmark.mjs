import { chromium } from '@playwright/test';

const url = process.argv[2] ?? 'http://127.0.0.1:5173/';
const browser = await chromium.launch({ executablePath: process.env.AGI_R_CHROMIUM });
try {
  const page = await browser.newPage();
  await page.goto(url);
  const result = await page.evaluate(async () => {
    const { SoundPlayer } = await import('/src/audio/sound-player.ts');
    const counts = { buffers: 0, pcmBytes: 0, oscillators: 0, bufferSources: 0 };
    const createBuffer = AudioContext.prototype.createBuffer;
    AudioContext.prototype.createBuffer = function (channels, frames, rate) {
      counts.buffers++;
      counts.pcmBytes += channels * frames * 4;
      return createBuffer.call(this, channels, frames, rate);
    };
    for (const [method, key] of [['createOscillator', 'oscillators'], ['createBufferSource', 'bufferSources']]) {
      const create = AudioContext.prototype[method];
      AudioContext.prototype[method] = function () {
        counts[key]++;
        return create.call(this);
      };
    }
    const player = new SoundPlayer(() => true);
    const start = performance.now();
    for (let index = 0; index < 120; index++) {
      player.play('thud', index * 120);
      player.play('shutter', index * 120);
      player.play('door-open', index * 120);
    }
    const schedulingMs = performance.now() - start;
    player.dispose();
    return { ...counts, cues: player.played, schedulingMs };
  });
  console.log(JSON.stringify({ chromium: browser.version(), ...result }, null, 2));
} finally {
  await browser.close();
}
