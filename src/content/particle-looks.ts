import { PARTICLE_MACHINES, type ParticleJet, type ParticleKind, type ParticleWay, type ParticleWhen } from './particles';

/*
 * What the particles look like until their author sets them, and what the machines of the kit let
 * out while they work (docs/175). Apart from the schema: only a level with particles loads it.
 */

/** What a kind is until its author says otherwise. */
export interface ParticleLook { readonly label: string; readonly color: string; readonly amount: number; readonly size: number; readonly speed: number; readonly life: number; readonly spread: number }
export const PARTICLE_LOOKS: Readonly<Record<ParticleKind, ParticleLook>> = {
  steam: { label: 'Vapeur', color: '#f4f7f8', amount: 10, size: 0.12, speed: 0.6, life: 1.4, spread: 0.25 },
  smoke: { label: 'Fumée', color: '#6d7276', amount: 12, size: 0.16, speed: 0.4, life: 2.4, spread: 0.2 },
  dust: { label: 'Poussière', color: '#cdbb98', amount: 12, size: 0.03, speed: 0.15, life: 2.5, spread: 0.8 },
  drops: { label: 'Gouttes', color: '#8fd6ec', amount: 10, size: 0.025, speed: 0.3, life: 0.6, spread: 0.3 },
  bubbles: { label: 'Bulles', color: '#c8f0ff', amount: 8, size: 0.05, speed: 0.25, life: 2, spread: 0.4 },
  sparks: { label: 'Étincelles', color: '#ffc23d', amount: 12, size: 0.018, speed: 1.6, life: 0.4, spread: 0.6 },
  chips: { label: 'Copeaux', color: '#e2b13c', amount: 10, size: 0.03, speed: 1.4, life: 0.6, spread: 0.7 },
  confetti: { label: 'Confettis', color: '#ff7aa8', amount: 24, size: 0.04, speed: 2, life: 2, spread: 0.5 },
};

const WAYS: Readonly<Record<ParticleWay, readonly [number, number, number]>> = { up: [0, 1, 0], down: [0, -1, 0], front: [0, 0, 1], back: [0, 0, -1], left: [-1, 0, 0], right: [1, 0, 0] };
export const wayOf = (jet: ParticleJet) => WAYS[jet.to ?? 'up'];

/** From the floor of a machine of height `h`, in metres, to a fraction of its box. */
const spot = (x: number, y: number, z: number, [w, h, d]: readonly [number, number, number]): [number, number, number] => [x / w, y / h - 0.5, z / d].map(value => Math.round(value * 1000) / 1000) as [number, number, number];
const work = { when: 'work' } as const;

/** What the machines of the kit let out while they work, until their author sets it. */
export const MACHINE_PARTICLES: Readonly<Record<typeof PARTICLE_MACHINES[number], readonly ParticleJet[]>> = {
  'wash-tunnel': [-0.42, 0.42].map(x => ({ kind: 'drops', at: spot(x, 1.02, 0, [1.2, 1.4, 1]), to: 'down', amount: 5, area: 0.25, ...work })),
  'heat-tunnel': [-0.86, 0.86].map(x => ({ kind: 'steam', at: spot(x, 1.4, -0.2, [3.2, 1.4, 1.08]), amount: 4, size: 0.1, speed: 0.4, ...work })),
  'cool-tunnel': ([['left', -0.95], ['right', 0.95]] as const).map(([to, x]) => ({ kind: 'steam', at: spot(x, 0.75, 0, [2, 1.5, 1.14]), to, amount: 4, size: 0.07, speed: 0.4, life: 1, area: 0.22, ...work })),
  'polish-tunnel': ([[-0.29, [0.18, 0.4]], [0.29, [0.6, 0.86]]] as const).map(([x, during]) => ({ kind: 'sparks', at: spot(x - 0.05, 0.77, 0, [1.2, 1.4, 1]), to: 'left', amount: 7, speed: 1, area: 0.08, ...work, during: [...during] as [number, number] })),
  'part-grinder': [{ kind: 'chips', at: spot(0, 1.95, 0, [1.3, 2.2, 1.1]), amount: 8, color: '#e7d7a2', area: 0.2, ...work, during: [0, 1] }],
  'cube-press': ([['front', 0.45], ['back', -0.45]] as const).map(([to, z]) => ({ kind: 'steam', at: spot(0, 0.75, z, [1.4, 2.3, 1.4]), to, amount: 10, size: 0.11, speed: 0.9, life: 0.7, area: 0.15, ...work, during: [0.46, 0.7] })),
  'part-drill': [{ kind: 'chips', at: spot(0, 0.8, 0, [0.9, 1.8, 1.1]), amount: 9, ...work, during: [0.36, 0.66] }],
  'cube-saw': [{ kind: 'chips', at: spot(-0.12, 0.72, 0, [1, 1.7, 1.1]), to: 'left', amount: 9, spread: 0.4, ...work, during: [0.34, 0.66] }],
  'part-rounder': [{ kind: 'chips', at: spot(0, 0.6, 0, [1, 1.8, 1.1]), amount: 9, color: '#f4f7f8', area: 0.15, ...work, during: [0.24, 0.66] }],
  'carton-opener': [{ kind: 'chips', at: spot(0, 0.65, 0, [1.2, 1.9, 1.2]), amount: 9, color: '#e7d7a2', area: 0.2, ...work, during: [0.3, 0.74] }],
  'part-welder': [-0.1, 0.1].map(z => ({ kind: 'sparks', at: spot(0, 0.8, z, [1.2, 1.6, 1.2]), amount: 9, spread: 0.9, area: 0.05, ...work, during: [0.18, 0.82] })),
};

type Owner = { readonly model?: string | undefined; readonly particles?: readonly ParticleJet[] | undefined };
const NONE: readonly ParticleJet[] = [];
const machine = (model: string | undefined): model is typeof PARTICLE_MACHINES[number] => (PARTICLE_MACHINES as readonly (string | undefined)[]).includes(model);
/** What an object of the kit lets out when its author said nothing. */
export const usualParticles = ({ model }: Owner): readonly ParticleJet[] => machine(model) ? MACHINE_PARTICLES[model] : NONE;
/** The jets of an object: its own, else those of its machine; an empty list cuts them. */
export const particlesOf = (entity: Owner): readonly ParticleJet[] => entity.particles ?? usualParticles(entity);
export const particleWhen = (jet: ParticleJet): ParticleWhen => jet.when ?? 'always';
