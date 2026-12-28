import { robotStartOf } from './robot-start';
import { properties, type AnimationTarget } from './properties';
import type { AnimationClip, Animations } from './schema';
import { gestureDuration } from './gesture';
import type { Step } from '../reactions';
import { roomObstacles, routeBlocks, standsIn, type SolidLike } from './robot-route-check';
import { clipStarters } from './clip-starters';
import { turnedObstacles, turns, turnsInPlace, type Turnable } from './turning';

/**
 * What an author should know about the animations of a room, said in their words, each remark
 * with the gesture that settles it (docs/39 § 10.5). None of this is an error of the document: a
 * room with remarks saves and plays. They are the silent cases: an animation nothing starts, a
 * solid that changes size at the picture while its obstacle does not.
 */
export type AdviceKind = 'never-starts' | 'no-start-wire' | 'nothing-played' | 'solid-turn' | 'solid-hidden' | 'gesture-cut' | 'out-of-reach' | 'route-blocked' | 'start-inside';

export interface AnimationAdvice {
  readonly kind: AdviceKind;
  readonly clip: string;
  /** The track to open, when the remark is about one. */
  readonly track?: string;
  /** The object the remark is about: the block of the wiring left without a start, or the object in the way of a route. */
  readonly entity?: string;
  /** The action of the robot track the remark is about (its index in the track). */
  readonly action?: number;
  /** What happens, as the author would say it. */
  readonly text: string;
  /** The gesture that settles it. */
  readonly fix: string;
}

type EntityLike = AnimationTarget & {
  readonly label: string; readonly mechanism?: { readonly type: string; readonly clip?: string } | undefined; readonly position?: readonly number[];
  readonly size?: readonly number[]; readonly shape?: string | undefined; readonly mesh?: { readonly robot?: boolean | undefined } | undefined;
};
interface RoomLike {
  readonly robotScale?: number;
  readonly spawn?: readonly number[];
  /** Reactions: the objects their mouvements move are no fixed obstacle for the route. */
  readonly reactions?: readonly { readonly id?: string; readonly label?: string; readonly enabled?: boolean | undefined; readonly do: readonly Step[] }[] | undefined;
  /** Programs of the terminal: one may start an animation too. */
  readonly terminals?: readonly { readonly id?: string; readonly label?: string }[] | undefined;
  readonly entities: readonly EntityLike[];
  readonly links: readonly { readonly from: string; readonly to: string; readonly input?: string | undefined }[];
  readonly animations?: Animations | undefined;
}

/** Seconds as the author reads them (decimal comma, to the hundredth). */
const round = (seconds: number) => String(Math.round(seconds * 100) / 100).replace('.', ',');
const quoted = (labels: readonly string[]) => labels.map(label => `« ${label} »`).join(', ');
/** Opacity under which a visual counts as hidden. */
const UNSEEN = 0.05;

/** Clips another clip starts: a « Lancer » event, or a sub-sequence that plays them. */
function startedByClips(animations: Animations): Set<string> {
  const started = new Set<string>();
  for (const clip of animations.clips) {
    for (const track of clip.tracks) {
      if (!track.enabled) continue;
      if (track.type === 'sub' && track.clip !== clip.id) started.add(track.clip);
      if (track.type === 'events') for (const event of track.events) if (event.do === 'play' && event.clip !== clip.id) started.add(event.clip);
    }
  }
  return started;
}

/** Whether a track of keys ever hides its targets: a « Visible » key off, an opacity key at nothing. */
function hides(track: Extract<AnimationClip['tracks'][number], { type: 'keys' }>): boolean {
  if (track.property === 'visible') return track.keys.some(key => key.v === false);
  if (track.property === 'material.opacity') return track.keys.some(key => typeof key.v === 'number' && key.v <= UNSEEN);
  return false;
}

/**
 * Gestures of R-01 cut short on a robot track (docs/36 § 12.7): a gesture, or a reaction of the
 * same weight (all but « surprise »), that comes before the gesture before it has ended replaces
 * it. Only between two actions with nothing that holds the track in between (« Aller à »,
 * « Tourner » wait for the robot): there the times on the track are the times played.
 */
function cutGestures(track: Extract<AnimationClip['tracks'][number], { type: 'robot' }>, gestures: NonNullable<Animations['gestures']>) {
  const cuts: { gesture: string; by: string; end: number; at: number }[] = [];
  let open: { gesture: string; end: number } | undefined;
  for (const action of [...track.actions].sort((a, b) => a.t - b.t)) {
    if (action.do === 'goto' || action.do === 'turn') { open = undefined; continue; }
    const cutter = action.do === 'gesture' ? gestures.find(item => item.id === action.gesture)?.label ?? action.gesture
      : action.do === 'react' && action.mood !== 'surprise' ? `la réaction « ${action.mood} »` : undefined;
    if (cutter === undefined) continue;
    if (open && action.t < open.end - 1e-6) cuts.push({ gesture: open.gesture, by: action.do === 'gesture' ? `« ${cutter} »` : cutter, end: open.end, at: action.t });
    const made = action.do === 'gesture' ? gestures.find(item => item.id === action.gesture) : undefined;
    open = made ? { gesture: made.label, end: action.t + gestureDuration(made) } : undefined;
  }
  return cuts;
}

/**
 * What the robot remarks need to know of R-01 (runtime/robot.ts, `robotDimensions`, and the step
 * of runtime/terrain.ts): metres. Without the body (`radius`, `height`, `step`), routes are not read.
 */
export interface RobotReach {
  readonly reach: number;
  readonly eyeHeight: number;
  readonly radius?: number;
  readonly height?: number;
  readonly step?: number;
}

/**
 * « Actionner » out of reach on a robot track (docs/39 § 10.3): where the route of the track leaves
 * R-01 when the action comes (the start, then each « Aller à » destination, in the track's order),
 * the object is further from its eye than its arm reaches. The game refuses it there. The robot
 * stops before a solid destination, so a destination on the object itself is taken as reached.
 */
function outOfReach(start: readonly number[], track: Extract<AnimationClip['tracks'][number], { type: 'robot' }>, entities: ReadonlyMap<string, EntityLike>, robot: RobotReach) {
  const far: { t: number; label: string; distance: number; index: number }[] = [];
  let here: readonly [number, number] = [start[0]!, start[2]!];
  let target: string | undefined;
  for (const [action, index] of track.actions.map((item, at) => [item, at] as const).sort(([a], [b]) => a.t - b.t)) {
    if (action.do === 'goto') {
      here = action.to;
      // « Objet sélectionné » writes the object's place, to the centimetre.
      target = [...entities.values()].find(entity => entity.position && Math.abs(entity.position[0]! - action.to[0]) <= 0.006 && Math.abs(entity.position[2]! - action.to[1]) <= 0.006)?.id;
      continue;
    }
    if (action.do !== 'interact' || action.entity === target) continue;
    const entity = entities.get(action.entity);
    if (!entity?.position) continue;
    const distance = Math.hypot(entity.position[0]! - here[0], entity.position[1]! - (start[1]! + robot.eyeHeight), entity.position[2]! - here[1]);
    if (distance > robot.reach + 1e-6) far.push({ t: action.t, label: entity.label, distance, index });
  }
  return far;
}

/**
 * The remarks on the animations of a room, clip by clip in document order. With `robot`, the
 * actions of R-01 that its route leaves out of reach are said too (the editor knows the robot).
 */
export function animationAdvice(room: RoomLike, robot?: RobotReach): AnimationAdvice[] {
  const animations = room.animations;
  if (!animations) return [];
  const entities = new Map(room.entities.map(entity => [entity.id, entity]));
  const turned = turnedObstacles(room.entities as readonly Turnable[], room.animations?.clips ?? []);
  const started = startedByClips(animations);
  // A reaction of « Orchestrer » or the terminal starting it counts too (ANIMER-2a): no false « never ».
  for (const [clip, by] of clipStarters(room)) if (by.some(starter => !starter.off)) started.add(clip);
  // The fixed solids a route may cross (only when the editor gave the robot's body).
  const body = robot?.radius !== undefined && robot.height !== undefined && robot.step !== undefined ? { radius: robot.radius, height: robot.height, step: robot.step } : undefined;
  const obstacles = body && room.spawn ? roomObstacles({ ...room, spawn: room.spawn, entities: room.entities.filter((entity): entity is EntityLike & SolidLike => entity.position !== undefined && entity.size !== undefined) }, body) : undefined;
  const advice: AnimationAdvice[] = [];
  for (const clip of animations.clips) {
    const name = `« ${clip.label} »`;
    const live = clip.tracks.filter(track => track.enabled);
    if (!live.length) {
      advice.push({
        kind: 'nothing-played', clip: clip.id,
        text: clip.tracks.length ? `${name} n’a que des pistes désactivées : elle ne change rien.` : `${name} n’a aucune piste : elle ne change rien.`,
        fix: clip.tracks.length ? 'Réactivez une piste (l’œil en tête de piste), ou supprimez l’animation.' : 'Ajoutez une piste (« + Piste », ou un comportement), ou supprimez l’animation.',
      });
    }
    // One thing at a time: an animation that changes nothing yet is not told it never starts.
    if (live.length && !clip.autoplay && !started.has(clip.id)) {
      const controllers = room.entities.filter(entity => entity.mechanism?.type === 'animation' && entity.mechanism.clip === clip.id);
      // « Démarrer » starts it; a wire on « Avancement » places it without any start.
      const wired = controllers.some(controller => room.links.some(link => link.to === controller.id && (link.input === 'start' || link.input === 'progress')));
      if (!controllers.length) {
        advice.push({
          kind: 'never-starts', clip: clip.id,
          text: `Rien ne lance ${name} : elle ne jouera jamais.`,
          fix: 'Cochez « Démarre avec le niveau », ou reliez-la à un bouton ou à un capteur.',
        });
      } else if (!wired) {
        advice.push({
          kind: 'no-start-wire', clip: clip.id, entity: controllers[0]!.id,
          text: `${name} a un contrôleur (${quoted(controllers.map(entity => entity.label))}), mais aucun signal n’arrive sur « Démarrer » : elle ne jouera jamais.`,
          fix: 'Reliez « Démarrer » à un bouton ou à un capteur, ou cochez « Démarre avec le niveau ».',
        });
      }
    }
    for (const track of live) {
      if (track.type !== 'robot' || !animations.gestures?.length) continue;
      for (const cut of cutGestures(track, animations.gestures)) {
        advice.push({
          kind: 'gesture-cut', clip: clip.id, track: track.id,
          text: `Dans ${name}, le geste « ${cut.gesture} » est coupé à ${round(cut.at)} s par ${cut.by} : il durerait jusqu’à ${round(cut.end)} s.`,
          fix: `Placez l’action suivante à ${round(cut.end)} s ou plus tard, ou raccourcissez « ${cut.gesture} » (volet « Robot » › Gestes › Durée).`,
        });
      }
    }
    for (const track of live) {
      if (track.type !== 'robot' || !robot || !room.spawn) continue;
      for (const far of outOfReach(robotStartOf(clip, room.spawn).position, track, entities, robot)) {
        advice.push({
          kind: 'out-of-reach', clip: clip.id, track: track.id, action: far.index,
          text: `Dans ${name}, à ${round(far.t)} s, R-01 actionne « ${far.label} » à ${round(far.distance)} m de son œil, là où son trajet le mène : il n’atteint qu’à ${round(robot.reach)} m, l’action sera refusée.`,
          fix: `« Approcher » place un « Aller à » sur « ${far.label} » juste avant ; ou posez-le vous-même (volet « Robot » › « Objet sélectionné »).`,
        });
      }
    }
    // A supposed start inside a fixed solid: the route and the remarks start where R-01 cannot be.
    const robotTrack = live.find(track => track.type === 'robot');
    const inside = clip.robotFrom && robotTrack && obstacles ? standsIn(clip.robotFrom.at, obstacles, body!.radius) : undefined;
    if (inside) {
      advice.push({
        kind: 'start-inside', clip: clip.id, track: robotTrack!.id, entity: inside.id,
        text: `Le départ supposé de R-01 dans ${name} est dans « ${inside.label} » : il ne peut pas s’y trouver, le trajet dessiné et les remarques partent d’un point faux.`,
        fix: `« Devant l’objet » le pose devant « ${inside.label} », tourné vers lui ; ou réglez X et Z (volet « Robot » › Départ supposé).`,
      });
    }
    for (const track of live) {
      if (track.type !== 'robot' || !obstacles || !room.spawn) continue;
      for (const block of routeBlocks(robotStartOf(clip, room.spawn).position, track, obstacles, body!)) {
        advice.push({
          kind: 'route-blocked', clip: clip.id, track: track.id, action: block.index, entity: block.entity,
          text: block.inside
            ? `Dans ${name}, à ${round(block.t)} s, la destination de « Aller à » est dans « ${block.label} » : R-01 ne l’atteindra pas, il attendra la fin de sa patience.`
            : `Dans ${name}, à ${round(block.t)} s, « Aller à » mène R-01 tout droit à travers « ${block.label} » : il s’y arrêtera et attendra la fin de sa patience.`,
          fix: block.inside
            ? `Déplacez la destination hors de « ${block.label} » (glissez son piquet dans la vue, ou « Dans la vue »).`
            : `« Contourner » ajoute un « Aller à » par le coin de « ${block.label} » juste avant ; ou glissez la destination dans la vue.`,
        });
      }
    }
    for (const track of live) {
      if (track.type !== 'keys' && track.type !== 'behaviour') continue;
      // The obstacle of a plain solid turns with it (docs/224): only the others are worth a word.
      const still = track.property === 'transform.rotation' && !turns(track);
      const kept = track.property === 'transform.rotation' ? track.targets.filter(target => !still && !turned?.solids.has(target)) : track.targets;
      const found = kept.flatMap(target => { const entity = entities.get(target); return entity?.solid ? [entity] : []; });
      const wheels = track.property === 'transform.rotation' ? found.filter(entity => turnsInPlace(entity as Turnable, track)) : [];
      if (wheels.length) {
        const one = wheels.length === 1;
        advice.push({
          kind: 'solid-turn', clip: clip.id, track: track.id,
          text: `${quoted(wheels.map(({ label }) => label))} ${one ? 'tourne sur lui-même' : 'tournent sur eux-mêmes'} dans ${name} : ${one ? 'son obstacle, une boîte carrée' : 'leurs obstacles, des boîtes carrées'} autour de cet axe, ${one ? 'reste le même' : 'restent les mêmes'} à tous les angles.`,
          fix: 'Rien à faire pour une roue ou un engrenage. Pour des bras ou des pales entre lesquels R-01 passe, dessinez-les dans Construire (« Dessiner les boîtes ») : chaque boîte tournera.',
        });
      }
      const solids = found.filter(entity => !wheels.includes(entity)).map(({ label }) => label);
      if (!solids.length) continue;
      const one = solids.length === 1;
      if (track.property === 'transform.rotation' || track.property === 'transform.scale') {
        const what = track.property === 'transform.rotation' ? 'tourne' : 'change de taille';
        advice.push({
          kind: 'solid-turn', clip: clip.id, track: track.id,
          text: `${quoted(solids)} ${one ? `est solide et ${what}` : `sont solides et ${what === 'tourne' ? 'tournent' : 'changent de taille'}`} à l’image seulement dans ${name} : ${one ? 'son obstacle reste' : 'leurs obstacles restent'} où le niveau ${one ? 'le' : 'les'} pose, le robot ${one ? 'le' : 'les'} heurtera au même endroit.`,
          fix: `Sans gêne si ${one ? 'l’objet' : 'chaque objet'} reste hors du passage. Pour ouvrir un passage, animez ${one ? 'son' : 'leur'} « ${properties['motion.offset'].label} » (simulé : l’obstacle suit), ou posez une porte du catalogue.`,
        });
      } else if (track.type === 'keys' && hides(track)) {
        advice.push({
          kind: 'solid-hidden', clip: clip.id, track: track.id,
          text: `${quoted(solids)} ${one ? 'est solide et disparaît' : 'sont solides et disparaissent'} à l’image dans ${name} : ${one ? 'l’obstacle reste, invisible' : 'les obstacles restent, invisibles'}.`,
          fix: `Écartez ${one ? 'l’objet' : 'les objets'} en même temps par une piste « ${properties['motion.offset'].label} » (simulée), ou gardez ${one ? 'le' : 'les'} hors du passage du robot.`,
        });
      }
    }
  }
  return advice;
}

/** What a clip waits for, as the engine describes it (runtime/animation/engine.ts, `describe()`). */
export type Awaited =
  | { readonly kind: 'signal'; readonly signal: string }
  | { readonly kind: 'clip'; readonly clip: string | undefined }
  | { readonly kind: 'robot'; readonly action: string }
  | { readonly kind: 'delay' }
  | { readonly kind: 'queue' };

export interface ClipCondition {
  readonly awaited?: Awaited | undefined;
  readonly blocked: boolean;
  readonly error: boolean;
  readonly reverse: boolean;
}
export interface Naming {
  entity(id: string): string;
  clip(id: string): string;
  /** The name of an action of the robot (`goto`, `interact`…). */
  robot(action: string): string;
}

/** A line of the engine's log in the author's words (names instead of identifiers of actions). */
export function noteText(what: string, names: Pick<Naming, 'robot'> & { event(kind: string): string }): string {
  const robot = /^robot : ([a-z-]+)$/.exec(what);
  if (robot) return `attend le robot : ${names.robot(robot[1]!)}`;
  const refused = /^action du robot refusée \(([a-z-]+)\)$/.exec(what);
  if (refused) return `le robot n’a pas pu : ${names.robot(refused[1]!)}`;
  const event = /^événement : ([a-z-]+)$/.exec(what);
  if (event) return `événement : ${names.event(event[1]!)}`;
  return what;
}

/** Whether a line of the engine's log tells a failure of the clip (what its `error` flag remembers). */
export const failureNote = (what: string) => what.startsWith('démarrage refusé') || what.startsWith('attente dépassée') || what.startsWith('action du robot refusée');

/**
 * What to say of a clip that waits, is blocked or went wrong while the level runs: the cause,
 * and what gets it going again. `lastNote` is the last failure the engine logged for the clip
 * (see `failureNote`): the reason of an error is there.
 */
export function conditionRemarks(state: ClipCondition, names: Naming, lastNote?: string): string[] {
  const remarks: string[] = [];
  const awaited = state.awaited;
  if (awaited?.kind === 'signal') remarks.push(`attend « ${names.entity(awaited.signal)} » (actionnez-le, ou forcez ce signal)`);
  else if (awaited?.kind === 'clip') remarks.push(awaited.clip === undefined ? 'attend la fin d’une animation' : `attend la fin de « ${names.clip(awaited.clip)} »`);
  else if (awaited?.kind === 'robot') remarks.push(`attend que le robot ait fini : ${names.robot(awaited.action)}`);
  else if (awaited?.kind === 'delay') remarks.push('attend son délai de départ');
  else if (awaited?.kind === 'queue') remarks.push('en file : une autre animation de son groupe joue');
  if (state.blocked) remarks.push('bloquée : un obstacle est sur le trajet d’un solide qu’elle déplace ; elle reprend dès que la voie est libre');
  if (state.error) {
    remarks.push(lastNote === 'démarrage refusé (groupe occupé)' ? 'départ refusé : une autre animation de son groupe exclusif jouait'
      : lastNote === 'attente dépassée : arrêt' ? 'arrêtée : ce qu’elle attendait n’est pas venu avant le délai maximal'
        : lastNote === 'attente dépassée : suite' ? 'a continué sans ce qu’elle attendait : le délai maximal est passé'
          : lastNote?.startsWith('action du robot refusée') ? `${noteText(lastNote, { robot: names.robot, event: kind => kind })} (hors de portée, ou rien à saisir)`
            : 'une attente ou une action du robot a échoué (voir le journal)');
  }
  if (state.reverse) remarks.push('joue à l’envers');
  return remarks;
}
