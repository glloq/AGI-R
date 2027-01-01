// Complexe with what greg validated in the hall on 2027-01-01 put back (lot COMPLEXE-7, docs/178): the wall of controls
// and its programme, the button for the head, CLERK and its form, the Z-PET, the robot dog, the vacuum cleaner that
// goes round, the traffic cones on their two floors, the puzzle tables and
// the drill one starts, the garland, the curved belt, the low walls, the leaning slab, the barrier and the blade that turn, the table and the suitcases to drag, the
// orange arm, the duct that climbs to ZIA's storey, « Devine ma couleur ». They stand where the older validated things of
// complexe-valides.ts do, so they have their own level; their tests go on playing them here.
import { complexeOf, complexePlan } from '../../../src/content/maps/complexe';
import type { FloorPlanInput, Room } from '../../../src/content/room';
import garland from './complexe-valides-accueil/43-guirlande';
import tables from './complexe-valides-accueil/62-tables-enigme';
import drill from './complexe-valides-accueil/63-table-machine';
import cones from './complexe-valides-accueil/75-cones';
import controls from './complexe-valides-accueil/99-actionneurs';
import orangeArm from './complexe-valides-accueil/99-bras-orange';
import dog from './complexe-valides-accueil/99-chien';
import clerk from './complexe-valides-accueil/99-clerk';
import gesture from './complexe-valides-accueil/99-geste-bras';
import turning from './complexe-valides-accueil/99-obstacles-tournants';
import slab from './complexe-valides-accueil/99-dalle-penche';
import clock from './complexe-valides-accueil/99-horloge';
import suitcases from './complexe-valides-accueil/99-mains-trainer';
import crank from './complexe-valides-accueil/99-mains-vanne';
import lowWalls from './complexe-valides-accueil/99-murets';
import draggedTable from './complexe-valides-accueil/99-porter-table';
import programme from './complexe-valides-accueil/99-programme';
import vacuum from './complexe-valides-accueil/99-robot-detour';
import belt from './complexe-valides-accueil/99-tapis-courbe';
import headButton from './complexe-valides-accueil/99-tete-bouton';
import pet from './complexe-valides-accueil/99-z-pet';
import guess from './complexe-valides-accueil/99-zia-logique';

/** CLERK alone opens the hatch of the hall; the tread plate lies under two of the three cones (docs/228). */
export function complexeAccueilPlan(): FloorPlanInput {
  const plan = complexePlan();
  return {
    ...plan,
    rooms: plan.rooms.map(room => (room.id === 'accueil' ? { ...room, floorZones: [...(room.floorZones ?? []), { x: 2.95, z: 1.5, width: 1, depth: 1.3, finish: { material: 'tread-plate' as const } }] } : room)),
    ducts: [
      ...(plan.ducts ?? []).map(duct => { if (duct.id !== 'conduit-sombre') return duct; const { hatchAuto: _auto, ...held } = duct; void _auto; return held; }),
      // CONDUITS-15 (docs/212): from the floor of the tall hall up to ZIA's storey, flat through its wall.
      { id: 'conduit-etage', points: [[0.9, 8.3], [0.9, 11], [3.9, 11], [3.9, 7.45], [3.9, 5.9]], levels: [0, 0.8, 1.74, 2.96, 2.96], incline: true },
    ],
  };
}

export const complexeAccueilRoom = (): Room => complexeOf(complexeAccueilPlan(), 'complexe-valides-accueil', [garland, tables, drill, cones, controls, orangeArm, dog, clerk, gesture, suitcases, crank, lowWalls, draggedTable,
  programme, vacuum, belt, headButton, pet, guess, turning, slab, clock]);
