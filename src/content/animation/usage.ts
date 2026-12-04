import { clipReferences, clipUsers, newClip } from './edit';
import type { AnimationClip, Animations } from './schema';

/**
 * What an animation is for, as the Studio sorts its library (docs/39 § 10.1). Nothing is stored:
 * the usage is read from what the clip holds and from what starts it, so it is never out of date
 * and an existing room needs no migration.
 */
export const clipUsages = ['ambience', 'mechanism', 'sequence', 'cinematic', 'robot'] as const;
export type ClipUsage = typeof clipUsages[number];

export const usageLabels: Readonly<Record<ClipUsage, readonly [label: string, description: string]>> = {
  ambience: ['Ambiance', 'Vit seule dès le début du niveau : lumières, ventilateurs, décor qui bouge.'],
  mechanism: ['Mécanismes', 'Attend un signal ou une autre animation : portes, plateformes, réactions à une action.'],
  sequence: ['Séquences', 'Enchaîne dans le temps : sons, signaux vers le câblage, attentes, autres animations.'],
  cinematic: ['Cinématiques', 'Prend la caméra ou verrouille les commandes du joueur.'],
  robot: ['Robot', 'Ce que fait R-01 : aller à un point, regarder, réagir, actionner.'],
};

type RoomLike = Parameters<typeof clipUsers>[0] & { readonly animations?: Animations | undefined };

/**
 * The usage of a clip, the first rule that fits: a camera track makes a cinematic; a robot track,
 * a robot animation (even when it locks the player's controls meanwhile); a control lock alone, a
 * cinematic; events, signals or sub-sequences, a sequence; anything a signal block or another
 * clip commands, or that does not start with the level, a mechanism; what is left starts alone
 * with the level: ambience.
 */
export function clipUsage(room: RoomLike, clip: AnimationClip): ClipUsage {
  if (clip.tracks.some(track => track.type === 'camera')) return 'cinematic';
  if (clip.tracks.some(track => track.type === 'robot')) return 'robot';
  if (clip.cinematic) return 'cinematic';
  if (clip.tracks.some(track => track.type === 'events' || track.type === 'signal' || track.type === 'sub')) return 'sequence';
  if (!clip.autoplay) return 'mechanism';
  const commanded = clipUsers(room, clip.id).some(entity => entity.mechanism?.type === 'animation') || (room.animations ? clipReferences(room.animations, clip.id).length > 0 : false);
  return commanded ? 'mechanism' : 'ambience';
}

/** Clips of a room by usage, every usage present (empty lists included), clips in document order. */
export function clipsByUsage(room: RoomLike): Record<ClipUsage, AnimationClip[]> {
  const out: Record<ClipUsage, AnimationClip[]> = { ambience: [], mechanism: [], sequence: [], cinematic: [], robot: [] };
  for (const clip of room.animations?.clips ?? []) out[clipUsage(room, clip)].push(clip);
  return out;
}

const names: Readonly<Record<ClipUsage, string>> = { ambience: 'Ambiance', mechanism: 'Mécanisme', sequence: 'Séquence', cinematic: 'Cinématique', robot: 'Robot' };

/**
 * A new clip ready for a usage: an ambience starts with the level and loops; a mechanism waits;
 * a sequence has its events track; a robot animation its robot track; a cinematic locks the
 * player's moves and, when a virtual camera is given, has its camera track.
 */
export function newClipFor(animations: Animations | undefined, usage: ClipUsage, camera?: string): AnimationClip {
  const count = (animations?.clips ?? []).length + 1;
  const label = `${names[usage]} ${count}`;
  switch (usage) {
    case 'ambience': return newClip(animations, label, { autoplay: true, loop: 'loop' });
    case 'mechanism': return newClip(animations, label);
    case 'sequence': return newClip(animations, label, { duration: 4, tracks: [{ id: 'evenements', type: 'events', enabled: true, events: [{ t: 0, do: 'sound', cue: 'click' }] }] });
    case 'robot': return newClip(animations, label, { duration: 4, tracks: [{ id: 'robot', type: 'robot', enabled: true, actions: [{ t: 0, do: 'react', mood: 'yes' }] }] });
    case 'cinematic': return newClip(animations, label, {
      duration: 4, cinematic: { lock: 'move', skippable: true },
      tracks: camera ? [{ id: 'camera', type: 'camera', enabled: true, shots: [{ t: 0, camera }], path: 'linear' }] : [],
    });
  }
}
