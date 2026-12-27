// États des capacités du robot et leur barre (ADR 0087) : contrat, gestionnaire, monde, rejeu.
import { describe, expect, it } from 'vitest';
import { hangarRoom, MEZZANINE } from './fixtures/scenes/demos/hangar';
import { capabilitiesLabRoom } from './fixtures/scenes/capabilities-lab';
import { capabilityCatalog, capabilityGlyphs } from '../src/content/capability-catalog';
import { levelIssues } from '../src/content/level-checks';
import {
  capabilityHudState, offeredCapabilityIds, capabilityKnownAtStart, capabilityOffered, capabilityOps, capabilityRefusal, capabilityStatus, type CapabilityId,
} from '../src/content/level-settings';
import { stepFamily, stepText } from '../src/content/reaction-words';
import { ROOM_SCHEMA_VERSION, type Room } from '../src/content/room';
import { migrateRoom, roomSchema } from '../src/content/room-migrations';
import { RobotCapabilities, type CapabilityChange } from '../src/runtime/capabilities';
import { replay, roomFingerprint } from '../src/runtime/replay';
import { World } from '../src/runtime/world';
import { animatedRoom, ticks, toggle } from './animation-helpers';
import { act } from './hands-kit';

const room = (settings: Record<string, unknown> | undefined, reactions: unknown[] = [], entities: unknown[] = [toggle('s')]): Room =>
  roomSchema.parse({ ...animatedRoom({ entities, links: [] }), ...(settings ? { settings } : {}), ...(reactions.length ? { reactions } : {}) });
const press = (world: World, id: string) => {
  const entity = world.room.entities.find(item => item.id === id)!;
  const player = [...world.player];
  world.player.splice(0, 3, entity.position[0], 0, entity.position[2] + 0.45);
  const done = act(world, { type: 'interact', entity: id });
  world.player.splice(0, 3, ...player);
  return done;
};
/** A reaction: when the switch `s` turns on, these capability changes. */
const onSwitch = (...steps: [string, CapabilityId][]) => ({
  id: 'r', label: 'R', when: [{ on: 'turns-on', entity: 's' }], do: steps.map(([op, capability]) => ({ do: 'capability', op, capability })),
});
const listen = (world: World) => {
  const seen: CapabilityChange[] = [];
  world.capabilities.events.subscribe(change => seen.push(change));
  return seen;
};
const states = (world: World) => Object.fromEntries(world.capabilities.views().map(view => [view.id, view.state]));

describe('contrat de données (schéma v40)', () => {
  it('une salle v39 migre sans rien changer d’autre que la version ; même empreinte', () => {
    expect(ROOM_SCHEMA_VERSION).toBeGreaterThanOrEqual(40);
    const current = room(undefined);
    const old = { ...current, schemaVersion: 39 };
    expect(migrateRoom(old)).toEqual({ ...old, schemaVersion: ROOM_SCHEMA_VERSION });
    expect(roomFingerprint(roomSchema.parse(migrateRoom(old)))).toBe(roomFingerprint(current));
  });

  it('états de départ : inconnue et en panne par capacité, rien d’autre', () => {
    const parse = (capabilityStates: unknown) => roomSchema.safeParse({ ...room(undefined), settings: { capabilityStates } });
    expect(parse({ lamp: { hidden: true }, jump: { faulty: true, hidden: true }, notebook: {} }).success).toBe(true);
    expect(parse({ teleport: { hidden: true } }).success).toBe(false);
    expect(parse({ lamp: { hidden: false } }).success).toBe(false);
    expect(parse({ lamp: { broken: true } }).success).toBe(false);
  });

  it('action de réaction « capacité » : capacité et opération dans des listes fermées', () => {
    expect(() => room(undefined, [onSwitch(['fault', 'lamp'])])).not.toThrow();
    for (const op of capabilityOps) expect(() => room(undefined, [onSwitch([op, 'camera'])])).not.toThrow();
    // Only the camera has a lesson to show.
    expect(() => room(undefined, [onSwitch(['teach', 'zoom'])])).toThrow();
    expect(() => room(undefined, [onSwitch(['explode', 'lamp'])])).toThrow();
    expect(() => room(undefined, [onSwitch(['fault', 'teleport' as CapabilityId])])).toThrow();
  });

  it('se lit en français dans l’atelier, famille R-01', () => {
    const step = { do: 'capability', op: 'fault', capability: 'lamp' } as const;
    expect(stepText(room(undefined), step)).toBe('Mettre en panne la capacité « Lampe »');
    expect(stepFamily(step)).toBe('robot');
  });
});

describe('résolution pure', () => {
  it('ordre : interdite > coupée > verrouillée > en panne > prête', () => {
    const all = new Set<CapabilityId>(['lamp']);
    expect(capabilityStatus('lamp', { room: { lamp: 'off' }, faulty: all, suspended: all })).toBe('off');
    expect(capabilityStatus('lamp', { room: { lamp: 'disk' }, faulty: all, suspended: all })).toBe('suspended');
    expect(capabilityStatus('lamp', { room: { lamp: 'disk' }, faulty: all })).toBe('locked');
    expect(capabilityStatus('lamp', { room: { lamp: 'disk' }, faulty: all, acquired: all })).toBe('faulty');
    expect(capabilityStatus('lamp', { faulty: new Set(['jump']) })).toBe('ready');
    expect(capabilityRefusal('lamp', 'faulty')).toBe('Lampe : en panne');
    expect(capabilityRefusal('lamp', 'suspended')).toBe('Lampe : coupé pour le moment');
  });

  it('états du HUD : inconnue cachée, couleurs par statut, active seulement si prête', () => {
    expect(capabilityHudState('ready', false, true)).toBe('hidden');
    expect(capabilityHudState('ready', true, false)).toBe('available');
    expect(capabilityHudState('ready', true, true)).toBe('active');
    // Forbidden by the level: not in the bar at all (it is not offered).
    expect(capabilityHudState('off', true, true)).toBe('hidden');
    expect(capabilityHudState('suspended', true, false)).toBe('disabled');
    expect(capabilityHudState('faulty', true, true)).toBe('faulty');
    expect(capabilityHudState('locked', true, false)).toBe('locked');
  });

  it('offerte par le niveau : déclarée (départ, disquette) ou en panne au départ ; jamais interdite', () => {
    expect(capabilityOffered('lamp')).toBe(false);
    expect(capabilityOffered('lamp', { lamp: 'start' })).toBe(true);
    expect(capabilityOffered('lamp', { lamp: 'disk' })).toBe(true);
    expect(capabilityOffered('lamp', undefined, { lamp: 'start' })).toBe(true);
    expect(capabilityOffered('lamp', { lamp: 'off' }, { lamp: 'start' })).toBe(false);
    expect(capabilityOffered('lamp', undefined, undefined, { lamp: { faulty: true } })).toBe(true);
    expect(capabilityOffered('lamp', { lamp: 'off' }, undefined, { lamp: { faulty: true } })).toBe(false);
    // Offered but unknown at the start; a module installed earlier in the visit is always known.
    expect(capabilityKnownAtStart('zoom', { zoom: 'start' }, undefined, { zoom: { hidden: true } })).toBe(false);
    expect(capabilityKnownAtStart('zoom', undefined, undefined, undefined, new Set(['zoom']))).toBe(true);
  });

  it('catalogue : chaque capacité du moteur a une place, un glyphe du sprite et des touches', () => {
    expect(capabilityCatalog.map(item => item.id).sort()).toEqual([...offeredCapabilityIds].sort());
    for (const item of capabilityCatalog) {
      expect(capabilityGlyphs).toContain(item.glyph);
      expect(item.keys.length).toBeGreaterThan(0);
    }
    // The glyphs of the modes are not capabilities (ADR 0092).
    expect(capabilityGlyphs).toEqual(expect.arrayContaining(['mode-compact', 'mode-tall', 'mode-humanoid']));
    expect(capabilityCatalog.some(item => item.glyph.startsWith('mode-'))).toBe(false);
  });
});

describe('gestionnaire RobotCapabilities', () => {
  it('annonce un changement seulement quand l’état du HUD change, livré par flush', () => {
    const acquired = new Set<CapabilityId>();
    const capabilities = new RobotCapabilities({ sources: { lamp: 'disk', zoom: 'start' }, start: { zoom: { hidden: true } }, acquired });
    const seen: CapabilityChange[] = [];
    capabilities.events.subscribe(change => seen.push(change));
    expect(capabilities.hudState('lamp')).toBe('locked');
    expect(capabilities.hudState('zoom')).toBe('hidden');
    expect(capabilities.apply('reveal', 'zoom')).toBe(true);
    expect(capabilities.apply('reveal', 'zoom')).toBe(false);
    expect(seen).toEqual([]);
    capabilities.flush();
    expect(seen).toEqual([{ id: 'zoom', state: 'available', status: 'ready' }]);
    // The same state twice: one event; a change of logic that the HUD does not show: none.
    capabilities.setActive('zoom', true);
    capabilities.setActive('zoom', true);
    capabilities.apply('disable', 'lamp');
    capabilities.flush();
    expect(seen.slice(1)).toEqual([{ id: 'zoom', state: 'active', status: 'ready' }, { id: 'lamp', state: 'disabled', status: 'suspended' }]);
  });

  it('installer accorde, fait connaître et répare ; l’instantané garde ce qui a changé', () => {
    const acquired = new Set<CapabilityId>();
    const capabilities = new RobotCapabilities({ sources: { jump: 'disk' }, start: { jump: { hidden: true, faulty: true } }, acquired });
    expect(capabilities.snapshot).toBeUndefined();
    expect(capabilities.apply('grant', 'jump')).toBe(true);
    expect([...acquired]).toEqual(['jump']);
    expect(capabilities.can('jump')).toBe(true);
    expect(capabilities.hudState('jump')).toBe('available');
    capabilities.apply('fault', 'lamp');
    const saved = capabilities.snapshot!;
    expect(saved.faulty).toEqual(['lamp']);
    const again = new RobotCapabilities({ sources: { jump: 'disk' }, start: { jump: { hidden: true, faulty: true } }, acquired });
    // A module installed earlier in the visit is known in the next room, whatever it hides.
    expect(again.isKnown('jump')).toBe(true);
    again.restore(saved);
    expect(again.status('lamp')).toBe('faulty');
    expect(again.can('jump')).toBe(true);
    again.restore(undefined);
    expect(again.status('lamp')).toBe('ready');
  });

  it('l’état « actif » est de la présentation : jamais sauvé, jamais consulté par une garde', () => {
    const capabilities = new RobotCapabilities({ sources: { lamp: 'off' }, acquired: new Set() });
    capabilities.setActive('lamp', true);
    expect(capabilities.can('lamp')).toBe(false);
    expect(capabilities.hudState('lamp')).toBe('hidden');
    expect(capabilities.snapshot).toBeUndefined();
  });
});

describe('dans le monde', () => {
  it('une salle sans réglage : tout reste utilisable (sauf le laser, à donner), rien dans la barre (rien n’est proposé)', () => {
    const world = new World(room(undefined));
    expect(Object.values(states(world)).every(state => state === 'hidden')).toBe(true);
    expect(offeredCapabilityIds.filter(id => !world.can(id))).toEqual(['laser']);
  });

  it('la barre ne montre que ce que le niveau propose ; une capacité interdite en est absente', () => {
    const world = new World(room({ capabilities: { gripper: 'start', camera: 'disk', jump: 'off' } }));
    expect(states(world)).toEqual({
      gripper: 'available', camera: 'locked', projector: 'hidden', zoom: 'hidden', lamp: 'hidden', photoMemory: 'hidden', jump: 'hidden', boost: 'hidden', laser: 'hidden',
    });
    expect(world.can('lamp')).toBe(true);
    expect(world.can('jump')).toBe(false);
  });

  it('une réaction met la lampe en panne : refusée, éteinte, HUD rouge ; réparée ensuite', () => {
    const world = new World(room({ capabilities: { lamp: 'start' } }, [onSwitch(['fault', 'lamp'])]));
    const seen = listen(world);
    expect(world.apply({ type: 'lamp' })).toBe(true);
    ticks(world, 1);
    expect(seen).toEqual([{ id: 'lamp', state: 'active', status: 'ready' }]);
    expect(press(world, 's')).toBe(true);
    ticks(world, 2);
    expect(world.capability('lamp')).toBe('faulty');
    expect(world.body.lamp).toBe(false);
    expect(world.apply({ type: 'lamp' })).toBe(false);
    expect(seen.at(-1)).toEqual({ id: 'lamp', state: 'faulty', status: 'faulty' });
    expect(world.snapshot().capabilityStates).toEqual({ known: ['lamp'], faulty: ['lamp'], suspended: [] });
  });

  it('capacités inconnues au départ, révélées ; coupées puis rétablies par des réactions', () => {
    const world = new World(room({ capabilities: { zoom: 'start', projector: 'start', gripper: 'start' }, capabilityStates: { zoom: { hidden: true }, projector: { hidden: true } } },
      [onSwitch(['reveal', 'zoom'], ['disable', 'gripper'])]));
    expect(states(world).zoom).toBe('hidden');
    expect(states(world).projector).toBe('hidden');
    // Unknown is not unavailable: the guard only follows the status.
    expect(world.can('zoom')).toBe(true);
    press(world, 's');
    ticks(world, 2);
    expect(states(world).zoom).toBe('available');
    expect(states(world).projector).toBe('hidden');
    expect(world.capability('gripper')).toBe('suspended');
    expect(world.apply({ type: 'grip' })).toBe('blocked');
  });

  it('une capacité interdite par le niveau le reste, quoi que fassent les réactions', () => {
    const world = new World(room({ capabilities: { lamp: 'off' } }, [onSwitch(['enable', 'lamp'], ['grant', 'lamp'], ['repair', 'lamp'])]));
    press(world, 's');
    ticks(world, 2);
    expect(world.capability('lamp')).toBe('off');
    expect(world.apply({ type: 'lamp' })).toBe(false);
  });

  it('la disquette de capacité installe, fait connaître et répare (Hangar)', () => {
    const base = hangarRoom();
    const hangar = roomSchema.parse({ ...base, settings: { ...base.settings, capabilityStates: { lamp: { hidden: true } } } });
    const world = new World(hangar);
    const seen = listen(world);
    expect(states(world).lamp).toBe('hidden');
    expect(states(world).jump).toBe('locked');
    world.player.splice(0, 3, 1.2, 0, -2.4);
    world.drive(0, 0, 1 / 30);
    expect(act(world, { type: 'interact', entity: 'disquette-lampe' })).toBe(true);
    world.player.splice(0, 3, 0, 0, -3);
    world.drive(0, 0, 1 / 30);
    if (!world.consoles.get('console')?.power) world.apply({ type: 'console', entity: 'console', op: 'power-on' });
    if (world.consoles.get('console')?.disk) world.apply({ type: 'console', entity: 'console', op: 'eject' });
    expect(world.apply({ type: 'console', entity: 'console', op: 'insert', item: 'disquette-lampe' })).toBe(true);
    ticks(world, 2);
    expect(states(world).lamp).toBe('available');
    expect(seen.some(change => change.id === 'lamp' && change.state === 'available')).toBe(true);
    void MEZZANINE;
  });

  it('instantané et rejeu : mêmes états, même résultat', () => {
    const authored = room({ capabilities: { zoom: 'start' }, capabilityStates: { jump: { faulty: true } } }, [onSwitch(['repair', 'jump'], ['hide', 'zoom'])]);
    const world = new World(authored);
    press(world, 's');
    ticks(world, 2);
    const snapshot = world.snapshot();
    const restored = World.restore(authored, snapshot)!;
    expect(restored).toBeDefined();
    expect(states(restored)).toEqual(states(world));
    expect(restored.capability('jump')).toBe('ready');
    expect(states(restored).zoom).toBe('hidden');
    // An older snapshot without the field: the level's start states.
    const { capabilityStates: _states, ...older } = snapshot;
    void _states;
    const fresh = World.restore(authored, older)!;
    expect(fresh.capability('jump')).toBe('faulty');
  });

  it('rejeu déterministe : une réaction au début du niveau change les mêmes états', () => {
    const authored = room({ capabilities: { camera: 'start' }, capabilityStates: { jump: { faulty: true, hidden: true } } }, [{
      id: 'start', label: 'Départ', when: [{ on: 'level-starts' }],
      do: [{ do: 'wait', seconds: 0.2 }, { do: 'capability', op: 'grant', capability: 'jump' }, { do: 'capability', op: 'fault', capability: 'camera' }],
    }]);
    const live = new World(authored);
    ticks(live, 12);
    const replayed = replay(authored, [], 12);
    expect(states(replayed)).toEqual(states(live));
    expect(states(live).jump).toBe('available');
    expect(states(live).camera).toBe('faulty');
    expect(replayed.snapshot().capabilityStates).toEqual(live.snapshot().capabilityStates);
  });

  it('vérification auteur : panne sans réparation, coupure sans rétablissement', () => {
    const texts = (authored: Room) => levelIssues(authored).map(issue => issue.text);
    expect(texts(room({ capabilityStates: { jump: { faulty: true } } }))).toContain('Saut en panne : aucune réaction ne la répare et aucune disquette du niveau ne la réinstalle.');
    expect(texts(room({ capabilityStates: { jump: { faulty: true } } }, [onSwitch(['repair', 'jump'])])).join('\n')).not.toContain('Saut en panne');
    expect(texts(room(undefined, [onSwitch(['disable', 'zoom'])]))).toContain('Zoom coupée par une réaction : aucune réaction ne la rétablit.');
  });

  it('scène Lab « capacites » : chaque état au départ, aucun avertissement, chaque changement en jeu', () => {
    const authored = capabilitiesLabRoom();
    expect(levelIssues(authored)).toEqual([]);
    const world = new World(authored);
    expect(states(world)).toEqual({
      gripper: 'available', camera: 'locked', projector: 'hidden', zoom: 'hidden', lamp: 'faulty', photoMemory: 'hidden', jump: 'hidden', boost: 'hidden', laser: 'hidden',
    });
    expect(press(world, 'repair-switch')).toBe(true);
    ticks(world, 2);
    expect(states(world).lamp).toBe('available');
    expect(world.apply({ type: 'lamp' })).toBe(true);
    ticks(world, 1);
    expect(states(world).lamp).toBe('active');
    const terminal = authored.entities.find(entity => entity.id === 'terminal')!;
    world.player.splice(0, 3, terminal.position[0], 0, terminal.position[2] + 0.45);
    expect(world.apply({ type: 'answer', entity: 'terminal', text: 'zoom' })).toBe('accepted');
    ticks(world, 2);
    expect(states(world)).toMatchObject({ zoom: 'available', camera: 'available' });
    world.player.splice(0, 3, 2.4, 0, 0.4);
    ticks(world, 2);
    expect(states(world).gripper).toBe('disabled');
    world.player.splice(0, 3, 0, 0, 1.6);
    ticks(world, 2);
    expect(states(world).gripper).toBe('available');
  });
});
