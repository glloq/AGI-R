// Run on a generated directory. Uses the project's existing Playwright installation.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from '@playwright/test';
import { speech } from '../../src/apps/sound-editor/catalogue/speech.ts';
import { zzfxSamples, ZZFX_RATE as rate } from '../../src/audio/zzfx.ts';

const path = name => resolve(process.argv[2], name);
const key = JSON.parse(readFileSync(path('voyelles-cle.json'), 'utf8'));
const html = readFileSync(path('AGI-R-ecoute.html'), 'utf8');
const trials = JSON.parse(html.match(/const trials = (\[.*\]);/)[1]);
assert.equal(trials.length, 18);
assert.equal(key.length, 18);
const seen = new Set();
let attack;
for (const [i, trial] of trials.entries()) {
  const { target, method, data } = trial;
  const row = key[i];
  assert.equal(row.target, target);
  assert.equal(row.method, method);
  assert.equal(row.file, 'essai-' + String(i + 1).padStart(2, '0') + '.wav');
  assert.match(target, /^p?[iyu]$/);
  assert(['Lab','Filtre','Courbure'].includes(method));
  seen.add(method + target);
  const buf = readFileSync(path(row.file));
  assert.deepEqual(buf, Buffer.from(data, 'base64'));
  assert.equal(buf.readUInt32LE(24), rate);
  assert.equal(buf.readUInt32LE(40), buf.length - 44);
  const pcm = Array.from({ length: (buf.length - 44) / 2 }, (_, n) => buf.readInt16LE(44 + 2*n) / 32767);
  const pair = target.startsWith('p');
  const offset = pair ? Math.round(rate * .023) : 0;
  if (pair) {
    attack ??= pcm.slice(0, offset);
    assert.deepEqual(pcm.slice(0, offset), attack);
  }
  const source = speech.find(entry => entry.label.startsWith('/' + target.at(-1) + '/'));
  const params = [...source.zzfx];
  if (method === 'Filtre') params[20] = row.filter;
  if (method === 'Courbure') params[7] = row.curve;
  const expected = zzfxSamples(params, source.seed);
  const rms = values => Math.sqrt(values.reduce((sum, value) => sum + value*value, 0) / values.length);
  const gain = .12 / rms(expected);
  assert.equal(pcm.length, expected.length + offset);
  assert(expected.every((sample, n) => Math.abs(sample * gain - pcm[n + offset]) < .00002));
  assert(Math.abs(rms(pcm.slice(offset)) - .12) < .00001);
  assert(Math.abs(rms(pcm) - Number(row.rms)) < .00001);
  assert(Math.max(...pcm.map(Math.abs)) < 1);
  for (let n = 0; n + 220 <= pcm.length; n += 220) assert(rms(pcm.slice(n, n + 220)) > .001);
}
assert.equal(seen.size, 18);
const attacks = JSON.parse(html.match(/const attacks = (\[.*\]);/)[1]);
assert.equal(attacks.length, 9);
const expectedData = new Map();
const spellings = { i:'i', y:'u', u:'ou', pi:'pi', py:'pu', pu:'pou', sa:'sa', ʃa:'cha', pa:'pa', ta:'ta', ka:'ka' };
for (const clip of [...trials, ...attacks]) expectedData.set(spellings[clip.target] + ' · ' + clip.method, clip.data);
assert.equal(expectedData.size, 27);
function checkSegment(buf, start, ipa, level, filter) {
  const source = speech.find(entry => entry.label.startsWith('/' + ipa + '/'));
  const params = [...source.zzfx];
  if (filter !== undefined) params[20] = filter;
  const expected = zzfxSamples(params, source.seed);
  const gain = level / Math.sqrt(expected.reduce((sum, v) => sum + v*v, 0) / expected.length);
  assert(expected.every((value, i) => Math.abs(value*gain - buf.readInt16LE(44 + 2*(start+i))/32767) < .00002));
  return expected.length;
}
for (const { target, method, filter, data } of attacks) {
  const buf = Buffer.from(data, 'base64');
  const length = checkSegment(buf, 0, target[0], .09, method === 'Lab' ? undefined : filter);
  const start = Math.round(Math.ceil(length*1000/rate)*rate/1000);
  const tail = checkSegment(buf, start, 'a', .12);
  assert.equal(buf.length, 44 + 2*(start + tail));
}
const browser = await chromium.launch({ executablePath: process.env.AGI_R_CHROMIUM || undefined });
try {
  const page = await browser.newPage({ viewport: { width: 430, height: 820 }, offline: true });
  page.setDefaultTimeout(5000);
  await page.goto(pathToFileURL(path('AGI-R-ecoute.html')).href);
  assert(await page.locator('#result').isHidden());
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await page.evaluate(() => {
    window.played = [];
    sound.onended = () => window.played.push(sound.src.split(',')[1]);
  });
  for (const [i, trial] of trials.entries()) {
    await page.locator('#play').click();
    await page.waitForFunction(n => window.played.length === n, i + 1);
    assert.equal(await page.evaluate(() => window.played.at(-1)), trial.data);
    await page.locator('#choices button').nth(i % 4).click();
    assert.equal(await page.locator('tbody tr').count(), 0);
  }
  await page.locator('#reveal').click();
  const rows = await page.locator('tbody tr').evaluateAll(nodes => nodes.map(row => [...row.cells].map(c => c.textContent)));
  assert.deepEqual(rows, key.map(({ target, method }, i) =>
    ['▶ ' + (i + 1), ['i','u','ou','Indécis'][i % 4], '/' + target + '/', method]));
  await page.locator('tbody button').first().click();
  await page.waitForFunction(() => window.played.length === 19);
  assert.equal(await page.evaluate(() => window.played.at(-1)), trials[0].data);
  await page.setViewportSize({ width: 360, height: 780 });
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  const buttons = page.locator('#compare button');
  assert.equal(await buttons.count(), 27);
  for (const [i, button] of (await buttons.all()).entries()) {
    const label = await button.getAttribute('aria-label');
    await button.click();
    await page.waitForFunction(n => window.played.length === n, i + 20);
    assert.equal(await page.evaluate(() => window.played.at(-1)), expectedData.get(label));
    expectedData.delete(label);
  }
  assert.equal(expectedData.size, 0);
  console.log('18 essais, clé, réécoute et 27 comparaisons hors ligne vérifiés.');
} finally {
  await browser.close();
}
