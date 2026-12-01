import { describe, expect, it } from 'vitest';
import { consoleRoom } from '../src/content/console-lab';
import { modulesRoom } from '../src/content/modules-lab';
import { roomSchema, type Room } from '../src/content/room';
import { Journey } from '../src/runtime/journey';
import { World } from '../src/runtime/world';

function near(world: World, x: number, z: number) {
  world.player.splice(0, 3, x, 0, z);
  world.drive(0, 0, 1 / 30);
}

/** Picks up the floppy `disk` and installs it into the powered console of the modules room. */
function install(world: World, disk: 'disk-lamp' | 'disk-jump') {
  near(world, disk === 'disk-lamp' ? -1.2 : 1.2, 0.95);
  expect(world.apply({ type: 'interact', entity: disk })).toBe(true);
  near(world, -0.6, -1.75);
  if (!world.consoles.get('console')?.power) expect(world.apply({ type: 'console', entity: 'console', op: 'power-on' })).toBe(true);
  if (world.consoles.get('console')?.disk) expect(world.apply({ type: 'console', entity: 'console', op: 'eject' })).toBe(true);
  expect(world.apply({ type: 'console', entity: 'console', op: 'insert', item: disk })).toBe(true);
}

const withSettings = (room: Room, capabilities: Record<string, string>) => roomSchema.parse({ ...room, settings: { capabilities } });

describe('capacités du robot dans le monde', () => {
  it('sans réglage, rien ne change : lampe, saut, pince disponibles ; mémoire photo avec sa disquette', () => {
    const world = new World(consoleRoom());
    expect(world.apply({ type: 'lamp' })).toBe(true);
    expect(world.body.lamp).toBe(true);
    expect(world.apply({ type: 'jump' })).toBe(true);
    expect(world.can('gripper')).toBe(true);
    expect(world.capability('photoMemory')).toBe('ready');
  });

  it('disk : lampe et saut refusés avant la disquette, acceptés après, pour de bon', () => {
    const world = new World(modulesRoom());
    expect(world.capability('lamp')).toBe('locked');
    expect(world.apply({ type: 'lamp' })).toBe(false);
    expect(world.body.lamp).toBe(false);
    expect(world.apply({ type: 'jump' })).toBe(false);
    install(world, 'disk-lamp');
    expect(world.installed).toEqual(['lamp']);
    expect(world.apply({ type: 'lamp' })).toBe(true);
    expect(world.body.lamp).toBe(true);
    // Switching off always works.
    expect(world.apply({ type: 'lamp' })).toBe(true);
    expect(world.can('jump')).toBe(false);
    // Ejecting the floppy does not remove the module.
    install(world, 'disk-jump');
    expect(world.consoles.get('console')?.disk).toBe('disk-jump');
    expect([...world.installed].sort()).toEqual(['jump', 'lamp']);
    near(world, 0, 1.4);
    expect(world.apply({ type: 'jump' })).toBe(true);
  });

  it('off : interdit même acquis ; la caméra de la salle des modules est désactivée', () => {
    const world = new World(modulesRoom());
    expect(world.capability('camera')).toBe('off');
    const forbidden = new World(withSettings(consoleRoom(), { lamp: 'off', gripper: 'off', projector: 'off' }), { acquired: new Set(['lamp']) });
    expect(forbidden.apply({ type: 'lamp' })).toBe(false);
    expect(forbidden.apply({ type: 'grip' })).toBe('blocked');
    expect(forbidden.apply({ type: 'rotate-grip', direction: 1 })).toBe(false);
  });

  it('une disquette de capacité refusée par la console n’installe rien', () => {
    const room = modulesRoom();
    const strict = roomSchema.parse({ ...room, entities: room.entities.map(entity => entity.id === 'console' && entity.mechanism?.type === 'ai-console'
      ? { ...entity, mechanism: { ...entity.mechanism, accepts: ['disk-jump'] } } : entity) });
    const world = new World(strict);
    install(world, 'disk-lamp');
    expect(world.installed).toEqual([]);
    expect(world.can('lamp')).toBe(false);
  });

  it('photoMemory : sans la capacité, les disquettes photo portées sont inertes pour le projecteur', () => {
    const room = consoleRoom();
    const withPhotoDisk = (capabilities?: Record<string, string>) => roomSchema.parse({ ...room, ...(capabilities ? { settings: { capabilities } } : {}), entities: [...room.entities,
      { id: 'photo-disk', label: 'Disquette photo', position: [0, 0.01, 0.85], size: [0.12, 0.02, 0.12], color: '#c03030', solid: false,
        mechanism: { type: 'item', disk: { kind: 'photo', label: 'Photo' } } }] });
    const carried = (world: World) => {
      near(world, 0, 1.2);
      expect(world.apply({ type: 'interact', entity: 'photo-disk' })).toBe(true);
      return world.projector.carriedDisks;
    };
    expect(carried(new World(withPhotoDisk()))).toEqual(['photo-disk']);
    expect(carried(new World(withPhotoDisk({ photoMemory: 'off' })))).toEqual([]);
    expect(carried(new World(withPhotoDisk({ photoMemory: 'disk' })))).toEqual([]);
    expect(carried(new World(withPhotoDisk({ photoMemory: 'disk' }), { acquired: new Set(['photoMemory']) }))).toEqual(['photo-disk']);
  });

  it('appareil photo et projecteur refusés dans World quand la salle les interdit', () => {
    const world = new World(withSettings(consoleRoom(), { camera: 'off', projector: 'off' }));
    const content = { throwRatio: 1.2, aspect: 4 / 3 };
    expect(world.apply({ type: 'photo', content } as never)).toBe(false);
    expect(world.apply({ type: 'projector', on: true })).toBe(false);
  });

  it('instantané : les modules installés sont gardés et rejoués à l’identique', () => {
    const world = new World(modulesRoom());
    install(world, 'disk-lamp');
    const snapshot = JSON.parse(JSON.stringify(world.snapshot()));
    expect(snapshot.capabilities).toEqual(['lamp']);
    const restored = World.restore(modulesRoom(), snapshot)!;
    expect(restored.can('lamp')).toBe(true);
    // Older snapshots (no field) restore without modules.
    const { capabilities: _ignored, ...older } = snapshot;
    void _ignored;
    expect(World.restore(modulesRoom(), older)!.can('lamp')).toBe(false);
    // A lamp saved on where it is not available comes back off.
    const lit = { ...older, body: { ...older.body, lamp: true } };
    expect(World.restore(modulesRoom(), lit)!.body.lamp).toBe(false);
  });
  it('une restauration refusée ne touche pas l’ensemble partagé des modules', () => {
    const world = new World(modulesRoom());
    install(world, 'disk-lamp');
    const snapshot = JSON.parse(JSON.stringify(world.snapshot()));
    const shared = new Set<'lamp' | 'jump'>();
    // Robot inside the east wall: the snapshot is refused at the very last check.
    expect(World.restore(modulesRoom(), { ...snapshot, player: [2.5, 0, 0] }, { acquired: shared })).toBeUndefined();
    expect(shared.size).toBe(0);
    expect(World.restore(modulesRoom(), snapshot, { acquired: shared })).toBeDefined();
    expect([...shared]).toEqual(['lamp']);
  });
});

describe('capacités dans une campagne', () => {
  const second = () => {
    const room = consoleRoom();
    return { ...room, id: 'second', entities: room.entities.map(entity => entity.id === 'console' ? { ...entity, id: 'console-2' } : entity),
      links: [{ from: 'console-2', to: 'niche-door', input: 'in' }] };
  };
  const manifest = (capabilities?: Record<string, string>) => ({
    id: 'modules-test', entry: 'modules-lab', ...(capabilities ? { capabilities } : {}),
    routes: [],
  });

  it('la campagne règle les capacités de toutes ses salles ; la salle l’emporte', () => {
    const journey = new Journey([consoleRoom(), second()].map(room => ({ ...room })).concat([modulesRoom()]), manifest({ lamp: 'disk', zoom: 'off' }));
    expect(journey.active.room.id).toBe('modules-lab');
    expect(journey.active.capability('zoom')).toBe('off');
    expect(journey.active.capability('lamp')).toBe('locked');
  });

  it('un module installé sert dans toutes les salles, survit au nouvel essai et à la sauvegarde', () => {
    const rooms = [modulesRoom(), consoleRoom()];
    const journey = new Journey(rooms, manifest({ lamp: 'disk' }));
    install(journey.active, 'disk-lamp');
    expect(journey.installed).toEqual(['lamp']);
    const restarted = journey.restartActive();
    expect(restarted.can('lamp')).toBe(true);
    const checkpoint = JSON.parse(JSON.stringify(journey.checkpoint()));
    const reloaded = new Journey(rooms, manifest({ lamp: 'disk' }));
    expect(reloaded.active.can('lamp')).toBe(false);
    expect(reloaded.restore(checkpoint)).toBe(true);
    expect(reloaded.installed).toEqual(['lamp']);
    expect(reloaded.active.can('lamp')).toBe(true);
  });
});
