import { liftRiders } from '../lift-cabin';
import { playedReactions } from '../reaction-blocks';
import { walkSteps, type Reaction, type Step } from '../reactions';
import { ridersOf } from '../riders';
import { behaviour as findBehaviour, validParam } from './behaviours';
import { properties, validValue, type AnimationTarget } from './properties';
import { ANIMATION_LIMITS, type AnimationClip, type Animations, type AnimationTrack, type CameraView } from './schema';

type Issue = (path: (string | number)[], message: string) => void;
/** Structural view of a room entity and of a room (no import cycle with the room schema). */
type EntityLike = AnimationTarget & { readonly mechanism?: { readonly type: string; readonly clip?: string; readonly read?: string; readonly channel?: string | undefined } | undefined };
interface RoomLike<E extends EntityLike = EntityLike> {
  readonly entities: readonly E[];
  readonly links: readonly { readonly from: string; readonly to: string }[];
  readonly animations?: Animations | undefined;
  readonly reactions?: readonly { readonly do: readonly Step[] }[] | undefined;
}

/** Clips played inside `clip` by its sub tracks, directly. */
const subClips = (clip: AnimationClip) => clip.tracks.flatMap(track => (track.type === 'sub' ? [track.clip] : []));

/** Depth of the sub-clip tree under `id`, or Infinity when a clip ends up inside itself. */
function subDepth(clips: ReadonlyMap<string, AnimationClip>, id: string, open = new Set<string>()): number {
  if (open.has(id)) return Infinity;
  const clip = clips.get(id);
  if (!clip) return 0;
  open.add(id);
  const depth = Math.max(0, ...subClips(clip).map(sub => 1 + subDepth(clips, sub, open)));
  open.delete(id);
  return depth;
}

/** Whether `clip` (with its sub-clips) waits on something the simulation decides. */
function waits(clips: ReadonlyMap<string, AnimationClip>, clip: AnimationClip, seen = new Set<string>()): boolean {
  if (seen.has(clip.id)) return false;
  seen.add(clip.id);
  return clip.tracks.some(track => track.type === 'robot' ||
    (track.type === 'events' && track.events.some(event => event.do === 'wait' || event.do === 'wait-clip')) ||
    (track.type === 'sub' && clips.has(track.clip) && waits(clips, clips.get(track.clip)!, seen)));
}


/**
 * Checks the animation block against the room: every reference resolves, every value has the
 * type and range of its property, no clip contains itself. Called by the room schema, so an
 * invalid animation never reaches the simulation, the view or an export. `kindOf` gives the
 * signal kind of an entity's output (from the ports table of the room schema).
 */
export function validateAnimations<E extends EntityLike>(room: RoomLike<E>, kindOf: (entity: E) => 'boolean' | 'number' | undefined, issue: Issue) {
  const animations = room.animations;
  const entities = new Map(room.entities.map(entity => [entity.id, entity]));
  const clips = new Map((animations?.clips ?? []).map(clip => [clip.id, clip]));
  const cameras = new Set((animations?.cameras ?? []).map(camera => camera.id));
  const linked = new Set(room.links.map(link => link.to));

  // Blocks of the signal graph that drive or read a clip.
  const controllers = new Map<string, string>();
  room.entities.forEach((entity, index) => {
    const mechanism = entity.mechanism;
    if (mechanism?.type !== 'animation' && mechanism?.type !== 'animation-state' && mechanism?.type !== 'animation-value') return;
    const path = ['entities', index, 'mechanism'];
    const clipId = mechanism.clip ?? '';
    const clip = clips.get(clipId);
    if (!clip) return issue([...path, 'clip'], 'Animation inconnue.');
    if (mechanism.type === 'animation') {
      if (controllers.has(clipId)) issue([...path, 'clip'], 'Une animation n’a qu’un contrôleur : reliez plusieurs signaux par des portes logiques.');
      controllers.set(clipId, entity.id);
      return;
    }
    if (mechanism.read !== 'channel') {
      if (mechanism.channel !== undefined) issue([...path, 'channel'], 'Le nom de signal ne sert qu’à la lecture « signal de l’animation ».');
      return;
    }
    const kind = mechanism.type === 'animation-state' ? 'boolean' : 'number';
    const found = clip.tracks.find(track => track.type === 'signal' && track.channel === mechanism.channel);
    if (!found || found.type !== 'signal') issue([...path, 'channel'], 'Cette animation n’a pas de piste de signal de ce nom.');
    else if (found.kind !== kind) issue([...path, 'channel'], kind === 'boolean' ? 'Ce signal est un nombre : lisez-le avec un bloc « valeur d’animation ».' : 'Ce signal est un oui/non : lisez-le avec un bloc « état d’animation ».');
  });

  if (!animations) return;
  /** What a view looks at, and what carries it, are in the room. */
  const checkView = (view: CameraView, path: (string | number)[]) => {
    if (view.follow !== undefined && view.follow !== 'robot' && !entities.has(view.follow)) issue([...path, 'follow'], 'La caméra suit un objet absent du niveau.');
    if (view.ride !== undefined && view.ride !== 'robot' && !entities.has(view.ride)) issue([...path, 'ride'], 'La caméra se déplace avec un objet absent du niveau.');
  };
  const cameraIds = new Set<string>();
  animations.cameras.forEach((camera, index) => {
    if (cameraIds.has(camera.id)) issue(['animations', 'cameras', index, 'id'], 'Deux caméras portent le même identifiant.');
    cameraIds.add(camera.id);
    checkView(camera, ['animations', 'cameras', index]);
  });

  // Gestures of R-01 (docs/36 § 12): one id each.
  const gestures = new Set<string>();
  (animations.gestures ?? []).forEach((gesture, index) => {
    if (gestures.has(gesture.id)) issue(['animations', 'gestures', index, 'id'], 'Deux gestes portent le même identifiant.');
    gestures.add(gesture.id);
  });

  const clipIds = new Set<string>();
  animations.clips.forEach((clip, clipIndex) => {
    const at = ['animations', 'clips', clipIndex];
    if (clipIds.has(clip.id)) issue([...at, 'id'], 'Deux animations portent le même identifiant.');
    clipIds.add(clip.id);
    const depth = subDepth(clips, clip.id);
    if (depth === Infinity) issue([...at, 'tracks'], 'Une animation ne peut pas se contenir elle-même (sous-séquences en boucle).');
    else if (depth > ANIMATION_LIMITS.sub) issue([...at, 'tracks'], `Pas plus de ${ANIMATION_LIMITS.sub} niveaux de sous-séquences.`);
    if (clip.cinematic?.skippable && waits(clips, clip)) issue([...at, 'cinematic', 'skippable'], 'Une cinématique qui attend un signal ou fait agir le robot ne peut pas être passée : son état final dépend de la partie.');
    if (clip.repeat !== undefined && clip.loop === 'none') issue([...at, 'repeat'], 'Le nombre de lectures ne vaut que pour une animation en boucle.');
    clip.markers?.forEach((marker, index) => {
      if (marker.t > clip.duration) issue([...at, 'markers', index, 't'], 'Repère après la fin de l’animation.');
    });
    const trackIds = new Set<string>();
    const channels = new Set<string>();
    let cameraTracks = 0;
    let robotTracks = 0;
    clip.tracks.forEach((track, trackIndex) => {
      const path = [...at, 'tracks', trackIndex];
      if (trackIds.has(track.id)) issue([...path, 'id'], 'Deux pistes de cette animation portent le même identifiant.');
      trackIds.add(track.id);
      const late = (t: number, where: (string | number)[]) => {
        if (t > clip.duration + 1e-9) issue([...path, ...where], 'Après la fin de l’animation.');
      };
      const ordered = (times: readonly number[], field: string) => {
        times.forEach((t, index) => {
          late(t, [field, index, 't']);
          if (index > 0 && t < times[index - 1]!) issue([...path, field, index, 't'], 'Les temps d’une piste se suivent dans l’ordre.');
        });
      };
      if (track.type === 'keys' || track.type === 'behaviour') checkTargets(track, path);
      switch (track.type) {
        case 'keys': {
          ordered(track.keys.map(({ t }) => t), 'keys');
          const definition = properties[track.property];
          track.keys.forEach((key, index) => {
            if (!validValue(track.property, key.v)) issue([...path, 'keys', index, 'v'], `Valeur hors du domaine de « ${definition.label} ».`);
            if (key.ease !== undefined && key.ease !== 'step' && definition.easings === 'step') issue([...path, 'keys', index, 'ease'], 'Cette propriété change d’un coup : pas d’interpolation.');
          });
          if (track.turn !== undefined && track.property !== 'transform.rotation') issue([...path, 'turn'], 'Le sens de rotation ne vaut que pour une rotation.');
          if (track.path !== undefined && track.property !== 'motion.offset') issue([...path, 'path'], 'Le chemin adouci ne vaut que pour un déplacement.');
          break;
        }
        case 'behaviour': {
          const found = findBehaviour(track.behaviour);
          if (!found) {
            issue([...path, 'behaviour'], 'Comportement inconnu.');
            break;
          }
          if (found.type !== properties[track.property].type || !properties[track.property].procedural) issue([...path, 'behaviour'], `« ${found.label} » ne s’applique pas à « ${properties[track.property].label} ».`);
          for (const [name, value] of Object.entries(track.params)) {
            const definition = found.params.find(param => param.id === name);
            if (!definition) issue([...path, 'params', name], 'Paramètre inconnu de ce comportement.');
            else if (!validParam(definition, value)) issue([...path, 'params', name], `« ${definition.label} » : valeur hors limites.`);
          }
          late(track.start, ['start']);
          if (track.end !== undefined) {
            late(track.end, ['end']);
            if (track.end <= track.start) issue([...path, 'end'], 'La fin du comportement suit son début.');
          }
          break;
        }
        case 'signal':
          ordered(track.keys.map(({ t }) => t), 'keys');
          if (channels.has(track.channel)) issue([...path, 'channel'], 'Deux pistes de signal portent le même nom.');
          channels.add(track.channel);
          track.keys.forEach((key, index) => {
            if (typeof key.v !== track.kind) issue([...path, 'keys', index, 'v'], track.kind === 'boolean' ? 'Ce signal est un oui/non.' : 'Ce signal est un nombre.');
          });
          break;
        case 'events':
          track.events.forEach((event, index) => {
            late(event.t, ['events', index, 't']);
            if ('clip' in event) {
              if (!clips.has(event.clip)) issue([...path, 'events', index, 'clip'], 'Animation inconnue.');
              else if (event.clip === clip.id && event.do !== 'stop' && event.do !== 'reset') issue([...path, 'events', index, 'clip'], 'Une animation ne s’attend ni ne se lance elle-même.');
            }
            if (event.do === 'wait') {
              const entity = entities.get(event.signal);
              if (!entity || kindOf(entity) !== 'boolean') issue([...path, 'events', index, 'signal'], 'L’attente désigne un objet du niveau qui donne un signal oui/non.');
            }
          });
          break;
        case 'camera':
          if (++cameraTracks > 1) issue(path, 'Une animation n’a qu’une piste caméra.');
          ordered(track.shots.map(({ t }) => t), 'shots');
          track.shots.forEach((shot, index) => {
            if (!cameras.has(shot.camera)) issue([...path, 'shots', index, 'camera'], 'Caméra inconnue.');
            if (shot.view) checkView(shot.view, [...path, 'shots', index, 'view']);
          });
          break;
        case 'robot':
          if (++robotTracks > 1) issue(path, 'Une animation n’a qu’une piste robot.');
          ordered(track.actions.map(({ t }) => t), 'actions');
          track.actions.forEach((action, index) => {
            if (action.do === 'interact' && !entities.has(action.entity)) issue([...path, 'actions', index, 'entity'], 'Objet absent du niveau.');
            if (action.do === 'gesture' && !gestures.has(action.gesture)) issue([...path, 'actions', index, 'gesture'], 'Ce geste de R-01 n’existe pas (volet « Robot » › Gestes).');
          });
          break;
        case 'sub': {
          late(track.at, ['at']);
          const sub = clips.get(track.clip);
          if (!sub) issue([...path, 'clip'], 'Animation inconnue.');
          else if (sub.tracks.some(inner => inner.type === 'camera' || inner.type === 'robot')) issue([...path, 'clip'], 'Une sous-séquence ne porte ni caméra ni actions du robot : placez-les dans la séquence principale.');
          break;
        }
      }
    });
  });

  function checkTargets(track: Extract<AnimationTrack, { type: 'keys' | 'behaviour' }>, path: (string | number)[]) {
    const definition = properties[track.property];
    const seen = new Set<string>();
    track.targets.forEach((target, index) => {
      const entity = entities.get(target);
      if (seen.has(target)) issue([...path, 'targets', index], 'Cible citée deux fois.');
      seen.add(target);
      if (!entity) return issue([...path, 'targets', index], 'Cible absente du niveau.');
      const reason = definition.unavailable(entity, linked.has(target));
      if (reason) issue([...path, 'targets', index], `« ${definition.label} » : ${reason}`);
    });
    if (track.blend === 'add' && !definition.additive) issue([...path, 'blend'], 'Cette propriété ne s’additionne pas.');
    if (track.pivot !== undefined && track.property !== 'transform.rotation' && track.property !== 'transform.scale') issue([...path, 'pivot'], 'Le pivot ne vaut que pour une rotation ou une échelle.');
    if ((track.property === 'model.part') !== (track.part !== undefined)) issue([...path, 'part'], track.part === undefined ? 'Nommez la pièce ou le clip du modèle.' : 'La pièce ne vaut que pour « Pièce articulée ».');
  }
}

export interface AnimationConflict {
  readonly target: string;
  readonly property: string;
  /** Clip and track of each writer, in document order. */
  readonly writers: readonly { readonly clip: string; readonly track: string; readonly priority: number }[];
  /** `same-clip`: two tracks of one clip; `priority`: clips of different priorities; `order`: same priority, the last started wins. */
  readonly kind: 'same-clip' | 'priority' | 'order';
}

/**
 * Properties written by more than one track that do not add up. Not an error: priorities and
 * exclusive groups decide at play time. The Studio lists them so the author decides knowingly.
 */
export function animationConflicts(room: RoomLike): AnimationConflict[] {
  const writers = new Map<string, { clip: AnimationClip; track: string }[]>();
  for (const clip of room.animations?.clips ?? []) {
    for (const track of clip.tracks) {
      if ((track.type !== 'keys' && track.type !== 'behaviour') || !track.enabled || track.blend === 'add') continue;
      for (const target of track.targets) {
        const key = `${target}\n${track.property}${track.part ? `\n${track.part}` : ''}`;
        writers.set(key, [...writers.get(key) ?? [], { clip, track: track.id }]);
      }
    }
  }
  const conflicts: AnimationConflict[] = [];
  for (const [key, list] of writers) {
    if (list.length < 2) continue;
    // Clips of one exclusive group never play together: no conflict between them.
    const groups = new Set(list.map(({ clip }) => clip.exclusive?.group ?? `\n${clip.id}`));
    const sameClip = new Set(list.map(({ clip }) => clip.id)).size < list.length;
    if (groups.size < 2 && !sameClip) continue;
    const [target, property] = key.split('\n') as [string, string];
    const priorities = new Set(list.map(({ clip }) => clip.priority));
    conflicts.push({
      target, property, kind: sameClip ? 'same-clip' : priorities.size > 1 ? 'priority' : 'order',
      writers: list.map(({ clip, track }) => ({ clip: clip.id, track, priority: clip.priority })),
    });
  }
  return conflicts;
}

const FOLLOWING = new Set(['light', 'articulated', 'decal', 'conveyor']);
/**
 * Whether the visual of an entity follows the animated entity it is attached to. Not when
 * something else already decides where it is: a mechanism that moves it, the gripper, a cart.
 * Only the visual follows, except the obstacle of a plain solid whose parent turns (`turning.ts`).
 */
export function followsParent(entity: AnimationTarget): boolean {
  if (entity.structure || entity.grippable || entity.mount) return false;
  return !entity.mechanism || FOLLOWING.has(entity.mechanism.type);
}

/**
 * Entities whose visual an animation moves, shows, turns or recolours: the view gives each its
 * own object instead of merging it into the static batches. Children (`parent`) of an entity
 * that turns or moves follow it, so they are animated too.
 */
export function animatedEntities(room: RoomLike): Set<string> {
  const found = new Set<string>();
  for (const clip of room.animations?.clips ?? []) {
    for (const track of clip.tracks) {
      if (track.type === 'keys' || track.type === 'behaviour') for (const target of track.targets) found.add(target);
    }
  }
  // The steps « Animer », « Mouvement continu » and « Mouvement enregistré » of a reaction are clips as well.
  for (const reaction of playedReactions((room.reactions ?? []) as readonly Reaction[]).reactions) for (const { step } of walkSteps(reaction.do)) if (step.do === 'animate' || step.do === 'motion' || step.do === 'behave') found.add(step.entity);
  // Moving platforms (v93, lot P-2) are played as clips too.
  for (const entity of room.entities) if ((entity as { route?: unknown }).route || (entity as { trap?: unknown }).trap || (entity as { spin?: unknown }).spin) found.add(entity.id);
  // The walls and roof of a lift's cabin ride it (lot ASC-1).
  for (const id of liftRiders(room.entities as Parameters<typeof liftRiders>[0]).keys()) found.add(id);
  // The decor on something R-01 moves goes along with it (PORTER-1).
  for (const id of ridersOf(room.entities as Parameters<typeof ridersOf>[0]).keys()) found.add(id);
  if (!found.size) return found;
  for (let grown = true; grown;) {
    grown = false;
    for (const entity of room.entities) {
      if (entity.parent !== undefined && found.has(entity.parent) && !found.has(entity.id) && followsParent(entity)) {
        found.add(entity.id);
        grown = true;
      }
    }
  }
  return found;
}
