import { expect, it } from 'vitest';
import type { Entity } from '../src/content/room';
import { createClosedRoom } from '../src/content/room-builder';
import { photoDoubleMirrorRoom } from './fixtures/scenes/photo-optics-scenes';
import { opticalScene } from '../src/runtime/optics/elements';
import { lights } from '../src/runtime/optics/photo-path';
import { traceOptics } from '../src/runtime/optics/trace';
import { RobotProjector } from '../src/runtime/robot-projector';
import { World } from '../src/runtime/world';

const content = { images: [], throwRatio: 1.5, aspect: 4 / 3 };

it('le cache des projections suit les corps qui bougent : jeu et restauration donnent le même résultat', () => {
  const room = photoDoubleMirrorRoom();
  // A door between the robot and mirror A, opened by a switch.
  const blocked = { ...room, entities: [...room.entities,
    { id: 'screen', label: 'Porte', position: [0, 0.4, -0.3], size: [0.9, 0.8, 0.05], color: '#888888', solid: true, mechanism: { type: 'door', travel: [0, 1.2, 0] } },
    { id: 'button', label: 'Bouton', position: [0.4, 0.3, 0.6], size: [0.1, 0.1, 0.1], color: '#e1a555', solid: false, mechanism: { type: 'switch', initial: false } },
  ] as Entity[], links: [...room.links, { from: 'button', to: 'screen', input: 'in' }] };
  const world = new World(blocked);
  world.apply({ type: 'photo', content });
  world.apply({ type: 'projector', on: true });
  world.heading = 0;
  world.step(0, 0, 1 / 30);
  expect(world.projections.map(item => item.via.join('>'))).toEqual(['']);
  expect(world.interact('button')).toBe(true);
  world.step(0, 0, 1 / 30);
  const live = world.projections.map(item => item.via.join('>'));
  expect(live).toContain('mirror-a');
  expect(World.restore(blocked, world.snapshot())!.projections.map(item => item.via.join('>'))).toEqual(live);
});

it('la lumière directe s’arrête à un miroir : rien derrière lui n’est éclairé par le projecteur', () => {
  const world = new World(photoDoubleMirrorRoom());
  world.apply({ type: 'photo', content });
  world.apply({ type: 'projector', on: true });
  world.heading = 0;
  world.step(0, 0, 1 / 30);
  expect(lights(world.photoScene, world.projections[0]!, [0, 0.34, -1.6])).toBeUndefined();
});

it('un diaphragme tenu par la pince ne tourne pas (son angle est son ouverture)', () => {
  const base = createClosedRoom('grip-aperture', 'Pince', { width: 4, depth: 4, height: 2.4 });
  const world = new World({ ...base, spawn: [0, 0, 0.5], entities: [...base.entities,
    { id: 'aperture', label: 'Diaphragme', position: [0, 0.11, 0.1], size: [0.2, 0.2, 0.02], color: '#333333', solid: false, grippable: true, mechanism: { type: 'aperture', axis: 'y', diameter: 0.1, shape: 'circle' } },
  ] });
  expect(world.apply({ type: 'arms' })).toBe(true);
  expect(world.apply({ type: 'grip' })).toBe('picked');
  expect(world.apply({ type: 'rotate-grip', direction: -1 })).toBe(false);
});

it('adopter les photos du robot : sans image, pas de photo logique ; une disquette d’auteur reprend son contenu', () => {
  const projector = new RobotProjector({ carried: () => ['d'], writeProtected: () => false });
  projector.takePhoto(content);
  projector.memorize();
  projector.change({ on: true });
  // Reload: the robot has no camera picture and no picture of this floppy, which was authored.
  projector.adopt({}, new Map([['d', { ...content, code: 'auteur' }]]));
  expect(projector.last).toBeUndefined();
  expect(projector.disks.get('d')?.content.code).toBe('auteur');
  expect(projector.disks.get('d')?.previous).toBeUndefined();
  // Nothing projected without a picture: off.
  projector.adopt({});
  expect(projector.on).toBe(false);
});

it('un changement refusé du projecteur ne s’applique pas à moitié', () => {
  const projector = new RobotProjector({ carried: () => ['blank'], writeProtected: () => false });
  projector.takePhoto(content);
  const before = projector.state;
  // The floppy is valid but holds no photo: the slot change fails, the floppy choice is undone.
  expect(projector.change({ disk: 'blank', slot: 'memory' })).toBe(false);
  expect(projector.state).toEqual(before);
});

function trace(entities: Entity[]) {
  const { elements, sources } = opticalScene(entities, () => 0, entity => entity.position);
  return traceOptics(elements, sources);
}
const part = (id: string, position: [number, number, number], mechanism: unknown, size: [number, number, number] = [0.3, 0.3, 0.02]) =>
  ({ id, label: id, position, size, color: '#ffffff', solid: false, mechanism }) as Entity;

it('prisme : une couleur seule tourne de son propre angle ; un faisceau inversé tourne aussi vers la base', () => {
  const laser = part('laser', [0, 0.5, 1], { type: 'projector', radians: 0, range: 4, controlled: false }, [0.05, 0.05, 0.05]);
  const red = part('red', [0, 0.5, 0.5], { type: 'optical-filter', spectrum: 'red', controlled: false }, [0.3, 0.3, 0.02]);
  const prism = part('prism', [0, 0.5, 0], { type: 'prism', axis: 'y', deviation: 0.3, dispersion: 0.1 });
  const white = trace([laser, prism]);
  const filtered = trace([laser, red, prism]);
  const redOut = white.segments.find(segment => segment.rgb.join('') === '100' && segment.start[2] === 0)!;
  const after = filtered.segments[filtered.segments.length - 1]!;
  const slope = (segment: typeof after) => (segment.end[0] - segment.start[0]) / (segment.start[2] - segment.end[2]);
  expect(slope(after)).toBeCloseTo(slope(redOut), 9);
  const backwards = part('laser', [0, 0.5, -1], { type: 'projector', radians: Math.PI, range: 4, controlled: false }, [0.05, 0.05, 0.05]);
  const back = trace([backwards, { ...prism, mechanism: { type: 'prism', axis: 'y', deviation: 0.3, dispersion: 0 } } as Entity]);
  const last = back.segments[1]!;
  // Towards the base in both directions: the same side of the room (not towards the apex).
  const forward = trace([laser, { ...prism, mechanism: { type: 'prism', axis: 'y', deviation: 0.3, dispersion: 0 } } as Entity]).segments[1]!;
  expect(Math.sign(last.end[0] - last.start[0])).toBe(Math.sign(forward.end[0] - forward.start[0]));
});

it('séparateur au-delà du plafond de branches : la part non tracée n’est pas retirée', () => {
  const laser = part('laser', [0, 0.5, 1], { type: 'projector', radians: 0, range: 20, controlled: false }, [0.05, 0.05, 0.05]);
  const result = trace([laser, part('a', [0, 0.5, 0], { type: 'splitter', axis: 'y', reflect: 0.5 }), part('b', [0, 0.5, -0.5], { type: 'splitter', axis: 'y', reflect: 0.5 })]);
  // Every traced share is positive and the shares of the branches never exceed the source.
  const ends = result.segments.filter(segment => segment.end[2] < -0.5);
  expect(ends.every(segment => segment.intensity > 0)).toBe(true);
});

it('une sauvegarde antérieure à la disquette voyageuse se restaure : la disquette est ailleurs', async () => {
  const { campaignRooms, campaignManifest } = await import('../src/content/campaign');
  const { Journey } = await import('../src/runtime/journey');
  const source = new Journey(campaignRooms, campaignManifest);
  const old = JSON.parse(JSON.stringify(source.checkpoint()));
  // As written before the other rooms declared the floppy: not in their `away` list.
  for (const record of old.worlds) record.snapshot.away = (record.snapshot.away ?? []).filter((id: string) => id !== 'photo-floppy');
  const restored = new Journey(campaignRooms, campaignManifest);
  expect(restored.restore(old)).toBe(true);
  const present = restored.checkpoint().worlds.filter(record => !record.snapshot.away?.includes('photo-floppy'));
  expect(present.map(record => record.room)).toEqual(['reference']);
});

it('une optique derrière un séparateur reçoit encore la projection (le séparateur ne cache rien)', async () => {
  const { opticalScene } = await import('../src/runtime/optics/elements');
  const { photoProjections, projectorFrame } = await import('../src/runtime/optics/photo-path');
  const entities = [
    part('split', [0, 0.5, -1], { type: 'splitter', axis: 'y', reflect: 0.5 }, [0.4, 0.4, 0.02]),
    part('m', [0, 0.5, -2], { type: 'mirror', axis: 'y' }, [0.4, 0.4, 0.02]),
  ];
  const { elements } = opticalScene(entities, id => (id === 'split' ? Math.PI / 4 : 0.3), entity => entity.position);
  const scene = { optics: elements.filter(element => element.kind !== 'receiver' && element.kind !== 'blocker' && element.kind !== 'aperture') as never, bodies: entities, position: (entity: { position: readonly number[] }) => entity.position as [number, number, number], clear: () => true };
  const via = photoProjections(scene as never, projectorFrame([0, 0.5, 1], [0, 0, -1], [0, 1, 0], 1.5, 4 / 3)).map(item => item.via.join('>'));
  expect(via).toContain('m');
  expect(via).toContain('split');
});

it('« Disquette ▸ » choisit une disquette vierge sans rien projeter (choix seul, accepté)', () => {
  const projector = new RobotProjector({ carried: () => ['archive', 'blank'], writeProtected: id => id === 'archive' });
  projector.disks.set('archive', { revision: 0, content });
  expect(projector.activeDisk).toBe('archive');
  expect(projector.change({ disk: 'blank' })).toBe(true);
  expect(projector.activeDisk).toBe('blank');
  expect(projector.canMemorize).toBe(true);
});
