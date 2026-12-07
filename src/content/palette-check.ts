import { colorDistance } from '../geometry/operations';
import type { AnimationTrack } from './animation/schema';
import { colorName, SAME_SHADE, signalOf } from './mesh-palette';
import { walkSteps, type Motion, type MotionTrack, type Step } from './reactions';
import type { Room } from './room';

/**
 * A fixed level palette held everywhere a surface colour is written (docs/49 § 7.5 quater): the
 * body colours and tints of objects, the floor plan's finishes, the « Couleur » keys and colour
 * behaviours of « Animer », the colour mouvements of « Réagir ». Light colours are not surfaces and
 * stay free. A signal colour (light language) is never off the palette: it is an indicator, and an
 * indicator is never recoloured. Pure: from a room, no DOM.
 */

/** Where a surface colour is written. */
export interface ColorSite {
  readonly where: 'entity' | 'plan' | 'animation' | 'reaction' | 'motion';
  /** Id of the entity, plan room, clip, reaction or saved mouvement. */
  readonly id: string;
  readonly label: string;
  /** The objects whose look it changes (an object, a track's targets, a step's object). */
  readonly entities: readonly string[];
}

/** A colour off the fixed palette, and the palette colour it would become. */
export interface OffPaletteUse extends ColorSite {
  readonly color: string;
  readonly nearest: string;
  /**
   * Left to the author: it colours an object with a mechanism (door, button, console…), where a
   * colour may be a clue (« le bouton rouge »). « Ramener à la palette » never rewrites it.
   */
  readonly manual: boolean;
}

const HEX = /^#[0-9a-f]{6}$/i;
const SURFACE = 'material.color';
const parse = (value: string) => Number.parseInt(value.slice(1), 16);

type Recolor = (color: string, site: ColorSite) => string;

/** Each key value of a colour track, through `f`; the same array when nothing changed. */
function keys<K extends { readonly v: unknown }>(list: readonly K[], site: ColorSite, f: Recolor): readonly K[] {
  let changed = false;
  const next = list.map(key => {
    if (typeof key.v !== 'string' || !HEX.test(key.v)) return key;
    const v = f(key.v, site);
    if (v === key.v) return key;
    changed = true;
    return { ...key, v };
  });
  return changed ? next : list;
}

/** Each colour parameter of a colour behaviour, through `f`; the same record when nothing changed. */
function params<P extends Readonly<Record<string, unknown>>>(record: P, site: ColorSite, f: Recolor): P {
  let changed = false;
  const next: Record<string, unknown> = {};
  for (const [name, value] of Object.entries(record)) {
    if (typeof value === 'string' && HEX.test(value)) {
      const recolored = f(value, site);
      if (recolored !== value) changed = true;
      next[name] = recolored;
    } else next[name] = value;
  }
  return changed ? next as P : record;
}

function motionTracks(tracks: readonly MotionTrack[], site: ColorSite, f: Recolor): readonly MotionTrack[] {
  let changed = false;
  const next = tracks.map(track => {
    if (track.property !== SURFACE) return track;
    const recolored = keys(track.keys, site, f);
    if (recolored === track.keys) return track;
    changed = true;
    return { ...track, keys: recolored as MotionTrack['keys'] };
  });
  return changed ? next : tracks;
}

function clipTrack(track: AnimationTrack, site: ColorSite, f: Recolor): AnimationTrack {
  if (track.type === 'keys' && track.property === SURFACE) {
    const recolored = keys(track.keys, site, f);
    return recolored === track.keys ? track : { ...track, keys: recolored as typeof track.keys };
  }
  if (track.type === 'behaviour' && track.property === SURFACE) {
    const recolored = params(track.params, site, f);
    return recolored === track.params ? track : { ...track, params: recolored };
  }
  return track;
}

function steps(list: readonly Step[], reaction: Omit<ColorSite, 'entities'>, f: Recolor): readonly Step[] {
  let changed = false;
  const next = list.map((step): Step => {
    let out: Step = step;
    const site: ColorSite = { ...reaction, entities: 'entity' in step && typeof step.entity === 'string' ? [step.entity] : [] };
    if (step.do === 'animate') {
      const tracks = motionTracks(step.tracks, site, f);
      if (tracks !== step.tracks) out = { ...step, tracks: tracks as typeof step.tracks };
    } else if (step.do === 'behave' && step.property === SURFACE) {
      const recolored = params(step.params, site, f);
      if (recolored !== step.params) out = { ...step, params: recolored };
    } else if (step.do === 'repeat') {
      const inner = steps(step.steps, reaction, f);
      if (inner !== step.steps) out = { ...step, steps: inner as typeof step.steps };
    } else if (step.do === 'if') {
      const then = steps(step.then, reaction, f);
      const otherwise = step.else ? steps(step.else, reaction, f) : undefined;
      if (then !== step.then || otherwise !== step.else) out = { ...step, then: then as typeof step.then, ...(otherwise ? { else: otherwise as NonNullable<typeof step.else> } : {}) };
    }
    if (out !== step) changed = true;
    return out;
  });
  return changed ? next : list;
}

/**
 * Every surface colour of the room through `f`, in a stable order (objects, floor plan, clips,
 * reactions, saved mouvements). The same room (same object) when `f` changed nothing.
 */
export function recolorSurfaces(room: Room, f: Recolor): Room {
  let changed = false;
  const entities = room.entities.map(entity => {
    // A light's colour is its light; a zone is never drawn in the game: neither is a surface.
    if (entity.mechanism?.type === 'light' || entity.mechanism?.type === 'zone') return entity;
    const site: ColorSite = { where: 'entity', id: entity.id, label: entity.label, entities: [entity.id] };
    const color = HEX.test(entity.color) ? f(entity.color, site) : entity.color;
    let surface = entity.surface;
    if (surface) {
      const tint = surface.tint && f(surface.tint, site);
      let faces = surface.faces;
      if (faces) {
        let facesChanged = false;
        const next: Record<string, unknown> = {};
        for (const [name, face] of Object.entries(faces)) {
          const faceTint = face?.tint && f(face.tint, site);
          if (face && faceTint !== face.tint) {
            facesChanged = true;
            next[name] = { ...face, tint: faceTint };
          } else next[name] = face;
        }
        if (facesChanged) faces = next as typeof faces;
      }
      if (tint !== surface.tint || faces !== surface.faces) surface = { ...surface, ...(tint ? { tint } : {}), ...(faces ? { faces } : {}) };
    }
    if (color === entity.color && surface === entity.surface) return entity;
    changed = true;
    return { ...entity, color, ...(surface ? { surface } : {}) };
  });

  let floorPlan = room.floorPlan;
  if (floorPlan) {
    let planChanged = false;
    const rooms = floorPlan.rooms.map(part => {
      const site: ColorSite = { where: 'plan', id: part.id, label: part.label, entities: [] };
      const finish = (of: typeof part.floor) => {
        const tint = of.tint && f(of.tint, site);
        return tint === of.tint ? of : { ...of, tint };
      };
      const floor = finish(part.floor);
      const ceiling = finish(part.ceiling);
      const walls = finish(part.walls);
      if (floor === part.floor && ceiling === part.ceiling && walls === part.walls) return part;
      planChanged = true;
      return { ...part, floor, ceiling, walls };
    });
    if (planChanged) {
      floorPlan = { ...floorPlan, rooms };
      changed = true;
    }
  }

  let animations = room.animations;
  if (animations) {
    let clipsChanged = false;
    const clips = animations.clips.map(clip => {
      let tracksChanged = false;
      const tracks = clip.tracks.map(track => {
        const site: ColorSite = { where: 'animation', id: clip.id, label: clip.label, entities: 'targets' in track ? track.targets : [] };
        const next = clipTrack(track, site, f);
        if (next !== track) tracksChanged = true;
        return next;
      });
      if (!tracksChanged) return clip;
      clipsChanged = true;
      return { ...clip, tracks };
    });
    if (clipsChanged) {
      animations = { ...animations, clips };
      changed = true;
    }
  }

  let reactions = room.reactions;
  if (reactions) {
    let reactionsChanged = false;
    const next = reactions.map(reaction => {
      const recolored = steps(reaction.do, { where: 'reaction', id: reaction.id, label: reaction.label }, f);
      if (recolored === reaction.do) return reaction;
      reactionsChanged = true;
      return { ...reaction, do: recolored };
    });
    if (reactionsChanged) {
      reactions = next;
      changed = true;
    }
  }

  let motions = room.motions;
  if (motions) {
    // A saved mouvement colours the objects the reactions play it on.
    const playedOn = new Map<string, string[]>();
    for (const reaction of room.reactions ?? []) {
      for (const { step } of walkSteps(reaction.do)) if (step.do === 'motion') (playedOn.get(step.motion) ?? playedOn.set(step.motion, []).get(step.motion)!).push(step.entity);
    }
    let motionsChanged = false;
    const next = motions.map((motion): Motion => {
      const site: ColorSite = { where: 'motion', id: motion.id, label: motion.label, entities: playedOn.get(motion.id) ?? [] };
      const tracks = motionTracks(motion.tracks, site, f);
      if (tracks === motion.tracks) return motion;
      motionsChanged = true;
      return { ...motion, tracks: tracks as Motion['tracks'] };
    });
    if (motionsChanged) {
      motions = next;
      changed = true;
    }
  }

  if (!changed) return room;
  return { ...room, entities, ...(floorPlan ? { floorPlan } : {}), ...(animations ? { animations } : {}), ...(reactions ? { reactions } : {}), ...(motions ? { motions } : {}) } as Room;
}

/** The fixed palette's colours (signals left out, as `levelPalette` does); empty when not fixed. */
function fixedColors(room: Pick<Room, 'palette'>): number[] {
  return (room.palette ?? []).map(parse).filter(color => !signalOf(color));
}

/** The palette colour a colour becomes: itself (as written) when on the palette or a signal. */
function nearestOf(palette: readonly number[], value: string): string {
  const color = parse(value);
  if (signalOf(color)) return value;
  let best = palette[0]!;
  let distance = Infinity;
  for (const candidate of palette) {
    const d = colorDistance(color, candidate);
    if (d < SAME_SHADE) return value;
    if (d < distance) {
      distance = d;
      best = candidate;
    }
  }
  return colorName(best);
}

/**
 * The surface colours off the fixed palette, each with the palette colour nearest to it: one per
 * site and colour (a colour written twice in a clip is listed once). Empty when the palette is
 * not fixed: a computed palette is a suggestion, nothing is off it.
 */
export function offPalette(room: Room): OffPaletteUse[] {
  const palette = fixedColors(room);
  if (!palette.length) return [];
  const clue = clueBearing(room);
  const uses: OffPaletteUse[] = [];
  const seen = new Set<string>();
  recolorSurfaces(room, (color, site) => {
    const nearest = nearestOf(palette, color);
    const key = `${site.where}|${site.id}|${color.toLowerCase()}`;
    if (nearest !== color && !seen.has(key)) {
      seen.add(key);
      uses.push({ ...site, color: color.toLowerCase(), nearest, manual: site.entities.some(id => clue.has(id)) });
    }
    return color;
  });
  return uses;
}

/** Objects with a mechanism: their colour may be a clue. */
function clueBearing(room: Room): Set<string> {
  return new Set(room.entities.filter(entity => entity.mechanism).map(entity => entity.id));
}

/**
 * « Ramener à la palette »: every surface colour off the fixed palette becomes the nearest palette
 * colour; signals, colours on the palette and colours of objects with a mechanism (a possible
 * clue) are kept as written. `changed`: colours rewritten; `kept`: off colours left to the author.
 */
export function snapToPalette(room: Room): { readonly room: Room; readonly changed: number; readonly kept: number } {
  const palette = fixedColors(room);
  if (!palette.length) return { room, changed: 0, kept: 0 };
  const clue = clueBearing(room);
  let changed = 0;
  let kept = 0;
  const next = recolorSurfaces(room, (color, site) => {
    const nearest = nearestOf(palette, color);
    if (nearest === color) return color;
    if (site.entities.some(id => clue.has(id))) {
      kept++;
      return color;
    }
    changed++;
    return nearest;
  });
  return { room: next, changed, kept };
}
