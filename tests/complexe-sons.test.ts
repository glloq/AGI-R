import { audioCost } from '../src/content/resources/audio-cost';
import { describe, expect, it } from 'vitest';
import { complexePlan, complexeRoom } from '../src/content/maps/complexe';
import { floorPlanSchema } from '../src/content/room';
import { storeyElevation } from '../src/content/floor-plan-storeys';
import { World } from '../src/runtime/world';
import { announcementSeconds, TUNE_DELAY } from '../src/runtime/announcements';
import { gameLevel } from '../src/content/game-export';
import { soundBarriers, soundPath, spatialSoundGain } from '../src/audio/occlusion';
import { resolvedActionSound } from '../src/audio/action-sounds';
import { ziaReach, ziaSupports } from '../src/runtime/zia-reach';
import { settle, direct } from './complexe-kit';
import { use } from './hands-kit';

// Complexe, the crash test map (docs/90 CF-3): one test file per part of the map, as the map itself.
describe('Complexe, carte légère : l’atelier Sons (SO-7)', () => {
  const up = storeyElevation(floorPlanSchema.parse(complexePlan()), 1);

  it('a une variante sur la poussée des cartons, gardée à l’export, dans le budget audio de « PC modeste »', () => {
    const room = complexeRoom();
    expect(resolvedActionSound(room, 'push')).toBe('son-carton');
    expect(Object.keys(gameLevel(room).room.settings?.soundLibrary ?? {})).toContain('son-carton');
    // Audio v2: the sounds of machines and the composed click stay within « PC modeste » (8 sounds, 3 Kio).
    const cost = audioCost(room);
    expect(cost.recipes).toBeLessThanOrEqual(8);
    expect(cost.kib).toBeLessThanOrEqual(3);
  });

  it('audio v2 : tapis de la cage en son de machine, bouton rouge en son composé, tous gardés pour le jeu', () => {
    const room = complexeRoom();
    const belts = room.entities.filter(entity => entity.id.startsWith('plan-stairs-cage-volee-') && entity.soundEvents);
    expect(belts.length).toBe(1);
    for (const belt of belts) expect(belt.soundEvents).toEqual({ start: 'son-tapis-depart', run: 'son-tapis-marche', stop: 'son-tapis-arret' });
    expect(room.settings?.soundLibrary?.['son-bouton-relais']?.parts?.[0]).toEqual({ ref: 'click', repeat: 2, every: 0.07 });
    const played = gameLevel(room).room;
    expect(Object.keys(played.settings?.soundLibrary ?? {}).sort()).toEqual(['son-bouton-relais', 'son-carton', 'son-tapis-arret', 'son-tapis-depart', 'son-tapis-marche']);
    expect(played.entities.find(entity => entity.id === 'bouton-rouge')?.soundCues?.click).toBe('son-bouton-relais');
  });

  it('joué : le jingle d’accueil sonne une seule fois, au départ, sans sous-titre (SO-U4 : le type « ambiance » du Plan sonore)', () => {
    const world = new World(direct());
    let rings = 0;
    let was = false;
    for (let t = 0; t < 12 * 30; t++) {
      world.step(0, 0, 1 / 30);
      const now = world.active('accueil-jingle');
      if (now && !was) rings++;
      was = now;
      expect(world.announcements().some(item => item.entity.id === 'accueil-jingle')).toBe(false);
    }
    expect(rings).toBe(1);
  });

  it('le jingle d’accueil est un carillon en rythme, gardé à l’export pour le jeu (SO-M3)', () => {
    const jingle = gameLevel(complexeRoom()).room.entities.find(entity => entity.id === 'accueil-jingle')!;
    const mechanism = jingle.mechanism?.type === 'speaker' ? jingle.mechanism : undefined;
    expect(mechanism?.tones).toBe('4247');
    expect(mechanism?.tune).toMatchObject({ instrument: 'carillon', beats: [1, 1, 1, 2] });
    // Five beats at 110 a minute after the chime: the ambience speaker stays on that long.
    expect(announcementSeconds(mechanism!)).toBeCloseTo(TUNE_DELAY + 5 * 60 / 110 + 0.4);
  });

  it('joué : la ventilation de l’étage sonne au départ puis toutes les 10 s, sans sous-titre ; à 20 % derrière son mur ou sous son plancher, plus du tout de loin', () => {
    const world = new World(direct());
    let rings = 0;
    let was = false;
    for (let t = 0; t < 21 * 30; t++) {
      world.step(0, 0, 1 / 30);
      const now = world.active('zia-ventilation');
      if (now && !was) rings++;
      was = now;
      expect(world.announcements().some(item => item.entity.id === 'zia-ventilation')).toBe(false);
    }
    expect(rings).toBe(3);
    const room = world.room;
    const hum = room.entities.find(entity => entity.id === 'zia-ventilation')!;
    const barriers = soundBarriers(room.entities);
    const closed = () => false;
    const inside = spatialSoundGain(hum, [6, up + 0.5, 4], barriers, closed);
    const behind = spatialSoundGain(hum, [10.5, up + 0.5, 3], barriers, closed);
    expect(inside).toBeGreaterThan(0.5);
    // Through the east wall of her room: 20 % of what the distance leaves.
    expect(behind).toBeGreaterThan(0);
    expect(behind).toBeLessThanOrEqual(0.2);
    expect(spatialSoundGain(hum, [-12, 0.5, -10], barriers, closed)).toBe(0);
    // SO-U9: clear in her room, muffled behind its wall.
    expect(soundPath(hum, [6, up + 0.5, 4], barriers, closed).muffled).toBe(false);
    expect(soundPath(hum, [10.5, up + 0.5, 3], barriers, closed).muffled).toBe(true);
    expect(soundPath(hum, [-12, 0.5, -10], barriers, closed)).toEqual({ gain: 0, muffled: false });
    // SO-U10: under her room, in the hall, it comes through the floor, at 20 % and muffled.
    const below = new World(direct());
    below.placeRobot(8, 5, 0);
    const under = soundPath(hum, below.player, barriers, closed);
    const distance = Math.hypot(hum.position[0] - below.player[0], hum.position[1] - below.player[1], hum.position[2] - below.player[2]);
    expect(under.muffled).toBe(true);
    expect(under.gain).toBeGreaterThan(0.05);
    expect(under.gain).toBeCloseTo(0.2 * (1 - distance / 9));
    // The author may let the floor through, or shut it.
    expect(soundPath({ ...hum, soundTransmission: { wall: 0.2, openDoor: 1, floor: 1 } }, below.player, barriers, closed).muffled).toBe(false);
    expect(soundPath({ ...hum, soundTransmission: { wall: 0.2, openDoor: 1, floor: 0 } }, below.player, barriers, closed).gain).toBe(0);
  });

  it('joué : le jingle s’entend clair dans l’accueil, assourdi dans la salle rouge et derrière la cage du tank (SO-U9)', () => {
    const room = direct();
    const barriers = soundBarriers(room.entities);
    // The jingle of the hall: clear in the hall, muffled behind the walls of the tank's stairwell and
    // in the red room behind its wall.
    const jingle = room.entities.find(entity => entity.id === 'accueil-jingle')!;
    expect(soundPath(jingle, [6, 0, 4], barriers, () => false).muffled).toBe(false);
    expect(soundPath(jingle, [3, 0, 3.2], barriers, () => false).muffled).toBe(false);
    expect(soundPath(jingle, [1, 0, 1], barriers, () => false).muffled).toBe(true);
    const red = soundPath(jingle, [11, 0, 2.6], barriers, () => false);
    expect(red.muffled).toBe(true);
    expect(red.gain).toBeGreaterThan(0.05);
    // The door of the red room, heard from the hall through the wall beside it.
    const door = room.entities.find(entity => entity.id === 'plan-door-porte-rouge')!;
    expect(soundPath(door, [door.position[0] - 0.6, 0, door.position[2]], barriers, () => false).muffled).toBe(false);
    const zia = room.entities.find(entity => entity.id === 'zia-haut-parleur')!;
    expect(soundPath(zia, [6, up, 3], barriers, () => false).muffled).toBe(false);
  });

  it('joué : le haut-parleur de ZIA est un support de sa boîte et parle quand R-01 appuie sur E', () => {
    // Out of its straitjacket: a hand presses at this height, not the head.
    const { trainee: _trainee, ...settings } = direct().settings!;
    void _trainee;
    const world = new World({ ...direct(), settings });
    const supports = ziaSupports(world.room.entities);
    expect(supports.some(support => support.id === 'zia-haut-parleur' && support.kind === 'speaker')).toBe(true);
    world.placeRobot(4.6, 0.75, 0);
    world.player[1] = up;
    settle(world, 0.2);
    expect(ziaReach(supports, world.player, world.room.floorPlan)?.id).toBe('zia-haut-parleur');
    // At a man's height: standing.
    world.body.mode = 'humanoid';
    expect(use(world, 'zia-haut-parleur')).toBe(true);
    settle(world, 0.2);
    expect(world.announcements().find(item => item.entity.id === 'zia-haut-parleur')?.message).toMatch(/Ici ZIA/);
  });
});
