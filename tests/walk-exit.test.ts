import { describe, expect, it } from 'vitest';
import '../src/runtime/families-all';
import { builtinBehaviours } from '../src/content/builtin-logic';
import { exitWords } from '../src/content/exit-words';
import { roomSchema } from '../src/content/room-migrations';
import { asLevelEnd } from '../src/content/level-end';
import { kitAssets, offeredKitIds } from '../src/content/kit-catalog';
import { createPiece } from '../src/content/pieces';
import { unseenVolume } from '../src/content/unseen-volumes';
import { World } from '../src/runtime/world';
import { niveau1Room } from '../src/content/maps/niveau-1';

/** SORTIE-1 (docs/183): an exit taken by driving onto it, that leaves a word to the player. */
const base = niveau1Room();
const room = (mechanism: object) => roomSchema.parse({
  ...base, floorPlan: undefined, entities: [
    { id: 'sol', label: 'Sol', position: [0, -0.05, 0], size: [10, 0.1, 10], color: '#888888', solid: true },
    { id: 'sortie', label: 'Sortie', position: [0, 0.02, -2], size: [0.6, 0.04, 0.4], color: '#7bd88f', solid: false, mechanism: { type: 'exit', ...mechanism } },
  ], links: [], reactions: [], memories: [], dialogues: [], routes: [], objectives: undefined, stats: undefined, settings: undefined, battery: undefined, animations: undefined, spawn: [0, 0, 0], spawnHeading: 0,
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

describe('FIN-1 : point « Fin du niveau »', () => {
  it('CHOIX-30 : son repère au sol est un choix gardé dans le niveau, qui ne change ni son passage ni son signal', () => {
    const level = room({ walk: true, mark: true });
    expect(level.entities[1]!.mechanism).toMatchObject({ mark: true });
    const world = new World(level);
    expect(unseenVolume(level.entities[1]!)).toBe(true);
    expect(drive(world)).toBe(1);
    // Unlocked and wired to nothing, it never says yes: the objectives do not offer it.
    expect(world.active('sortie')).toBe(false);
  });
  it('posé depuis le Lab, il n’est jamais dessiné en jeu et finit le niveau au passage de R-01', () => {
    const point = createPiece(room({}), 'exit', 0, -2);
    expect(point).toMatchObject({ label: 'Fin du niveau', solid: false, mechanism: { type: 'exit', walk: true } });
    expect(unseenVolume(point)).toBe(true);
    const level = room({});
    expect(drive(new World(roomSchema.parse({ ...level, entities: [level.entities[0], point] })))).toBe(1);
  });
  it('la trappe d’un ancien niveau reste visible, et devient un point sur demande, au même endroit', () => {
    const hatch = { ...room({ locked: true, answer: 'SUITE' }).entities[1]!, model: 'exit-hatch' as const };
    expect(unseenVolume(hatch)).toBe(false);
    expect(unseenVolume({ ...hatch, mechanism: { type: 'exit', locked: false, walk: true } })).toBe(false);
    const point = asLevelEnd(hatch);
    expect(unseenVolume(point)).toBe(true);
    expect(point.model).toBeUndefined();
    expect(point.position[1] - point.size[1] / 2).toBeCloseTo(0);
    expect(point.mechanism).toEqual({ type: 'exit', locked: true, answer: 'SUITE', walk: true });
  });
  it('la trappe n’est plus proposée par le Lab', () => {
    expect(offeredKitIds).not.toContain('exit-hatch');
    expect(kitAssets['exit-hatch'].label).toBe('Trappe de sortie');
  });
});
