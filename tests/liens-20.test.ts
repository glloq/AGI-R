import { describe, expect, it } from 'vitest';
import type { Room } from '../src/content/room';
import { touchDamage } from '../src/content/laser-damage';
import { reactionWarnings } from '../src/content/reaction-words';
import { linkTargets } from '../src/content/state-links';
import { roomSchema } from '../src/content/room-migrations';
import { World } from '../src/runtime/world';
import { slime, slimeRoom } from './essai-slime';
import { ticks } from './animation-helpers';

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

  it('attrapé par un chasseur, R-01 perd de la batterie à chaque contact, puis la partie', () => {
    const battery = { capacity: 200, perMetre: 0, perRadian: 0, lampPerSecond: 0, perAction: 0, idlePerSecond: 0 };
    const levels = (more: object = {}) => {
      const room = withSlime('hunter');
      const world = new World({ ...room, battery, entities: room.entities.map(item => (item.slime ? { ...item, slime: { ...item.slime, ...more } } : item)) });
      const seen = [100];
      for (let i = 0; i < 900 && !world.body.empty; i++) {
        ticks(world, 1);
        const now = Math.round(world.body.level * 100);
        if (seen.at(-1) !== now) seen.push(now);
      }
      expect(world.failure).toBeUndefined();
      return seen;
    };
    expect(levels().slice(0, 3)).toEqual([100, 96, 92]);
    // 40 % of its own shot.
    expect([touchDamage({ laser: 'stun' }), touchDamage({ laser: 'deadly' }), touchDamage({ laser: 'deadly', damage: 40 })]).toEqual([4, 10, 16]);
    expect(levels({ grab: 50 })).toEqual([100, 50, 0]);
    expect(levels({ grab: 0 })).toEqual([100]);
  });

  it('un slime curieux ne touche jamais R-01 : la liste à vérifier le dit', () => {
    const made = { room: { ...withSlime('hunter'), reactions: [{ id: 'attrape', label: 'Attrapé', when: [{ on: 'slime' as const, entity: 's', event: 'touches' as const }], do: [{ do: 'say' as const, text: 'Attrapé', seconds: 2 }], rerun: 'ignore' as const }] } as Room };
    expect(reactionWarnings(made.room)).toEqual([]);
    const curious = { ...made.room, entities: made.room.entities.map(item => (item.slime ? { ...item, slime: { temper: 'curious' as const } } : item)) };
    expect(reactionWarnings(curious).map(item => item.text).join()).toContain('Réglez-le en « Chasseur »');
    const asleep = { ...made.room, entities: made.room.entities.map(item => (item.slime ? { ...item, slime: { ...item.slime, asleep: true as const } } : item)) };
    expect(reactionWarnings(asleep).map(item => item.text).join()).toContain('aucune réaction ne le réveille');
    const woken = { ...asleep, reactions: [...asleep.reactions!, { id: 'r', label: 'Réveil', when: [{ on: 'level-starts' as const }], do: [{ do: 'slime' as const, entity: 's', order: 'wake' as const }], rerun: 'ignore' as const }] };
    expect(reactionWarnings(woken)).toEqual([]);
  });
});
