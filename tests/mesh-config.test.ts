import { expect, test } from 'vitest';
import { campaignRooms } from '../src/content/campaign';
import { allowedKinds, chosenLod, effectiveLod, meshKind, meshSettings, physicsMode, toKind, toLod, toPhysics, type MeshKind } from '../src/content/mesh-config';
import { ROOM_SCHEMA_VERSION, type Entity, type Room } from '../src/content/room';
import { migrateRoom, roomSchema } from '../src/content/room-migrations';
import { loadLabScenes } from './lab-scenes';

const BOX = [{ min: [0, 0, 0] as [number, number, number], max: [1, 1, 1] as [number, number, number] }];
const issues = (room: unknown) => {
  const result = roomSchema.safeParse(room);
  return result.success ? [] : result.error.issues.map(issue => `${issue.path.join('.')} : ${issue.message}`);
};

async function rooms(): Promise<{ key: string; room: Room }[]> {
  const scenes = await loadLabScenes();
  return [...scenes.map(scene => ({ key: scene.key, room: roomSchema.parse(scene.room) })), ...campaignRooms.map(source => { const room = roomSchema.parse(source); return { key: room.id, room }; })];
}

test('v34 : une salle v33 se relit à l’identique, aucun objet ne reçoit de configuration', () => {
  expect(ROOM_SCHEMA_VERSION).toBeGreaterThanOrEqual(34);
  const room = roomSchema.parse(campaignRooms[0]);
  const migrated = roomSchema.parse(migrateRoom({ ...room, schemaVersion: 33 }));
  expect(migrated).toEqual(room);
  expect(migrated.entities.some(entity => entity.mesh)).toBe(false);
});

test('type, LOD et comportement physique se lisent dans les données existantes', () => {
  const base: Entity = { id: 'a', label: 'A', position: [0, 0.5, 0], size: [1, 1, 1], color: '#888888', solid: true };
  expect(meshKind(base)).toBe('simple');
  expect(effectiveLod(base)).toBe('primitive');
  expect(chosenLod(base)).toBe('auto');
  expect(meshKind({ ...base, solid: false })).toBe('visual');
  expect(effectiveLod({ ...base, solid: false })).toBe('none');
  expect(meshKind({ ...base, solid: false, mechanism: { type: 'zone' } })).toBe('trigger');
  // A table with its top and legs: primitives combined, chosen automatically.
  expect(effectiveLod({ ...base, model: 'table', colliders: BOX })).toBe('compound');
  const geometric: Entity = { ...base, colliders: BOX, mesh: { geometric: true } };
  expect(meshKind(geometric)).toBe('geometric');
  expect(effectiveLod({ ...base, colliders: BOX, mesh: { geometric: true } })).toBe('simplified');
  expect(physicsMode(base)).toBe('static');
  expect(physicsMode({ ...base, mechanism: { type: 'push-block', weight: 10 } })).toBe('dynamic');
  expect(physicsMode({ ...base, mechanism: { type: 'door', travel: [0, 1, 0], seconds: 1 } } as Entity)).toBe('kinematic');
});

test('chaque objet des salles du Lab et de la campagne a un type permis, et chaque type permis reste valide', async () => {
  const kinds: MeshKind[] = ['visual', 'simple', 'geometric', 'trigger'];
  for (const { key, room } of await rooms()) {
    // A zone the wiring or an objective reads stays one (the editor refuses to drop it).
    // ZIA-NOEUDS-8: so does a zone a reaction listens to (a screen's « Salue R-01 »).
    const heard = (room.reactions ?? []).flatMap(reaction => reaction.when.flatMap(trigger => ('entity' in trigger ? [trigger.entity] : [])));
    const linkedFrom = new Set([...room.links.map(link => link.from), ...(room.objectives?.steps.map(step => step.signal) ?? []), ...heard]);
    for (const entity of room.entities) expect(allowedKinds(entity, room), `${key} · ${entity.id}`).toContain(meshKind(entity));
    // Every entity that may take a kind takes it at once: the room stays valid.
    for (const kind of kinds) {
      const converted = room.entities.map(entity => {
        if (!allowedKinds(entity, room).includes(kind) || meshKind(entity) === kind) return entity;
        if (meshKind(entity) === 'trigger' && linkedFrom.has(entity.id)) return entity;
        return toKind(entity, kind, kind === 'geometric' ? BOX : undefined);
      });
      expect(issues({ ...room, entities: converted }), `${key} → ${kind}`).toEqual([]);
    }
    // Static decor offered as « dynamic » becomes a pushed block.
    const pushed = room.entities.map(entity => meshSettings(entity, room).physicsChoice && physicsMode(entity, room) === 'static' ? toPhysics(entity, 'dynamic') : entity);
    expect(issues({ ...room, entities: pushed }), `${key} → dynamique`).toEqual([]);
  }
}, 120_000);

test('le décor statique devient un bloc à pousser et revient ; le LOD écrit ou retire ses boîtes', () => {
  const crate: Entity = { id: 'c', label: 'Caisse', position: [0, 0.2, 0], size: [0.4, 0.4, 0.4], color: '#8a6440', solid: true, model: 'cargo-crate' };
  const pushed = toPhysics(crate, 'dynamic', 12);
  expect(pushed.mechanism).toEqual({ type: 'push-block', weight: 12 });
  expect(physicsMode(pushed)).toBe('dynamic');
  expect(toPhysics(pushed, 'static')).toEqual(crate);
  const table: Entity = { ...crate, id: 't', model: 'table', size: [1.2, 0.75, 0.6], colliders: BOX };
  expect(toLod(table, 'primitive').colliders).toBeUndefined();
  expect(toLod(table, 'primitive').mesh).toEqual({ lod: 'primitive' });
  expect(toLod(toLod(table, 'primitive'), 'auto', BOX)).toEqual(table);
  expect(() => toLod(table, 'compound')).toThrow();
  // A geometric mesh needs its baked boxes.
  expect(() => toKind(crate, 'geometric')).toThrow();
  expect(toKind(crate, 'geometric', BOX).mesh).toEqual({ geometric: true });
  expect(toKind(toKind(crate, 'geometric', BOX), 'simple')).toEqual(crate);
});

test('la validation refuse les réglages sans objet', () => {
  const room = roomSchema.parse(campaignRooms[0]);
  const prop: Entity = { id: 'p', label: 'P', position: [0, 0.2, 0], size: [0.4, 0.4, 0.4], color: '#888888', solid: false };
  const check = (entity: Entity) => issues({ ...room, entities: [...room.entities, entity] });
  expect(check({ ...prop, mesh: { robot: false } })).toContain('entities.' + room.entities.length + '.mesh : Physique et collisions : les réglages de collision ne valent que pour un objet solide.');
  expect(check({ ...prop, solid: true, mesh: { lod: 'precise' } }).length).toBeGreaterThan(0);
  expect(check({ ...prop, solid: true, mesh: { hidden: true, camera: false, optics: false, receiveShadow: false } })).toEqual([]);
});

test('le panneau n’offre que les réglages du type', () => {
  const prop: Entity = { id: 'p', label: 'P', position: [0, 0.2, 0], size: [0.2, 0.2, 0.2], color: '#888888', solid: false };
  const visual = meshSettings(prop);
  expect([visual.lod, visual.robot, visual.optics, visual.grip, visual.shadows, visual.visibility]).toEqual([false, false, false, true, true, true]);
  const zone = meshSettings({ ...prop, mechanism: { type: 'zone' } });
  expect([zone.lod, zone.shadows, zone.visibility, zone.grip]).toEqual([false, false, false, false]);
  const solid = meshSettings({ ...prop, solid: true });
  expect([solid.lod, solid.lock, solid.robot, solid.camera, solid.optics, solid.physicsChoice]).toEqual([true, true, true, true, true, true]);
});

test('un objet que bouge une réaction (v35, docs/46) est animé : cinématique, et jamais changé en volume déclencheur', () => {
  const crate: Entity = { id: 'crate', label: 'Caisse', position: [0, 0.25, 0], size: [0.5, 0.5, 0.5], color: '#b07a4a', solid: true };
  const still = { animations: undefined, reactions: [] };
  expect(allowedKinds(crate, still)).toContain('trigger');
  expect(physicsMode(crate, still)).toBe('static');
  for (const step of [
    { do: 'animate', entity: 'crate', tracks: [{ property: 'motion.offset', keys: [{ t: 0, v: [0, 0, 0] }, { t: 1, v: [0, 1, 0] }] }] },
    { do: 'behave', entity: 'crate', behaviour: 'shake', property: 'motion.offset', params: {} },
    { do: 'repeat', times: 2, steps: [{ do: 'motion', motion: 'salut', entity: 'crate' }] },
  ]) {
    const room = { animations: undefined, reactions: [{ id: 'r', label: 'R', when: [{ on: 'level-starts' }], do: [step] }] } as unknown as Parameters<typeof allowedKinds>[1];
    expect(allowedKinds(crate, room), step.do).not.toContain('trigger');
    expect(physicsMode(crate, room), step.do).toBe('kinematic');
  }
});
