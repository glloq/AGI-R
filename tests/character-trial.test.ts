import { describe, expect, it } from 'vitest';
import { Stage, trialsOf, type TrialId } from '../src/apps/character-editor/stage';
import { CharacterWatch } from '../src/apps/character-watch';
import { complexeAccueilRoom } from './fixtures/maps/complexe-valides-accueil';
import { CAST, personnagesRoom } from '../src/content/maps/personnages';
import type { Room } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { TICK_SECONDS } from '../src/core/clock';
import { World } from '../src/runtime/world';

const entityOf = (room: Room, id: string) => room.entities.find(entity => entity.id === id)!;
const run = (room: Room, id: string, trial: TrialId, mode?: string, seconds = 20) => {
  const stage = new Stage({ room, entity: entityOf(room, id), mode, trial });
  while (!stage.over && stage.world.seconds < seconds) stage.tick();
  return { stage, texts: stage.watch.lines.map(({ text }) => text) };
};
describe('Essayer un personnage sans lancer le niveau (docs/238 § 2)', () => {
  const room = personnagesRoom();
  it('chaque personnage a une place libre devant lui, et le niveau édité ne change pas', () => {
    const before = JSON.stringify(room);
    for (const id of Object.values(CAST)) {
      const { stage } = run(room, id, 'near', undefined, 1), at = entityOf(room, id).position;
      const away = (place: readonly number[]) => Math.hypot(place[0]! - at[0], place[1]! - at[2]);
      expect(away(stage.far), id).toBeGreaterThan(away(stage.near) + 1);
    }
    expect(JSON.stringify(room)).toBe(before);
  });
  it('R-01 bouscule le chien, puis lui fonce dedans', () => {
    expect(run(room, CAST.dog, 'bump', undefined, 4).texts).toContain('Perdre l’équilibre');
    expect(run(room, CAST.dog, 'ram', undefined, 4).texts).toContain('Tomber sur le côté');
    expect(trialsOf(entityOf(room, CAST.clerk)).map(({ id }) => id)).not.toContain('bump');
  });
  it('R-01 approche : le chien donne la patte, le slime se met en colère et dit pourquoi', () => {
    // Then its little movements, now and then.
    expect(run(room, CAST.dog, 'near').texts.slice(0, 3)).toEqual(['Attendre', 'Donner la patte', 'Attendre']);
    const { texts } = run(room, CAST.slime, 'near', undefined, 6);
    expect(texts).toContain('Passe en « En colère » : il voit R-01');
    expect(texts).toContain('Toucher R-01');
  });
  it('R-01 le touche : seulement ceux qui répondent à E', () => {
    expect(trialsOf(entityOf(room, CAST.dog)).map(({ id }) => id)).toEqual(['near', 'away', 'shot', 'bump', 'ram']);
    expect(run(room, CAST.pet, 'press', undefined, 6).texts).toContain('Montrer sa joie');
  });
  it('un tir change la phase du boss ; sans réaction, l’essai dit ce qui manque', () => {
    const { stage, texts } = run(room, CAST.boss, 'shot', undefined, 4);
    expect(texts).toContain('Passe en « Phase 2 » : il reçoit un tir laser');
    expect(stage.silence).toBeUndefined();
    expect(run(room, CAST.boss, 'shot', 'Phase 2', 4).texts).toContain('Passe en « Phase 3 » : il reçoit un tir laser');
    expect(run(room, CAST.dog, 'shot', undefined, 4).stage.silence).toContain('Un tir ne lui fait rien');
    const { companion: _companion, ...blind } = entityOf(room, CAST.vacuum);
    void _companion;
    expect(run({ ...room, reactions: room.reactions!.filter(({ id }) => id !== 'aspirateur-arrives'), entities: room.entities.map(entity => (entity.id === CAST.vacuum ? blind : entity)) }, CAST.vacuum, 'near', undefined, 9).stage.silence).toContain('Il ne regarde pas R-01');
  });
  it('un robot mobile voit R-01 approcher, joue l’animation choisie, et l’attend sur son trajet', () => {
    expect(run(room, CAST.vacuum, 'near', undefined, 9).texts).toContain('Sursauter (Robot aspirateur)');
    const waits = { ...room, entities: room.entities.map(entity => (entity.id === CAST.vacuum ? { ...entity, companion: { range: 2, wait: true as const } } : entity)) }, w = new World(waits), place = () => [...w.position(entityOf(room, CAST.vacuum))];
    const go = (seconds: number) => { const from = place(); for (let t = 0; t < seconds * 30; t++) w.step(0, 0, 1 / 30); const to = place(); return Math.hypot(to[0]! - from[0]!, to[2]! - from[2]!); };
    w.player[0] = 1.2; w.player[2] = 1;
    expect(go(2.5)).toBeGreaterThan(0.2);
    [w.player[0], , w.player[2]] = [place()[0]!, 0, place()[2]! - 1];
    go(0.5);
    expect(go(1)).toBeLessThan(0.02);
    expect(roomSchema.safeParse({ ...room, entities: room.entities.map(entity => (entity.id === CAST.vacuum ? { ...entity, companion: { range: 2, knock: { falls: 1, down: 2 } } } : entity)) }).success).toBe(false);
  });
  it('l’humeur montrée est celle de l’essai, et ce qui est refusé dit pourquoi', () => {
    const complexe = complexeAccueilRoom();
    expect(run(complexe, 'chien-hall', 'near', undefined, 4).texts).toContain('Donner la patte');
    expect(run(complexe, 'chien-hall', 'near', 'Vexé', 4).texts).toContain('Refuser de la tête');
    expect(run(complexe, 'chien-hall', 'away', 'Vexé', 5).texts).toContain('« Robot chien : devient Vexé » ne se fait pas : seulement en « Content »');
  });
});

describe('Suivre un personnage pendant le test (docs/238 § 7)', () => {
  it('lu quatre fois par seconde, dit la distance et ce qui le retient', () => {
    const room = personnagesRoom(), world = new World(room), watch = new CharacterWatch(world, entityOf(world.room, CAST.slime));
    const [x, , z] = entityOf(room, CAST.slime).position;
    const step = (seconds: number) => { for (let k = 1; k <= seconds * 30; k++) { world.step(0, 0, TICK_SECONDS); if (k % 8 === 0) watch.step(8 * TICK_SECONDS); } };
    step(1);
    expect(watch.sees()).toMatch(/^Il voit R-01 jusqu’à 3,0 m : R-01 est trop loin/);
    expect(world.testPlace([x, 0, z + 1.2], 0)).toBe(true);
    step(2);
    expect(watch.now.mode).toBe('En colère');
    expect(watch.lines.map(({ text }) => text)).toContain('Passe en « En colère » : il voit R-01');
    expect(watch.waiting().find(({ reaction }) => reaction.label.includes('En colère'))?.why).toBe('seulement en « Calme »');
  });
});
