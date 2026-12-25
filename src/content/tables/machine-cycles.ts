import type { CycleMachine } from './kinds';

/*
 * Lot TABLES-2 (docs/194): the cycle of the machines a Grafcet table can start. Each movement is a
 * cylinder of the table, « + » as it goes to the work; the order is the one its 3D model plays, kept
 * in step with it by a test (tests/table-machine.test.ts).
 */
export interface MachineCycle {
  /** « de la perceuse », after « le cycle ». */
  readonly of: string;
  readonly label: string;
  /** What A, B and C move. */
  readonly names: readonly string[];
  readonly order: readonly string[];
}

const TWO = ['A+', 'B+', 'B-', 'A-'] as const;
export const MACHINE_CYCLES: Readonly<Record<CycleMachine, MachineCycle>> = {
  'part-drill': { label: 'Perceuse', of: 'de la perceuse', names: ['mâchoires', 'foret'], order: TWO },
  'dice-stamper': { label: 'Marqueuse de dés', of: 'de la marqueuse de dés', names: ['tampons de côté', 'tampon du dessus'], order: TWO },
  'cube-press': { label: 'Presse à cubes', of: 'de la presse à cubes', names: ['barrières', 'mâchoires', 'pilon'], order: ['A+', 'B+', 'C+', 'C-', 'B-', 'A-'] },
  'cube-molder': { label: 'Presse à injecter', of: 'de la presse à injecter', names: ['moule', 'vis'], order: TWO },
  'carton-packer': { label: 'Mise en carton', of: 'de la mise en carton', names: ['tête', 'rabats'], order: TWO },
};
