import type { PartKeys } from './animation/edit';
import { jointShare, SLIME_JOINTS } from './kit-joints';
import { sampleSlimeJump, SLIME_JUMPS, type SlimeJumpKind } from './slime-jump';
import type { SlimeJoint } from './slime-joints';

/*
 * What a slime does, as keys of its joints (docs/238 § 6): its own movements to start from, and a
 * few gestures more. Read by the ateliers alone: in play it crawls, jumps and looks by itself.
 */
type Key = readonly [t: number, value: number];
type Tracks = Partial<Record<SlimeJoint, readonly Key[]>>;
interface SlimeGesture { readonly label: string; readonly seconds: number; readonly loop?: true; readonly tracks: Tracks }

function jump(kind: SlimeJumpKind): Pick<SlimeGesture, 'seconds' | 'tracks'> {
  const { charge, land } = SLIME_JUMPS[kind], { total } = sampleSlimeJump(kind, 0), air = total - charge - land;
  const times = [0, charge / 2, charge, charge + 0.055, charge + air / 2, total - land - 0.055, total - land, total - land / 2, total];
  const of = (axis: 'sx' | 'sy'): Key[] => times.map(t => [Math.round(t * 1000) / 1000, Math.round(sampleSlimeJump(kind, t)[axis] * 100)]);
  return { seconds: Math.round(total * 1000) / 1000, tracks: { 'corps-hauteur': of('sy'), 'corps-largeur': of('sx') } };
}

/** By the id of the movement it stands for (`built-moves.ts`). */
export const SLIME_MOVES = {
  goes: { label: 'Ramper', seconds: 0.8, loop: true, tracks: { 'corps-hauteur': [[0, 100], [0.4, 94], [0.8, 100]], 'corps-largeur': [[0, 100], [0.4, 104], [0.8, 100]], 'corps-bascule': [[0, 0], [0.2, 4], [0.6, -2], [0.8, 0]] } },
  rests: { label: 'Attendre', seconds: 2.4, loop: true, tracks: { 'corps-hauteur': [[0, 100], [1.2, 96], [2.4, 100]], 'corps-largeur': [[0, 100], [1.2, 102], [2.4, 100]] } },
  sleep: { label: 'Dormir', seconds: 4, loop: true, tracks: { paupieres: [[0, 65]], 'corps-hauteur': [[0, 90], [2, 96], [4, 90]], 'corps-largeur': [[0, 105], [2, 102], [4, 105]] } },
  'jump-small': { label: 'Petit saut', ...jump('small') },
  'jump-big': { label: 'Grand saut', ...jump('big') },
  touch: { label: 'Toucher R-01', seconds: 0.8, tracks: { 'corps-hauteur': [[0, 100], [0.1, 72], [0.3, 112], [0.5, 95], [0.8, 100]], 'corps-largeur': [[0, 100], [0.1, 118], [0.3, 94], [0.5, 103], [0.8, 100]], paupieres: [[0, 0], [0.1, 90], [0.35, 0]] } },
  aim: { label: 'Viser', seconds: 0.6, loop: true, tracks: { paupieres: [[0, 40]], 'corps-largeur': [[0, 100], [0.3, 97], [0.6, 100]] } },
} as const satisfies Record<string, SlimeGesture>;

/** Gestures more, that a slime has only once its author gives them to it. */
export const SLIME_GESTURES = {
  blink: { label: 'Cligner des yeux', seconds: 0.5, tracks: { paupieres: [[0, 0], [0.12, 100], [0.22, 100], [0.4, 0]] } },
  look: { label: 'Regarder autour', seconds: 2.4, tracks: { 'regard-cote': [[0, 0], [0.3, 90], [0.9, 90], [1.2, -90], [1.9, -90], [2.2, 0]], 'corps-tourne': [[0, 0], [0.4, 18], [0.9, 18], [1.4, -18], [1.9, -18], [2.4, 0]] } },
  no: { label: 'Faire non', seconds: 1.2, tracks: { 'corps-tourne': [[0, 0], [0.2, 28], [0.5, -28], [0.8, 28], [1.2, 0]], paupieres: [[0, 0], [0.2, 45], [0.9, 45], [1.2, 0]] } },
  joy: { label: 'Rebondir de joie', seconds: 1.2, loop: true, tracks: { 'corps-monte': [[0, 0], [0.3, 0.14], [0.6, 0], [0.9, 0.14], [1.2, 0]], 'corps-hauteur': [[0, 78], [0.15, 112], [0.3, 104], [0.6, 78], [0.75, 112], [0.9, 104], [1.2, 78]], 'corps-largeur': [[0, 112], [0.15, 95], [0.3, 98], [0.6, 112], [0.75, 95], [0.9, 98], [1.2, 112]], 'regard-haut': [[0, 40]] } },
  angry: { label: 'Trembler de colère', seconds: 0.6, loop: true, tracks: { 'corps-penche': [[0, 0], [0.08, 6], [0.2, -6], [0.32, 6], [0.44, -6], [0.6, 0]], 'corps-hauteur': [[0, 90], [0.3, 94], [0.6, 90]], 'corps-largeur': [[0, 106]], paupieres: [[0, 50]] } },
  swell: { label: 'Gonfler', seconds: 2, tracks: { 'corps-hauteur': [[0, 100], [0.8, 145], [1.4, 145], [2, 100]], 'corps-largeur': [[0, 100], [0.8, 140], [1.4, 140], [2, 100]] } },
  flat: { label: 'S’aplatir', seconds: 2, tracks: { 'corps-hauteur': [[0, 100], [0.3, 48], [1.5, 48], [2, 100]], 'corps-largeur': [[0, 100], [0.3, 140], [1.5, 140], [2, 100]], 'regard-haut': [[0, 0], [0.3, 80], [1.5, 80], [2, 0]] } },
  roll: { label: 'Faire une pirouette', seconds: 1.2, tracks: { 'corps-tourne': [[0, 0], [0.6, 180], [0.601, -180], [1.2, 0]], 'corps-monte': [[0, 0], [0.6, 0.2], [1.2, 0]] } },
} as const satisfies Record<string, SlimeGesture>;

/** A gesture as keys of its joints, shares of their travel. */
export const slimeKeys = ({ tracks }: SlimeGesture): PartKeys[] => SLIME_JOINTS.flatMap(joint => {
  const keys = tracks[joint.id as SlimeJoint];
  return keys ? [{ part: joint.id, title: joint.label, ease: 'smoothstep' as const, keys: keys.map(([t, value]) => [t, Math.round(jointShare(joint, value) * 1000) / 1000] as const) }] : [];
});
