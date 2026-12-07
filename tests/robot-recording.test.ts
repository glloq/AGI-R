import { describe, expect, test } from 'vitest';
import type { AnimationClip, RobotAction } from '../src/content/animation/schema';
import { animationsSchema } from '../src/content/animation/schema';
import { cleanSamples, recordedActions, recordInto, SPACING, type DriveSample } from '../src/content/animation/robot-recording';
import { legBlock, type SolidLike } from '../src/content/animation/robot-route-check';

/** « Enregistrer le trajet » (docs/39 § 10.3): R-01 driven by hand becomes « Aller à » actions. */
const body = { radius: 0.2, height: 0.38, step: 0.07 };
const box = (id: string, position: [number, number, number], size: [number, number, number]): SolidLike => ({ id, label: id, position, size, solid: true });
const SPEED = 1.3;

/** Readings at 10 Hz of a robot that drives through `points` at full speed, standing `waits[i]` s at point i first. */
function drive(points: [number, number][], waits: number[] = [], endHeading?: number): DriveSample[] {
  const samples: DriveSample[] = [];
  let t = 0;
  let heading = 0;
  const push = (x: number, z: number) => { samples.push({ t: Math.round(t * 1000) / 1000, x, z, heading }); t += 0.1; };
  for (let index = 0; index < points.length; index++) {
    const [x, z] = points[index]!;
    for (let wait = 0; wait < (waits[index] ?? 0) - 1e-9; wait += 0.1) push(x, z);
    const next = points[index + 1];
    if (!next) { push(x, z); break; }
    heading = Math.atan2(-(next[0] - x), -(next[1] - z));
    const length = Math.hypot(next[0] - x, next[1] - z);
    const steps = Math.max(1, Math.round(length / (SPEED * 0.1)));
    for (let step = 0; step < steps; step++) push(x + (next[0] - x) * step / steps, z + (next[1] - z) * step / steps);
  }
  if (endHeading !== undefined) for (let turn = 0; turn < 5; turn++) { heading += (endHeading - heading) / (5 - turn); push(samples.at(-1)!.x, samples.at(-1)!.z); }
  return samples;
}
const gotos = (actions: readonly RobotAction[]) => actions.filter((action): action is Extract<RobotAction, { do: 'goto' }> => action.do === 'goto');

describe('trajet enregistré en pilotant', () => {
  test('lectures nettoyées : ordre, valeurs finies ; un niveau relancé repart de là', () => {
    const clean = cleanSamples([{ t: 0, x: 0, z: 0, heading: 0 }, { t: 0, x: 1, z: 0, heading: 0 }, { t: 0.1, x: Number.NaN, z: 0, heading: 0 }, { t: 0.2, x: 1, z: 0, heading: 0 }, { t: 0.05, x: 5, z: 5, heading: 0 }, { t: 0.15, x: 5, z: 4, heading: 0 }]);
    expect(clean.map(sample => sample.t)).toEqual([0.05, 0.15]);
  });

  test('une ligne droite : un seul « Aller à » ; un coin : deux ; le temps passé à rouler ne compte pas', () => {
    const straight = recordedActions(drive([[0, 0], [0, -4]]), [0, 0], [], body, 32);
    if (typeof straight === 'string') throw new Error(straight);
    expect(straight.actions).toEqual([expect.objectContaining({ t: 0, do: 'goto', to: [0, -4] })]);
    expect(straight.metres).toBeCloseTo(4, 0);
    // Stood 2 s, drove to a corner, stood 1.5 s, drove on: two destinations, at 2 s and 3.5 s of clip.
    const corner = recordedActions(drive([[0, 0], [0, -3], [2, -3]], [2, 1.5]), [0, 0], [], body, 32);
    if (typeof corner === 'string') throw new Error(corner);
    expect(gotos(corner.actions).map(action => action.to)).toEqual([[0, -3], [2, -3]]);
    expect(corner.actions[0]!.t).toBeCloseTo(2, 1);
    expect(corner.actions[1]!.t).toBeCloseTo(3.5, 1);
  });

  test('départ ailleurs que la piste : un « Aller à » d’abord ; fin tournée : « Se tourner » au cap du jeu', () => {
    const recorded = recordedActions(drive([[1, 1], [1, -2]], [], Math.PI / 2), [0, 0], [], body, 32);
    if (typeof recorded === 'string') throw new Error(recorded);
    expect(recorded.actions[0]).toMatchObject({ t: 0, do: 'goto', to: [1, 1] });
    expect(recorded.actions.at(-1)).toMatchObject({ do: 'turn', heading: 90 });
    // Strictly increasing times, apart by the spacing at least.
    expect(recorded.actions.every((action, index) => index === 0 || action.t >= recorded.actions[index - 1]!.t + SPACING - 1e-9)).toBe(true);
  });

  test('autour d’une caisse : chaque jambe gardée est libre ; refus dits', () => {
    const crate = box('crate', [0, 0.25, -2], [1, 0.5, 0.5]);
    // Round the crate by its east side, close to it.
    const way: [number, number][] = [[0, 0], [0.75, -1.5], [0.75, -2.5], [0, -4]];
    const recorded = recordedActions(drive(way), [0, 0], [crate], body, 32);
    if (typeof recorded === 'string') throw new Error(recorded);
    let from: [number, number] = [0, 0];
    for (const action of gotos(recorded.actions)) {
      expect(legBlock(from, action.to, [crate], 0.16)).toBeUndefined();
      from = action.to;
    }
    expect(recordedActions([{ t: 0, x: 0, z: 0, heading: 0 }], [0, 0], [], body, 32)).toContain('Trop court');
    expect(recordedActions(drive([[0, 0]], [3]), [0, 0], [], body, 32)).toContain('pas bougé');
  });

  test('beaucoup de virages : la tolérance monte pour tenir dans la place de la piste, sinon refus', () => {
    const zigzag: [number, number][] = Array.from({ length: 40 }, (_, index) => [index % 2 ? 0.6 : 0, -index * 0.5]);
    const loose = recordedActions(drive(zigzag), [0, 0], [], body, 32);
    if (typeof loose === 'string') throw new Error(loose);
    expect(loose.actions.length).toBeLessThanOrEqual(32);
    const tight = recordedActions(drive(zigzag), [0, 0], [], body, 6);
    if (typeof tight === 'string') expect(tight).toContain('au plus 6');
    else expect(tight.actions.length).toBeLessThanOrEqual(6);
  });

  test('écrit dans l’animation à la tête de lecture : actions d’après décalées, animation allongée, piste créée ; valide', () => {
    const clip: AnimationClip = {
      id: 'c', label: 'C', duration: 4, loop: 'none', autoplay: false,
      tracks: [{ id: 'r', type: 'robot', enabled: true, actions: [{ t: 1, do: 'goto', to: [0, -1], timeout: 12, otherwise: 'continue' }, { t: 3, do: 'lamp', on: true }] }],
    } as AnimationClip;
    const made = recordInto(clip, drive([[0, -1], [3, -1]], [1]), 2, [0, 0, 0], [], body);
    if (typeof made === 'string') throw new Error(made);
    const track = made.clip.tracks[0] as Extract<AnimationClip['tracks'][number], { type: 'robot' }>;
    expect(track.actions.map(action => action.do)).toEqual(['goto', 'goto', 'lamp']);
    expect(track.actions[1]).toMatchObject({ do: 'goto', to: [3, -1] });
    expect(track.actions[1]!.t).toBeCloseTo(3, 1);
    expect(track.actions[2]!.t).toBeCloseTo(3 + made.shifted, 3);
    expect(made.shifted).toBeGreaterThan(1);
    expect(made.clip.duration).toBeGreaterThanOrEqual(track.actions.at(-1)!.t);
    expect(animationsSchema.safeParse({ clips: [made.clip] }).success).toBe(true);
    // No robot track: created.
    const bare = { ...clip, tracks: [] } as AnimationClip;
    const fresh = recordInto(bare, drive([[0, 0], [0, -2]]), 0, [0, 0, 0], [], body);
    if (typeof fresh === 'string') throw new Error(fresh);
    expect(fresh.clip.tracks).toHaveLength(1);
    expect(fresh.shifted).toBe(0);
    expect(recordInto({ ...clip, tracks: [{ ...clip.tracks[0]!, locked: true }] } as AnimationClip, drive([[0, 0], [0, -2]]), 0, [0, 0, 0], [], body)).toContain('verrouillée');
  });

  test('au hasard (graine fixe) : 300 pilotages, actions valides, ordonnées, dans la place ; chaque jambe gardée libre', () => {
    let seed = 31;
    let written = 0;
    const next = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
    for (let round = 0; round < 300; round++) {
      const points = Array.from({ length: 2 + Math.floor(next() * 8) }, () => [Math.round((next() * 8 - 4) * 10) / 10, Math.round((next() * 8 - 4) * 10) / 10] as [number, number]);
      const waits = points.map(() => (next() < 0.3 ? Math.round(next() * 20) / 10 : 0));
      const clip = { id: 'c', label: 'C', duration: 1 + next() * 10, loop: 'none', autoplay: false, tracks: [] } as unknown as AnimationClip;
      const at = Math.round(next() * 30) / 10;
      const made = recordInto(clip, drive(points, waits, next() < 0.5 ? next() * 6 - 3 : undefined), Math.min(at, clip.duration), [0, 0, 0], [], body);
      if (typeof made === 'string') continue;
      written++;
      const track = made.clip.tracks[0] as Extract<AnimationClip['tracks'][number], { type: 'robot' }>;
      expect(track.actions.length, `tour ${round}`).toBeLessThanOrEqual(32);
      expect(track.actions.every((action, index) => index === 0 || action.t > track.actions[index - 1]!.t), `tour ${round}`).toBe(true);
      expect(animationsSchema.safeParse({ clips: [made.clip] }).success, `tour ${round}`).toBe(true);
    }
    expect(written).toBeGreaterThan(250);
  });
});

describe('trajet enregistré rejoué par le jeu', () => {
  test('piloté dans le vrai monde autour d’une caisse, écrit, puis rejoué : R-01 finit là où il s’était arrêté, sans rester bloqué', async () => {
    const { World } = await import('../src/runtime/world');
    const { animatedRoom, prop, TICK } = await import('./animation-helpers');
    const { roomObstacles } = await import('../src/content/animation/robot-route-check');
    const { roomSchema } = await import('../src/content/room');
    const crate = prop('crate', [0, 0.25, -1.6], [1.2, 0.5, 0.4], true);
    const base = roomSchema.parse(animatedRoom({ entities: [crate] }));
    // The author's hands: forward, left, forward, right, forward, a stop, a last turn on the spot.
    const world = new World(base);
    const samples: DriveSample[] = [];
    const read = () => samples.push({ t: world.seconds, x: world.player[0], z: world.player[2], heading: world.heading });
    let tick = 0;
    for (const [throttle, steering, count] of [[0, 0, 15], [1, 0, 12], [0, 1, 14], [1, 0, 40], [0, -1, 14], [1, 0, 45], [0, -1, 14], [1, 0, 25], [0, 0, 20], [0, 1, 20], [0, 0, 6]] as const) {
      for (let index = 0; index < count; index++, tick++) {
        world.drive(throttle, steering, TICK);
        if (tick % 3 === 0) read();
      }
    }
    read();
    const end = samples.at(-1)!;
    const clip = { id: 'way', label: 'Trajet', duration: 1, loop: 'none', autoplay: true, tracks: [] } as unknown as AnimationClip;
    const made = recordInto(clip, samples, 0, base.spawn, roomObstacles(base, body), body);
    if (typeof made === 'string') throw new Error(made);
    // Replayed by the game from the start of the room.
    const replay = new World(roomSchema.parse({ ...base, animations: { clips: [made.clip], cameras: [] } }));
    let spent = 0;
    while (spent < 3000 && replay.animation!.describe().find(item => item.id === 'way')!.status !== 'done') {
      replay.drive(0, 0, TICK);
      spent++;
    }
    expect(replay.animation!.describe().find(item => item.id === 'way')!.status).toBe('done');
    expect(Math.hypot(replay.player[0] - end.x, replay.player[2] - end.z)).toBeLessThan(0.15);
    // No « Aller à » gave up (each would wait 12 s and more): about as long as the author took.
    expect(spent * TICK).toBeLessThan(end.t + 6);
    const turned = made.recorded.actions.at(-1)!;
    expect(turned.do).toBe('turn');
    expect(Math.abs(Math.atan2(Math.sin(replay.heading - end.heading), Math.cos(replay.heading - end.heading)))).toBeLessThan(0.1);
  });
});
