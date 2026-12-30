import type { MeshAsset } from '../../content/mesh-asset';
import { QUADRUPED_LEGS } from '../../content/kit-joints';
import { QUADRUPED_PARTS } from '../../content/quadruped-parts';
import type { Mesher, Vec3 } from '../kit/mesher';
import { quadruped, QUADRUPED_AT } from '../kit/quadruped';
import { chainAsset, type Link } from './chain-source';

/** The quadruped (docs/201 § 8) as a new mechanism asset, standing on the ground: a part per joint. */
export function quadrupedAsset(assetId: string, now: string, spec: { color: string; solid: boolean }): { asset: MeshAsset; notes: string[] } {
  const { trunk, neck, aerial, hips, thigh } = QUADRUPED_AT;
  const [body, ...pieces] = quadruped.build(spec.color) as [Mesher, ...Mesher[]];
  // Its trunk is drawn from the ground: seen from what it turns about.
  for (let k = 1; k < body.positions.length; k += 3) body.positions[k]! -= trunk;
  const on = ([x, y, z]: Readonly<Vec3>): Vec3 => [x, y - trunk, z], here: Vec3 = [0, 0, 0];
  const links: Link[] = [
    { id: 'corps-monte', at: [0, trunk, 0] },
    { id: 'corps-tourne', on: 'corps-monte', at: here },
    { id: 'corps-cabre', on: 'corps-tourne', at: here, flip: true },
    { id: 'corps-penche', on: 'corps-cabre', at: here },
    { id: 'corps-bascule', on: 'corps-penche', at: here, mesh: body, name: 'Corps' },
    ...QUADRUPED_LEGS.flatMap(([id, label], leg): Link[] => [
      { id: `ecart-${id}`, on: 'corps-bascule', at: on(hips[leg]!) },
      { id: `cuisse-${id}`, on: `ecart-${id}`, at: here, mesh: pieces[leg * 2]!, name: `Cuisse ${label}` },
      { id: `patte-${id}`, on: `cuisse-${id}`, at: [0, -thigh, 0], mesh: pieces[leg * 2 + 1]!, name: `Patte ${label}` },
    ]),
    { id: 'tete-tourne', on: 'corps-bascule', at: on(neck) },
    { id: 'tete-leve', on: 'tete-tourne', at: here, flip: true },
    { id: 'tete-penche', on: 'tete-leve', at: here, mesh: pieces[8]!, name: 'Tête' },
    { id: 'antenne', on: 'corps-bascule', at: on(aerial), mesh: pieces[9]!, name: 'Antenne' },
  ];
  return { asset: chainAsset(links, QUADRUPED_PARTS, { assetId, now, solid: spec.solid, kit: 'quadruped', tags: ['chien', 'robot', 'articulé'] }), notes: [] };
}
