// ROBOTS-3 (docs/229): what the Lab says and does of a robot that follows or carries.
import { describe, expect, it } from 'vitest';
import { builtinBehaviours } from '../src/content/builtin-logic';
import { complexeAccueilRoom } from './fixtures/maps/complexe-valides-accueil';
import { CARRIER_TEST } from '../src/content/maps/complexe/parties/99-robot-porteur';
import { carriable, carryPlaces, placeWords, storeyWords } from '../src/content/couriers';
import { entityUses, withoutEntities } from '../src/content/entity-uses';
import { retargetReaction } from '../src/content/reaction-retarget';
import { actionKey, objectActions, objectTriggers, reactionObjects, stepText, triggerChoice, triggerText } from '../src/content/reaction-words';
import { roomSchema } from '../src/content/room-migrations';
import { staticEntity } from '../src/content/static-entity';

const { robot, crate, plate } = CARRIER_TEST;
const room = complexeAccueilRoom();
const own = room.entities.find(entity => entity.id === robot)!;

describe('robot porteur, en mots', () => {
  it('Orchestrer le liste, avec ses ordres et ce qu’il annonce', () => {
    expect(reactionObjects(room).some(entity => entity.id === robot)).toBe(true);
    const orders = objectActions(room, own);
    expect(orders.map(choice => choice.value)).toEqual(['courier:follow', 'courier:stay', 'courier:return', 'courier:carry', 'courier:drop']);
    for (const choice of orders) expect(actionKey(choice.make())).toBe(choice.value);
    for (const choice of objectTriggers(own)) expect(triggerChoice(choice.make())).toBe(choice.value);
    expect(objectTriggers(own).map(choice => triggerText(room, choice.make()))).toContain('« Robot porteur (suit R-01, livre la caisse à l’étage) » dépose la caisse');
    expect(stepText(room, { do: 'courier', entity: robot, order: 'carry' })).toMatch(/porter « Caisse du robot porteur » sur « Plaque du robot porteur \(étage de ZIA\) »$/);
    expect(stepText(room, { do: 'courier', entity: robot, order: 'carry', to: crate })).toMatch(/à sa place de départ$/);
    // Every order it offers makes a valid level, a robot without a crate of its own included.
    const bare = { ...room, entities: room.entities.map(entity => (entity.id === robot ? { ...entity, courier: {} } : entity)) };
    for (const choice of objectActions(bare, bare.entities.find(entity => entity.id === robot)!)) {
      expect(roomSchema.safeParse({ ...bare, reactions: [{ id: 'essai', label: 'essai', when: [{ on: 'level-starts' }], do: [choice.make()] }] }).error?.issues ?? []).toEqual([]);
    }
  });
  it('dit ce qu’il fait de lui-même : rien de caché', () => {
    const said = builtinBehaviours(room.entities, id => id).find(item => item.entity === robot)!;
    expect(said.sentences.join('\n')).toMatch(/va chercher « porteur-caisse », à 0,8 m\/s, et la dépose sur « Plaque du robot porteur \(étage de ZIA\) »[\s\S]*recule quand R-01 vient sur lui[\s\S]*prend « Plateforme du robot porteur » ou les rampes et les escaliers pour changer d’étage[\s\S]*Au début : reste à sa place/);
    expect([said.follows, said.serves]).toEqual([[crate], [plate]]);
    expect(staticEntity(own)).toBe(false);
  });
  it('dit comment il change d’étage (docs/232)', () => {
    const lift = room.entities.find(entity => entity.id === CARRIER_TEST.lift)!;
    expect(storeyWords(own, [own])).toMatch(/n’a pas d’ascenseur/);
    const ramp = { ...own, id: 'rampe', label: 'Rampe', model: undefined, courier: undefined, shape: 'ramp', slope: '+x', size: [7, 2, 1] } as unknown as typeof own;
    expect(storeyWords(own, [own, ramp])).toBe('prend « Rampe » pour changer d’étage');
    expect(storeyWords(own, [own, lift, ramp])).toMatch(/^prend « .* » ou « Rampe » pour/);
    expect(storeyWords(own, [own, { ...ramp, size: [7, 2, 0.4] }])).toMatch(/trop étroits/);
    const steps = { ...ramp, shape: 'stairs', riser: 0.17 } as typeof own;
    expect(storeyWords(own, [own, steps])).toMatch(/robot chien monte/);
    expect(storeyWords({ ...own, model: 'quadruped' }, [own, steps])).toMatch(/^prend « Rampe »/);
    expect(storeyWords(own, [own, { ...lift, size: [0.5, 0.06, 0.5] }])).toMatch(/est trop petit pour lui/);
    expect(storeyWords({ ...own, model: 'drone' }, [own])).toMatch(/en volant/);
  });
  it('propose les caisses à sa mesure et les endroits, les plaques d’abord', () => {
    expect(carriable(own, room.entities)[0]!.id).toBe(crate);
    const places = carryPlaces(robot, crate, room.entities);
    expect(places[0]).toEqual([crate, 'à sa place de départ']);
    expect(places[1]![1]).toMatch(/^sur « Plaque/);
    expect(placeWords(crate, undefined, room.entities)).toBe('la garde sur lui');
  });
  it('sa caisse et sa plaque ne partent pas sans qu’on le sache ; une copie de la réaction change de caisse', () => {
    expect(entityUses(room, new Set([crate])).filter(use => use.blocks).map(use => use.text).join()).toContain('le porte');
    expect(entityUses(room, new Set([plate])).filter(use => use.blocks).map(use => use.text).join()).toContain('y dépose sa caisse');
    const left = withoutEntities(room, new Set(Object.values(CARRIER_TEST)));
    expect(left.reactions!.some(reaction => reaction.id.startsWith('porteur'))).toBe(false);
    const other = { ...own, id: 'autre', label: 'Autre robot' };
    const copy = retargetReaction({ ...room, entities: [...room.entities, other] }, room.reactions!.find(item => item.id === 'porteur-ordre')!, new Map([[robot, 'autre'], [crate, crate]]));
    expect(JSON.stringify(copy)).toContain('"entity":"autre"');
  });
});
