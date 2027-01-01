import { behaviour as findBehaviour, reader } from '../../content/animation/behaviours';
import type { AnimationClip } from '../../content/animation/schema';
import type { Entity } from '../../content/room';
import { apply, turnAbout } from '../../runtime/animation/turning';
import { EDITOR_LIMITS } from '../../runtime/orbit-camera';

/**
 * Where the preview of the mode « Animer » looks (docs/39 § 10.2). The view is small there: it
 * shows what the open animation moves rather than the whole room. Pure: the caller sets the
 * editor camera once with the result, and the author may still turn or zoom afterwards.
 */
export const previewViews = ['selection', 'subject', 'top', 'free', 'camera', 'robot'] as const;
export type PreviewView = typeof previewViews[number];
export const previewViewLabels: Readonly<Record<PreviewView, readonly [label: string, title: string]>> = {
  selection: ['Objet choisi', 'La vue suit l’objet choisi, avec son trajet s’il est animé. Sans objet choisi : ce que l’animation ouverte anime.'],
  subject: ['Cadrer l’animation', 'La vue se place sur ce que l’animation ouverte anime, trajet compris. Elle se replace quand vous ouvrez une autre animation.'],
  top: ['Dessus', 'Vue de dessus de ce que l’animation ouverte anime : trajets, convoyeurs, déplacements du robot.'],
  free: ['Libre', 'La vue reste où vous la placez, comme dans l’éditeur.'],
  camera: ['Caméra de l’animation', 'L’image que verra le joueur : la piste « Caméra » de l’animation ouverte.'],
  robot: ['Robot', 'La vue se place sur le robot, là où l’animation l’a conduit.'],
};

type Vec3 = [number, number, number];
export interface Bounds { readonly min: Vec3; readonly max: Vec3 }
export interface Framing { readonly focus: Vec3; readonly distance: number; readonly pitch: number }

const SAMPLES = 16;

function grow(bounds: { min: Vec3; max: Vec3 }, centre: readonly number[], size: readonly number[]) {
  for (let axis = 0; axis < 3; axis++) {
    bounds.min[axis] = Math.min(bounds.min[axis]!, centre[axis]! - size[axis]! / 2);
    bounds.max[axis] = Math.max(bounds.max[axis]!, centre[axis]! + size[axis]! / 2);
  }
}

/** Where a turn about a pivot off its middle takes an object: its corners at each key, and halfway to the next one. */
function growTurned(bounds: { min: Vec3; max: Vec3 }, { position, size }: Pick<Entity, 'position' | 'size'>, pivot: readonly number[] | undefined, turns: readonly (readonly number[])[]) {
  const centre = position.map((value, axis) => value + (pivot?.[axis] ?? 0)) as Vec3;
  const stops = turns.flatMap((turn, index) => (turns[index + 1] ? [turn, turn.map((value, axis) => (value + turns[index + 1]![axis]!) / 2)] : [turn]));
  for (const turn of stops) {
    const moved = turnAbout(centre, [0, 0, 0], turn as Vec3, new Float64Array(12));
    for (let corner = 0; corner < 8; corner++) grow(bounds, apply(moved, position.map((value, axis) => value + (corner >> axis & 1 ? 0.5 : -0.5) * size[axis]!) as Vec3), [0, 0, 0]);
  }
}

/** The box holding these objects where they stand; undefined without any. */
export function boundsOf(entities: readonly Pick<Entity, 'position' | 'size'>[]): Bounds | undefined {
  const bounds = { min: [Infinity, Infinity, Infinity] as Vec3, max: [-Infinity, -Infinity, -Infinity] as Vec3 };
  for (const { position, size } of entities) grow(bounds, position, size);
  return entities.length ? bounds : undefined;
}

/**
 * The box holding everything a clip animates: its targets where they stand, where its moves
 * take them (keys and ready-made behaviours are sampled), and the points its robot track drives
 * to. Undefined when the clip animates nothing that has a place (a sequence of sounds).
 */
export function clipBounds(clip: AnimationClip, entity: (id: string) => Pick<Entity, 'position' | 'size'> | undefined, robot?: readonly number[]): Bounds | undefined {
  const bounds = { min: [Infinity, Infinity, Infinity] as Vec3, max: [-Infinity, -Infinity, -Infinity] as Vec3 };
  const moved = (offset: readonly number[], target: Pick<Entity, 'position' | 'size'>) => grow(bounds, target.position.map((value, axis) => value + (offset[axis] ?? 0)), target.size);
  for (const track of clip.tracks) {
    if (track.type === 'robot') {
      if (robot) grow(bounds, [robot[0]!, (robot[1] ?? 0) + 0.3, robot[2]!], [0.5, 0.6, 0.5]);
      for (const action of track.actions) if (action.do === 'goto') grow(bounds, [action.to[0], 0.3, action.to[1]], [0.5, 0.6, 0.5]);
      continue;
    }
    if (track.type !== 'keys' && track.type !== 'behaviour') continue;
    for (const id of track.targets) {
      const target = entity(id);
      if (!target) continue;
      grow(bounds, target.position, target.size);
      if (track.type === 'keys' && track.property === 'transform.rotation' && track.pivot?.some(Boolean)) growTurned(bounds, target, track.pivot, track.keys.flatMap(key => (Array.isArray(key.v) ? [key.v as readonly number[]] : [])));
      if (track.property !== 'motion.offset') continue;
      if (track.type === 'keys') {
        for (const key of track.keys) if (Array.isArray(key.v)) moved(key.v as readonly number[], target);
        continue;
      }
      const definition = findBehaviour(track.behaviour);
      if (!definition) continue;
      const params = reader(definition, track.params);
      for (let index = 0; index <= SAMPLES; index++) {
        const value = definition.evaluate(params, clip.duration * index / SAMPLES);
        if (Array.isArray(value)) moved(value as readonly number[], target);
      }
    }
  }
  return Number.isFinite(bounds.min[0]) ? bounds : undefined;
}

/**
 * Editor camera that shows a box whole: aimed at its middle, far enough for its largest side
 * (`aspect`: width over height of the view, a wide and low view needs less distance for a wide
 * subject). `top`: looked at from above.
 */
export function frame(bounds: Bounds, top = false, aspect = 16 / 9): Framing {
  const size = bounds.max.map((value, axis) => value - bounds.min[axis]!);
  const focus = bounds.min.map((value, axis) => (value + bounds.max[axis]!) / 2) as Vec3;
  const wide = Math.hypot(size[0]!, size[2]!);
  // From above the depth of the subject fills the height of the view; from the side its height does.
  const tall = top ? Math.min(size[0]!, size[2]!) : size[1]!;
  const span = Math.max(tall, wide / Math.max(1, aspect));
  const distance = Math.min(EDITOR_LIMITS.maxDistance, Math.max(1.2, EDITOR_LIMITS.minDistance, span * 1.5 + 0.9));
  return { focus, distance: Math.round(distance * 100) / 100, pitch: top ? EDITOR_LIMITS.maxPitch : 0.55 };
}
