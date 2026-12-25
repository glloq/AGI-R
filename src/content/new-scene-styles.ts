import { singleRoomPlan } from './floor-plan';
import { PLAN_PRESETS } from './floor-plan-presets';
import { floorPlanSchema, type FloorPlan } from './room';

/**
 * « Nouveau niveau » compacte (lot CONSTRUIRE-2, notes 77 et 78 de greg) : quelques styles de départ
 * en boutons, chacun un plan d'étage valide à montrer sous les boutons, à créer tel quel ou à
 * modifier dans le plan 2D. Pure, testée sous Node (chaque plan passe `checkFloorPlan`).
 */
export interface NewSceneStyle {
  readonly id: string;
  readonly label: string;
  /** Ce qu'il montre, en une ligne (sous l'aperçu). */
  readonly summary: string;
  make(): FloorPlan;
}

const lit = (plan: FloorPlan): FloorPlan => floorPlanSchema.parse({ ...plan, rooms: plan.rooms.map(room => ({ ...room, lights: true })) });

/** Deux pièces côte à côte (x −3..3 et 3..7, z −2,5..2,5). */
function twoRooms(): FloorPlan {
  const base = lit(singleRoomPlan(6, 5));
  return floorPlanSchema.parse({ ...base, rooms: [{ ...base.rooms[0]!, label: 'Ouest' }, { ...base.rooms[0]!, id: 'piece-2', label: 'Est', x: 3, width: 4 }] });
}

const preset = (id: string) => PLAN_PRESETS.find(item => item.id === id)!;

export const NEW_SCENE_STYLES: readonly NewSceneStyle[] = [
  { id: 'small', label: 'Petite pièce', summary: 'Une pièce de 4 × 4 m, éclairée', make: () => lit(singleRoomPlan(4, 4)) },
  { id: 'large', label: 'Grande pièce', summary: 'Une pièce de 10 × 8 m, haute de 3 m, éclairée', make: () => lit(singleRoomPlan(10, 8, 3)) },
  {
    id: 'doors', label: 'Deux pièces et une porte', summary: 'Deux pièces reliées par une porte qui s’ouvre à l’approche du robot',
    make: () => floorPlanSchema.parse({ ...twoRooms(), doors: [{ id: 'porte-1', x: 3, z: 0, kind: 'door' }] }),
  },
  {
    id: 'duct', label: 'Avec un conduit', summary: 'Deux pièces sans porte : on passe de l’une à l’autre par un conduit bas',
    make: () => floorPlanSchema.parse({ ...twoRooms(), doors: [{ id: 'passage-1', x: 3, z: 1.5, kind: 'crawl', width: 0.6, height: 0.5 }], ducts: [{ id: 'conduit-1', points: [[1, -1], [1, 1.5], [5, 1.5]] }] }),
  },
  {
    id: 'storey', label: 'Deux étages', summary: 'Une pièce de 10 × 5 m et un escalier vers la pièce du dessus',
    make: () => {
      const ground = lit(singleRoomPlan(10, 5));
      const room = ground.rooms[0]!;
      return floorPlanSchema.parse({
        ...ground, storeys: [{ label: 'Rez-de-chaussée' }, { label: 'Étage' }],
        rooms: [room, { ...room, id: 'haut', label: 'Pièce du haut', storey: 1 }],
        stairs: [{ id: 'escalier-1', x: room.x + 1, z: room.z + 1, direction: '+x' }],
      });
    },
  },
  { id: 'office', label: preset('office').label, summary: preset('office').summary, make: () => preset('office').make() },
];
