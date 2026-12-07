/**
 * Low-resource study, lot X-SAVE (docs/engine/low-resource/09-memoire-et-style-bd.md): what the
 * game spends, twice a second, to learn that there is nothing to save.
 *
 * `apps/player.ts` answers every « diagnostic » event (500 ms) with `journey.checkpoint()` (a
 * snapshot of every room of the campaign) and `progressSignature()` (the whole checkpoint as
 * JSON, compared with the last one written). Measured here: the time of that pair, the bytes of
 * the signature (a string that long is allocated and dropped each time), and the same for the
 * active room alone, as a reference for a per-room invalidation.
 *
 *   npx vitest run --config tools/engine-audit/vitest.bench.config.ts lowres-save-bench
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { progressSignature } from '../../src/apps/player';
import { campaignManifest, campaignRooms } from '../../src/content/campaign';
import { Journey } from '../../src/runtime/journey';

const ROUNDS = 400;
const median = (values: number[]) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)]!;

it('coût de la vérification de sauvegarde, deux fois par seconde', () => {
  const journey = new Journey(campaignRooms, campaignManifest);
  // Some play first: a few ticks in the first room, so that snapshots are not empty.
  for (let tick = 0; tick < 120; tick++) journey.active.drive(tick % 40 < 20 ? 1 : 0, 0.3, 1 / 30);
  for (let warm = 0; warm < 50; warm++) progressSignature(journey.checkpoint());
  const whole: number[] = [];
  const snapshot: number[] = [];
  const stringify: number[] = [];
  const one: number[] = [];
  let bytes = 0;
  for (let round = 0; round < ROUNDS; round++) {
    let start = performance.now();
    const checkpoint = journey.checkpoint();
    const middle = performance.now();
    const signature = progressSignature(checkpoint);
    const end = performance.now();
    whole.push(end - start);
    snapshot.push(middle - start);
    stringify.push(end - middle);
    bytes = signature.length;
    start = performance.now();
    JSON.stringify(journey.active.snapshot());
    one.push(performance.now() - start);
  }
  const result = {
    rooms: journey.roomIds.length,
    signatureChars: bytes,
    medianMs: { whole: median(whole), snapshot: median(snapshot), stringify: median(stringify), activeRoomOnly: median(one) },
    maxMs: Math.max(...whole),
    perSecondMs: median(whole) * 2,
  };
  mkdirSync('docs/engine/low-resource/data', { recursive: true });
  writeFileSync('docs/engine/low-resource/data/save-bench.json', `${JSON.stringify(result, null, 1)}\n`);
  console.log(JSON.stringify(result));
});
