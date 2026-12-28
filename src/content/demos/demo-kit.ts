import { floorPlanRoom, hatchReaders } from '../floor-plan';
import { createPiece } from '../pieces';
import { rotateEntity } from '../room-edit';
import type * as z from 'zod/mini';
import { roomDocumentSchema, type Entity, type FloorPlanInput, type Room } from '../room';
import type { ObjectGroup } from '../reactions';
import { roomSchema } from '../room-migrations';

/**
 * Building blocks of the player demos (ADR 0080): each demo is a room made the way an author makes
 * one in the Lab — a 2D plan (`floorPlanRoom`), then pieces of the palette (`createPiece`, the same
 * defaults as the editor), wires, reactions, memories, level settings and objectives. Nothing here
 * runs in play: the result is a plain room document, editable in the Lab like any other.
 */
export type Vec3 = [number, number, number];
type Patch = Partial<Omit<Entity, 'mechanism'>> & { mechanism?: unknown };

/**
 * A palette piece (`switch`, `kit:desk`…) at (x, z), turned by `turns` quarter turns as the editor
 * turns it (its box swaps width and depth), with its id and label set, then patched.
 */
export function piece(room: Pick<Room, 'entities'>, choice: string, id: string, label: string, [x, z]: [number, number], patch: Patch = {}, turns = 0): Entity {
  const fresh = createPiece(room, choice, x, z);
  // The example maps keep the hatch the Lab no longer offers (FIN-1): seen, and taken with E.
  const made = rotateEntity(choice === 'exit' && patch.model === 'exit-hatch'
    ? { ...fresh, position: [x, 0.04, z], size: [0.65, 0.08, 0.3], color: '#d8a45f', mechanism: { type: 'exit', locked: false } } : fresh, turns);
  const mechanism = patch.mechanism === undefined ? made.mechanism
    : made.mechanism && ((patch.mechanism as { type?: string }).type ?? made.mechanism.type) === made.mechanism.type ? { ...made.mechanism, ...(patch.mechanism as object) } : patch.mechanism;
  return { ...made, ...patch, id, label, ...(mechanism ? { mechanism } : {}) } as Entity;
}

type PieceArgs = Parameters<typeof piece> extends [unknown, ...infer Rest] ? Rest : never;

/**
 * The content of a demo as it is placed: `put` adds a palette piece (ids checked against what
 * the room and the content already hold), `add` any entity written in full.
 */
export function content(room: Pick<Room, 'entities'>) {
  const entities: Entity[] = [];
  return {
    entities,
    add: (...items: Entity[]) => { entities.push(...items); },
    put: (...args: PieceArgs) => { const made = piece({ entities: [...room.entities, ...entities] }, ...args); entities.push(made); return made; },
  };
}

/** A board of instructions on a wall: the keys drawn as caps, always readable (a guaranteed clue). */
export function board(id: string, title: string, lines: string[], position: Vec3, facing: '+x' | '-x' | '+z' | '-z', width = 1.5): Entity {
  const size: Vec3 = facing === '+x' || facing === '-x' ? [0.01, 0.8, width] : [width, 0.8, 0.01];
  return {
    id, label: `Panneau · ${title}`, position, size, color: '#15222c', solid: false,
    mechanism: { type: 'decal', facing, content: 'document', frame: 'none', clue: true, reveal: 'always', document: { title, lines, style: 'panel' } },
  } as Entity;
}

/** Reaction steps used everywhere: set an input of an object, say something, play a cue. */
export const turnOn = (entity: string) => ({ do: 'set', entity, input: 'in', value: true }) as const;
/** The same order given to a named group (GROUPES-1): its objects listed, and the group they come from. */
export const turnGroup = ({ id: groupId, members: [entity, ...also] }: ObjectGroup, value: boolean) =>
  ({ do: 'set', entity: entity!, input: 'in', value, ...(also.length ? { also } : {}), groupId }) as const;
export const turnOff = (entity: string) => ({ do: 'set', entity, input: 'in', value: false }) as const;
export const say = (text: string, seconds = 4) => ({ do: 'say', text, seconds }) as const;
export const cue = (name: 'success' | 'error') => ({ do: 'sound', cue: name }) as const;

/** Everything of a room document as written (defaults not applied), the content built against the plan. */
export type DemoParts = Omit<Partial<z.input<typeof roomDocumentSchema>>, 'entities'> & { entities: (room: Room) => Entity[] };

/**
 * The demo room: the plan's structure first, then the author's content (built against the
 * structure, so ids stay free), validated by the room schema as the Lab would.
 */
export function demoRoom(plan: FloorPlanInput, id: string, title: string, { entities, links = [], ...rest }: DemoParts): Room {
  const structure = floorPlanRoom(plan, id, title);
  const content = entities(structure);
  // The readers of hatches opened by an object of the content (lot CD-4).
  const readers = hatchReaders(plan, content);
  return roomSchema.parse({ ...structure, ...rest, entities: [...structure.entities, ...readers.entities, ...content], links: [...structure.links, ...readers.links, ...links] });
}
