// Remplacer un niveau du dépôt par le fichier de son auteur, aussi souvent qu'il faut (docs/200, lot 5).
import { describe, expect, it } from 'vitest';
import { DOOR_LOOK_SPECS, rebuiltByPlan } from '../src/content/floor-plan';
import { planRemoval, withoutEntities } from '../src/content/entity-uses';
import { kitAssetFits } from '../src/content/asset-kit';
import { gameLevel, gamePackageOf } from '../src/content/game-export';
import { levelChanges, levelOnly, levelText, mergeLevel } from '../src/content/level-merge';
import { openLevel } from '../src/content/level-loader';
import { niveau1Room } from '../src/content/maps/niveau-1';
import { niveau2Room } from '../src/content/maps/niveau-2';
import { niveau3Room } from '../src/content/maps/niveau-3';
import type { Entity, Room } from '../src/content/room';
import { readRoom, roomSchema } from '../src/content/room-migrations';
import { savedLevel } from '../src/content/saved-level';
import { removeRoom } from '../src/apps/room-tool';

const LEVELS = [['niveau 1', niveau1Room], ['niveau 2', niveau2Room], ['niveau 3', niveau3Room]] as const;
const base = roomSchema.parse(niveau1Room());
const free = base.entities.filter(entity => !entity.structure && !entity.mechanism && !entity.parent);
const [one, two, three] = free as [Entity, Entity, Entity];
const change = (room: Room, id: string, patch: Partial<Entity>): Room => ({ ...room, entities: room.entities.map(entity => (entity.id === id ? { ...entity, ...patch } as Entity : entity)) });
const find = (room: Room, id: string) => room.entities.find(entity => entity.id === id);

describe.each(LEVELS)('fichier du %s', (_, build) => {
  it('s’écrit dans le dépôt et se relit sans rien perdre, une ligne par objet', () => {
    const room = roomSchema.parse(build());
    const text = levelText({ ...room, origin: { scene: 'niveau-1', commit: 'abcdef0' } });
    const back = openLevel(new TextEncoder().encode(text), readRoom).room;
    expect(back).toEqual(JSON.parse(JSON.stringify(levelOnly(room))));
    expect(text.split('\n').length).toBeGreaterThan(room.entities.length);
    expect(savedLevel({ './levels/x.json': back })).toEqual(back);
    expect(savedLevel({})).toBeUndefined();
  });

  it('chaque pièce se supprime, ou dit ce qui l’en empêche', () => {
    const room = roomSchema.parse(build());
    for (const { id } of room.floorPlan!.rooms) {
      const made = removeRoom(room.floorPlan!, id);
      if ('reason' in made) throw new Error(made.reason);
      let next: Room;
      try {
        next = rebuiltByPlan(room, made.plan);
      } catch (error) {
        // A duct that starts or ends there: told in a sentence, never by the name of a field.
        expect(String((error as Error).message)).toMatch(/^Le conduit /);
        continue;
      }
      const lost = planRemoval(room, next);
      expect(roomSchema.safeParse(lost.uses.length ? lost.clean() : next).success, id).toBe(true);
    }
  });
});

describe('mélange avec ce que le dépôt a changé entre-temps', () => {
  it('garde les changements des deux côtés, et retrouve le niveau quand rien n’a changé', () => {
    const repo = { ...change(base, one.id, { label: 'Changé dans le dépôt' }), title: 'Titre du dépôt' };
    const file = { ...withoutEntities(change(base, two.id, { color: '#112233' }), new Set([three.id])), origin: { scene: 'niveau-1', commit: 'abcdef0' } };
    const { room, conflicts } = mergeLevel(base, repo, file);
    expect(conflicts).toEqual([]);
    expect(find(room, one.id)!.label).toBe('Changé dans le dépôt');
    expect(find(room, two.id)!.color).toBe('#112233');
    expect(find(room, three.id)).toBeUndefined();
    expect(room.title).toBe('Titre du dépôt');
    expect(room.origin).toBeUndefined();
    expect(mergeLevel(base, base, base).room).toEqual(base);
    // Sent again from the same draft: nothing moves any more.
    expect(mergeLevel(base, room, file).room).toEqual(room);
  });

  it('au même endroit, la version du fichier gagne et l’endroit est dit', () => {
    const { room, conflicts } = mergeLevel(base, change(base, one.id, { color: '#aaaaaa', label: 'Dépôt' }), change(base, one.id, { color: '#bbbbbb' }));
    expect(find(room, one.id)).toMatchObject({ color: '#bbbbbb', label: 'Dépôt' });
    expect(conflicts).toHaveLength(1);
    expect(conflicts[0]).toContain('color');
  });

  it('un objet ou un fil ajouté de chaque côté reste', () => {
    const added = (id: string): Room => ({ ...base, entities: [...base.entities, { ...one, id, label: id }] });
    const { room } = mergeLevel(base, added('ajout-depot'), { ...added('ajout-fichier'), links: base.links.slice(1) });
    expect(find(room, 'ajout-depot')).toBeDefined();
    expect(find(room, 'ajout-fichier')).toBeDefined();
    expect(room.links).toHaveLength(base.links.length - 1);
  });

  it('un plan redessiné des deux côtés refait les murs du plan commun', () => {
    const tall = (index: number, height: number): Room => {
      const plan = base.floorPlan!;
      return roomSchema.parse(rebuiltByPlan(base, { ...plan, rooms: plan.rooms.map((room, at) => (at === index ? { ...room, height } : room)) }));
    };
    const { room } = mergeLevel(base, tall(1, 3.4), tall(2, 3.8));
    expect([room.floorPlan!.rooms[1]!.height, room.floorPlan!.rooms[2]!.height]).toEqual([3.4, 3.8]);
    expect(room.entities).toEqual(roomSchema.parse(rebuiltByPlan(room, room.floorPlan!)).entities);
  });

  it('dit en mots ce qui change', () => {
    expect(levelChanges(base, base)).toEqual([]);
    const lines = levelChanges(base, { ...change(base, one.id, { color: '#112233' }), title: 'Autre' });
    expect(lines).toEqual([`objets avec un changement (1) : ${one.label}`, 'réglages du niveau changés : title']);
  });
});

it('le jeu ne garde rien de l’origine d’un fichier', () => {
  expect(gameLevel({ ...base, origin: { scene: 'niveau-1', commit: 'abcdef0' } }).room.origin).toBeUndefined();
});

it('une texture importée par l’auteur part avec le niveau dans le jeu', () => {
  const id = 'tex-0123456789abcdef';
  const room = change(base, one.id, { surface: { material: id } as unknown as NonNullable<Entity['surface']> });
  const png = Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='), char => char.charCodeAt(0));
  const { manifest, files } = gamePackageOf([room], { id: 'essai', title: 'Essai', entry: room.id, migratesFrom: [], routes: [] }, () => ({ images: [{ id, label: 'Essai', bytes: png }], models: [] }));
  expect(manifest.levels[0]!.file).toBe(`levels/${room.id}.agir`);
  expect(openLevel(files.get(manifest.levels[0]!.file)!, readRoom).images).toHaveLength(1);
});

it('une porte du plan qui ne mène plus nulle part garde son aspect', () => {
  for (const [look, { model }] of Object.entries(DOOR_LOOK_SPECS)) expect(kitAssetFits(model), look).toBe(true);
});

it('niveau 3 : changer une pièce ne referme pas les fenêtres du conduit', () => {
  const room = roomSchema.parse(niveau3Room());
  const plan = room.floorPlan!;
  const written = roomSchema.parse(rebuiltByPlan(room, { ...plan, height: plan.height, rooms: plan.rooms.map(item => (item.id === 'capsules' ? { ...item, label: 'Autre nom' } : item)) }));
  const ducts = (level: Room) => level.entities.filter(entity => entity.id.startsWith('plan-duct-vue')).map(entity => [entity.id, entity.colliders?.length]);
  expect(ducts(written)).toEqual(ducts(room));
  // The plan alone draws that side shut: what is kept is the author's opening.
  expect(ducts(rebuiltByPlan({ ...room, entities: [], links: [] }, plan))).not.toEqual(ducts(room));
});
