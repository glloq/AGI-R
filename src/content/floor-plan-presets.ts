import { officeFloorPlan, ROOM_THEMES, singleRoomPlan, type RoomTheme } from './floor-plan';
import { floorPlanSchema, type FloorPlan } from './room';

/**
 * The plans proposed in the header of « Plan d’étage » (five at most, docs/24 § 7): each one is a
 * valid starting point with themed rooms, lights sized to each room and self-opening doors, to
 * reshape freely afterwards.
 */
export interface PlanPreset {
  readonly id: string;
  readonly label: string;
  /** What it contains, in one line (the button's tooltip). */
  readonly summary: string;
  make(): FloorPlan;
}

type RoomInput = { id: string; label: string; x: number; z: number; width: number; depth: number; theme: RoomTheme; parts?: { x: number; z: number; width: number; depth: number }[] };

/** A room dressed in its theme, lit in the style of that theme. */
const themed = ({ theme, ...room }: RoomInput) => ({ ...room, theme, lights: true, floor: ROOM_THEMES[theme].floor, ceiling: ROOM_THEMES[theme].ceiling, walls: ROOM_THEMES[theme].walls });

/** Every room lit, every room themed (the office keeps its own finishes). */
function lit(plan: FloorPlan, themes: Record<string, RoomTheme>): FloorPlan {
  return floorPlanSchema.parse({ ...plan, rooms: plan.rooms.map(room => ({ ...room, lights: true, theme: themes[room.id] ?? room.theme })) });
}

export const PLAN_PRESETS: readonly PlanPreset[] = [
  {
    id: 'single', label: 'Pièce simple', summary: 'Une pièce de 6 × 5 m, éclairée',
    make: () => lit(singleRoomPlan(), {}),
  },
  {
    id: 'office', label: 'Étage de bureau', summary: 'Un couloir, quatre bureaux, une salle de réunion, une salle de pause et une réserve ; portes qui s’ouvrent à l’approche',
    make: () => {
      const plan = lit(officeFloorPlan(), { couloir: 'corridor', 'bureau-1': 'office', 'bureau-2': 'office', 'bureau-3': 'office', 'bureau-4': 'office', reunion: 'meeting', pause: 'break', reserve: 'storage' });
      // The meeting room and the storeroom close with doors; the offices keep open passages.
      return floorPlanSchema.parse({ ...plan, doors: plan.doors.map(door => door.id === 'porte-reunion' ? { ...door, kind: 'door' } : door.id === 'porte-reserve' ? { ...door, kind: 'sliding', width: 1.2 } : door) });
    },
  },
  {
    id: 'apartment', label: 'Appartement', summary: 'Entrée, séjour, cuisine, chambre et salle d’eau',
    make: () => floorPlanSchema.parse({
      version: 1, height: 2.5, wall: 0.12,
      rooms: [
        themed({ id: 'entree', label: 'Entrée', x: -1.5, z: -4, width: 3, depth: 2.5, theme: 'corridor' }),
        themed({ id: 'sejour', label: 'Séjour', x: -1.5, z: -1.5, width: 6, depth: 5, theme: 'lounge' }),
        themed({ id: 'cuisine', label: 'Cuisine', x: 1.5, z: -4, width: 3, depth: 2.5, theme: 'break' }),
        themed({ id: 'chambre', label: 'Chambre', x: -5.5, z: -1.5, width: 4, depth: 3.5, theme: 'lounge' }),
        themed({ id: 'salle-eau', label: 'Salle d’eau', x: -5.5, z: 2, width: 4, depth: 1.5, theme: 'lab' }),
      ],
      doors: [
        { id: 'porte-sejour', x: 0, z: -1.5, kind: 'passage' },
        { id: 'porte-cuisine', x: 3, z: -1.5, kind: 'arch', width: 1.6 },
        { id: 'porte-chambre', x: -1.5, z: 0.5, kind: 'door' },
        { id: 'porte-salle-eau', x: -1.5, z: 2.75, kind: 'sliding', width: 0.8 },
      ],
    }),
  },
  {
    id: 'lab', label: 'Laboratoire', summary: 'Un sas, un laboratoire et un local technique, portes coulissantes automatiques',
    make: () => floorPlanSchema.parse({
      version: 1, height: 3, wall: 0.2,
      rooms: [
        themed({ id: 'sas', label: 'Sas', x: -6, z: -1.5, width: 3, depth: 3, theme: 'corridor' }),
        themed({ id: 'labo', label: 'Laboratoire', x: -3, z: -3.5, width: 8, depth: 7, theme: 'lab' }),
        themed({ id: 'technique', label: 'Local technique', x: 5, z: -3.5, width: 3, depth: 4, theme: 'technical' }),
      ],
      doors: [
        { id: 'porte-sas', x: -3, z: 0, kind: 'sliding', width: 1.2 },
        { id: 'porte-technique', x: 5, z: -1.5, kind: 'sliding', width: 1.2 },
      ],
    }),
  },
  {
    id: 'hall', label: 'Hall à piliers', summary: 'Un grand hall soutenu par six piliers, entre une réserve et un bureau',
    make: () => floorPlanSchema.parse({
      version: 1, height: 3.2, wall: 0.2,
      rooms: [
        themed({ id: 'hall', label: 'Hall', x: -6, z: -4, width: 12, depth: 8, theme: 'storage' }),
        themed({ id: 'reserve', label: 'Réserve', x: 6, z: -4, width: 4, depth: 4, theme: 'technical' }),
        themed({ id: 'bureau', label: 'Bureau', x: 6, z: 0, width: 4, depth: 4, theme: 'office' }),
      ],
      pillars: [-3, 0, 3].flatMap((x, index) => [{ id: `pilier-${index * 2 + 1}`, x, z: -1.5, size: 0.4 }, { id: `pilier-${index * 2 + 2}`, x, z: 1.5, size: 0.4 }]),
      doors: [
        { id: 'porte-reserve', x: 6, z: -2, kind: 'door', width: 1 },
        { id: 'porte-bureau', x: 6, z: 2, kind: 'passage' },
      ],
    }),
  },
];
