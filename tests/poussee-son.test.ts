import { afterEach, describe, expect, it, vi } from 'vitest';
import { SCRAPE_FULL_SPEED, SCRAPE_RECIPES, scrapeLevel } from '../src/audio/scrape';
import { SoundPlayer } from '../src/audio/sound-player';
import { coverAt, floorCovers } from '../src/content/floor-cover';
import { CONES } from './fixtures/maps/complexe-valides-accueil/75-cones';
import { entityFamily, familySound, materialSoundRefs, SOUND_FAMILIES } from '../src/content/material-sounds';
import { createClosedRoom } from '../src/content/room-builder';
import { roomDocumentSchema, type Entity, type Room } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { renameSounds } from '../src/content/sound-compile';
import { soundsForPlay } from '../src/content/sound-export';
import { slotLoops, slotTakesSilence, slotValue, withSlot, type SoundSlot } from '../src/apps/sound-editor/sound-slots';
import { World } from '../src/runtime/world';
import { at, directAccueil, settle } from './complexe-kit';
import { fakeAudioContext } from './fake-audio';

const dt = 1 / 30;
const crate = (over: object = {}) => ({ id: 'caisse', label: 'caisse', position: [0, 0.2, -1], size: [0.4, 0.4, 0.4], color: '#996633', solid: true, mechanism: { type: 'push-block', weight: 5 }, ...over });
/** R-01 at the middle, facing −z, the crate ahead, a thin metal plate further on. */
function pushRoom(over: object = {}, more: object[] = []) {
  const shell = createClosedRoom('sons', 'Sons', { width: 12, depth: 12, height: 3 });
  return roomSchema.parse({ ...shell, spawn: [0, 0, 0], entities: [...shell.entities, crate(over), ...more], links: [] });
}
const under = (world: World, covers: readonly Entity[]) => {
  const rubbing = world.rubbing;
  if (!rubbing) return undefined;
  const [x, y, z] = world.position(rubbing.block);
  return entityFamily(coverAt(covers, x, y - rubbing.block.size[1] / 2, z) ?? rubbing.floor);
};

afterEach(() => vi.unstubAllGlobals());

describe('bruit d’une caisse poussée selon le sol (docs/228)', () => {
  it('chaque sol a son frottement, sourd et discret, qui suit la vitesse et la distance', () => {
    expect(Object.keys(SCRAPE_RECIPES).sort()).toEqual([...SOUND_FAMILIES].sort());
    expect(new Set(Object.values(SCRAPE_RECIPES).map(recipe => JSON.stringify(recipe))).size).toBe(SOUND_FAMILIES.length);
    for (const recipe of Object.values(SCRAPE_RECIPES)) expect(recipe.cutoff).toBeLessThan(1000);
    expect(scrapeLevel('wood', 0).gain).toBe(0);
    expect(scrapeLevel('wood', 0.2).gain).toBeLessThan(scrapeLevel('wood', SCRAPE_FULL_SPEED).gain);
    expect(scrapeLevel('wood', 5).gain).toBeCloseTo(SCRAPE_RECIPES.wood.gain);
    expect(scrapeLevel('wood', 1, 0.5).gain).toBeCloseTo(SCRAPE_RECIPES.wood.gain / 2);
  });

  it('le monde dit la caisse que R-01 pousse, sa vitesse et ce qu’elle a sous elle ; rien quand elle est arrêtée', () => {
    const world = new World(pushRoom({}, [{ id: 'tole', label: 'tole', position: [0, 0.02, -4], size: [3, 0.04, 3], color: '#888888', solid: true, surface: { material: 'tread-plate' } }]));
    world.heading = 0;
    expect(world.rubbing).toBeUndefined();
    const heard = new Set<string>();
    for (let tick = 0; tick < 260; tick++) {
      world.drive(1, 0, dt);
      const rubbing = world.rubbing;
      if (rubbing) { expect(rubbing.block.id).toBe('caisse'); expect(rubbing.speed).toBeLessThan(0.6); heard.add(entityFamily(rubbing.floor)); }
    }
    expect([...heard]).toEqual(['concrete', 'metal']);
    for (let tick = 0; tick < 30; tick++) world.drive(0, 0, dt);
    expect(world.rubbing).toBeUndefined();
  });

  it('une caisse lâchée qui glisse encore frotte ; en l’air, elle ne frotte pas', () => {
    const world = new World(pushRoom({ physics: { material: 'ice', mass: 5, inertia: 1, gravity: true } }));
    for (let tick = 0; tick < 90; tick++) world.drive(1, 0, dt);
    expect(world.rubbing).toBeDefined();
    let glided = 0;
    for (let tick = 0; tick < 60; tick++) { world.drive(-1, 0, dt); if ((world.rubbing?.speed ?? 0) > 0) glided++; }
    expect(glided).toBeGreaterThan(0);
    const falling = new World(pushRoom({ position: [0, 2, -1], physics: { gravity: true } }));
    for (let tick = 0; tick < 8; tick++) { falling.drive(0, 0, dt); expect(falling.rubbing).toBeUndefined(); }
  });

  it('une seule voix, créée à la première poussée, qui suit le sol ; rendue à l’arrêt, et rien sans le son', () => {
    const { FakeContext, counts } = fakeAudioContext();
    vi.stubGlobal('AudioContext', FakeContext);
    const muted = new SoundPlayer(() => false);
    muted.scrape('metal', 0.4);
    expect(muted.scrapingKind).toBeUndefined();
    const player = new SoundPlayer(() => true);
    player.scrape(undefined);
    expect(counts.nodes).toBe(0);
    player.scrape('metal', 0.4);
    const { bufferSources, oscillators, nodes } = counts;
    expect([bufferSources, oscillators, player.scrapingKind]).toEqual([1, 0, 'metal']);
    player.scrape('carpet', 0.4);
    player.scrape('carpet', 0.1);
    expect([counts.nodes, player.scrapingKind]).toEqual([nodes + 1, 'carpet']);
    // The tracks keep their own voice.
    player.roll('metal', 1);
    expect([player.rollingKind, player.scrapingKind]).toEqual(['metal', 'carpet']);
    player.scrape(undefined);
    expect(player.scrapingKind).toBeUndefined();
    const { alive } = counts;
    player.stop();
    expect(alive - counts.alive).toBe(12);
  });

  it('Complexe : le cône de gauche frotte sur la moquette, les deux autres sur la tôle posée dans l’accueil', () => {
    const heard = CONES.map(id => {
      const room = directAccueil();
      const world = new World(room);
      const cone = world.bodies.find(body => body.id === id)!;
      const [x, , z] = world.position(cone);
      at(world, x, z + 0.7);
      settle(world);
      const families = new Set<string | undefined>();
      for (let tick = 0; tick < 60; tick++) { world.drive(1, 0, dt); families.add(under(world, floorCovers(room.entities))); }
      families.delete(undefined);
      return [...families];
    });
    expect(heard).toEqual([['metal'], ['carpet'], ['metal']]);
  });

  it('Sons › Robot : un son choisi ou « Aucun son » par sol, gardé par le niveau, l’export et les renommages', () => {
    const slot: SoundSlot = { at: 'family', family: 'metal', use: 'push' };
    expect(slotLoops(slot) && slotTakesSilence(slot)).toBe(true);
    const base = createClosedRoom('sons', 'Sons', { width: 4, depth: 4, height: 2.4 });
    const room = { ...base, settings: { ...base.settings, soundLibrary: { 'son-frotte': { label: 'Frotte', base: 'thud', recipe: { pitch: 1, gain: 1 } } } } } as Room;
    const own = withSlot(room, slot, 'son-frotte');
    expect(familySound(own, 'metal', 'push')).toBe('son-frotte');
    expect(materialSoundRefs(own)).toEqual(['son-frotte']);
    expect(soundsForPlay(own).room.settings?.soundLibrary?.['son-frotte']).toBeDefined();
    expect(renameSounds(own, new Map([['son-frotte', 'son-autre']])).settings?.materialSounds?.metal?.push).toBe('son-autre');
    const none = withSlot(own, slot, 'silent');
    expect(slotValue(none, slot)).toBe('silent');
    expect(materialSoundRefs(none)).toEqual([]);
    expect(roomDocumentSchema.safeParse(none).success).toBe(true);
    expect(roomDocumentSchema.safeParse(withSlot(room, slot, 'son-absent')).success).toBe(false);
    expect(withSlot(none, slot, undefined).settings?.materialSounds).toBeUndefined();
    // The other uses still refuse silence.
    expect(slotTakesSilence({ at: 'family', family: 'metal', use: 'roll' })).toBe(false);
  });
});
