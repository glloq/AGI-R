import { floorPlanRoom, ROOM_THEMES, type RoomTheme } from '../floor-plan';
import { currentRoomSchema, type Entity, type FloorPlanInput, type Room } from '../room';
import atelier from './atelier.json';
import annexe from './annexe.json';
import relayHall from './relay-hall.json';
import opticsBay from './optics-bay.json';
import vault from './vault.json';
import core from './core.json';

type Vec3 = [number, number, number];
type Content = { entities: unknown[]; links: unknown[] };

/** Thickness of the campaign walls (m), as the rooms were drawn before the plan. */
const WALL = 0.125;
/** Line of the partition that splits a 6 × 6 m room into the hall (south) and the back (north). */
const PARTITION = -0.9;

const room = (id: string, label: string, [x, z, width, depth]: [number, number, number, number], theme: RoomTheme, lights = true) =>
  ({ id, label, x, z, width, depth, theme, lights, floor: ROOM_THEMES[theme].floor, ceiling: ROOM_THEMES[theme].ceiling, walls: ROOM_THEMES[theme].walls });

/**
 * A 6 × 6 m campaign room in two parts: the hall where R-01 arrives (south) and the back (north),
 * through a door that a signal opens. The way on is in the back.
 */
export function gatedPlan(hall: RoomTheme, back: RoomTheme, labels: [string, string]): FloorPlanInput {
  return {
    version: 1, height: 2.4, wall: WALL,
    ambience: { level: 0.95, shadows: false },
    rooms: [room('salle', labels[0], [-3, PARTITION, 6, 3 - PARTITION], hall), room('fond', labels[1], [-3, -3, 6, 3 + PARTITION], back)],
    doors: [{ id: 'gate', x: 0, z: PARTITION, kind: 'door', width: 1.4, auto: false }],
  };
}

/** A single campaign room of `width` × `depth` m, centred on the origin. */
export function singlePlan(id: string, label: string, width: number, depth: number, theme: RoomTheme, height = 2.4, lights = true): FloorPlanInput {
  return {
    version: 1, height, wall: WALL,
    ambience: { level: 0.95, shadows: false },
    rooms: [room(id, label, [-width / 2, -depth / 2, width, depth], theme, lights)],
    doors: [],
  };
}

/**
 * The door of the plan follows `signal` through a link: a state, which the saves restore with the
 * signals (a reaction only acts on a change). A reaction says, once, that it opened.
 */
export function gateWiring(signal: string, message: string) {
  return {
    links: [{ from: signal, to: 'plan-door-gate', input: 'in' }],
    reactions: [{ id: 'porte-ouverte', label: 'Porte ouverte', group: 'Porte', once: true, when: [{ on: 'turns-on', entity: signal }],
      do: [{ do: 'say', text: message, seconds: 4 }] }],
  };
}

/**
 * A campaign room (ADR 0080): the structure comes from its 2D plan (walls up to the ceiling,
 * floors, ceilings, lights, the door between the hall and the back), the content from its JSON,
 * the door from its wiring and a reaction. Ids of the rooms, objects and exits are those of the first campaign:
 * the manifest, the saves and the routes keep working.
 */
export function campaignRoom(id: string, title: string, spawn: Vec3, plan: FloorPlanInput, content: Content, extra: { gate?: [signal: string, message: string]; entities?: Entity[]; lighting?: Room['lighting'] } = {}): Room {
  const structure = floorPlanRoom(plan, id, title);
  const gate = extra.gate ? gateWiring(...extra.gate) : { links: [], reactions: [] };
  return currentRoomSchema.parse({
    ...structure,
    spawn,
    ...(extra.lighting ? { lighting: extra.lighting } : {}),
    entities: [...structure.entities, ...content.entities, ...(extra.entities ?? [])],
    links: [...structure.links, ...content.links, ...gate.links],
    ...(gate.reactions.length ? { reactions: gate.reactions } : {}),
  });
}

/** The six rooms of the campaign written as JSON content, in the order of the manifest (the levels room is built in TS). */
export const atelierRoom = () => campaignRoom('reference', 'Atelier de référence', [0, 0, 1.7], gatedPlan('technical', 'storage', ['Atelier', 'Zone de test']), atelier, { gate: ['control', 'Porte de test ouverte : la sortie vers l’annexe est au fond.'] });
export const annexeRoom = () => campaignRoom('annex', 'Annexe de liaison', [0, 0, 1.1], singlePlan('annexe', 'Annexe', 4, 4, 'corridor'), annexe);
export const relayHallRoom = () => campaignRoom('relay-hall', 'Salle des relais', [0, 0, 1.9], gatedPlan('technical', 'technical', ['Salle des relais', 'Couloir des relais']), relayHall, { gate: ['relay-and', 'Les deux relais sont fermés : la porte s’ouvre.'] });
export const opticsBayRoom = () => campaignRoom('optics-bay', 'Baie optique', [0, 0, 1.9], gatedPlan('lab', 'lab', ['Baie optique', 'Couloir de la baie']), opticsBay, { gate: ['receiver', 'Faisceau rouge reçu : la porte s’ouvre.'] });
export const vaultRoom = () => campaignRoom('vault', 'Chambre forte', [0, 0, 1.9], gatedPlan('storage', 'storage', ['Chambre forte', 'Sas de la chambre']), vault, { gate: ['terminal', 'Code accepté : la porte du sas s’ouvre.'] });
export const coreRoom = () => campaignRoom('core', 'Cœur du complexe', [0, 0, 1.9], gatedPlan('technical', 'lab', ['Cœur du complexe', 'Salle de l’IA']), core, { gate: ['weigh', 'Le lest pèse sur la plaque : la salle de l’IA s’ouvre.'] });
