// Complexe, lot CAMERA-1 (greg 2026-12-22, docs/144): one camera that moves and changes what it
// keeps in the centre. The button on the hall's south wall plays « La caméra suit le drone »: it
// watches R-01, turns to the drone, flies along with it, looks back at R-01 from above, and comes
// back. In Animer › Cinématiques, each key of its « Caméra » track shows one setting: « Vise » R-01
// or the drone, « Se déplace avec » the drone. The drone is on its round (parties/99-robots-mobiles):
// the camera finds it wherever it is, so the film is never twice the same.
import type { AnimationCamera, AnimationClip } from '../../../../src/content/animation/schema';
import type { ComplexePart } from '../../../../src/content/maps/complexe/commun';
import { VALIDATED_ROBOTS } from './99-chien-drone';

export const DRONE_FILM = { button: 'bouton-film-drone', clip: 'film-drone', camera: 'camera-mobile' } as const;

const lens = { fov: 55, roll: 0, orbit: 0 };
const start = { position: [5.1, 1.5, 4.1] as [number, number, number], target: [6.1, 0.3, 6.2] as [number, number, number], ...lens };
const filmCamera: AnimationCamera = { id: DRONE_FILM.camera, label: 'Caméra mobile (CAMERA-1)', ...start, follow: 'robot' };

export const filmClip = {
  id: DRONE_FILM.clip, label: 'La caméra suit le drone', folder: 'Complexe', duration: 11,
  cinematic: { lock: 'move', skippable: true },
  markers: [{ t: 2.5, label: 'Vise le drone' }, { t: 5, label: 'Vole avec lui' }, { t: 8, label: 'Revient à R-01' }],
  tracks: [
    { id: 'camera', type: 'camera', path: 'flow', shots: [
      { t: 0, camera: DRONE_FILM.camera },
      { t: 2.5, camera: DRONE_FILM.camera, view: { ...lens, position: [6.9, 1.8, 1.4], target: [8.2, 0.1, 0.7], follow: VALIDATED_ROBOTS.drone } },
      { t: 5, camera: DRONE_FILM.camera, view: { ...lens, position: [-0.9, 0.5, 0.9], target: [0, 0, 0], follow: VALIDATED_ROBOTS.drone, ride: VALIDATED_ROBOTS.drone } },
      { t: 8, camera: DRONE_FILM.camera, view: { ...lens, position: [-0.7, 0.45, 0.6], target: [-2, 0, 5.5], follow: 'robot', ride: VALIDATED_ROBOTS.drone } },
      { t: 11, camera: DRONE_FILM.camera, view: { ...start, position: [5.4, 0.9, 4.9], follow: 'robot' } },
    ] },
  ],
} as unknown as AnimationClip;

export default {
  entities: ({ put }) => {
    put('kit:wall-switch', DRONE_FILM.button, 'Bouton du film du drone (CAMERA-1)', [6.2, 6.907], { position: [6.2, 0.35, 6.907] }, 2);
  },
  finish: room => ({
    ...room,
    animations: {
      ...room.animations,
      clips: [...room.animations?.clips ?? [], filmClip],
      cameras: [...room.animations?.cameras ?? [], filmCamera],
    } as NonNullable<typeof room.animations>,
    reactions: [...room.reactions ?? [], {
      id: 'film-drone', label: 'Le bouton lance le film du drone', group: 'Cinématiques',
      when: [{ on: 'activated', entity: DRONE_FILM.button }], do: [{ do: 'play', clip: DRONE_FILM.clip }],
    } as unknown as NonNullable<typeof room.reactions>[number]],
  }),
} satisfies ComplexePart;
