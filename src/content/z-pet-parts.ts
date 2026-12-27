import type { KitPart } from './clerk-parts';
import { Z_PET_JOINTS } from './kit-joints';

/*
 * The Z-PET opened in Meshs (lot Z-PET-1, docs/199): one moving part per joint, two for what each eye
 * has of its own (a lid above and one below, its gaze). They keep the names of its joints, so that a
 * published copy is moved by the game, its gestures and its animations.
 */

/** One unit of the model of greg, in metres. */
export const Z_PET_UNIT = 0.12;
/** Its lids turn about the middle of the eye (°, from shut to wide open); its eyes slide on its face (units). */
export const Z_PET_LIDS = { upper: 95.11, lower: 77.92 } as const;
export const Z_PET_GAZE = { side: 0.069, up: 0.055 } as const;

const joint = (id: string) => Z_PET_JOINTS.find(item => item.id === id)!;
const part = (id: string, label: string, kind: KitPart['kind'] = 'turn', sign = 1, of = id): KitPart => {
  const { rest, from, to } = joint(of);
  return { id, joint: joint(of), label, kind, sign, from: sign * (from - rest), to: sign * (to - rest) };
};

export const Z_PET_PARTS: readonly KitPart[] = [
  part('bascule', 'Corps, se penche'),
  part('oreille-droite', 'Oreille droite'), part('oreille-gauche', 'Oreille gauche'),
  ...(['droite', 'gauche'] as const).flatMap(side => [
    part(`paupiere-${side}`, `Paupière du haut, ${side}`, 'turn', Z_PET_LIDS.upper / 100),
    part(`paupiere-${side}-2`, `Paupière du bas, ${side}`, 'turn', Z_PET_LIDS.lower / 100, `paupiere-${side}`),
  ]),
  ...(['', '-2'] as const).flatMap(second => {
    const eye = second ? 'œil gauche' : 'œil droit';
    return [
      part(`regard-cote${second}`, `Regard de côté, ${eye}`, 'slide', Z_PET_GAZE.side * Z_PET_UNIT / 100, 'regard-cote'),
      part(`regard-haut${second}`, `Regard en hauteur, ${eye}`, 'slide', Z_PET_GAZE.up * Z_PET_UNIT / 100, 'regard-haut'),
    ];
  }),
  part('bec', 'Bec'),
];
