import type { MeshAsset } from '../../content/mesh-asset';
import { Z_PET_LIDS, Z_PET_PARTS } from '../../content/z-pet-parts';
import { Z_PET_BACK, zPetAt, zPetPieces } from '../kit/assets-decor-41';
import type { Vec3 } from '../kit/mesher';
import { chainAsset, type Link } from './chain-source';

/** The Z-PET (docs/199) as a new mechanism asset, standing on the ground, its eyes open: 12 parts that move. */
export function zPetAsset(assetId: string, now: string, spec: { color: string; solid: boolean }): { asset: MeshAsset; notes: string[] } {
  const pieces = zPetPieces(spec.color), body = zPetAt('body');
  const on = (id: Parameters<typeof zPetAt>[0]): Vec3 => zPetAt(id).map((value, k) => value - body[k]!) as Vec3;
  const links: Link[] = [
    { id: 'bascule', at: [body[0], body[1], body[2] + Z_PET_BACK], mesh: pieces.body, name: 'Corps' },
    { id: 'oreille-droite', on: 'bascule', at: on('earRight'), flip: true, mesh: pieces.earRight, name: 'Oreille droite' },
    { id: 'oreille-gauche', on: 'bascule', at: on('earLeft'), mesh: pieces.earLeft, name: 'Oreille gauche' },
    ...(['Right', 'Left'] as const).flatMap((side, index): Link[] => {
      const name = index ? 'gauche' : 'droite', eye = index ? 'gauche' : 'droit', second = index ? '-2' : '';
      return [
        { id: `regard-cote${second}`, on: 'bascule', at: on(`eye${side}`) },
        { id: `regard-haut${second}`, on: `regard-cote${second}`, at: [0, 0, 0], mesh: pieces[`eye${side}`], name: `Œil ${eye}` },
        { id: `paupiere-${name}`, on: 'bascule', at: on(`upper${side}`), mesh: pieces[`upper${side}`], name: `Paupière du haut, ${name}`, lean: -Z_PET_LIDS.upper },
        { id: `paupiere-${name}-2`, on: 'bascule', at: on(`lower${side}`), flip: true, mesh: pieces[`lower${side}`], name: `Paupière du bas, ${name}`, lean: Z_PET_LIDS.lower },
      ];
    }),
    { id: 'bec', on: 'bascule', at: on('beak'), mesh: pieces.beak, name: 'Bec' },
  ];
  const asset = chainAsset(links, Z_PET_PARTS, { assetId, now, solid: spec.solid, kit: 'z-pet', tags: ['z-pet', 'jouet', 'articulé'], still: { mesh: pieces.feet, label: 'Pattes', at: [0, 0, Z_PET_BACK] } });
  return { asset, notes: ['Sa voix et ses petits moteurs restent ceux du jeu.'] };
}
