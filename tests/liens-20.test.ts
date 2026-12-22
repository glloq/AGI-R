import { describe, expect, it } from 'vitest';
import type { Room } from '../src/content/room';
import { applyModel, missingForModel, reactionModels } from '../src/content/reaction-models';
import { objectTriggers, reactionObjects, reactionShortcuts, reactionWarnings } from '../src/content/reaction-words';
import { inspectorProfile } from '../src/content/inspector-profile';
import { roomSchema } from '../src/content/room-migrations';
import { World } from '../src/runtime/world';
import { slime, slimeRoom } from './essai-slime';
import { ticks } from './animation-helpers';

const caught = reactionModels.find(item => item.id === 'caught')!;
/** The test ground with this slime only, facing R-01. */
const withSlime = (temper: 'curious' | 'hunter') => {
  const { reactions, objectives, ...room } = slimeRoom();
  void [reactions, objectives];
  return roomSchema.parse({ ...room, links: [], entities: [...room.entities.filter(item => item.structure), slime('s', 'Slime', [3.4, 5.8], temper)] }) as Room;
};

describe('LIENS-20 : un slime se règle comme les autres objets', () => {
  it('Construire et Orchestrer le proposent comme déclencheur, le contact d’abord pour un chasseur', () => {
    const room = withSlime('hunter');
    const item = room.entities.find(entity => entity.id === 's')!;
    expect(reactionObjects(room).map(entity => entity.id)).toContain('s');
    expect(reactionShortcuts(room, item).starts?.label).toBe('touche R-01');
    expect(objectTriggers({ ...item, slime: { temper: 'curious' } })[0]!.label).toBe('voit R-01');
    expect(inspectorProfile(item).signals).toBe(true);
  });

  it('« Attrapé par un slime » fait perdre la partie au contact', () => {
    expect(missingForModel(withSlime('curious'), caught)).toEqual(['Slime chasseur']);
    const made = applyModel(withSlime('hunter'), caught);
    if ('refusal' in made) throw new Error(made.refusal);
    const world = new World(roomSchema.parse(made.room) as Room);
    ticks(world, 200);
    expect(world.failure).toBe('Attrapé');
  });

  it('un slime curieux ne touche jamais R-01 : la liste à vérifier le dit', () => {
    const made = applyModel(withSlime('hunter'), caught);
    if ('refusal' in made) throw new Error(made.refusal);
    expect(reactionWarnings(made.room)).toEqual([]);
    const curious = { ...made.room, entities: made.room.entities.map(item => (item.slime ? { ...item, slime: { temper: 'curious' as const } } : item)) };
    expect(reactionWarnings(curious).map(item => item.text).join()).toContain('Réglez-le en « Chasseur »');
  });
});
