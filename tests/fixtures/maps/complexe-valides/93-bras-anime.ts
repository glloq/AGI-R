// Complexe, lot ANIMER-3 (docs/127): the robot arm of the game in the red room's north-west corner,
// waving in a loop. Its animation is made of « Articulation » tracks, one per joint, grouped under
// the arm's name in Animer's timeline: the place to try the joint sliders of the inspector (select
// the arm, move a slider, release: a key at the play head). Nothing hidden: the clip starts with the
// level (« Démarre avec le niveau »), as Animer shows.
import { robotArmEntity } from '../../../../src/content/robot-arm-prefabs';
import type { AnimationClip } from '../../../../src/content/animation/schema';
import type { ComplexePart } from '../../../../src/content/maps/complexe/commun';

export const WAVING_ARM = 'bras-anime';
export const WAVING_CLIP = 'bras-salue';
const LABEL = 'Bras de la salle rouge';

/** One joint's track: from `from` to `to` (share of its travel, 0 = rest), eased. */
const joint = (part: string, from: number, to: number) => ({
  id: `${WAVING_ARM}-${part}`, type: 'keys', targets: [WAVING_ARM], property: 'model.part', part, group: LABEL,
  keys: [{ t: 0, v: from }, { t: 2, v: to, ease: 'ease-in-out' }],
});

export const wavingClip = {
  id: WAVING_CLIP, label: 'Bras de la salle rouge : salut', folder: 'Complexe', duration: 2, loop: 'ping-pong', autoplay: true,
  tracks: [joint('base', 0.2, 0.7), joint('epaule', 0.25, 0.55), joint('coude', 0.3, 0.8), joint('pince-gauche', 0, 0.6), joint('pince-droite', 0, 0.6)],
} as unknown as AnimationClip;

export default {
  entities: ({ add }) => {
    add({ ...robotArmEntity(WAVING_ARM, [9.6, 0, 0.45]), label: LABEL });
  },
  finish: room => ({
    ...room,
    animations: { ...room.animations, clips: [...room.animations?.clips ?? [], wavingClip] } as NonNullable<typeof room.animations>,
  }),
} satisfies ComplexePart;
