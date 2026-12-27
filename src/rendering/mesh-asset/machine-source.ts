import { usualParticles } from '../../content/particle-looks';
import { Matrix4, Quaternion, Vector3 } from 'three';
import type { MovingMachine } from '../../content/moving-machines';
import { kitAssets } from '../../content/kit-catalog';
import { checkMeshAsset, migrateMeshAsset, newMeshAsset, type AssetClip, type AssetNode, type AssetPart, type MeshAsset } from '../../content/mesh-asset';
import type { PartShape } from '../../content/parts';
import { decompose } from '../../geometry/matrix';
import { fromSoups } from '../../geometry/soup';
import { models as robots, REST as STILL, scaleOf, type Motion } from '../kit/assets-decor-34';
import { models as lineMachines } from '../kit/assets-decor-37';
import { models as moreMachines } from '../kit/assets-decor-39';
import { fitTo, REST, type Pose } from '../kit/machine-rig';
import type { Mesher, Vec3 } from '../kit/mesher';
import { hiddenTriangles } from '../kit/solids';
import { QUADRUPED_LEGS } from '../../content/kit-joints';
import { CLERK_PARTS } from '../../content/clerk-parts';
import { clerkAsset } from './clerk-source';
import { Z_PET_PARTS } from '../../content/z-pet-parts';
import { zPetAsset } from './z-pet-source';

/*
 * MESHS-9 (greg 2026-12-23, docs/169): the machines of a production line (kit lot 37) and the mobile
 * robots (lot 34) opened in Meshs as mechanisms. The game poses their parts by code; here each part
 * hangs from its joint as a moving part, and its movement is read from that same code over one cycle
 * and written as a clip. Nothing is drawn twice: a machine redrawn in the kit is redrawn here.
 */

const machines = { ...lineMachines, ...moreMachines };

/** A part that moves: its place in the model, what carries it, how it goes. */
interface Joint {
  readonly part: number;
  readonly id: string;
  readonly label: string;
  readonly kind: AssetPart['kind'];
  readonly axis: AssetPart['axis'];
  /** The part that carries it (its place in the model); absent: the fixed body. */
  readonly on?: number;
  /** A part the cycle leaves alone: its two ends (° or m) from its modelled pose, where it rests. */
  readonly ends?: readonly [number, number];
}

/** One cycle shown by the clip: the keys (shares of `seconds`), and the pose at each of them. */
interface Cycle<P> {
  readonly joints: readonly Joint[];
  readonly seconds: number;
  readonly keys: readonly number[];
  readonly input: AssetClip['input'];
  readonly ease?: 'smooth';
  at(share: number): Partial<P>;
  /** What the game adds and a mechanism cannot hold (drops, steam…). */
  readonly effects?: string;
}

const TURN = 2 * Math.PI;
const even = (count: number) => Array.from({ length: count + 1 }, (_, k) => k / count);
const turn = (part: number, id: string, label: string, axis: Joint['axis'], on?: number): Joint => ({ part, id, label, kind: 'turn', axis, ...(on === undefined ? {} : { on }) });
const slide = (part: number, id: string, label: string, axis: Joint['axis'], on?: number): Joint => ({ part, id, label, kind: 'slide', axis, ...(on === undefined ? {} : { on }) });
const smooth = (t: number) => t * t * (3 - 2 * t);
/** Goes through `points` (one value per key), softly. */
const through = (points: readonly number[], share: number) => {
  const at = Math.min(points.length - 1 - 1e-9, share * (points.length - 1)), k = Math.floor(at);
  return points[k]! + (points[k + 1]! - points[k]!) * smooth(at - k);
};

const armJoints = [
  turn(1, 'tourelle', 'Tourelle', 'y'), turn(2, 'bras', 'Bras', 'x', 1), turn(3, 'avant-bras', 'Avant-bras', 'x', 2), turn(4, 'main', 'Main', 'x', 3),
];
/** Down on a piece, up, a quarter turn, down on the pile, up and back. */
const armCycle = (far: number, low: number, high: number): Cycle<Pose> => ({
  joints: armJoints, seconds: 5, keys: even(12), input: 'loop',
  at: share => ({ far, high: through([high, low, high, high, low, high, high], share), yaw: through([0, 0, 0, Math.PI / 2, Math.PI / 2, Math.PI / 2, 0], share) }),
});

const machineCycles: { readonly [K in Extract<MovingMachine, keyof typeof machines>]: Cycle<Pose> } = {
  'part-chute': { joints: [turn(1, 'volet-gauche', 'Volet gauche', 'z'), turn(2, 'volet-droit', 'Volet droit', 'z')], seconds: 0.4, keys: [0, 1], input: 'in', ease: 'smooth', at: going => ({ going }) },
  'wash-tunnel': { joints: [turn(1, 'brosse-arriere', 'Brosse arrière', 'y'), turn(2, 'brosse-avant', 'Brosse avant', 'y')], seconds: 2 * TURN / 7, keys: [0, 1], input: 'loop', at: t => ({ run: t * 2 * TURN / 7 }) },
  'cool-tunnel': { joints: ['entree', 'milieu', 'sortie'].map((at, k) => turn(1 + k, `ventilateur-${at}`, `Ventilateur ${['d’entrée', 'du milieu', 'de sortie'][k]!}`, 'z')), seconds: 2 * TURN / 13, keys: [0, 1], input: 'loop', at: t => ({ run: t * 2 * TURN / 13 }) },
  'polish-tunnel': { joints: [turn(1, 'meule-entree', 'Meule d’entrée', 'z'), turn(2, 'meule-sortie', 'Meule de sortie', 'z')], seconds: 2 * TURN / 9, keys: [0, 1], input: 'loop', at: t => ({ run: t * 2 * TURN / 9 }) },
  'part-grinder': { joints: [turn(1, 'tambour-gauche', 'Tambour gauche', 'z'), turn(2, 'tambour-droit', 'Tambour droit', 'z')], seconds: 2 * TURN / 5, keys: [0, 1], input: 'loop', at: t => ({ run: t * 2 * TURN / 5 }) },
  'cube-press': {
    joints: [slide(1, 'verin', 'Vérin', 'y'), slide(2, 'machoire-arriere', 'Mâchoire arrière', 'z'), slide(3, 'machoire-avant', 'Mâchoire avant', 'z'), slide(4, 'porte-entree', 'Porte d’entrée', 'y'), slide(5, 'porte-sortie', 'Porte de sortie', 'y')],
    seconds: 2.4, keys: [0, 0.07, 0.14, 0.2, 0.3, 0.38, 0.43, 0.48, 0.53, 0.6, 0.66, 0.72, 0.8, 0.86, 0.96, 1], input: 'loop', at: share => ({ share }),
  },
  'paint-booth': {
    joints: ['avant', 'arriere', 'plafond'].flatMap((id, k) => {
      const label = ['avant', 'arrière', 'du plafond'][k]!, part = 1 + k * 4;
      const arm = [turn(part, `tourelle-${id}`, `Tourelle ${label}`, 'y'), turn(part + 1, `bras-${id}`, `Bras ${label}`, 'x', part)];
      return k < 2 ? [...arm, turn(part + 2, `avant-bras-${id}`, `Avant-bras ${label}`, 'x', part + 1)] : arm;
    }),
    seconds: 3, keys: even(15), input: 'loop', at: share => ({ share }), effects: 'les jets de peinture',
  },
  'check-gantry': { joints: [slide(1, 'barre', 'Barre de lecture', 'y')], seconds: 1.5, keys: [0, 0.5, 1], input: 'loop', ease: 'smooth', at: share => ({ share }) },
  'part-drill': {
    joints: [slide(1, 'tete', 'Tête', 'y'), turn(2, 'foret', 'Foret', 'y', 1), slide(3, 'machoire-arriere', 'Mâchoire arrière', 'z'), slide(4, 'machoire-avant', 'Mâchoire avant', 'z')],
    // Six turns of its drill over the cycle: slow enough to be followed here.
    seconds: 2, keys: [0, 0.07, 0.13, 0.16, 0.22, 0.27, 0.32, 0.38, 0.5, 0.64, 0.7, 0.75, 0.8, 0.87, 0.93, 1], input: 'loop', at: share => ({ share, run: share * TURN / 4 }),
  },
  'laser-marker': {
    joints: [slide(1, 'chariot', 'Chariot', 'x'), slide(2, 'tete', 'Tête', 'z', 1)],
    seconds: 2.5, keys: [0, 0.06, 0.12, 0.14, 0.24, 0.355, 0.38, 0.48, 0.595, 0.62, 0.74, 0.859, 0.88, 0.94, 1], input: 'loop', at: share => ({ share }), effects: 'le rayon',
  },
  'part-labeller': {
    joints: [turn(1, 'bobine-pleine', 'Bobine d’étiquettes', 'z'), turn(2, 'bobine-vide', 'Bobine du ruban', 'z'), turn(3, 'rouleau', 'Rouleau de pose', 'z')],
    seconds: TURN, keys: [0, 1], input: 'loop', at: t => ({ run: t * TURN }),
  },
  'carton-packer': {
    joints: [slide(1, 'cloche', 'Cloche', 'y'), turn(2, 'bras-gauche', 'Bras de pliage gauche', 'z'), turn(3, 'bras-droit', 'Bras de pliage droit', 'z'), turn(4, 'ruban', 'Rouleau de ruban', 'z')],
    seconds: 3, keys: [0, 0.04, 0.09, 0.14, 0.19, 0.24, 0.26, 0.32, 0.38, 0.5, 0.62, 0.68, 0.76, 0.86, 0.96, 1], input: 'loop', at: share => ({ share }),
  },
  'carton-strapper': {
    joints: [slide(1, 'tete', 'Tête', 'y'), turn(2, 'bobines', 'Bobines de feuillard', 'z')],
    seconds: 2.5, keys: [0, 0.04, 0.1, 0.16, 0.22, 0.3, 0.38, 0.46, 0.54, 0.6, 0.8, 0.86, 0.92, 0.98, 1], input: 'loop', at: share => ({ share }), effects: 'les feuillards',
  },
  'part-rounder': {
    joints: [slide(1, 'coulisse', 'Coulisse', 'y'), turn(2, 'cloche', 'Cloche de coupe', 'y', 1)],
    seconds: 3, keys: [0, 0.06, 0.12, 0.18, 0.24, 0.3, 0.36, 0.44, 0.54, 0.64, 0.7, 0.76, 0.82, 0.88, 0.94, 1], input: 'loop', at: share => ({ share, run: share * TURN / 3.5 }),
  },
  'carton-opener': {
    joints: [slide(1, 'cloche', 'Cloche', 'y')],
    seconds: 3, keys: [0, 0.04, 0.1, 0.17, 0.24, 0.5, 0.78, 0.85, 0.92, 0.98, 1], input: 'loop', at: share => ({ share }),
  },
  'cube-molder': {
    joints: [slide(1, 'moule-fixe', 'Demi-moule côté buse', 'x'), slide(2, 'moule-mobile', 'Demi-moule côté vérin', 'x'), slide(3, 'vis', 'Vis d’injection', 'x')],
    seconds: 5, keys: [0, 0.04, 0.08, 0.12, 0.2, 0.26, 0.32, 0.4, 0.55, 0.65, 0.75, 0.85, 0.9, 0.95, 1], input: 'loop', at: share => ({ share }),
  },
  'cube-saw': {
    joints: [slide(1, 'tete', 'Tête', 'y'), turn(2, 'lame', 'Lame', 'z', 1)],
    seconds: 3, keys: [0, 0.07, 0.14, 0.2, 0.26, 0.32, 0.38, 0.5, 0.6, 0.68, 0.74, 0.8, 0.86, 0.93, 1], input: 'loop', at: share => ({ share, run: share * TURN / 4 }),
  },
  'dice-stamper': {
    joints: [slide(1, 'tete', 'Tête', 'y'), slide(2, 'tampon-arriere', 'Tampon arrière', 'z'), slide(3, 'tampon-avant', 'Tampon avant', 'z')],
    seconds: 2.4, keys: [0, 0.05, 0.1, 0.16, 0.22, 0.3, 0.38, 0.6, 0.68, 0.74, 0.8, 0.86, 0.93, 1], input: 'loop', at: share => ({ share }),
  },
  'part-assembler': {
    joints: [slide(1, 'chariot', 'Chariot', 'z'), slide(2, 'tige', 'Tige', 'y', 1), turn(3, 'pince', 'Pince', 'y', 2)],
    seconds: 3, keys: [0, 0.05, 0.1, 0.16, 0.22, 0.3, 0.38, 0.45, 0.52, 0.6, 0.67, 0.74, 0.8, 0.86, 0.93, 1], input: 'loop', at: share => ({ share }), effects: 'le bouchon',
  },
  'pallet-wrapper': {
    joints: [turn(1, 'bras', 'Bras tournant', 'y'), slide(2, 'rouleau', 'Rouleau de film', 'y', 1)],
    seconds: 5, keys: even(15), input: 'loop', at: share => ({ share }), effects: 'le film',
  },
  'part-pusher': { joints: [slide(1, 'poussoir', 'Poussoir', 'z')], seconds: 1, keys: [0, 0.15, 0.3, 0.45, 0.6, 0.7, 0.8, 0.9, 1], input: 'loop', at: share => ({ share }) },
  'part-gate': { joints: [slide(1, 'plaque', 'Plaque', 'y')], seconds: 0.4, keys: [0, 1], input: 'in', ease: 'smooth', at: going => ({ going }) },
  'part-welder': {
    joints: [turn(1, 'pied-arriere', 'Pied arrière', 'y'), turn(2, 'torche-arriere', 'Torche arrière', 'x', 1), turn(3, 'pied-avant', 'Pied avant', 'y'), turn(4, 'torche-avant', 'Torche avant', 'x', 3)],
    seconds: 3, keys: [0, 0.02, 0.07, 0.12, 0.18, 0.28, 0.35, 0.43, 0.5, 0.57, 0.65, 0.72, 0.82, 0.89, 0.98, 1], input: 'loop', at: share => ({ share }),
  },
  'part-scale': { joints: [turn(1, 'aiguille', 'Aiguille', 'z')], seconds: 1.5, keys: [0, 0.05, 0.1, 0.15, 0.2, 0.27, 0.35, 0.45, 0.6, 0.8, 0.87, 0.93, 1], input: 'loop', at: share => ({ share }) },
  'part-lift': {
    joints: [slide(1, 'poutre', 'Poutre', 'y'), slide(2, 'chariot', 'Chariot', 'x', 1), slide(3, 'patin-arriere', 'Patin arrière', 'z', 2), slide(4, 'patin-avant', 'Patin avant', 'z', 2)],
    seconds: 3, keys: [0, 0.07, 0.17, 0.26, 0.35, 0.44, 0.5, 0.56, 0.62, 0.66, 0.71, 0.77, 0.82, 0.88, 0.94, 1], input: 'loop', at: share => ({ share }),
  },
  'stacker-arm': armCycle(1, 0.35, 0.95),
  'fork-arm': armCycle(2.1, 0.15, 1.1),
  'pallet-agv': { joints: [turn(1, 'roue-gauche', 'Roue gauche', 'x'), turn(2, 'roue-droite', 'Roue droite', 'x')], seconds: 1.4, keys: [0, 1], input: 'loop', at: t => ({ forward: t * 2 * TURN * 0.09 }) },
  'pallet-truck': {
    joints: ['arriere', 'milieu', 'avant'].flatMap((row, k) => (['gauche', 'droite'] as const).map((side, s) => turn(1 + k * 2 + s, `roue-${row}-${side}`, `Roue ${['arrière', 'du milieu', 'avant'][k]!} ${side}`, 'x'))),
    seconds: 2.5, keys: [0, 1], input: 'loop', at: t => ({ forward: t * 2 * TURN * 0.24 }),
  },
};

const robotCycles: { readonly [K in Extract<MovingMachine, keyof typeof robots>]: Cycle<Motion> } = {
  agv: { joints: [turn(1, 'roue-gauche', 'Roue gauche', 'x'), turn(2, 'roue-droite', 'Roue droite', 'x')], seconds: 1.6, keys: [0, 1], input: 'loop', at: t => ({ forward: t * 2 * TURN * 0.075 }) },
  'robot-vacuum': { joints: [turn(1, 'tourelle', 'Tourelle', 'y'), turn(2, 'brosse', 'Brosse', 'y')], seconds: 7, keys: [0, 1], input: 'loop', at: t => ({ forward: t * TURN / 3 }) },
  quadruped: {
    joints: [
      ...QUADRUPED_LEGS.flatMap(([id, leg], k) => [turn(1 + k * 2, `cuisse-${id}`, `Cuisse ${leg}`, 'x'), turn(2 + k * 2, `patte-${id}`, `Patte ${leg}`, 'x', 1 + k * 2)]),
      { ...turn(9, 'tete', 'Tête', 'y'), ends: [-80, 80] }, { ...turn(10, 'antenne', 'Antenne', 'z'), ends: [-45, 45] },
    ],
    // A stride of 30 cm at its usual speed.
    seconds: 0.5, keys: even(12), input: 'loop', at: t => ({ forward: t * 0.3, going: 1 }),
  },
  drone: { joints: ['avant droite', 'avant gauche', 'arrière droite', 'arrière gauche'].map((at, k) => turn(k + 1, `helice-${at.replace('è', 'e').replace(' ', '-')}`, `Hélice ${at}`, 'y')), seconds: 4 * TURN / 31, keys: [0, 1], input: 'loop', at: t => ({ seconds: t * 4 * TURN / 31, air: 1 }) },
};

/** A machine as the kit has it: its parts in the frame of their joint, and where a pose puts them (true sizes). */
interface Source {
  readonly parts: Mesher[];
  readonly scale: Readonly<Vec3>;
  readonly cycle: Cycle<Pose> | Cycle<Motion>;
  /** The frames at rest (undefined) or at a share of the cycle. */
  frames(share: number | undefined): Matrix4[];
}

function sourceOf(id: MovingMachine, size: Vec3, color: string, shape?: PartShape): Source {
  if (id in machineCycles) {
    const model = machines[id as keyof typeof machineCycles], cycle = machineCycles[id as keyof typeof machineCycles];
    const parts = model.build(color, shape);
    return { parts, cycle, scale: fitTo(model, size).scale, frames: share => {
      const out = parts.map(() => new Matrix4());
      // At rest its reading bar is not there: the start of the cycle shows it.
      model.pose({ ...REST, ...(share === undefined ? (id === 'check-gantry' ? cycle.at(0) : {}) : cycle.at(share)) }, out);
      return out;
    } };
  }
  const model = robots[id as keyof typeof robots], cycle = robotCycles[id as keyof typeof robotCycles];
  const parts = model.build(color), whole = scaleOf(model, size);
  return { parts, cycle, scale: [whole, whole, whole], frames: share => {
    const out = parts.map(() => new Matrix4());
    model.pose({ ...STILL, ...(share === undefined ? {} : cycle.at(share)) }, out);
    return out;
  } };
}

const round = (value: number, unit = 1e5) => Math.round(value * unit) / unit || 0;
const AXES = { x: new Vector3(1, 0, 0), y: new Vector3(0, 1, 0), z: new Vector3(0, 0, 1) } as const;
/** Steps between which a part turns less than half a turn: its angle is followed, not guessed. */
const FOLLOW = 240;

/** How far a joint is from its rest pose: degrees about its axis, or metres along it. */
function amount(joint: Joint, rest: Matrix4, now: Matrix4, scale: Readonly<Vec3>, before: number) {
  const k = 'xyz'.indexOf(joint.axis);
  if (joint.kind === 'slide') {
    const moved = new Vector3().setFromMatrixPosition(now).sub(new Vector3().setFromMatrixPosition(rest));
    return moved.dot(AXES[joint.axis]) * scale[k]!;
  }
  const q = new Quaternion().setFromRotationMatrix(rest.clone().invert().multiply(now));
  const angle = 2 * Math.atan2(q.toArray()[k]!, q.w) * 180 / Math.PI;
  return angle + 360 * Math.round((before - angle) / 360);
}

/** How many moving parts a machine takes in an asset. */
export const machineParts = (id: MovingMachine) => (id === 'clerk-station' ? CLERK_PARTS.length : id === 'z-pet' ? Z_PET_PARTS.length : (id in machineCycles ? machineCycles[id as keyof typeof machineCycles] : robotCycles[id as keyof typeof robotCycles]).joints.length);

/**
 * The machine or robot `id` of the kit as a new mechanism asset, standing on the ground: its fixed
 * body, one « Liaison » per part that moves, and the clip of its cycle. `notes` says what the game
 * adds to it and the asset does not hold.
 */
export function machineAsset(id: MovingMachine, assetId: string, now: string, spec: { size?: readonly number[]; color: string; solid: boolean; shape?: PartShape }): { asset: MeshAsset; notes: string[] } {
  if (id === 'clerk-station') return clerkAsset(assetId, now, spec);
  if (id === 'z-pet') return zPetAsset(assetId, now, spec);
  const info = kitAssets[id];
  const source = sourceOf(id, [...(spec.size ?? info.size)] as Vec3, spec.color, spec.shape);
  const { parts, cycle, scale } = source;
  const rest = source.frames(undefined);
  /** The frame of a part in the one that carries it. */
  const local = (frames: readonly Matrix4[], { part, on }: Joint) => (on === undefined ? frames[part]! : frames[on]!.clone().invert().multiply(frames[part]!));

  const nodes: AssetNode[] = [];
  let serial = 0;
  const nodeId = () => `n${(++serial).toString(36)}`;
  /** The mesh of a part, stretched as the machine is stretched to its box, in the frame of its joint. */
  const meshOf = (index: number) => {
    const part = parts[index]!;
    part.remove(hiddenTriangles([{ group: 0, part: 'body', positions: part.positions, colors: part.colors, prims: part.prims }]));
    const turned = new Matrix4().extractRotation(rest[index]!);
    const stretch = turned.clone().invert().multiply(new Matrix4().makeScale(...(scale as Vec3))).multiply(turned);
    const point = new Vector3();
    const positions: number[] = [];
    for (let i = 0; i < part.positions.length; i += 3) positions.push(...point.fromArray(part.positions, i).applyMatrix4(stretch).toArray());
    return fromSoups([{ positions, colors: part.colors, material: 0 }]);
  };
  nodes.push({ id: nodeId(), label: 'Corps', kind: 'mesh', position: [0, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1], mesh: meshOf(0) });
  const groupOf = new Map<number, string>();
  for (const joint of cycle.joints) {
    const placed = decompose(local(rest, joint).toArray());
    const group: AssetNode = {
      id: nodeId(), label: `Liaison · ${joint.label}`, kind: 'group', position: placed.position.map((value, k) => round(value * scale[k]!)) as Vec3,
      rotation: placed.rotation.map(value => round(value)) as Vec3, scale: [1, 1, 1], ...(joint.on === undefined ? {} : { parent: groupOf.get(joint.on)! }),
    };
    nodes.push(group, { id: nodeId(), label: joint.label, kind: 'mesh', parent: group.id, position: [0, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1], mesh: meshOf(joint.part) });
    groupOf.set(joint.part, group.id);
  }

  // One cycle followed step by step; what each part reaches gives its two ends, the keys its shares.
  const steps = [...new Set([...even(FOLLOW), ...cycle.keys])].sort((a, b) => a - b);
  const taken = cycle.joints.map(() => new Map<number, number>());
  const before = cycle.joints.map(() => 0);
  for (const step of steps) {
    const frames = source.frames(step);
    cycle.joints.forEach((joint, index) => {
      before[index] = amount(joint, local(rest, joint), local(frames, joint), scale, before[index]!);
      taken[index]!.set(step, before[index]!);
    });
  }
  const seconds = round(cycle.seconds, 100);
  const configured: AssetPart[] = [];
  const shares = cycle.joints.map((joint, index) => {
    const amounts = cycle.keys.map(key => taken[index]!.get(key)!);
    const unit = joint.kind === 'turn' ? 1e3 : 1e5;
    const ends = joint.ends ?? [round(Math.min(0, ...amounts), unit), round(Math.max(0, ...amounts), unit)] as const;
    // From its rest to its far end; a part that goes both ways gets a low end.
    const [min, travel] = ends[0] === 0 ? [0, ends[1]] : ends[1] === 0 ? [0, ends[0]] : ends;
    configured.push({ id: joint.id, node: groupOf.get(joint.part)!, kind: joint.kind, axis: joint.axis, travel, ...(min ? { min } : {}), input: 'value', ...(joint.ends ? { rest: 'model' as const } : {}), seconds: Math.min(10, seconds) });
    return amounts.map(value => Math.min(1, Math.max(0, round((value - min) / (travel - min)))));
  });
  const clip: AssetClip = {
    id: 'cycle', input: cycle.input, parts: configured.map(part => part.id),
    keys: cycle.keys.map((key, k) => ({ at: round(key * seconds, 1000), shares: shares.map(of => of[k]!), ...(cycle.ease && k ? { ease: cycle.ease } : {}) })),
  };
  const jets = usualParticles({ model: id });
  const base = newMeshAsset(assetId, `${info.label} (copie)`.slice(0, 40), now);
  const asset = migrateMeshAsset({
    ...base,
    family: 'articulated',
    nodes,
    origin: { kind: 'kit', ref: id },
    config: { ...base.config, role: 'articulated', solid: spec.solid, parts: configured, clips: [clip], ...(jets.length ? { particles: structuredClone([...jets]) } : {}) },
  });
  checkMeshAsset(asset);
  return { asset, notes: cycle.effects ? [`Le jeu y ajoute ${cycle.effects}, absents de cette copie.`] : [] };
}
