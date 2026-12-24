import { describe, expect, it } from 'vitest';
import { darkRooms } from '../src/content/engine-settings';
import { checkFloorPlan } from '../src/content/floor-plan';
import { complexePlan, complexeRoom, COMPLEXE_CODE } from '../src/content/maps/complexe';
import { floorPlanSchema } from '../src/content/room';
import { storeyElevation, storeyFall } from '../src/content/floor-plan-storeys';
import { cageShape } from '../src/content/floor-plan-cages';
import { fixedPosters } from '../src/content/static-entity';
import { World } from '../src/runtime/world';
import { insideCapsule } from '../src/content/capsule';
import { robotStart, startCapsule } from '../src/apps/robot-settings';
import { applyFloorPlan } from '../src/content/floor-plan';
import { at, settle, direct, drive } from './complexe-kit';
import { use } from './hands-kit';

// Complexe, the crash test map (docs/90 CF-3): one test file per part of the map, as the map itself.
describe('Complexe, carte légère (CX-1)', () => {
  const up = storeyElevation(floorPlanSchema.parse(complexePlan()), 1);

  it('a un accueil sur deux étages, deux portes à bouton vers une salle rouge et une pièce sombre, et reste légère', () => {
    const plan = floorPlanSchema.parse(complexePlan());
    expect(checkFloorPlan(plan)).toEqual([]);
    // Lot ASC-1: the lift's shaft (a room of a core on each storey) apart.
    expect(plan.rooms.filter(item => !item.core).map(item => [item.id, item.light, item.storey ?? 0])).toEqual([['accueil', 'warm', 0], ['rouge', 'emergency', 0], ['sombre', 'dark', 0], ['zia', 'cold', 1], ['reserve', 'dark', 0]]);
    expect(plan.rooms.filter(item => item.core).map(item => item.label)).toEqual(['Ascenseur (rez-de-chaussée)', 'Ascenseur (étage de zia)']);
    expect(plan.rooms.find(item => item.id === 'zia')).toMatchObject({ x: 0, z: 0, width: 9, depth: 7, height: 4.5 });
    const room = complexeRoom();
    expect(darkRooms(room.floorPlan!, room.entities)).toEqual([false, true, true, false, false, false, true]);
    // The two doors of the hall open by hand: E on the button beside each (a link, no self-opening zone).
    for (const [door, button] of [['porte-rouge', 'bouton-rouge'], ['porte-sombre', 'bouton-sombre']]) {
      expect(plan.doors.find(item => item.id === door)).toMatchObject({ x: 9, kind: 'door', auto: false });
      expect(room.links).toContainEqual(expect.objectContaining({ from: button, to: `plan-door-${door}` }));
      expect(room.entities.some(entity => entity.id === `plan-zone-${door}`)).toBe(false);
    }
    // Far under the former map (275 objects): a light map for an old PC.
    // SORTIE-1 : zone d'appel, AGV et drone de la sortie de boîte (le cône de l'étage est retiré).
    // ANIMER-3 : le bras qui salue dans la salle rouge (articulations groupées dans Animer).
    // ASC-1 : l'ascenseur fermé (gaine sur 2 étages, portes, cabine, appels, voyants) : 41 objets.
    // CONDUITS-13 : la pente de conduit-chute (toit d'un seul trait, murs avant la pente, dessous fermé) : 3 de plus.
    // CONDUITS-13c : par conduit, toit à part (caché avec les plafonds) et chaque paroi à part : 4 de plus.
    // TAPIS-1 : deux convoyeurs d’Industrie au milieu du hall (petit et standard).
    // POUSSE-1 : trois cônes poussables dans le hall. RIG-11 : deux boîtes à saisir près du poste
    // de déballage (une main, deux mains). ACT-1/ACT-2 : le mur des actionneurs de l’accueil (levier,
    // manivelle, sélecteur, lecteur et sa carte) : 5 de plus ; ACT-4 : une pédale au sol.
    // CAMERAS-2 : la caméra boule et le dôme tournant de l’accueil. CONVOYEURS-1/2 : 6 de plus.
    // ROBOTS-1 : les quatre robots mobiles de l’accueil. ASC-3 : la cabine d’ascenseur passe de 5 à
    // 18 pièces (façade, 2 vantaux, parois en deux, miroir, panneau, plafonnier) : 13 de plus.
    // PORTEE-1 : la réserve condamnée (murs, porte, bouton, trois objets) : 13 de plus, dont l'export retire l'intérieur.
    // RIG-18 : trois marches humaines et leur palier, 2 de plus.
    expect(room.entities.length).toBeLessThanOrEqual(242);
    // Several objects of one model (atelier Meshs: « Cet objet seul » or « Tous »).
    expect(room.entities.filter(entity => entity.model === room.entities.find(item => item.id === 'accueil-chaise-1')!.model)).toHaveLength(4);
    // Cables, pipes, floor lines and painted traces; the yellow floor pipe is solid.
    const profiles = (room.routes ?? []).map(route => route.profile);
    for (const profile of ['floor-line', 'cable', 'pipe', 'barrier']) expect(profiles).toContain(profile);
    expect(room.routes!.find(route => route.id === 'tuyau-sol')!.bodies?.length).toBeGreaterThan(0);
    for (const look of ['tray', 'protector']) expect(room.routes!.some(route => route.profile === 'cable' && route.look === look)).toBe(true);
    // « Animer »: the alarm lamp of the red room, the unboxing cinematic (SORTIE-1), the waving arm (ANIMER-3), the film of the drone (CAMERA-1).
    expect(room.animations?.clips.map(clip => clip.id)).toContain('sortie-de-boite');
    expect(room.animations?.clips).toHaveLength(4);
    // Posters and plates all in the shared atlas, drawn in one batch.
    const fixed = fixedPosters(room);
    for (const entity of room.entities.filter(item => /^(affiche|plaque-porte)-/.test(item.id))) expect(fixed.has(entity.id), entity.id).toBe(true);
    expect(room.entities.filter(entity => entity.id.startsWith('affiche-accueil-')).length).toBeLessThanOrEqual(5);
  });

  it('départ dans la capsule ouverte devant : vue robot tenue, tête repliée, puis R-01 sort et se redresse (CA-3, CX-2)', () => {
    const room = complexeRoom();
    expect(robotStart(room)).toBe('capsule');
    const capsule = startCapsule(room)!;
    expect(capsule.mechanism).toMatchObject({ type: 'capsule', start: true, opening: 'facade' });
    const world = new World(room);
    expect(world.capsules.starting).toBe('closed');
    expect(insideCapsule(capsule, world.player)).toBe(true);
    expect(world.capsuleView).toBe(true);
    expect(world.body.mode).toBe('compact');
    // A click (or the first move in play) opens it; R-01 drives out east into the hall and stands up (its start mode).
    expect(world.apply({ type: 'capsule-start' })).toBe(true);
    for (let i = 0; i < 2 * 30; i++) world.step(0, 0, 1 / 30);
    expect(world.capsules.starting).toBeUndefined();
    for (let i = 0; i < 3 * 30 && world.capsuleView; i++) world.step(1, 0, 1 / 30);
    for (let i = 0; i < 30; i++) world.step(1, 0, 1 / 30);
    expect(world.capsuleView).toBe(false);
    expect(world.player[0]).toBeGreaterThan(1.3);
    expect(world.body.mode).toBe('tall');
  });

  it('se joue de bout en bout : boutons des portes, caisse sur la plaque, code sous la lampe, cage du tank, terminal, sortie', () => {
    const world = new World(direct());
    settle(world);
    for (const door of ['porte-rouge', 'porte-sombre']) expect(world.active(`plan-door-${door}`)).toBe(false);
    at(world, 8.4, 2.65, -Math.PI / 2);
    expect(use(world, 'bouton-rouge')).toBe(true);
    settle(world, 2);
    expect(world.active('plan-door-porte-rouge')).toBe(true);
    // The crate pushed east then south onto the plate.
    const crateAt = () => world.position(world.room.entities.find(entity => entity.id === 'caisse')!);
    for (let push = 0; push < 120 && crateAt()[0] < 12.15; push++) {
      const crate = crateAt();
      at(world, crate[0] - 0.55, crate[2], -Math.PI / 2);
      expect(use(world, 'caisse'), `poussée est ${push + 1}`).toBe(true);
    }
    for (let push = 0; push < 120 && !world.active('plaque-rouge'); push++) {
      const crate = crateAt();
      at(world, crate[0], crate[2] - 0.55, Math.PI);
      expect(use(world, 'caisse'), `poussée sud ${push + 1}`).toBe(true);
    }
    settle(world, 1);
    expect(world.active('plaque-rouge')).toBe(true);
    // The dark room: its button, then the code shows only under the robot's lamp.
    at(world, 8.4, 4.35, -Math.PI / 2);
    expect(use(world, 'bouton-sombre')).toBe(true);
    settle(world, 2);
    expect(world.active('plan-door-porte-sombre')).toBe(true);
    at(world, 11.4, 5.65);
    settle(world);
    expect(world.active('code-sol')).toBe(false);
    expect(world.apply({ type: 'lamp' })).toBe(true);
    settle(world);
    expect(world.active('code-sol')).toBe(true);
    // Upstairs, the terminal wants that code; the hatch opens.
    world.player[1] = up;
    at(world, 7.9, 3.4);
    expect(world.submitAnswer('terminal', COMPLEXE_CODE)).toBe('accepted');
    settle(world);
    expect(world.canExit(world.room.entities.find(entity => entity.id === 'sortie')!)).toBe(true);
    expect(world.objectiveProgress?.complete).toBe(true);
  });

  it('joué : E replie R-01 devant la cage du tank, les tapis ne tournent qu’à son approche et le montent à l’étage (ES-3 à ES-5)', () => {
    const world = new World(direct());
    const plan = floorPlanSchema.parse(complexePlan());
    const stairs = plan.stairs.find(item => item.id === 'cage')!;
    const belts = world.room.entities.filter(entity => entity.id.startsWith('plan-stairs-cage-volee'));
    expect(belts.length).toBeGreaterThan(0);
    for (const belt of belts) expect(belt.mechanism).toMatchObject({ type: 'conveyor', approach: 1.5 });
    const shape = cageShape(stairs, up);
    world.placeRobot(stairs.x + 0.35, stairs.z, 0);
    world.step(-1, 0, 1 / 60);
    expect(world.apply({ type: 'fold' })).toBe(true);
    expect(world.body.mode).toBe('compact');
    expect(Math.abs(world.beltTravel('plan-stairs-cage-volee-1'))).toBeGreaterThan(0);
    const route: [number, number][] = [];
    for (const flight of shape.flights) {
      const { rect } = flight;
      const [mx, mz] = [rect.x + rect.width / 2, rect.z + rect.depth / 2];
      const ends = { '+x': [[rect.x - 0.15, mz], [rect.x + rect.width + 0.3, mz]], '-x': [[rect.x + rect.width + 0.15, mz], [rect.x - 0.3, mz]], '+z': [[mx, rect.z - 0.15], [mx, rect.z + rect.depth + 0.3]], '-z': [[mx, rect.z + rect.depth + 0.15], [mx, rect.z - 0.3]] }[flight.slope] as [number, number][];
      route.push(...ends);
    }
    route.push([shape.top[0], shape.top[1]]);
    drive(world, route);
    expect(world.player[1]).toBeCloseTo(up, 2);
  });

  it('joué : replié dans le conduit de l’étage, R-01 tombe dans celui de la pièce sombre et en sort ; celui de l’accueil y mène aussi (PL-6c, CD-3)', () => {
    const room = direct();
    const plan = floorPlanSchema.parse(complexePlan());
    expect(storeyFall(plan, plan.portals.find(portal => portal.id === 'chute-sombre')!)).toBeDefined();
    expect(plan.ducts.find(duct => duct.id === 'conduit-chute')).toMatchObject({ levels: [0, 0.4, 0.4], incline: true });
    const fall = new World(room);
    fall.placeRobot(5, 6.3, 0);
    fall.player[1] = up;
    expect(fall.apply({ type: 'mode', mode: 'compact' })).toBe(true);
    for (let i = 0; i < 400 && fall.player[1] > 0.05; i++) fall.step(1, 0, 1 / 30);
    expect(fall.player[1]).toBeLessThan(0.05);
    expect(fall.player[0]).toBeGreaterThan(9);
    // The hall's duct: its hatch opens by itself as R-01 comes (CD-3); it leads into the dark room.
    const wire = { from: 'plan-duct-conduit-sombre-approach-1', to: 'plan-duct-conduit-sombre-hatch-1' };
    expect(room.links).toContainEqual(expect.objectContaining(wire));
    expect(applyFloorPlan(room, room.floorPlan!).links.filter(link => link.from === wire.from)).toHaveLength(1);
    const crawl = new World(room);
    crawl.placeRobot(6.4, 6.3, -Math.PI / 2);
    expect(crawl.apply({ type: 'mode', mode: 'compact' })).toBe(true);
    drive(crawl, [[12.6, 6.3]]);
    expect(crawl.player[0]).toBeGreaterThan(12.3);
    expect(crawl.disconnections).toBe(0);
  });

  it('montre les presets de surfaces et les lampes suspendues à l’étage (MS-1, MS-3, MS-5)', () => {
    const plan = floorPlanSchema.parse(complexePlan());
    expect(plan.rooms.find(item => item.id === 'zia')).toMatchObject({ floor: { material: 'resin' }, skirting: 'cove', fixtures: { kind: 'pendant' } });
    expect(plan.rooms.find(item => item.id === 'accueil')).toMatchObject({ fixtures: { kind: 'glow' } });
  });
});
