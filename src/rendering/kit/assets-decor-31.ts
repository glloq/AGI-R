import type { KitAssetId } from '../../content/asset-kit';
import { ARCADE_CABINET_TRIANGLES } from '../../content/arcade-cabinet-model';
import { arcadeScreenLayout } from './console-layout';
import { mix, rgb, type Vec3 } from './mesher';
import { black, darkSteel, shades, skin, type Builder } from './parts';

/*
 * Lot 31 of the kit (lot OPTIM-2b, docs/119): the arcade cabinet and its Blender triangles (about
 * 3 kB gz) load with the rooms that have one, like the other decor lots (ADR 0106).
 */

/**
 * MJ-12 (docs/86 § 11): the arcade cabinet, greg's Blender model (arcades.glb, 178 triangles,
 * tools/arcade-cabinet/convert.mjs) stretched to the entity box. The colour of the entity (that of
 * the game chosen, set by the sheet) paints the sides, the top, the marquee and the buttons; the
 * rest is dark. Front +Z: deep base with the sloped control panel (stick on the left, two buttons),
 * screen face leaning back above it, lit marquee under the overhang.
 */
const arcadeCabinet: Builder = ({ body, light }, { size: [w, h, d], color }) => {
  const c = shades(color);
  const place = (x: number, y: number, z: number): Vec3 => [x * w / 1000, y * h / 1000, z * d / 1000];
  const parts = ARCADE_CABINET_TRIANGLES;
  body.facets(parts.side, place, c.base);
  body.facets(parts.top, place, c.base);
  body.facets(parts.dark, place, c.dark);
  body.facets(parts.panel, place, mix(c.dark, black, 0.35));
  body.facets(parts.screen, place, darkSteel);
  body.facets(parts.stick, place, darkSteel);
  light.facets(parts.marquee, place, c.light);
  light.facets(parts.knob, place, c.light);
  light.facets(parts.button, place, c.light);
  // Screen glass just in front of the screen face.
  const { axes, half, center } = arcadeScreenLayout([w, h, d]);
  const corner = (a: number, b: number): Vec3 => [0, 1, 2].map(k =>
    center[k]! + axes[0][k]! * a * 0.9 * half[0] + axes[1][k]! * b * 0.86 * half[1] + axes[2][k]! * (half[2] + skin)) as Vec3;
  light.quad(corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1), rgb(color, 0.45), axes[2]);
};

export const decorLot31Builders: Readonly<Partial<Record<KitAssetId, Builder>>> = { 'arcade-cabinet': arcadeCabinet };
