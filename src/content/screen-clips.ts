/**
 * Short animations a flat screen or a projector plays in a loop (lot PROJ-1, docs/135): drawn by
 * the engine, no file. The painters load with the first one shown (`rendering/console/clips.ts`).
 */
export const clipIds = ['countdown', 'robot', 'test-card', 'snow', 'radar', 'wave', 'stars', 'rain', 'results'] as const;
export type ClipId = (typeof clipIds)[number];
export const clipNames: Readonly<Record<ClipId, string>> = {
  countdown: 'Décompte de film', robot: 'Petit robot qui roule', 'test-card': 'Mire de télévision', snow: 'Neige (pas de signal)',
  radar: 'Radar', wave: 'Onde d’oscilloscope', stars: 'Voyage dans les étoiles', rain: 'Pluie de caractères',
  results: 'Résultats de l’usine (diaporama)',
};
/** Pictures a second of an animation, whatever the cadence of the game. */
export const CLIP_RATE = 8;
/** Farther than this from the robot (m) an animation keeps its last picture. */
export const CLIP_RANGE = 15;
