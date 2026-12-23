import type { KitAssetId } from '../../content/asset-kit';
import { logicTableLayout } from '../../content/terminal-screen';
import { rgb, type Vec3 } from './mesher';
import { darkSteel, fitted, shades, steel, type Builder } from './parts';

/*
 * Lot 38 of the kit (lot LOGIQUE-1, docs/164, greg 2026-12-23): the components table. A workbench
 * with a green board leaning toward the player: two input switches, components like the kit's logic
 * module, golden tracks, and the output lamp (the light part: on once the circuit is right). The
 * drawer of the components is in front. Front is +z.
 */

const lacquer = rgb('#12503b');
const gold = rgb('#d9b04a');
const legs = rgb('#a9bac2');

const logicTable: Builder = ({ body, light }, { size, color }) => {
  const [w, h] = size;
  const c = shades(color);
  const put = fitted(size);
  // Two solid sides, a back panel and the drawer's block between them.
  for (const side of [-1, 1]) put(body, side < 0 ? [-0.47, -0.4] : [0.4, 0.47], [0, 0.66], [-0.44, 0.44], darkSteel);
  put(body, [-0.4, 0.4], [0.2, 0.62], [-0.42, -0.36], c.dark);
  put(body, [-0.4, 0.4], [0.46, 0.62], [-0.36, 0.45], c.base);
  put(body, [-0.34, 0.34], [0.49, 0.6], [0.45, 0.47], c.light);
  put(body, [-0.1, 0.1], [0.53, 0.56], [0.47, 0.5], steel);
  // The leaning top, then everything on it in the board's own axes: x, `up` the slope, height above it.
  const { up, normal, center, height } = logicTableLayout(size);
  const axes = [[1, 0, 0], up, normal] as const;
  const on = (mesh: typeof body, x: readonly [number, number], y: readonly [number, number], z: readonly [number, number], paint: typeof gold) => {
    const [px, py, pz] = [(x[0] + x[1]) / 2 * w, (y[0] + y[1]) / 2 * height, (z[0] + z[1]) / 2 * h];
    mesh.orientedBox([px, center[1] + up[1] * py + normal[1] * pz, center[2] + up[2] * py + normal[2] * pz] as Vec3, axes as unknown as [Vec3, Vec3, Vec3],
      [(x[1] - x[0]) / 2 * w, (y[1] - y[0]) / 2 * height, (z[1] - z[0]) / 2 * h], paint);
  };
  on(body, [-0.48, 0.48], [-0.48, 0.48], [-0.09, -0.03], c.base);
  on(body, [-0.45, 0.45], [-0.44, 0.44], [-0.03, 0], lacquer);
  // Tracks from the inputs to the components, then to the lamp.
  const track = (x: readonly [number, number], y: readonly [number, number]) => on(body, x, y, [0, 0.006], gold);
  track([-0.34, -0.2], [0.21, 0.23]);
  track([-0.34, -0.2], [-0.23, -0.21]);
  track([-0.04, 0.06], [0.21, 0.23]);
  track([-0.04, 0.06], [-0.23, -0.21]);
  track([0.04, 0.06], [-0.21, 0.21]);
  track([0.06, 0.12], [-0.01, 0.01]);
  track([0.28, 0.34], [-0.01, 0.01]);
  // The input switches, one on, one off.
  for (const [y, tip] of [[0.22, 0.05], [-0.22, -0.05]] as const) {
    on(body, [-0.42, -0.34], [y - 0.09, y + 0.09], [0, 0.03], darkSteel);
    on(body, [-0.4, -0.36], [y + tip - 0.03, y + tip + 0.03], [0.03, 0.09], legs);
  }
  // Three components: ET, OU and the last one, in the colours of the game.
  for (const [x, y, paint] of [[-0.12, 0.22, '#4f9be0'], [-0.12, -0.22, '#5cc07a'], [0.2, 0, '#e8894f']] as const) {
    const tone = shades(paint);
    for (const pin of [-0.08, 0.08]) on(body, [x - 0.1, x + 0.1], [y + pin - 0.022, y + pin + 0.022], [0, 0.03], legs);
    on(body, [x - 0.08, x + 0.08], [y - 0.14, y + 0.14], [0.012, 0.08], tone.base);
    on(body, [x - 0.05, x + 0.05], [y - 0.09, y + 0.09], [0.08, 0.092], tone.light);
  }
  // The output lamp.
  on(body, [0.33, 0.43], [-0.11, 0.11], [0, 0.03], darkSteel);
  on(light, [0.35, 0.41], [-0.07, 0.07], [0.03, 0.09], c.light);
};

export const decorLot38Builders: Readonly<Partial<Record<KitAssetId, Builder>>> = { 'logic-table': logicTable };
