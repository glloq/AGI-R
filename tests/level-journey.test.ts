// docs/230: the rooms in the player's order, what opens each, and the key behind its own door.
import { describe, expect, it } from 'vitest';
import { labCatalog } from '../src/content/lab-catalog';
import { levelJourney } from '../src/content/level-journey';
import { levelReview } from '../src/content/level-review';
import { readRoom } from '../src/content/room-migrations';
import type { Room } from '../src/content/room';
import lockedIn from './e2e/fixtures/salles/cle-enfermee.json' with { type: 'json' };
import { door, goal, lever, row, thing } from './fixtures/journey-room';

const steps = (room: Room) => Object.fromEntries(levelJourney(room)!.rooms.map(item => [item.id, item.step]));
const gateTo = (room: Room, id: string) => levelJourney(room)!.rooms.find(item => item.id === id)!.way!.gates[0]!;
const turnedOn = (entity: string, steps: unknown[]) => ({ id: `sur-${entity}`, label: `Sur ${entity}`, when: [{ on: 'activated', entity }], do: steps });
const open = (id: string) => ({ do: 'set', entity: door(id), input: 'in', value: true });

describe('l’ordre des pièces', () => {
  it('une porte qui s’ouvre à l’approche ne fait pas d’étape ; une porte à levier en fait une', () => {
    const room = row(['a', 'b', 'c'], { doors: { b: { auto: true } }, entities: [lever('levier', 5), goal(10)], links: [{ from: 'levier', to: door('c') }] });
    expect(steps(room)).toEqual({ a: 1, b: 1, c: 2 });
    expect(gateTo(room, 'c')).toMatchObject({ entity: door('c'), step: 1, by: [{ kind: 'object', id: 'levier', room: 'b' }] });
    const journey = levelJourney(room)!;
    expect(journey.rooms.find(item => item.id === 'b')!.uses.map(use => use.source.id)).toEqual(['levier']);
    expect(journey.ends).toMatchObject([{ entity: 'fin', room: 'c', step: 2, gates: [] }]);
    expect(journey.stuck).toEqual([]);
  });

  it('chaque levier trouvé ouvre la pièce suivante, une étape à la fois', () => {
    const room = row(['a', 'b', 'c'], { entities: [lever('un', 1), lever('deux', 5)], links: [{ from: 'un', to: door('b') }, { from: 'deux', to: door('c') }] });
    expect(steps(room)).toEqual({ a: 1, b: 2, c: 3 });
  });

  it('par une réaction, un message et une mémoire, on remonte jusqu’à l’objet touché', () => {
    const room = row(['a', 'b'], {
      entities: [lever('pupitre', 1)], memories: [{ id: 'passe', label: 'Laissez-passer', kind: 'flag', initial: false }],
      reactions: [turnedOn('pupitre', [{ do: 'set-memory', memory: 'passe', value: true }, { do: 'send', message: 'ouvre' }]),
        { id: 'porte', label: 'Ouvrir', when: [{ on: 'message', message: 'ouvre' }], if: { terms: [{ memory: 'passe', is: true }] }, do: [open('b')] }],
    });
    expect(steps(room)).toEqual({ a: 1, b: 2 });
    expect(gateTo(room, 'b').by.map(item => item.id)).toEqual(['pupitre']);
  });

  it('une sortie verrouillée s’atteint quand on trouve ce qui la déverrouille', () => {
    const room = row(['a', 'b'], { entities: [lever('levier', 1), lever('verrou', 5), goal(2, true)], links: [{ from: 'levier', to: door('b') }, { from: 'verrou', to: 'fin' }] });
    expect(levelJourney(room)!.ends[0]).toMatchObject({ room: 'a', step: 2, gates: [{ entity: 'fin', by: [{ id: 'verrou' }] }] });
  });

  it('sans plan de pièces, pas de parcours', () => {
    expect(levelJourney({ ...row(['a']), floorPlan: undefined } as unknown as Room)).toBeUndefined();
  });
});

describe('ce qui n’ouvre jamais', () => {
  it('une clé derrière sa propre porte est dite, avec la pièce, dans le parcours et « À vérifier »', () => {
    const room = readRoom(lockedIn);
    expect(steps(room)).toEqual({ a: 1, b: 2, c: undefined, d: undefined });
    const { stuck, ends } = levelJourney(room)!;
    expect(stuck).toMatchObject([{ entity: door('c'), lost: [{ id: 'cle', room: 'c' }] }]);
    expect(stuck[0]!.why).toBe('« Clé enfermée » est derrière elle, dans « Pièce C »');
    expect(ends[0]!.step).toBeUndefined();
    const line = levelReview(room).find(item => item.text.includes('ne s’ouvrira jamais'))!;
    expect(line).toMatchObject({ severity: 'warning', open: { at: 'journey' } });
    expect(line.text).toContain('« Clé enfermée » est derrière elle');
  });

  it('deux portes qui gardent chacune le levier de l’autre', () => {
    // b on one side of a, c on the other.
    const base = row(['b', 'a', 'c'], { entities: [lever('ouvre-c', 1), lever('ouvre-b', 9.5)], links: [{ from: 'ouvre-c', to: door('c') }, { from: 'ouvre-b', to: door('a') }] });
    const room = { ...base, spawn: [6, 0, 2] } as Room;
    expect(steps(room)).toEqual({ a: 1, b: undefined, c: undefined });
    expect(levelJourney(room)!.stuck.map(gate => gate.why)).toEqual([
      '« ouvre-b » est hors d’atteinte, dans « Pièce C »', '« ouvre-c » est hors d’atteinte, dans « Pièce B »']);
  });

  it('un deuxième levier à portée suffit : plus rien à dire', () => {
    const room = row(['a', 'b'], { entities: [lever('dedans', 5), lever('dehors', 1)], reactions: [turnedOn('dedans', [open('b')]), turnedOn('dehors', [open('b')])] });
    expect(steps(room).b).toBe(2);
    expect(levelJourney(room)!.stuck).toEqual([]);
  });

  it('une porte que rien n’ouvre est jamais atteinte, sans répéter l’alerte qui existe déjà', () => {
    const room = row(['a', 'b'], { entities: [thing('caisse', 5)] });
    expect(gateTo(room, 'b').why).toBe('rien ne l’ouvre');
    expect(levelReview(room).filter(item => item.text.includes('ne s’ouvrira jamais'))).toEqual([]);
  });
});

it('cartes d’exemple : toutes les pièces sont atteintes, toutes les fins possibles, rien d’enfermé', async () => {
  for (const scene of labCatalog) {
    const journey = levelJourney(readRoom(await scene.load()));
    if (!journey) continue;
    expect(journey.stuck, scene.key).toEqual([]);
    expect(journey.rooms.filter(item => item.step === undefined), scene.key).toEqual([]);
    expect(journey.ends.filter(item => item.step === undefined), scene.key).toEqual([]);
  }
});

it('niveau 03 : CLERK n’ouvre le conduit de fin qu’une fois les baies relancées', async () => {
  const journey = levelJourney(readRoom(await labCatalog.find(scene => scene.key === 'niveau-3')!.load()))!;
  const serveurs = journey.rooms.find(item => item.id === 'serveurs')!.step!;
  expect(journey.ends[0]!.step).toBeGreaterThan(serveurs);
});
