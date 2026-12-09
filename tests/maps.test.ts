import { beforeAll, describe, expect, it } from 'vitest';
import { loadStudioDecor } from '../src/apps/studio-decor';
import { darkRooms } from '../src/content/engine-settings';
import { checkFloorPlan } from '../src/content/floor-plan';
import { complexePlan, complexeRoom, COMPLEXE_CODE } from '../src/content/maps/complexe';
import { noirPlan, noirRoom, NOIR_CODE } from '../src/content/maps/noir';
import { floorPlanSchema, ROOM_LIMITS } from '../src/content/room';
import { fixedPosters } from '../src/content/static-entity';
import { compileLevel } from '../src/content/level-manifest';
import { World } from '../src/runtime/world';

beforeAll(loadStudioDecor);

function at(world: World, x: number, z: number, heading = 0) {
  world.player[0] = x;
  world.player[2] = z;
  world.heading = heading;
}
const settle = (world: World, seconds = 0.5) => { for (let t = 0; t < seconds * 30; t++) world.step(0, 0, 1 / 30); };

describe('Complexe (EX-1)', () => {
  it('a six pièces valides en cinq modes d’éclairage (le sas reprend les néons du couloir), sous le budget « PC modeste »', () => {
    const plan = floorPlanSchema.parse(complexePlan());
    expect(checkFloorPlan(plan)).toEqual([]);
    expect(plan.rooms.map(room => room.light ?? 'thème')).toEqual(['warm', 'cold', 'dim', 'emergency', 'dark', 'cold']);
    const room = complexeRoom();
    // Pénombre, secours et noir sont sombres ; la réserve noire n’a aucune lampe.
    expect(darkRooms(room.floorPlan!, room.entities)).toEqual([false, false, true, true, true, false]);
    expect(room.entities.some(entity => entity.id.startsWith('plan-lamp-') && entity.position[0] > 0 && entity.position[0] < 6 && entity.position[2] > 0)).toBe(false);
    // Câbles, tuyaux et lignes au sol ; le tuyau jaune au sol est solide.
    const profiles = (room.routes ?? []).map(route => route.profile);
    for (const profile of ['floor-line', 'cable', 'pipe']) expect(profiles).toContain(profile);
    expect(room.routes!.find(route => route.id === 'tuyau-sol')!.bodies?.length).toBeGreaterThan(0);
    // « Animer » : deux ambiances en boucle.
    expect(room.animations?.clips.map(clip => clip.id).sort()).toHaveLength(2);
    // Plusieurs objets du même modèle (atelier Meshs : « Cet objet seul » ou « Tous »).
    expect(room.entities.filter(entity => entity.model === room.entities.find(item => item.id === 'accueil-chaise-1')!.model)).toHaveLength(4);
  });

  it('a des affiches dans chaque pièce, toutes fusionnées par le jeu, en gardant de la place sous la limite d’objets', () => {
    const room = complexeRoom();
    const posters = room.entities.filter(entity => entity.id.startsWith('affiche-'));
    // La moitié des 103 qui faisaient ramer la Qualité à 30 FPS ; chacune une affiche AGI-R différente.
    expect(posters).toHaveLength(51);
    expect(new Set(posters.map(entity => entity.mechanism?.type === 'decal' && entity.mechanism.texture)).size).toBe(51);
    expect(posters.every(entity => entity.mechanism?.type === 'decal' && entity.mechanism.texture?.startsWith('img-poster-'))).toBe(true);
    expect(room.entities.length).toBeLessThanOrEqual(ROOM_LIMITS.entities - 8);
    for (const id of ['accueil', 'couloir', 'serveurs', 'chaufferie', 'reserve', 'sas']) expect(posters.some(entity => entity.id.startsWith(`affiche-${id}-`))).toBe(true);
    // Fixes et nommées nulle part : le jeu les dessine en un seul lot depuis l’atlas commun.
    const fixed = fixedPosters(room);
    expect(posters.every(entity => fixed.has(entity.id))).toBe(true);
    expect(compileLevel(room).counts.statics).toBeGreaterThanOrEqual(posters.length);
  });

  it('se joue de bout en bout : couloir, disjoncteur, caisse sur la plaque, code sous la lampe, sortie', () => {
    const world = new World(complexeRoom());
    settle(world);
    expect(world.active('plan-door-porte-couloir')).toBe(false);
    at(world, -0.6, -2.3);
    expect(world.interact('interrupteur-couloir')).toBe(true);
    settle(world, 2);
    expect(world.active('plan-door-porte-couloir')).toBe(true);
    // Le disjoncteur sur le sol surélevé ouvre la chaufferie.
    world.player[1] = 0.3;
    at(world, 5.2, -4.6, -Math.PI / 2);
    expect(world.interact('disjoncteur')).toBe(true);
    settle(world, 2);
    expect(world.active('plan-door-porte-chaufferie')).toBe(true);
    world.player[1] = 0;
    // Caisse poussée vers l’est puis le sud jusqu’à la plaque.
    const crateAt = () => world.position(world.room.entities.find(entity => entity.id === 'caisse')!);
    for (let push = 0; push < 120 && crateAt()[0] < 10.35; push++) {
      const crate = crateAt();
      at(world, crate[0] - 0.55, crate[2], -Math.PI / 2);
      expect(world.interact('caisse'), `poussée est ${push + 1}`).toBe(true);
    }
    for (let push = 0; push < 120 && !world.active('plaque-sas'); push++) {
      const crate = crateAt();
      at(world, crate[0], crate[2] - 0.55, Math.PI);
      expect(world.interact('caisse'), `poussée sud ${push + 1}`).toBe(true);
    }
    settle(world, 1);
    expect(world.active('plaque-sas')).toBe(true);
    settle(world, 2);
    expect(world.active('plan-door-porte-sas')).toBe(true);
    // Réserve noire : le code n’apparaît que sous la lampe du robot.
    at(world, 2, 2);
    settle(world);
    expect(world.active('code-sol')).toBe(false);
    expect(world.apply({ type: 'lamp' })).toBe(true);
    settle(world);
    expect(world.active('code-sol')).toBe(true);
    at(world, 11, 1.6);
    expect(world.submitAnswer('terminal', COMPLEXE_CODE)).toBe('accepted');
    settle(world);
    expect(world.canExit(world.room.entities.find(entity => entity.id === 'sortie')!)).toBe(true);
    expect(world.objectiveProgress?.complete).toBe(true);
  });
});

describe('Noir (EX-2)', () => {
  it('n’a aucune lampe : toutes ses pièces sont en noir complet', () => {
    const plan = floorPlanSchema.parse(noirPlan());
    expect(checkFloorPlan(plan)).toEqual([]);
    const room = noirRoom();
    expect(room.entities.filter(entity => entity.mechanism?.type === 'light')).toEqual([]);
    expect(darkRooms(room.floorPlan!, room.entities)).toEqual([true, true, true, true]);
  });

  it('se joue de bout en bout : câble guide, capteur sous la lampe, code au mur, sortie', () => {
    const world = new World(noirRoom());
    settle(world);
    at(world, -0.8, 2.3, Math.PI);
    expect(world.interact('interrupteur-quai')).toBe(true);
    settle(world, 2);
    expect(world.active('plan-door-porte-pompes')).toBe(true);
    // Le capteur ne voit que la lampe du robot.
    at(world, 4.5, -5.6, 0);
    settle(world);
    expect(world.active('capteur')).toBe(false);
    expect(world.apply({ type: 'lamp' })).toBe(true);
    settle(world, 1);
    expect(world.active('capteur')).toBe(true);
    settle(world, 2);
    expect(world.active('plan-door-porte-local')).toBe(true);
    // Le code au mur apparaît sous la lampe.
    at(world, 1.5, -6.4, 0);
    settle(world);
    expect(world.active('code-mur')).toBe(true);
    at(world, 9, -5.9, 0);
    expect(world.submitAnswer('terminal', NOIR_CODE)).toBe('accepted');
    settle(world);
    expect(world.canExit(world.room.entities.find(entity => entity.id === 'sortie')!)).toBe(true);
    expect(world.objectiveProgress?.complete).toBe(true);
  });
});
