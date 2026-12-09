/**
 * Cost of the programmable terminals (docs/47, ADR 0083): the « Terminaux programmables » scene
 * with and without its programs, idle (nobody connected) and with a session that types a command
 * every second; then the engine on its own (one input, from submit to the last effect), the
 * checker and the schema over the whole room. Without WebGL nor DOM; best of several runs.
 *
 *   npm run bench:terminals   → docs/engine/data/terminals-bench.json
 *
 * Node on the development machine: times compare variants on one machine, they qualify no
 * hardware (docs/03).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { TICK_SECONDS } from '../../src/core/clock';
import { type Room } from '../../src/content/room';
import { roomSchema } from '../../src/content/room-migrations';
import { lintTerminals } from '../../src/content/terminal-lint';
import { terminalsLabRoom } from '../../tests/fixtures/scenes/terminals-lab';
import { roomFingerprint, simulateTick } from '../../src/runtime/replay';
import { TerminalSimulator } from '../../src/runtime/terminal-sim';
import { World } from '../../src/runtime/world';

const TICKS = 1800;
const RUNS = Number(process.env.AGI_R_BENCH_RUNS ?? 5);
const LINES = ['help', 'logs', 'status', 'aurore', 'open', 'parler', 'inconnu', 'logs'];

function withoutPrograms(room: Room): Room {
  const { terminals: _t, terminalScenarios: _s, ...rest } = room;
  void _t; void _s;
  const reactions = (room.reactions ?? []).filter(reaction => !JSON.stringify(reaction).includes('"terminal"'));
  return roomSchema.parse({ ...rest, reactions });
}

function connect(world: World, entity: string) {
  const target = world.room.entities.find(item => item.id === entity)!.position;
  world.player[0] = target[0];
  world.player[2] = target[2] + 1.2;
  expect(world.apply({ type: 'terminal', entity, op: 'approach' })).toEqual({ ok: true });
  for (let i = 0; i < 300 && world.approach?.status === 'moving'; i++) simulateTick(world);
  expect(world.apply({ type: 'terminal', entity, op: 'connect' })).toEqual({ ok: true });
}

function run(room: Room, session: boolean) {
  const world = new World(room);
  if (session) connect(world, 'console-main');
  let lines = 0;
  const started = performance.now();
  for (let tick = 0; tick < TICKS; tick++) {
    if (session && tick % 30 === 0) {
      world.apply({ type: 'terminal', entity: 'console-main', op: 'submit', text: LINES[lines++ % LINES.length]! });
    }
    simulateTick(world);
  }
  const elapsed = performance.now() - started;
  const transcript = world.terminals?.of('console-main')?.view().lines.length ?? 0;
  world.dispose();
  return { tickMicros: elapsed / TICKS * 1000, final: roomFingerprint(world.snapshot()), transcript };
}

const best = (samples: readonly number[]) => Number(Math.min(...samples).toFixed(2));
function time(work: () => void, repeat: number) {
  const samples: number[] = [];
  for (let pass = 0; pass < RUNS; pass++) {
    const started = performance.now();
    for (let index = 0; index < repeat; index++) work();
    samples.push((performance.now() - started) / repeat * 1000);
  }
  return best(samples);
}

it('mesure le coût des terminaux programmables', () => {
  const full = roomSchema.parse(terminalsLabRoom());
  const bare = withoutPrograms(full);
  const variants = { sans: [bare, false], repos: [full, false], session: [full, true] } as const;
  const rows: Record<string, { tickMicros: number; transcript: number }> = {};
  // One warm-up pass of every variant, then the passes in turn: no variant pays the JIT for another.
  for (const [room, session] of Object.values(variants)) run(room, session);
  const results: Record<string, ReturnType<typeof run>[]> = {};
  for (let pass = 0; pass < RUNS; pass++) {
    for (const [name, [room, session]] of Object.entries(variants)) (results[name] ??= []).push(run(room, session));
  }
  for (const [name, list] of Object.entries(results)) {
    // Deterministic: the same inputs give the same state.
    expect(new Set(list.map(result => result.final)).size).toBe(1);
    rows[name] = { tickMicros: best(list.map(result => result.tickMicros)), transcript: list[0]!.transcript };
  }
  // The session really worked: 60 commands answered.
  expect(rows.session!.transcript).toBeGreaterThan(60);

  // The engine alone: one command, from the input to its last effect (simulator, no world).
  const program = full.terminals!.find(item => item.id === 'maintenance')!;
  const simulator = new TerminalSimulator(full, program);
  simulator.act({ do: 'connect' });
  let line = 0;
  const inputMicros = time(() => simulator.act({ do: 'type', text: LINES[line++ % LINES.length]! }), 400);
  const lintMicros = time(() => lintTerminals(full), 40);
  const parseMicros = time(() => roomSchema.parse(full), 40);
  const report = {
    node: process.version, ticks: TICKS, tickSeconds: TICK_SECONDS, runs: RUNS,
    note: `Minimum de plusieurs passes après une passe de chauffe ; machine de développement, non qualifiant (docs/03). Salle « Terminaux programmables » : ${full.terminals!.length} programmes, ${full.terminals!.reduce((sum, item) => sum + item.commands.length, 0)} commandes, ${full.terminals!.reduce((sum, item) => sum + item.dialogues.length, 0)} dialogues, ${full.terminals!.reduce((sum, item) => sum + item.inbound.length, 0)} réactions entrantes, ${full.reactions?.length ?? 0} réactions d’Automatiser.`,
    sans: rows.sans, repos: rows.repos, session: rows.session,
    surcoutReposMicros: Number((rows.repos!.tickMicros - rows.sans!.tickMicros).toFixed(2)),
    surcoutSessionMicros: Number((rows.session!.tickMicros - rows.sans!.tickMicros).toFixed(2)),
    saisieMicros: inputMicros, validationMicros: lintMicros, schemaSalleMicros: parseMicros,
  };
  mkdirSync('docs/engine/data', { recursive: true });
  writeFileSync('docs/engine/data/terminals-bench.json', JSON.stringify(report, null, 1) + '\n');
  console.log(`\nterminaux : sans ${rows.sans!.tickMicros} µs/tick, au repos ${rows.repos!.tickMicros}, session ${rows.session!.tickMicros} ; saisie ${inputMicros} µs, validation ${lintMicros} µs, schéma ${parseMicros} µs`);
}, 300_000);
