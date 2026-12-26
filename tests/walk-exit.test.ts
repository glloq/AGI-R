import { describe, expect, it } from 'vitest';
import '../src/runtime/families-all';
import { builtinBehaviours } from '../src/content/builtin-logic';
import { exitWords } from '../src/content/exit-words';
import { roomSchema } from '../src/content/room-migrations';
import { World } from '../src/runtime/world';
import { niveau1Room } from '../src/content/maps/niveau-1';

/** SORTIE-1 (docs/183): an exit taken by driving onto it, that leaves a word to the player. */
const base = niveau1Room();
const room = (mechanism: object) => roomSchema.parse({
  ...base, floorPlan: undefined, entities: [
    { id: 'sol', label: 'Sol', position: [0, -0.05, 0], size: [10, 0.1, 10], color: '#888888', solid: true },
    { id: 'sortie', label: 'Sortie', position: [0, 0.02, -2], size: [0.6, 0.04, 0.4], color: '#7bd88f', solid: false, mechanism: { type: 'exit', ...mechanism } },
  ], links: [], reactions: [], memories: [], dialogues: [], routes: [], objectives: undefined, stats: undefined, settings: undefined, battery: undefined, spawn: [0, 0, 0], spawnHeading: 0,
});
const drive = (world: World) => { let taken = 0; for (let i = 0; i < 90; i++) { world.step(0, world.player[2] > -2 ? -1 : 0, 1 / 30); if (world.takeWalkedExit()) taken++; } return taken; };

describe('SORTIE-1 : sortie prise en roulant dessus', () => {
  it('se prend une seule fois par passage, et E ne la propose pas', () => {
    const world = new World(room({ walk: true }));
    expect(drive(world)).toBe(1);
    expect(world.interactables().map(entity => entity.id)).toEqual([]);
  });
  it('verrouillée, ou ordinaire, elle ne se prend pas ainsi', () => {
    expect(drive(new World(room({ walk: true, locked: true })))).toBe(0);
    expect(drive(new World(room({})))).toBe(0);
  });
  it('dit dans Orchestrer ce qu’elle fait et ce qu’elle affiche', () => {
    const level = room({ walk: true, note: 'Écrivez :', answer: 'NIVEAU SUIVANT' });
    expect(exitWords(level.entities[1])).toEqual({ note: 'Écrivez :', answer: 'NIVEAU SUIVANT' });
    expect(exitWords(room({}).entities[1])).toBeUndefined();
    const words = JSON.stringify(builtinBehaviours(level.entities, id => id));
    expect(words).toContain('Quand R-01 roule dessus');
    expect(words).toContain('« NIVEAU SUIVANT »');
  });
});
