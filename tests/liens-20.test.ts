import { describe, expect, it } from 'vitest';
import type { Room } from '../src/content/room';
import { applyModel, missingForModel, reactionModels } from '../src/content/reaction-models';
import { reactionWarnings } from '../src/content/reaction-words';
import { linkTargets } from '../src/content/state-links';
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
  it('« Lien d’état » s’ouvre dans un niveau qui a un slime : il n’a aucune entrée', () => {
    expect(linkTargets(withSlime('hunter')).some(target => target.entity === 's')).toBe(false);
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
    const asleep = { ...made.room, entities: made.room.entities.map(item => (item.slime ? { ...item, slime: { ...item.slime, asleep: true as const } } : item)) };
    expect(reactionWarnings(asleep).map(item => item.text).join()).toContain('aucune réaction ne le réveille');
    const woken = { ...asleep, reactions: [...asleep.reactions!, { id: 'r', label: 'Réveil', when: [{ on: 'level-starts' as const }], do: [{ do: 'slime' as const, entity: 's', order: 'wake' as const }], rerun: 'ignore' as const }] };
    expect(reactionWarnings(woken)).toEqual([]);
  });
});
