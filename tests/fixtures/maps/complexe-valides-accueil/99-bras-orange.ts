// Complexe, the orange arm (lot JOINTS-1, docs/201 § 7): on ZIA's storey, a pedal starts an animation
// of « Animer » that moves its joints straight in the kit's model, without a copy made in Meshs: it
// turns, bends down, closes its fingers and brings back what it did not find.
import type { DrawnCurve } from '../../../../src/content/animation/easing';
import { jointShare } from '../../../../src/content/kit-joints';
import { MACHINE_JOINTS } from '../../../../src/content/machine-joints';
import { createPiece } from '../../../../src/content/pieces';
import type { Entity } from '../../../../src/content/room';
import { up, type ComplexePart } from '../../../../src/content/maps/complexe/commun';

export const ORANGE_ARM = { arm: 'bras-orange', pedal: 'bras-orange-pedale', clip: 'bras-orange-prend' } as const;
const LABEL = 'Bras orange';

/** Keys of one of its joints, in the unit « Animer » shows. */
const joint = (part: string, label: string, keys: readonly (readonly [t: number, value: number])[]) => {
  const travel = MACHINE_JOINTS['robot-arm'].find(item => item.id === part)!;
  return { type: 'keys' as const, id: `bras-orange-${part}`, label, group: LABEL, targets: [ORANGE_ARM.arm], property: 'model.part' as const, part, keys: keys.map(([t, value]) => ({ t, v: Math.round(jointShare(travel, value) * 1000) / 1000, ease: 'smoothstep' as const })) };
};
/** It swings back with its weight: slow to leave, past the mark, then back on it (a curve drawn by hand, docs/227). */
const SWING: DrawnCurve = [[0.25, 0.08], [0.5, 0.7], [0.68, 1.12], [0.84, 0.97]];
const turret = joint('tourelle', 'Tourelle', [[0, 0], [1, -70], [3, -70], [4.2, 60], [5, 60], [6, 0]]);
const swung = { ...turret, keys: turret.keys.map(key => (key.t === 4.2 ? { ...key, ease: SWING } : key)) };
const place = (kit: string, id: string, label: string, x: number, z: number): Entity => up({ ...createPiece({ entities: [] }, kit, x, z), id, label } as Entity);

export default {
  entities: ({ add }) => {
    add(place('kit:robot-arm', ORANGE_ARM.arm, 'Bras orange (animé dans Animer)', 8.25, 4.6), place('kit:foot-pedal', ORANGE_ARM.pedal, 'Pédale du bras orange', 8, 5.55));
  },
  reactions: [{ id: 'bras-orange-lance', label: 'Pédale : le bras orange cherche une pièce', group: 'Commandes d’essai', when: [{ on: 'turns-on', entity: ORANGE_ARM.pedal }], do: [{ do: 'play', clip: ORANGE_ARM.clip }] }],
  animations: {
    clips: [{
      id: ORANGE_ARM.clip, label: 'Bras orange : prendre et ramener', duration: 6, end: 'reset',
      tracks: [
        swung,
        { type: 'events' as const, id: 'bras-orange-bruits', label: 'Bruits', group: LABEL, events: [{ t: 3.85, do: 'sound' as const, cue: 'thud' as const }] },
        joint('bras', 'Bras', [[0, 0], [1, 0], [1.8, -28], [2.4, -28], [3, 0], [6, 0]]),
        joint('avant-bras', 'Avant-bras', [[0, 0], [1, 25], [1.8, 5], [2.4, 5], [3, 25], [5, 25], [6, 0]]),
        joint('poignet', 'Poignet', [[0, 0], [1, -25], [1.8, 23], [2.4, 23], [3, -25], [5, -25], [6, 0]]),
        joint('doigt-gauche', 'Doigt gauche', [[0, 0], [1, -0.012], [1.9, -0.012], [2.3, 0], [6, 0]]),
        joint('doigt-droit', 'Doigt droit', [[0, 0], [1, 0.012], [1.9, 0.012], [2.3, 0], [6, 0]]),
      ],
    }],
  },
} satisfies ComplexePart;
