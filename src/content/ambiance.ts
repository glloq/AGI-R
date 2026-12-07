import { animationPresets, presetCostLabels, presetRefusal, type AnimationPreset } from './animation/presets';
import type { AnimationClip } from './animation/schema';
import type { Entity, Room } from './room';
import { createPiece } from './pieces';

/**
 * « Ambiance » of an object in « Construire » (docs/46 § 6.6): the most common animation — a
 * preset in a loop that plays with the level — set from the inspector of the object, without the
 * atelier « Animer ». The data does not change: it is an ordinary clip of the room, the one
 * « Comportements » would write (id `ambiance-<object>`). « Tant que » adds a controller backstage
 * whose `enable` and `start` follow an object (RX-6 of docs/45 for the most common case): the
 * author never sees the controller.
 */

export type AmbianceMode = 'always' | 'while' | 'never';
export interface Ambiance {
  readonly clip: AnimationClip;
  readonly preset: AnimationPreset | undefined;
  readonly mode: AmbianceMode;
  /** The object it follows (« tant que »). */
  readonly source?: string | undefined;
}

const clipId = (entity: string) => `ambiance-${entity}`.slice(0, 64);
const controllerId = (entity: string) => `ambiance-ctrl-${entity}`.slice(0, 64);

/** The presets that loop: the ones an ambiance offers. */
export const ambiancePresets = animationPresets.filter(preset => preset.cost !== 'once');

/** The ambiance of an object, if it has one. */
export function ambianceOf(room: Pick<Room, 'animations' | 'entities' | 'links'>, entity: string): Ambiance | undefined {
  const clip = room.animations?.clips.find(item => item.id === clipId(entity));
  if (!clip) return undefined;
  const target = room.entities.find(item => item.id === entity);
  const preset = target ? ambiancePresets.find(item => {
    if (presetRefusal(item, target, false)) return false;
    const built = item.build([target]);
    return JSON.stringify(built.tracks.map(track => ('behaviour' in track ? track.behaviour : track.type))) === JSON.stringify(clip.tracks.map(track => ('behaviour' in track ? track.behaviour : track.type)));
  }) : undefined;
  const controller = room.entities.find(item => item.id === controllerId(entity));
  const source = controller ? room.links.find(link => link.to === controller.id && link.input === 'enable')?.from : undefined;
  const mode: AmbianceMode = controller && source ? 'while' : clip.autoplay ? 'always' : 'never';
  return { clip, preset, mode, source };
}

/** Why an object cannot take this preset (the reason of the registry), if it cannot. */
export function ambianceRefusal(room: Pick<Room, 'links'>, entity: Entity, preset: AnimationPreset): string | undefined {
  return presetRefusal(preset, entity, room.links.some(link => link.to === entity.id));
}

/** What it costs while it plays, in words. */
export const ambianceCost = (preset: AnimationPreset) => presetCostLabels[preset.cost];

/**
 * The room with the ambiance of `entity` set (`preset` undefined removes it). The clip, its
 * controller and the controller's links are replaced together: one change of the room.
 */
export function setAmbiance(room: Room, entity: string, preset: AnimationPreset | undefined, mode: AmbianceMode, source?: string): Room {
  const target = room.entities.find(item => item.id === entity);
  const ctrl = controllerId(entity);
  const clips = (room.animations?.clips ?? []).filter(item => item.id !== clipId(entity));
  const entities = room.entities.filter(item => item.id !== ctrl);
  const links = room.links.filter(link => link.to !== ctrl && link.from !== ctrl);
  if (!preset || !target) return { ...room, entities, links, animations: { ...room.animations, clips, cameras: room.animations?.cameras ?? [] } };
  const built = preset.build([target]);
  const clip: AnimationClip = {
    id: clipId(entity), label: `Ambiance · ${preset.label} · ${target.label}`.slice(0, 80), delay: 0, speed: 1, phase: 0, priority: 0,
    ...built, loop: built.loop === 'none' ? 'loop' : built.loop, autoplay: mode === 'always',
  };
  const next: Room = { ...room, entities, links, animations: { ...room.animations, clips: [...clips, clip], cameras: room.animations?.cameras ?? [] } };
  if (mode !== 'while' || !source || !room.entities.some(item => item.id === source)) return next;
  // Backstage: the controller only exists for the signal graph; enabled and started by the object.
  const piece = createPiece(room, 'or', Number((target.position[0] + 0.3).toFixed(2)), Number((target.position[2] + 0.3).toFixed(2)));
  // Same footprint as the backstage blocks of the prefabs: a tile on the floor, shown in the editor only.
  const controller = { ...piece, id: ctrl, label: `Ambiance de ${target.label}`.slice(0, 80), position: [piece.position[0], 0.01, piece.position[2]], size: [0.05, 0.02, 0.05], color: '#444444', solid: false, mechanism: { type: 'animation', clip: clip.id, mode: 'trigger' }, backstage: true } as Entity;
  return { ...next, entities: [...entities, controller], links: [...links, { from: source, to: ctrl, input: 'enable' }, { from: source, to: ctrl, input: 'start' }] };
}
