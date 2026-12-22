// Shared by the parts of « Complexe » (docs/90 CF-3): its plan, its constants, the helpers of its parts.
// Each part of the map is a file of parties/ (one per room or novelty): two threads that each add
// their demonstration write two files, not the same one.
import { ROOM_THEMES, type RoomLightMode, type RoomTheme } from '../../floor-plan-data';
import { floorPlanSchema, type Entity, type FloorPlanInput, type Room } from '../../room';
import { storeyElevation } from '../../floor-plan-storeys';
import { addCore } from '../../stair-cores';
import type { TubePoint } from '../../route-schema';
import { content, type DemoParts } from '../../demos/demo-kit';
import { createFormPiece, withFormChange } from '../../forms';

export const HEIGHT = 2.8;
export const WALL = 0.15;
/** Ceiling of the storey above: high (greg's point 308), for the jumps and the springboard. */
export const UPSTAIRS_HEIGHT = 4.5;

type Rect = [number, number, number, number];
const room = (id: string, label: string, [x, z, width, depth]: Rect, theme: RoomTheme, light: RoomLightMode | undefined, extra: Record<string, unknown> = {}) => ({
  id, label, x, z, width, depth, theme,
  floor: ROOM_THEMES[theme].floor, ceiling: ROOM_THEMES[theme].ceiling, walls: ROOM_THEMES[theme].walls,
  ...(light ? { light } : {}), ...extra,
});

/**
 * The rooms: the hall and its two side rooms, ZIA's storey over the hall. ZIA's network (lot Z-4):
 * good upstairs, medium in the hall, weak in the red room, none in the dark one.
 */
const ROOMS = [
  // The hall's whole ceiling as a LED panel (MS-3): no lamp, no live light more.
  room('accueil', 'Accueil', [0, 0, 9, 7], 'office', 'warm', { fixtures: { kind: 'glow' }, ziaNetwork: 2 }),
  // Its own light at 130 % (LUMIERE-PIECE): tree › Salle rouge › « Lumière de la pièce ».
  room('rouge', 'Salle rouge', [9, 0, 4, 3.5], 'technical', 'emergency', { ziaNetwork: 1, lightLevel: 1.3 }),
  room('sombre', 'Pièce sombre', [9, 3.5, 4, 3.5], 'storage', 'dark', { ziaNetwork: 0 }),
  // Jointed plastic mats rising up the walls (MS-1, MS-5), enamel shades hanging 90 cm (MS-3).
  room('zia', 'Étage de ZIA', [0, 0, 9, 7], 'lab', 'cold', {
    storey: 1, height: UPSTAIRS_HEIGHT,
    floor: { material: 'resin', tint: '#9fb4a6', relief: 0.6 }, skirting: 'cove', fixtures: { kind: 'pendant', look: 'dish', density: 20, drop: 0.9 },
  }),
];

/** Code painted on the floor of the dark room, read with the robot's lamp. */
export const COMPLEXE_CODE = '4127';

/** The doors of the hall that open by hand, and the button beside each (hall side, low for R-01). */
export const MANUAL_DOORS = [
  { door: 'porte-rouge', button: 'bouton-rouge', label: 'Bouton de la salle rouge', z: 1.75, buttonZ: 2.65 },
  { door: 'porte-sombre', button: 'bouton-sombre', label: 'Bouton de la pièce sombre', z: 5.25, buttonZ: 4.35 },
] as const;

/** The tank's stairwell (ES-3 to ES-5): switchbacks on belts, in the hall's north-west corner. */
const CAGE = { id: 'cage', x: 4.1, z: 0.45, direction: '-x', width: 1, steps: 'switchback', belt: true } as const;

/**
 * The lift (lot ASC-1, docs/130): a robot's cabin in a shaft against the south wall, from the hall
 * up to ZIA’s storey, behind lift doors, with a call button and a « présent » lamp on each landing.
 * Lot ASC-3: a cabin of 1,8 m (its leaves slide behind its front), centred where the first one was.
 */
export const LIFT_SHAFT = { x: 3.8, z: 7, width: 2.04, depth: 2.04 } as const;

/**
 * The sealed store (lot PORTEE-1, docs/157), south of the hall: its door waits for an authorisation the
 * level never gives (parties/99-reserve.ts), so « Exporter pour le jeu » leaves the room out.
 */
export const RESERVE = { room: 'reserve', door: 'porte-reserve', x: 3.06 } as const;

/** The plan: three rooms below, ZIA's storey above, two ducts joined by a fall into the dark, a lift. */
export function complexePlan(): FloorPlanInput {
  const made = addCore(floorPlanSchema.parse(basePlan()), { kind: 'lift', climber: 'robot', from: 0, to: 1, rect: LIFT_SHAFT, link: 'door' });
  if ('reason' in made) throw new Error(made.reason);
  // After the lift: the numbers of its generated pieces stay what they were.
  return floorPlanSchema.parse({
    ...made.plan,
    rooms: [...made.plan.rooms, room(RESERVE.room, 'Réserve condamnée', [0.8, 7, 3, 2.4], 'storage', 'dark')],
    doors: [...made.plan.doors, { id: RESERVE.door, x: RESERVE.x, z: 7, kind: 'door', width: 0.8, auto: false, look: 'fire' }],
  });
}

function basePlan(): FloorPlanInput {
  return {
    version: 1, height: HEIGHT, wall: WALL,
    ambience: { level: 0.8, shadows: false },
    storeys: [{ label: 'Rez-de-chaussée' }, { label: 'Étage de ZIA' }],
    rooms: ROOMS,
    // Lot AC-1 (docs/93): the red room's industrial door slides in two leaves, the dark room's fire
    // door swings on its hinges (its look's own motion, it never rises).
    doors: MANUAL_DOORS.map(({ door, z }, n) => ({ id: door, x: 9, z, kind: 'door' as const, auto: false, ...(n ? { look: 'fire' as const } : { look: 'industrial' as const, motion: 'slide2' as const, width: 1.1 }) })),
    stairs: [CAGE],
    ducts: [
      // From the hall through the east wall into the dark room; its hatch in the hall opens by
      // itself as R-01 comes (lot CD-3).
      { id: 'conduit-sombre', points: [[7.2, 6.3], [12.2, 6.3]], hatch: [true, false], hatchAuto: [true, false] },
      // Upstairs: out through the east wall, up 40 cm in one continuous slope (PL-19, CONDUITS-5: walls
      // and roof slanted, no ramp in the middle), closed over the dark room (a fall, PL-6c).
      { id: 'conduit-chute', storey: 1, points: [[5.4, 6.3], [8.2, 6.3], [10.6, 6.3]], levels: [0, 0.4, 0.4], incline: true, capped: [false, true] },
    ],
    portals: [{ id: 'chute-sombre', from: 'conduit-chute', fromEnd: 1, to: 'conduit-sombre' }],
    lamps: [{ id: 'rouge-1', x: 11, z: 1.75 }],
  };
}

/** Height of the floor of ZIA's storey above the ground. */
export const UP = storeyElevation(floorPlanSchema.parse(complexePlan()), 1);

/** Points of a tube laid on a surface: centre a radius off it, and the face (1 +x, 2 −x, 3 +y, 4 −y, 5 +z, 6 −z). */
export const on = {
  floor: (x: number, z: number, r: number, base = 0): TubePoint => [x, base + r, z, 3],
  ceiling: (x: number, z: number, r: number, base = 0): TubePoint => [x, base + HEIGHT - r, z, 4],
  north: (x: number, y: number, wall: number, r: number): TubePoint => [x, y, wall + WALL / 2 + r, 5],
  south: (x: number, y: number, wall: number, r: number): TubePoint => [x, y, wall - WALL / 2 - r, 6],
  west: (y: number, z: number, wall: number, r: number): TubePoint => [wall + WALL / 2 + r, y, z, 1],
  east: (y: number, z: number, wall: number, r: number): TubePoint => [wall - WALL / 2 - r, y, z, 2],
};

/** A parametric platform of « Plateformes » (lot P-0) at (x, z) on the storey above. */
export function platform(id: string, label: string, [x, z]: [number, number], params: Record<string, number>, extra: Partial<Entity> = {}): Entity {
  let made = createFormPiece({ entities: [] }, 'platform', x, z);
  for (const [key, value] of Object.entries(params)) made = withFormChange(made, { param: [key, value] });
  return { ...made, id, label, position: [made.position[0], made.position[1] + UP, made.position[2]], ...extra } as Entity;
}

/** An object of the storey above: the same, lifted to its floor (and `lift` more). */
export const up = (entity: Entity, lift = 0): Entity => ({ ...entity, position: [entity.position[0], entity.position[1] + UP + lift, entity.position[2]] });

type Part<K extends keyof DemoParts> = NonNullable<DemoParts[K]>;

/**
 * A part of Complexe (a file of parties/, taken in the order of its name): its objects, built against
 * the plan's structure, and what goes with them. `finish` changes the whole level once built (prefabs).
 */
export interface ComplexePart {
  entities?: (kit: ReturnType<typeof content> & { structure: Room }) => void;
  links?: Part<'links'>;
  reactions?: Part<'reactions'>;
  routes?: unknown[];
  ziaKeywords?: Part<'ziaKeywords'>;
  dialogues?: Part<'dialogues'>;
  memories?: Part<'memories'>;
  finish?: (room: Room) => Room;
}
