import type { KitAssetId } from '../../content/asset-kit';
import { mix, rgb, type RGB, type Vec3 } from './mesher';
import type { Builder } from './parts';
import * as arm from './wrecks/arm';
import * as battery from './wrecks/battery';
import * as chassis from './wrecks/chassis';
import * as crushed from './wrecks/crushed';
import * as gutted from './wrecks/gutted';
import * as head from './wrecks/head';
import * as headless from './wrecks/headless';
import * as scattered from './wrecks/scattered';
import * as tipped from './wrecks/tipped';
import * as overturned from './wrecks/overturned';
import * as trackless from './wrecks/trackless';
import * as burnt from './wrecks/burnt';
import * as rusted from './wrecks/rusted';
import * as halved from './wrecks/halved';
import * as raised from './wrecks/raised';
import * as opened from './wrecks/opened';
import * as sideHit from './wrecks/side-hit';
import * as frontHit from './wrecks/front-hit';
import * as heap from './wrecks/heap';
import * as track from './wrecks/track';

/*
 * Lot 44 of the kit (lot EPAVES-1, docs/258): the wrecks and loose parts of R-01, from greg's models
 * (tools/r01-epaves/convert.mjs). The game downloads only those a level holds.
 */

interface Wreck { readonly size: readonly [number, number, number]; readonly facets: Readonly<Record<string, readonly number[]>> }

/** A wreck keeps its shape: in a box of other proportions, no side stretches more than this beside the others. */
const STRETCH = 1.25;
/** Colours of the robot and of the head these replaced: a level saved with them gets the yellow of R-01. */
const OLD_COLORS = ['#8a7f6a', '#b9c2c7'];

/** On the floor of its box, in its middle; the paint takes the colour of the object. */
const wreck = ({ size: own, facets }: Wreck): Builder => ({ body }, { size, color }) => {
  const scales = size.map((value, k) => value / own[k]!);
  const least = Math.min(...scales);
  const [w, h, d] = scales.map((scale, k) => Math.min(scale, least * STRETCH) * own[k]! / 1000) as Vec3;
  const place = (x: number, y: number, z: number): Vec3 => [x * w, (y + 500) * h - size[1] / 2, z * d];
  const paint = rgb(OLD_COLORS.includes(color.toLowerCase()) ? '#f2b022' : color);
  const dirt: RGB = [0.02, 0.018, 0.015];
  for (const [key, points] of Object.entries(facets)) {
    body.facets(points, place, key.startsWith('paint') ? mix(dirt, paint, Number(key.slice(5)) / 10) : rgb(key));
  }
};

export const decorLot44Builders = {
  'old-robot': wreck(gutted), 'wreck-headless': wreck(headless), 'wreck-tipped': wreck(tipped), 'wreck-crushed': wreck(crushed),
  'wreck-scattered': wreck(scattered),
  'wreck-overturned': wreck(overturned), 'wreck-trackless': wreck(trackless), 'wreck-burnt': wreck(burnt), 'wreck-rusted': wreck(rusted),
  'wreck-halved': wreck(halved), 'wreck-raised': wreck(raised), 'wreck-opened': wreck(opened), 'wreck-side-hit': wreck(sideHit),
  'wreck-front-hit': wreck(frontHit), 'wreck-heap': wreck(heap),
  'wreck-chassis': wreck(chassis),
  'robot-head': wreck(head), 'spare-track': wreck(track), 'wreck-arm': wreck(arm), 'wreck-battery': wreck(battery),
} satisfies Partial<Record<KitAssetId, Builder>>;
