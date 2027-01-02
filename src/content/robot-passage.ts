import { isWindow } from './windows';
import { ductThrough, leadsNowhere, planSegments } from './floor-plan';
import { CAGE, HUMAN_CAGE } from './floor-plan-cages';
import { ductHeight, ductWidth } from './floor-plan-ducts';
import { liftClearance, liftFrom } from './floor-plan-lifts';
import { RAIL_INSIDE, sideModes } from './floor-plan-stair-trims';
import { stairsShape, storeyCount, storeyLabel, storeyPlan, type PlanStairs } from './floor-plan-storeys';
import { ROBOT_SCALE } from './robot-scale';
import { allowedRobotModes } from './robot-modes';
import type { FloorPlan, Room } from './room';

/**
 * The one rule of « does R-01 fit through this passage of the plan? »: its collision box, in the
 * lowest posture it can take there, against the free width and height of the passage. It gives the
 * largest size of R-01 (`robotScale`) that passes; whether the passage opens is not its concern.
 * Pure, for the Lab: the game's own collisions decide in play.
 */
export interface Passage {
  readonly kind: 'door' | 'duct' | 'stairs' | 'lift' | 'hatch';
  /** Its id in the plan. */
  readonly id: string;
  /** « la porte entre « Hall » et « Atelier » ». */
  readonly label: string;
  readonly storey: number;
  /** Free width and height, m (`Infinity`: nothing overhead). */
  readonly width: number;
  readonly height: number;
  /** Largest size of R-01 that passes, rounded down to a percent (1: 100 %). */
  readonly max: number;
}

/** Air R-01 needs over its head and beside it, m (a duct takes it folded, 28 cm, from 30 cm). */
const AIR = 0.02;
/**
 * R-01's collision box at its normal size, m: its width, its height folded (every level allows it)
 * and standing on human steps (runtime/robot.ts and robot-body.ts; a test keeps them equal).
 */
export const R01_BOX = { width: 0.4, compact: 0.28, humanoid: 0.88 } as const;
/** What a turn of a spiral takes from the height over the one below it, m: the flight's thickness and the steps, human or the tank's. */
const TURN = { human: 0.35, tank: 0.18 } as const;

type Add = (passage: Omit<Passage, 'max' | 'label'>, name: string, mode?: 'compact' | 'humanoid') => void;

/** Every passage of the level's plan with the largest size of R-01 it takes. */
export function robotPassages(room: Pick<Room, 'floorPlan' | 'settings'>): Passage[] {
  const plan = room.floorPlan;
  if (!plan) return [];
  const storeys = storeyCount(plan);
  const passages: Passage[] = [];
  const add: Add = (passage, name, mode = 'compact') => {
    const scale = Math.min((passage.width - AIR) / R01_BOX.width, (passage.height - AIR) / R01_BOX[mode]);
    passages.push({
      ...passage, label: storeys > 1 ? `${name} (${storeyLabel(plan, passage.storey)})` : name, max: Math.max(0, Math.floor(scale * 100 + 1e-6) / 100),
    });
  };
  for (let storey = 0; storey < storeys; storey++) addDoors(storeyPlan(plan, storey), storey, add);
  for (const duct of plan.ducts) add({ kind: 'duct', id: duct.id, storey: duct.storey ?? 0, width: ductWidth(duct), height: ductHeight(duct) }, `le conduit « ${duct.id} »`);
  const stands = allowedRobotModes(room.settings?.robotModes).includes('humanoid');
  for (const stairs of plan.stairs) addStairs(plan, stairs, stands, add);
  for (const lift of plan.lifts ?? []) add({ kind: 'lift', id: lift.id, storey: liftFrom(lift), width: liftClearance(lift), height: Infinity }, `l’ascenseur « ${lift.id} »`);
  for (const hatch of plan.hatches ?? []) add({ kind: 'hatch', id: hatch.id, storey: hatch.storey, width: Math.min(hatch.width, hatch.depth), height: Infinity }, `la trappe « ${hatch.id} »`);
  return passages;
}

/** Stairs: between their rails; a stairwell: its lane, under what passes over it. */
function addStairs(plan: FloorPlan, stairs: PlanStairs, stands: boolean, add: Add) {
  const { storey, cage, rise, ...flight } = stairsShape(plan, stairs);
  const passage = { kind: 'stairs' as const, id: stairs.id, storey };
  const name = `l’escalier « ${stairs.id} »`;
  if (!cage) {
    const rooms = plan.rooms.filter(item => (item.storey ?? 0) === storey);
    const rails = sideModes(stairs, rooms, { ...flight, rise }).filter(mode => mode === 'rail').length;
    add({ ...passage, width: stairs.width - rails * RAIL_INSIDE, height: Infinity }, name);
    return;
  }
  const human = stairs.climber === 'human';
  const turns = stairs.turns ?? 2;
  const step = rise / cage.flights.length;
  // Overhead: the next turn of a spiral; in a switchback the flight after the next, or the floor laid over the last lane.
  const over = cage.kind === 'spiral' ? rise / turns - TURN[human ? 'human' : 'tank'] : (cage.deck ? step : 2 * step) - CAGE.landing;
  add({ ...passage, width: human ? HUMAN_CAGE.lane : CAGE.lane, height: Math.min(CAGE.door, over) }, name, human && stands ? 'humanoid' : 'compact');
}

/** The openings of a storey that lead somewhere; one a duct runs through is as wide as that duct. */
function addDoors(plan: FloorPlan, storey: number, add: Add) {
  const segments = planSegments(plan);
  for (const door of plan.doors) {
    const pieces = segments.filter(item => item.door === door);
    if (isWindow(door) || !pieces.length || leadsNowhere(plan, door, segments) || ductThrough(plan, door, segments)) continue;
    const width = Math.max(...pieces.map(item => item.to)) - Math.min(...pieces.map(item => item.from));
    const sides = [pieces[0]!.before, pieces[0]!.after].flatMap(side => side ? [`« ${side.label} »`] : []);
    const word = door.kind === 'crawl' ? 'le passage bas' : door.kind === 'door' || door.kind === 'sliding' ? 'la porte' : 'le passage';
    add({ kind: 'door', id: door.id, storey, width, height: door.kind === 'arch' ? Infinity : door.height }, `${word} entre ${sides.join(' et ')}`);
  }
}

/** The passages R-01 is too big for at the size the level gives it, the smallest first; none at its normal size. */
export function passagesTooSmall(room: Pick<Room, 'floorPlan' | 'settings' | 'robotScale'>): Passage[] {
  const scale = room.robotScale;
  if (scale === undefined) return [];
  return robotPassages(room).filter(passage => passage.max < scale).sort((a, b) => a.max - b.max);
}

/** « 140 % au plus », or that no size of R-01 passes. */
export const largestText = (passage: Passage) => passage.max < ROBOT_SCALE.min ? 'aucune taille de R-01 n’y passe' : `${Math.round(passage.max * 100)} % au plus`;
