import { CLERK_PARTS } from '../../content/clerk-parts';
import type { MeshAsset } from '../../content/mesh-asset';
import { CLERK_CHAIN, clerkPieces } from '../kit/assets-decor-40';
import type { Mesher, Vec3 } from '../kit/mesher';
import { chainAsset, type Link } from './chain-source';

/*
 * Lot CLERK-3 (greg 2026-12-26, docs/197 § 8): CLERK opened in Meshs with every joint of the game as a
 * « liaison » (its axis, its two ends), from the pieces of the kit: nothing is drawn twice. The parts
 * have the names of its joints (content/clerk-parts.ts), so that a counter of the level drawn by a
 * published copy goes on with its work, its gestures and its animations, within the new limits.
 */

/** The chain of its joints, each where it is on the one that carries it, and the piece it moves. */
function chain(color: string): { links: Link[]; counter: Mesher } {
  const { home, back, shift, neck, shoulder, upper, fore, finger, cap } = CLERK_CHAIN;
  const pieces = clerkPieces(color);
  const here: Vec3 = [0, 0, 0];
  const links: Link[] = [
    { id: 'buste-monte', at: [0, home, back + shift], mesh: pieces.column, name: 'Colonne' },
    { id: 'buste-tourne', on: 'buste-monte', at: here, mesh: pieces.trunk, name: 'Buste' },
    { id: 'tete-tourne', on: 'buste-tourne', at: [0, neck[0], 0] },
    { id: 'tete-incline', on: 'tete-tourne', at: [0, neck[1], 0], mesh: pieces.face, name: 'Tête' },
  ];
  (['droit', 'gauche'] as const).forEach((side, index) => {
    const [fork, high, low, hand, ...fingers] = pieces.arms[index]!;
    links.push(
      { id: `epaule-${side}-tourne`, on: 'buste-tourne', at: [(index ? 1 : -1) * shoulder[0], shoulder[1], 0], mesh: fork!, name: `Épaule du bras ${side}` },
      { id: `epaule-${side}-leve`, on: `epaule-${side}-tourne`, at: here, flip: true, mesh: high!, name: `Bras ${side}` },
      { id: `coude-${side}`, on: `epaule-${side}-leve`, at: [0, -upper, 0], flip: true, mesh: low!, name: `Avant-bras ${side}` },
      { id: `poignet-${side}-plie`, on: `coude-${side}`, at: [0, -fore, 0] },
      { id: `poignet-${side}-cote`, on: `poignet-${side}-plie`, at: here },
      { id: `poignet-${side}-tourne`, on: `poignet-${side}-cote`, at: here, mesh: hand!, name: `Main du bras ${side}` },
      ...fingers.map((mesh, k): Link => ({ id: `pince-${side}${k ? '-2' : ''}`, on: `poignet-${side}-tourne`, at: [(k ? 1 : -1) * finger[0], finger[1], 0], flip: !k, mesh, name: `Doigt ${k ? 2 : 1} du bras ${side}` })),
    );
  });
  links.push({ id: 'bouton', at: [cap[0], cap[1], cap[2] + shift], mesh: pieces.cap, name: 'Bouton rouge' });
  return { links, counter: pieces.counter };
}

/** CLERK and its counter as a new mechanism asset, standing on the ground, at work: 21 parts that move. */
export function clerkAsset(assetId: string, now: string, spec: { color: string; solid: boolean }): { asset: MeshAsset; notes: string[] } {
  const { links, counter } = chain(spec.color);
  const asset = chainAsset(links, CLERK_PARTS, { assetId, now, solid: spec.solid, kit: 'clerk-station', tags: ['clerk', 'articulé'], still: { mesh: counter, label: 'Guichet', at: [0, 0, CLERK_CHAIN.shift] } });
  return { asset, notes: ['Le jeu y ajoute l’afficheur, la feuille et le classeur, absents de cette copie.'] };
}
