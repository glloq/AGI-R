import { kitAssetFor, logicMechanisms } from './asset-kit';
import { isMovingMachine } from './moving-machines';
import { prefabLibrary } from './prefabs';
import type { Entity } from './room';
import { unseenVolume } from './unseen-volumes';

/*
 * Assemblages animés (lot MA-1, greg 2026-12-18): what an assembly is made of and what moves in it,
 * read from its entities (light: the Meshs atelier lists them without loading the kit builders).
 * `rendering/mesh-asset/assembly-source.ts` turns them into one mechanism asset.
 */

type Vec3 = [number, number, number];
const AXES = ['x', 'y', 'z'] as const;
const round = (value: number) => Math.round(value * 1e5) / 1e5 || 0;

/** The entities of a catalogue assembly, children included, at their place in the assembly. */
export function prefabEntities(key: string, offset: Vec3 = [0, 0, 0], seen = new Set<string>()): Entity[] {
  const prefab = prefabLibrary[key];
  if (!prefab || seen.has(key)) return [];
  seen.add(key);
  const shift = (position: readonly number[]): Vec3 => [position[0]! + offset[0], position[1]! + offset[1], position[2]! + offset[2]];
  const own = prefab.entities.map(entity => ({ ...structuredClone(entity), position: shift(entity.position) }));
  const children = (prefab.children ?? []).flatMap(child => prefabEntities(child.prefab, shift(child.offset), seen));
  seen.delete(key);
  return [...own, ...children];
}

/** Whether an entity draws a piece (logic blocks, images on walls, trigger volumes and backstage blocks do not). */
export function drawsPiece(entity: Entity) {
  const type = entity.mechanism?.type;
  if (entity.backstage || entity.importedModel || type === 'decal' || unseenVolume(entity)) return false;
  return !type || !logicMechanisms.includes(type);
}

/** One of the six directions of a hinge (`+x`…) as a unit vector. */
const direction = (value: string): Vec3 => {
  const vector: Vec3 = [0, 0, 0];
  vector[AXES.indexOf(value[1] as 'x')] = value[0] === '-' ? -1 : 1;
  return vector;
};
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/**
 * What an entity's mechanism makes of its piece: a turn about its hinge (pivot in the assembly's
 * space, local axis, signed degrees) or a slide (axis, signed metres); undefined when it does not
 * move as a rigid piece (a conveyor belt, an articulated arm, a button…).
 */
export function motionOf(entity: Pick<Entity, 'position' | 'size' | 'mechanism'>):
  | { kind: 'turn'; pivot: Vec3; axis: 'x' | 'y' | 'z'; travel: number; seconds: number }
  | { kind: 'slide'; axis: 'x' | 'y' | 'z'; travel: number; seconds: number }
  | undefined {
  const mechanism = entity.mechanism;
  if (mechanism?.type === 'door' && mechanism.swing) {
    const hinge = direction(mechanism.swing.hinge);
    const toward = direction(mechanism.swing.toward);
    // The leaf goes from its hinge line to its centre (−hinge); turning it a quarter about
    // (leaf × toward) brings it toward `toward`.
    const axisVector = cross([-hinge[0], -hinge[1], -hinge[2]], toward);
    const k = axisVector.findIndex(value => value !== 0);
    if (k < 0) return undefined;
    const pivot = entity.position.map((value, i) => value + hinge[i]! * entity.size[i]! / 2) as Vec3;
    return { kind: 'turn', pivot, axis: AXES[k]!, travel: 90 * Math.sign(axisVector[k]!), seconds: mechanism.seconds ?? 0.8 };
  }
  if (mechanism?.type === 'door' || mechanism?.type === 'slider') {
    const travel = mechanism.travel;
    const k = [0, 1, 2].reduce((best, i) => (Math.abs(travel[i]!) > Math.abs(travel[best]!) ? i : best), 0);
    if (!travel[k]) return undefined;
    return { kind: 'slide', axis: AXES[k]!, travel: round(travel[k]!), seconds: mechanism.type === 'door' ? mechanism.seconds ?? 0.8 : 0.4 };
  }
  if (mechanism?.type === 'elevator' && mechanism.travel > 0) {
    return { kind: 'slide', axis: 'y', travel: round(mechanism.travel), seconds: Math.min(10, round(mechanism.travel / Math.max(0.1, mechanism.speed))) };
  }
  return undefined;
}

/** The assemblies placed in a level, by instance (`door-office-1`), with their entities. */
export function placedAssemblies(entities: readonly Entity[]) {
  const found = new Map<string, Entity[]>();
  for (const entity of entities) if (entity.assembly) found.set(entity.assembly, [...(found.get(entity.assembly) ?? []), entity]);
  return [...found].map(([instance, members]) => ({ instance, members, moving: members.some(member => motionOf(member) || (drawsPiece(member) && isMovingMachine(kitAssetFor(member)))) }));
}
