/**
 * Cost of the reactions runner (docs/45, ADR 0078) in its worst case: a room at the ceilings of
 * the format — 64 reactions, 32 memories — where something happens on every tick (clocks every
 * 0.1 s, loops that never end, switches toggled every second), against the same room without any
 * reaction. Variant « mouvements » (v35, docs/46, ADR 0082): each endless loop also moves and turns
 * a crate by keys while its lamp blinks, together, with a delayed toggle — 32 clips of the
 * reactions playing at once. Without WebGL nor DOM; best of several runs.
 *
 *   npm run bench:reactions   → docs/engine/data/reactions-bench.json
 *
 * Node on the development machine: times compare two variants on one machine, they qualify no
 * hardware (docs/03).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { TICK_SECONDS } from '../../src/core/clock';
import { createClosedRoom } from '../../src/content/room-builder';
import { type Room } from '../../src/content/room';
import { roomSchema } from '../../src/content/room-migrations';
import { REACTION_LIMITS } from '../../src/content/reactions';
import { roomFingerprint } from '../../src/runtime/replay';
import { World } from '../../src/runtime/world';

const TICKS = 1800;
const RUNS = Number(process.env.AGI_R_BENCH_RUNS ?? 5);
const GROUPS = 16;

function benchRoom(withReactions: boolean, motions = false): Room {
  const shell = createClosedRoom('reactions-bench', 'Banc des réactions', { width: 12, depth: 10, height: 2.5 });
  const entities: unknown[] = [...shell.entities];
  for (let index = 0; index < GROUPS; index++) {
    const x = -5 + (index % 8) * 1.4;
    const z = index < 8 ? -3 : 2;
    entities.push(
      { id: `s${index}`, label: `Interrupteur ${index}`, position: [x, 0.5, z], size: [0.2, 0.2, 0.2], color: '#e0524c', solid: false, mechanism: { type: 'switch', initial: false } },
      { id: `l${index}`, label: `Voyant ${index}`, position: [x, 1.1, z - 0.5], size: [0.16, 0.14, 0.16], color: '#f2c14e', solid: false, mechanism: { type: 'lamp' } },
      { id: `d${index}`, label: `Porte ${index}`, position: [x + 0.5, 0.45, z - 1.2], size: [0.6, 0.9, 0.13], color: '#dd8050', solid: true, mechanism: { type: 'door', travel: [0, 0.95, 0] } },
      { id: `b${index}`, label: `Balise ${index}`, position: [x, 1.6, z - 0.5], size: [0.12, 0.12, 0.12], color: '#ff9d3c', solid: false, mechanism: { type: 'lamp' } },
      { id: `c${index}`, label: `Caisse ${index}`, position: [x + 0.4, 0.2, z + 0.6], size: [0.3, 0.3, 0.3], color: '#b07a4a', solid: false },
    );
  }
  const reactions = [];
  const memories = [];
  for (let index = 0; index < GROUPS; index++) {
    memories.push({ id: `n${index}`, label: `Compteur ${index}`, kind: 'counter', min: 0, max: 9999 }, { id: `f${index}`, label: `Drapeau ${index}`, kind: 'flag' });
    reactions.push(
      // A clock: something happens ten times a second.
      { id: `clock-${index}`, label: `Horloge ${index}`, when: [{ on: 'every', seconds: 0.1 }], do: [{ do: 'add-memory', memory: `n${index}`, value: 1 }, { do: 'toggle-memory', memory: `f${index}` }] },
      // A door sequence, restarted at each toggle of its switch.
      { id: `door-${index}`, label: `Sas ${index}`, rerun: 'restart', when: [{ on: 'turns-on', entity: `s${index}` }, { on: 'turns-off', entity: `s${index}` }],
        if: { mode: 'any', terms: [{ memory: `n${index}`, compare: 'at-least', value: 0 }, { entity: `s${index}`, is: true }] },
        do: [{ do: 'set', entity: `l${index}`, input: 'in', value: true }, { do: 'wait', seconds: 0.3 }, { do: 'set', entity: `d${index}`, input: 'in', value: true },
          { do: 'wait', seconds: 0.5 }, { do: 'set', entity: `d${index}`, input: 'in', value: false }, { do: 'set', entity: `l${index}`, input: 'in', value: false }] },
      // A loop that never ends: a beacon blinks for the whole run.
      { id: `blink-${index}`, label: `Balise ${index}`, when: [{ on: 'level-starts' }],
        do: [{ do: 'repeat', times: 'forever', steps: [...(motions ? [
          { do: 'animate', entity: `c${index}`, tracks: [
            { property: 'motion.offset', keys: [{ t: 0, v: [0, 0, 0] }, { t: 0.5, v: [0, 0.3, 0], ease: 'ease-in-out' }, { t: 1, v: [0, 0, 0], ease: 'bounce' }] },
            { property: 'transform.rotation', keys: [{ t: 0, v: [0, 0, 0] }, { t: 1, v: [0, 90, 0], ease: 'linear' }] }] },
          { do: 'behave', entity: `l${index}`, behaviour: 'blink', property: 'material.emission', params: { period: 0.25 }, for: 1, start: 'with' },
          { do: 'toggle', entity: `b${index}`, input: 'in', start: 'with', delay: 0.4 },
        ] : []), { do: 'toggle', entity: `b${index}`, input: 'in' }, { do: 'wait', seconds: 0.2 },
          { do: 'if', if: { mode: 'all', terms: [{ memory: `f${index}`, is: true }] }, then: [{ do: 'send', message: `m${index}` }], else: [{ do: 'wait', seconds: 0.05 }] }] }] },
      // A message heard and a memory compared on every change.
      { id: `heard-${index}`, label: `Reçu ${index}`, rerun: 'queue', when: [{ on: 'message', message: `m${index}` }, { on: 'memory-reaches', memory: `n${index}`, compare: 'at-least', value: 50 }],
        do: [{ do: 'add-memory', memory: `n${index}`, value: 2 }] },
    );
  }
  expect(reactions).toHaveLength(REACTION_LIMITS.reactions);
  expect(memories).toHaveLength(REACTION_LIMITS.memories);
  return roomSchema.parse({ ...shell, spawn: [0, 0, 4], entities, links: [], ...(withReactions ? { reactions, memories } : {}) });
}

function run(room: Room) {
  const world = new World(room);
  const started = performance.now();
  for (let tick = 0; tick < TICKS; tick++) {
    // The player's part, as forced signals: one switch of each group toggled once a second.
    if (tick % 30 === 0) for (let index = 0; index < GROUPS; index++) if ((tick / 30 + index) % 2 === 0) world.force(`s${index}`, !(world.signalValue(`s${index}`) === true));
    world.drive(0, 0, TICK_SECONDS);
  }
  const elapsed = performance.now() - started;
  return { tickMicros: elapsed / TICKS * 1000, final: roomFingerprint(world.snapshot()), running: world.reactions?.running.length ?? 0 };
}

it('mesure le coût des réactions au plafond du format', () => {
  const variants = { sans: benchRoom(false), avec: benchRoom(true), mouvements: benchRoom(true, true) };
  const rows: Record<string, { tickMicros: number; running: number }> = {};
  for (const [name, room] of Object.entries(variants)) {
    const results = Array.from({ length: RUNS }, () => run(room));
    // Deterministic: the same inputs give the same state.
    expect(new Set(results.map(result => result.final)).size).toBe(1);
    rows[name] = { tickMicros: Number(Math.min(...results.map(result => result.tickMicros)).toFixed(2)), running: results[0]!.running };
  }
  // The loops keep running to the end: the bench measured work, not an idle runner.
  expect(rows.avec!.running).toBeGreaterThanOrEqual(GROUPS);
  expect(rows.mouvements!.running).toBeGreaterThanOrEqual(GROUPS);
  const report = {
    node: process.version, ticks: TICKS, tickSeconds: TICK_SECONDS, runs: RUNS,
    note: 'Minimum de plusieurs passes ; machine de développement, non qualifiant (docs/03). 64 réactions, 32 mémoires, 16 boucles sans fin ; « mouvements » : les mêmes boucles avec 32 clips de réactions en même temps (v35).',
    sans: rows.sans, avec: rows.avec, surcoutMicros: Number((rows.avec!.tickMicros - rows.sans!.tickMicros).toFixed(2)),
    partDuPas: Number(((rows.avec!.tickMicros - rows.sans!.tickMicros) / (TICK_SECONDS * 1e6)).toFixed(4)),
    // v35: the same loops with mouvements (32 clips of the reactions at once).
    mouvements: rows.mouvements, surcoutMouvementsMicros: Number((rows.mouvements!.tickMicros - rows.sans!.tickMicros).toFixed(2)),
    partDuPasMouvements: Number(((rows.mouvements!.tickMicros - rows.sans!.tickMicros) / (TICK_SECONDS * 1e6)).toFixed(4)),
  };
  mkdirSync('docs/engine/data', { recursive: true });
  writeFileSync('docs/engine/data/reactions-bench.json', JSON.stringify(report, null, 1) + '\n');
  console.log(`\nréactions au plafond : sans ${rows.sans!.tickMicros} µs/tick, avec ${rows.avec!.tickMicros} µs/tick, surcoût ${report.surcoutMicros} µs (${(report.partDuPas * 100).toFixed(2)} % d’un pas de ${(TICK_SECONDS * 1000).toFixed(1)} ms) ; avec mouvements ${rows.mouvements!.tickMicros} µs/tick, surcoût ${report.surcoutMouvementsMicros} µs`);
}, 300_000);
