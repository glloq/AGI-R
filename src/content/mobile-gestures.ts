import type { PartKeys } from './animation/edit';
import { BODY_TRAVELS, type BodyJoint } from './body-joints';

/*
 * What a mobile robot says with its body (docs/238 § 10): it has no face, it tilts, turns and starts. Gestures to
 * make an animation from; read by the ateliers alone.
 */
type Key = readonly [t: number, value: number];
export type BodyTracks = Partial<Record<BodyJoint, readonly Key[]>>;
interface MobileGesture { readonly label: string; readonly seconds: number; readonly loop?: true; readonly tracks: BodyTracks }

export const MOBILE_GESTURES = {
  hello: { label: 'Saluer', seconds: 1.6, tracks: { 'corps-cabre': [[0, 0], [0.4, -14], [0.8, 4], [1.1, -8], [1.6, 0]] } },
  yes: { label: 'Faire oui', seconds: 1.2, tracks: { 'corps-cabre': [[0, 0], [0.2, -9], [0.45, 5], [0.7, -9], [1.2, 0]] } },
  no: { label: 'Faire non', seconds: 1.2, tracks: { 'corps-tourne': [[0, 0], [0.2, 24], [0.5, -24], [0.8, 18], [1.2, 0]] } },
  start: { label: 'Sursauter', seconds: 0.9, tracks: { 'corps-monte': [[0, 0], [0.1, 0.09], [0.24, 0], [0.32, 0.03], [0.42, 0]], 'corps-cabre': [[0, 0], [0.1, 10], [0.3, -3], [0.9, 0]] } },
  joy: { label: 'Sautiller de joie', seconds: 1.2, loop: true, tracks: { 'corps-monte': [[0, 0], [0.15, 0.06], [0.3, 0], [0.45, 0.06], [0.6, 0], [0.75, 0.06], [0.9, 0], [1.05, 0.06], [1.2, 0]], 'corps-penche': [[0, 0], [0.15, 9], [0.45, -9], [0.75, 9], [1.05, -9], [1.2, 0]] } },
  spin: { label: 'Faire une pirouette', seconds: 1.4, tracks: { 'corps-tourne': [[0, 0], [0.15, -14], [1.2, 370], [1.4, 360]], 'corps-penche': [[0, 0], [0.5, 8], [1, 8], [1.4, 0]] } },
  look: { label: 'Regarder autour', seconds: 3, tracks: { 'corps-tourne': [[0, 0], [0.5, 40], [1.2, 40], [1.9, -40], [2.5, -40], [3, 0]] } },
  tremble: { label: 'Trembler', seconds: 0.6, loop: true, tracks: { 'corps-penche': [[0, 0], [0.08, 3], [0.2, -3], [0.32, 3], [0.44, -3], [0.6, 0]], 'corps-cabre': [[0, 0], [0.14, 2], [0.38, -2], [0.6, 0]] } },
  bow: { label: 'Bouder', seconds: 3, tracks: { 'corps-tourne': [[0, 0], [0.6, 120], [2.4, 120], [3, 0]], 'corps-cabre': [[0, 0], [0.6, -7], [2.4, -7], [3, 0]] } },
} as const satisfies Record<string, MobileGesture>;

const shareOf = (id: BodyJoint, value: number) => { const [from, to] = BODY_TRAVELS[id]; return Math.round((value - from) / (to - from) * 1e4) / 1e4; };
export const mobileKeys = ({ tracks }: { readonly tracks: BodyTracks }, titles: (id: string) => string): PartKeys[] => (Object.entries(tracks) as [BodyJoint, readonly Key[]][])
  .map(([id, keys]) => ({ part: id, title: titles(id), ease: 'smoothstep' as const, keys: keys.map(([t, value]) => [t, shareOf(id, value)] as const) }));
