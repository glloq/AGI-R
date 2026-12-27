import type { MovingMachine } from './moving-machines';

/**
 * The joints of the other robots, arms and machines of the kit (lot JOINTS-1, docs/201 § 7), read by
 * what draws them, by « Animer » and by Meshs: the part (its place in the model), its axis, its two
 * ends from its modelled pose (° or m), and the part that carries it. No words here: a level that
 * holds a machine loads this. Their names are in `kit-joint-list.ts`.
 */
export interface MachineJoint {
  readonly part: number;
  readonly id: string;
  readonly kind: 'turn' | 'slide';
  readonly axis: 'x' | 'y' | 'z';
  readonly from: number;
  readonly to: number;
  /** The part that carries it; absent: the fixed body. */
  readonly on?: number;
}
export type JointedMachine = Exclude<MovingMachine, 'clerk-station' | 'quadruped' | 'z-pet'> | 'robot-arm';

const turn = (part: number, id: string, axis: MachineJoint['axis'], from = -360, to = 360, on?: number): MachineJoint => ({ part, id, kind: 'turn', axis, from, to, ...(on === undefined ? {} : { on }) });
const slide = (part: number, id: string, axis: MachineJoint['axis'], from: number, to: number, on?: number): MachineJoint => ({ part, id, kind: 'slide', axis, from, to, ...(on === undefined ? {} : { on }) });
/** A robot faces +z: its own right is on −x. */
const wheels = [turn(1, 'roue-droite', 'x'), turn(2, 'roue-gauche', 'x')];
const arm = (upper: readonly [number, number], fore: readonly [number, number]) => [turn(1, 'tourelle', 'y', -180, 180), turn(2, 'bras', 'x', ...upper, 1), turn(3, 'avant-bras', 'x', ...fore, 2), turn(4, 'main', 'x', -120, 120, 3)];

export const MACHINE_JOINTS: { readonly [K in JointedMachine]: readonly MachineJoint[] } = {
  'part-chute': [turn(1, 'volet-gauche', 'z', -90, 0), turn(2, 'volet-droit', 'z', 0, 90)],
  'wash-tunnel': [turn(1, 'brosse-arriere', 'y'), turn(2, 'brosse-avant', 'y')],
  'cool-tunnel': ['entree', 'milieu', 'sortie'].map((at, k) => turn(1 + k, `ventilateur-${at}`, 'z')),
  'polish-tunnel': [turn(1, 'meule-entree', 'z'), turn(2, 'meule-sortie', 'z')],
  'part-grinder': [turn(1, 'tambour-gauche', 'z'), turn(2, 'tambour-droit', 'z')],
  'cube-press': [slide(1, 'verin', 'y', -0.35, 0), slide(2, 'machoire-arriere', 'z', 0, 0.245), slide(3, 'machoire-avant', 'z', -0.245, 0), slide(4, 'porte-entree', 'y', -0.44, 0), slide(5, 'porte-sortie', 'y', -0.44, 0)],
  'paint-booth': [
    ...['avant', 'arriere'].flatMap((id, k) => [turn(1 + k * 4, `tourelle-${id}`, 'y', -180, 180), turn(2 + k * 4, `bras-${id}`, 'x', -60, 100, 1 + k * 4), turn(3 + k * 4, `avant-bras-${id}`, 'x', -120, 90, 2 + k * 4)]),
    turn(9, 'tourelle-plafond', 'y', -180, 180), turn(10, 'bras-plafond', 'x', -30, 90, 9),
  ],
  'check-gantry': [slide(1, 'barre', 'y', -0.48, 0)],
  'part-drill': [slide(1, 'tete', 'y', -0.26, 0), turn(2, 'foret', 'y', -360, 360, 1), slide(3, 'machoire-arriere', 'z', 0, 0.12), slide(4, 'machoire-avant', 'z', -0.12, 0)],
  'laser-marker': [slide(1, 'chariot', 'x', -0.08, 0.08), slide(2, 'tete', 'z', -0.06, 0.12, 1)],
  'part-labeller': [turn(1, 'bobine-pleine', 'z'), turn(2, 'bobine-vide', 'z'), turn(3, 'rouleau', 'z')],
  'carton-packer': [slide(1, 'cloche', 'y', -0.46, 0), turn(2, 'bras-gauche', 'z', -66, 0), turn(3, 'bras-droit', 'z', 0, 66), turn(4, 'ruban', 'z')],
  'carton-strapper': [slide(1, 'tete', 'y', -0.44, 0), turn(2, 'bobines', 'z')],
  'part-rounder': [slide(1, 'coulisse', 'y', -0.44, 0), turn(2, 'cloche', 'y', -360, 360, 1)],
  'carton-opener': [slide(1, 'cloche', 'y', -0.445, 0)],
  'cube-molder': [slide(1, 'moule-fixe', 'x', -0.15, 0), slide(2, 'moule-mobile', 'x', 0, 0.15), slide(3, 'vis', 'x', 0, 0.05)],
  'cube-saw': [slide(1, 'tete', 'y', -0.42, 0), turn(2, 'lame', 'z', -360, 360, 1)],
  'dice-stamper': [slide(1, 'tete', 'y', -0.315, 0), slide(2, 'tampon-arriere', 'z', 0, 0.175), slide(3, 'tampon-avant', 'z', -0.175, 0)],
  'part-assembler': [slide(1, 'chariot', 'z', 0, 0.36), slide(2, 'tige', 'y', -0.43, 0, 1), turn(3, 'pince', 'y', -360, 360, 2)],
  'pallet-wrapper': [turn(1, 'bras', 'y'), slide(2, 'rouleau', 'y', -0.5, 0, 1)],
  'part-pusher': [slide(1, 'poussoir', 'z', -0.65, 0)],
  'part-gate': [slide(1, 'plaque', 'y', 0, 0.28)],
  'part-welder': [turn(1, 'pied-arriere', 'y', -60, 60), turn(2, 'torche-arriere', 'x', -20, 70, 1), turn(3, 'pied-avant', 'y', -60, 60), turn(4, 'torche-avant', 'x', -70, 20, 3)],
  'part-scale': [turn(1, 'aiguille', 'z', -210, 0)],
  'part-lift': [slide(1, 'poutre', 'y', 0, 1.4), slide(2, 'chariot', 'x', 0, 0.55, 1), slide(3, 'patin-arriere', 'z', 0, 0.05, 2), slide(4, 'patin-avant', 'z', -0.05, 0, 2)],
  'stacker-arm': arm([-40, 90], [-100, 60]),
  'fork-arm': arm([-30, 100], [-90, 60]),
  'pallet-agv': wheels,
  'pallet-truck': ['arriere', 'milieu', 'avant'].flatMap((row, k) => ['droite', 'gauche'].map((side, s) => turn(1 + k * 2 + s, `roue-${row}-${side}`, 'x'))),
  agv: wheels,
  'robot-vacuum': [turn(1, 'tourelle', 'y'), turn(2, 'brosse', 'y')],
  drone: ['avant-gauche', 'avant-droite', 'arriere-gauche', 'arriere-droite'].map((at, k) => turn(1 + k, `helice-${at}`, 'y')),
  // The orange arm of the workshop, in the order of `robotArmSegments`.
  'robot-arm': [turn(1, 'tourelle', 'y', -180, 180), turn(2, 'bras', 'z', -40, 70, 1), turn(3, 'avant-bras', 'z', -90, 60, 2), turn(4, 'poignet', 'z', -90, 90, 3), slide(5, 'doigt-gauche', 'z', -0.012, 0, 4), slide(6, 'doigt-droit', 'z', 0, 0.012, 4)],
};
