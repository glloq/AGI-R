import { cueForSignal, type Cue } from '../../audio/cues';
import type { Reaction } from '../../content/reactions';
import { CLERK_SOUNDS, SLIME_SOUNDS, Z_PET_SOUNDS } from '../../content/sound-cues';
import type { Entity, Room } from '../../content/room';
import { playsLoop } from '../../content/sound-loops';
import type { IconName } from '../icons';

/**
 * The types of sound points of the plan (lot SO-U4): what makes each one sound. One colour and one
 * icon per type, the same on the plan, in the tree and in the filters above the plan (the colours
 * are in sound-editor.css, under `[data-kind]`).
 */
export const soundKinds = [
  { id: 'interaction', label: 'Interaction', glyph: 'hand',
    title: 'Interaction : les objets qui sonnent quand on agit sur eux (portes, lampes, capteurs…)' },
  { id: 'continuous', label: 'Continu', glyph: 'loop',
    title: 'Continu : les sons qui se répètent sans que le joueur agisse (au démarrage du niveau ou tant qu’il est dans une zone)' },
  { id: 'zia', label: 'ZIA', glyph: 'message',
    title: 'ZIA : les haut-parleurs d’annonce, par lesquels ZIA parle' },
  { id: 'ambience', label: 'Ambiance', glyph: 'sound',
    title: 'Ambiance : les sons de décor joués une fois (au démarrage, à l’entrée d’une zone ou sur commande)' },
] as const satisfies readonly { id: string; label: string; glyph: IconName; title: string }[];

export type SoundKind = typeof soundKinds[number]['id'];

export const AMBIENCE_GROUP = 'Ambiances du Plan sonore';

type AmbienceStart = { readonly on: 'level-starts' } | { readonly on: 'turns-on'; readonly entity: string };

/** The reaction of the Plan sonore that starts an ambience speaker, if it is still as the atelier wrote it. */
export function ambienceRoute(room: Room, sourceId: string) {
  return (room.reactions ?? []).find(reaction => {
    const trigger = reaction.when[0];
    const step = reaction.do[0];
    if (reaction.group !== AMBIENCE_GROUP || reaction.once || reaction.lock || reaction.enabled === false ||
      reaction.rerun !== 'ignore' || reaction.do.length !== 1 || step?.do !== 'pulse' ||
      step.entity !== sourceId || step.also || step.input !== 'in') return false;
    if (trigger?.on !== 'level-starts' && (trigger?.on !== 'turns-on' || trigger.also)) return false;
    if (reaction.when.length === 1) return !reaction.if;
    if (reaction.when.length !== 2 || reaction.when[1]?.on !== 'every') return false;
    if (trigger.on === 'level-starts') return !reaction.if;
    const term = reaction.if?.terms[0];
    return reaction.if?.terms.length === 1 && term && 'entity' in term && 'is' in term && term.entity === trigger.entity && !term.also && term.is === true;
  });
}

/** The reaction that starts `source` on `start`, once or every `seconds` (while the zone holds, for a zone). */
export function ambienceReaction(id: string, source: Entity, start: AmbienceStart, seconds?: number): Reaction {
  const cycle = seconds !== undefined;
  return {
    id,
    label: `Ambiance · ${source.label ?? source.id}`.slice(0, 80),
    group: AMBIENCE_GROUP,
    when: cycle ? [start, { on: 'every', seconds }] : [start],
    ...(cycle && start.on === 'turns-on' ? { if: { mode: 'all', terms: [{ entity: start.entity, is: true }] } } : {}),
    do: [{ do: 'pulse', entity: source.id, input: 'in' }],
    rerun: 'ignore',
  };
}

/**
 * The type of a source. A mechanism sounds on interaction; an announcement speaker is a voice of
 * ZIA; an ambience speaker is « continu » when its reaction repeats it, « ambiance » otherwise.
 */
export function soundKindOf(room: Room, entity: Entity): SoundKind {
  // A conveyor or a machine that only hums while it runs (SONS-CACHES): « continu ».
  if (entity.mechanism?.type !== 'speaker') return cuesOf(entity).length === 0 && playsLoop(entity) ? 'continuous' : 'interaction';
  // A music in a loop (MUSIQUE-1) never stops by itself, whoever the speaker belongs to.
  if (entity.mechanism.music?.loop) return 'continuous';
  if (entity.soundPurpose !== 'ambience') return 'zia';
  // A sound point (SO-U6): its background noise never stops.
  if (entity.soundLoop) return 'continuous';
  return ambienceRoute(room, entity.id)?.when[1]?.on === 'every' ? 'continuous' : 'ambience';
}

/** The sounds a source can make: one per signal it gives (on, off), without doubles. */
export function cuesOf(entity: Entity): Cue[] {
  if (entity.slime) return Object.entries(SLIME_SOUNDS).filter(([event]) => entity.slime!.laser || (event !== 'aims' && event !== 'fires')).map(([, cue]) => cue);
  if (entity.mechanism?.type === 'clerk') return [...Object.values(CLERK_SOUNDS), cueForSignal(entity, true)!];
  if (entity.mechanism?.type === 'z-pet') return Object.values(Z_PET_SOUNDS);
  return [...new Set([cueForSignal(entity, true), cueForSignal(entity, false)])]
    .filter((cue): cue is Cue => cue !== undefined);
}

/** The sounds of the engine, by name. */
export const SOUND_NAMES: Readonly<Record<Cue, string>> = {
  click: 'Clic', 'door-open': 'Ouverture', 'door-close': 'Fermeture', unlock: 'Déverrouillage',
  success: 'Validation', error: 'Erreur', thud: 'Choc', insert: 'Insertion', lift: 'Levage',
  detect: 'Détection', shutter: 'Obturateur', lamp: 'Lampe', hop: 'Saut', chime: 'Carillon', laser: 'Tir laser',
};

/** The sound a source has of its own, that no engine sound is (docs/199); undefined: the engine's. */
export const ownSoundName = (entity: Entity, cue: Cue) => (entity.mechanism?.type !== 'z-pet' ? undefined : cue === Z_PET_SOUNDS.voice ? 'Voix du Z-PET' : 'Petits moteurs');
/** The name of the sound of origin of a source. */
export const originName = (entity: Entity, cue: Cue) => ownSoundName(entity, cue) ?? SOUND_NAMES[cue];

const USAGES: Readonly<Record<Cue, string>> = {
  click: 'À chaque manœuvre', 'door-open': 'À l’ouverture', 'door-close': 'À la fermeture', unlock: 'Au déverrouillage',
  success: 'À la validation', error: 'À l’erreur', thud: 'À l’appui (choc)', insert: 'À l’insertion', lift: 'À chaque déplacement',
  detect: 'À la détection', shutter: 'À l’impression', lamp: 'À l’allumage', hop: 'Au saut', chime: 'Avant l’annonce', laser: 'Au tir',
};

/**
 * The objects the atelier Sons lists (SONS-CACHES, greg 2026-12-21: no sound may stay hidden):
 * a sound on a signal, a loop in the game (a conveyor's rub included) or machine phases.
 */
export function isSoundSource(entity: Entity) {
  return cuesOf(entity).length > 0 || playsLoop(entity) || Object.keys(entity.soundEvents ?? {}).length > 0;
}

/** The usage of a sound of a source: when it plays, in the author's words (lot SO-U3). */
export function usageOf(entity: Entity, cue: Cue) {
  if (entity.slime) return cue === SLIME_SOUNDS.sees ? 'Quand il voit R-01' : cue === SLIME_SOUNDS.touches ? 'Quand il touche R-01' : cue === SLIME_SOUNDS.jumps ? 'Quand il saute' : cue === SLIME_SOUNDS.aims ? 'Quand il vise R-01' : cue === SLIME_SOUNDS.fires ? 'Quand il tire' : 'Quand il est rentré chez lui';
  if (entity.mechanism?.type === 'clerk') return cue === CLERK_SOUNDS.arrives ? 'Quand R-01 arrive au guichet' : cue === CLERK_SOUNDS.stamps ? 'Quand il tamponne' : cue === CLERK_SOUNDS.denied ? 'Quand il refuse le dossier' : 'Quand le dossier est validé';
  if (entity.mechanism?.type === 'z-pet') return cue === Z_PET_SOUNDS.voice ? 'Quand il parle' : 'Quand il bouge';
  return cue === 'chime' && entity.soundPurpose === 'ambience' ? 'À chaque lecture de l’ambiance' : USAGES[cue];
}

/** The author changed how this source sounds (a sound, its volume, its reach or what walls let through). */
export function soundTuned(entity: Entity) {
  return entity.soundCues !== undefined || entity.soundGain !== undefined ||
    entity.soundReach !== undefined || entity.soundTransmission !== undefined ||
    (entity.mechanism?.type !== 'speaker' && (entity.soundLoop !== undefined || entity.soundEvents !== undefined));
}
