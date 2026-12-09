/**
 * Where a simulation tick allocates, by function (`npm run bench:alloc`). The heap sampler of the
 * inspector runs over a few situations of `bench:physics`; an allocation made inside a built-in
 * (an array iterator behind a destructuring, a `map`) is charged to the function that called it.
 * Printed, not saved: a tool to find what to remove, read next to `bench:physics`, which gives the
 * totals. The first ticks of a short run are not optimised yet and allocate more than play does.
 */
import inspector from 'node:inspector';
import { it } from 'vitest';
import { TICK_SECONDS } from '../../src/core/clock';
import { physicsLabRoom } from '../../tests/fixtures/scenes/physics-lab';
import { createClosedRoom } from '../../src/content/room-builder';
import { type Room } from '../../src/content/room';
import { roomSchema } from '../../src/content/room-migrations';
import { World } from '../../src/runtime/world';

type Script = (tick: number) => readonly [number, number];
const lap: Script = tick => [1, tick % 60 < 20 ? 1 : tick % 60 < 40 ? -0.3 : 0];
const still: Script = () => [0, 0];
const ahead: Script = () => [1, 0];
function room(id: string, entities: unknown[], spawn: [number, number, number] = [0, 0, 0]): Room {
  const shell = createClosedRoom(id, 'Banc', { width: 12, depth: 12, height: 3 });
  return roomSchema.parse({ ...shell, spawn, entities: [...shell.entities, ...entities] });
}
const solid = (id: string, position: number[], size: number[], extra: Record<string, unknown> = {}) =>
  ({ id, label: id, position, size, color: '#888888', solid: true, ...extra });
function loaded(pushed: boolean, physics = true): Room {
  const entities: unknown[] = [];
  for (let index = 0; index < 78; index++) {
    const column = index % 13;
    const x = column < 7 ? -5.7 + column * 0.6 : 2.1 + (column - 7) * 0.6;
    entities.push(solid(`p${index}`, [x, 0.3, -5.5 + Math.floor(index / 13) * 0.8], [0.12, 0.6, 0.12]));
  }
  for (let index = 0; index < 64; index++) {
    entities.push(solid(`b${index}`, [-5.6 + (index % 16) * 0.5 + (index % 16 >= 8 ? 3.4 : 0), 0.15, 1 + Math.floor(index / 16) * 0.5], [0.3, 0.3, 0.3],
      { mechanism: { type: 'push-block', weight: 1 }, ...(physics ? { physics: { mass: 6, gravity: true, slide: true } } : {}) }));
  }
  if (pushed) entities.push(solid('caisse', [0, 0.2, 4.6], [0.4, 0.4, 0.4], { mechanism: { type: 'push-block', weight: 5 }, ...(physics ? { physics: { mass: 8, gravity: true } } : {}) }));
  return room('loaded', entities, [0, 0, 5.1]);
}

interface Node { callFrame: { functionName: string; url: string; lineNumber: number }; selfSize: number; children: Node[] }
function profile(name: string, source: Room, script: Script, ticks: number, warm = 60) {
  const world = new World(source);
  for (let tick = 0; tick < warm; tick++) { const [t, s] = script(tick); world.drive(t, s, TICK_SECONDS); }
  const session = new inspector.Session();
  session.connect();
  session.post('HeapProfiler.startSampling', { samplingInterval: 256, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true });
  for (let tick = 0; tick < ticks; tick++) { const [t, s] = script(warm + tick); world.drive(t, s, TICK_SECONDS); }
  let head: Node | undefined;
  session.post('HeapProfiler.stopSampling', (_error, result) => { head = (result as unknown as { profile: { head: Node } }).profile.head; });
  session.disconnect();
  const sums = new Map<string, number>();
  const walk = (node: Node, owner = '') => {
    const own = node.callFrame.url ? `${node.callFrame.functionName || '(anon)'} ${node.callFrame.url.split('/').slice(-2).join('/')}:${node.callFrame.lineNumber + 1}` : owner;
    if (node.selfSize) {
      const key = node.callFrame.url ? own : `${owner} <${node.callFrame.functionName}>`;
      sums.set(key, (sums.get(key) ?? 0) + node.selfSize);
    }
    node.children.forEach(child => walk(child, own));
  };
  if (head) walk(head);
  const total = [...sums.values()].reduce((a, b) => a + b, 0);
  console.log(`\n== ${name}: ${(total / ticks).toFixed(0)} octets/pas`);
  for (const [key, size] of [...sums].sort((a, b) => b[1] - a[1]).slice(0, 12)) console.log(`  ${(size / ticks).toFixed(0).padStart(7)}  ${key}`);
}

it('profil des allocations par pas', () => {
  profile('béton repos', room('bare', []), still, 3000);
  profile('béton conduite', room('bare', []), lap, 3000);
  profile('chargée repos', loaded(false), still, 3000);
  profile('chargée conduite', loaded(false), ahead, 150);
  profile('chargée poussée (dyn)', loaded(true), ahead, 150);
  profile('chargée poussée (anciens)', loaded(true, false), ahead, 150);
  profile('scène repos', physicsLabRoom(), still, 2000, 400);
  profile('scène conduite', physicsLabRoom(), lap, 300, 400);
});
