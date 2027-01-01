import { puppetOf } from '../../content/puppets';
import type { Entity } from '../../content/room';
import { frontYaw, turnedAbout } from '../../runtime/facing';

/*
 * Where the parts of the body of a character are (docs/238 § 2), to touch one in the view of « Personnages » and open its
 * sliders. Points of its box as shares of its size from its middle, at rest: x to its left, y up, z ahead. The names are
 * the groups of `kit-joints.ts` and `body-joints.ts`. Ateliers only.
 */
type Point = readonly [x: number, y: number, z: number];
type Regions = Readonly<Record<string, readonly Point[]>>;
const leg = (x: number, z: number): readonly Point[] => [[x * 0.28, -0.14, z * 0.26], [x * 0.3, -0.25, z * 0.22], [x * 0.3, -0.45, z * 0.28]];
const DOG: Regions = {
  Corps: [[0.12, 0.1, 0.1], [-0.12, 0.1, 0.1], [0.14, 0.1, -0.12], [-0.14, 0.1, -0.12], [0, 0.16, -0.3]], 'Tête et antenne': [[0, 0.2, 0.42], [0, 0.3, 0.34], [0.05, 0.45, -0.2]],
  'Patte avant droite': leg(-1, 1), 'Patte avant gauche': leg(1, 1), 'Patte arrière droite': leg(-1, -1), 'Patte arrière gauche': leg(1, -1),
};
const CLERK: Regions = {
  'Buste et tête': [[0, 0.22, 0.04], [0, 0.13, 0.05], [0, 0.04, 0.08]], 'Bras droit': [[-0.08, 0.1, 0.02], [-0.09, 0.02, 0.06]], 'Bras gauche': [[0.08, 0.1, 0.02], [0.09, 0.02, 0.06]], Objets: [[-0.33, 0.02, 0.2]],
};
const PET: Regions = { Tête: [[0, 0.15, 0.2], [0.3, 0.35, 0], [-0.3, 0.35, 0]], Corps: [[0, -0.25, 0.2], [0, -0.4, 0]] };
const SLIME: Regions = {
  Yeux: [[0.24, 0.06, 0.42], [-0.24, 0.06, 0.42]], 'Chenille et canons': [[0, 0.1, 0.48], [0, 0.45, 0.2], [0, 0.45, -0.25], [0.6, 0, 0.15], [-0.6, 0, 0.15]],
  Corps: [[0.3, 0.33, 0], [-0.3, 0.33, 0], [0.3, -0.35, 0.15], [-0.3, -0.35, 0.15], [0, -0.35, 0.3]],
};
const corners = (x: number, y: number, z: number): readonly Point[] => [[x, y, z], [-x, y, z], [x, y, -z], [-x, y, -z]];
const MACHINE: Readonly<Record<string, Regions>> = {
  drone: { Corps: [[0, 0, 0], [0, 0, 0.15]], 'Pièces mobiles': corners(0.31, 0.3, 0.31) },
  'robot-vacuum': { Corps: [[0, 0, 0.35], [0.35, 0, 0], [-0.35, 0, 0], [0, 0, -0.35]], 'Pièces mobiles': [[0, 0.45, -0.08], [0.31, -0.4, 0.32]] },
};
const WHEELED: Regions = { Corps: [[0, 0.2, 0], [0, 0.2, 0.3], [0, 0.2, -0.3]], 'Pièces mobiles': [[0.48, -0.35, 0], [-0.48, -0.35, 0], ...corners(0.45, -0.38, 0.35)] };
const regionsOf = (entity: Entity): Regions | undefined => {
  if (entity.slime) return SLIME;
  const puppet = puppetOf(entity)?.id;
  return puppet === 'companion' ? DOG : puppet === 'clerk' ? CLERK : puppet === 'z-pet' ? PET : entity.importedModel ? undefined : MACHINE[entity.model ?? ''] ?? WHEELED;
};

/** The part of the body a picking ray meets: the nearest of its points, those in front first; undefined: beside it. */
export function bodyPartAt(entity: Entity, origin: readonly number[], direction: readonly number[]): string | undefined {
  const regions = regionsOf(entity), turn = frontYaw(entity), size = Math.max(...entity.size);
  if (!regions) return undefined;
  const points = Object.entries(regions).flatMap(([group, places]) => places.map(place => {
    const at = turnedAbout(place.map((share, axis) => share * entity.size[axis]!) as [number, number, number], turn).map((value, axis) => value + entity.position[axis]! - origin[axis]!);
    const along = at.reduce((sum, value, axis) => sum + value * direction[axis]!, 0);
    return { group, along, aside: Math.sqrt(Math.max(0, at.reduce((sum, value) => sum + value * value, 0) - along * along)) };
  }));
  // CLERK is small in the box of its counter.
  const near = points.filter(({ aside }) => aside < size * (regions === CLERK ? 0.09 : 0.3));
  return near.sort((a, b) => a.aside + a.along * 0.25 - b.aside - b.along * 0.25)[0]?.group;
}
