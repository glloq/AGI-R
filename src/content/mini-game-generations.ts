import type { MiniGameWindow } from './mini-games';

export const GENERATIONS = ['g0', 'g1', 'g2', 'g3'] as const;
export type Generation = typeof GENERATIONS[number];

export const PROFILES = {
  g0: { label: 'G0 · LOGIC', frame: 'console', background: '#04140e', frameColor: '#143727', accent: '#8dffc0' },
  g1: { label: 'G1 · ARCADE', frame: 'arcade', background: '#110d29', frameColor: '#30205b', accent: '#ffad38' },
  g2: { label: 'G2 · INDUSTRIAL', frame: 'console', background: '#101d26', frameColor: '#375060', accent: '#62ebff' },
  g3: { label: 'G3 · NEURAL', frame: 'tablet', background: '#081728', frameColor: '#233953', accent: '#62f6cf' },
} as const satisfies Record<Generation, MiniGameWindow & { label: string }>;

/** The prefab of a generation's cabinet (BORNES-1). */
export const cabinetKey = (id: Generation) => id === 'g1' ? 'arcade-cabinet' : `arcade-cabinet-${id}`;
