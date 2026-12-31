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
    // The lift and the sealed store left with what is validated (docs/178).
    expect(plan.rooms.map(item => [item.id, item.light, item.storey ?? 0])).toEqual([['accueil', 'warm', 0], ['rouge', 'emergency', 0], ['sombre', 'dark', 0], ['zia', 'cold', 1], ['grand-hall', 'cold', 0], ['perche', 'warm', 0]]);
    expect(plan.rooms.find(item => item.id === 'zia')).toMatchObject({ x: 0, z: 0, width: 9, depth: 7, height: 4.5 });
    const room = complexeRoom();
    expect(darkRooms(room.floorPlan!, room.entities)).toEqual([false, true, true, false, false, false]);
    // The two doors of the hall open by hand: E on the button beside each (a link, no self-opening zone).
    for (const [door, button] of [['porte-rouge', 'bouton-rouge'], ['porte-sombre', 'bouton-sombre']]) {
      expect(plan.doors.find(item => item.id === door)).toMatchObject({ x: 9, kind: 'door', auto: false });
      expect(room.links).toContainEqual(expect.objectContaining({ from: button, to: `plan-door-${door}` }));
      expect(room.entities.some(entity => entity.id === `plan-zone-${door}`)).toBe(false);
    }
    // What is validated leaves the map (docs/178): 242 objects before COMPLEXE-3, 153 after COMPLEXE-4, 129 after COMPLEXE-6, 147 with the eleven puzzle tables (docs/194) and the props of the hands (docs/193), 157 with the platform on jacks (docs/195) and the drill a table starts (TABLES-2), 204 with the tall hall and the room set high (PIECES-23), 222 with the garland of eighteen lamps (docs/209), 244 with the duct that climbs from the tall hall to ZIA's storey (CONDUITS-15), 251 with the curved belt of the tall hall (docs/223), the sign of the programme (VALEURS-1) and the vacuum cleaner that goes round (ROBOTS-2): the guard went from 250 to 260 then (PR 624; the engine takes 250 a view, 1 200 a level, docs/180). A new part adds its
    // few objects under this limit; a validated one goes to tests/fixtures/maps/complexe-valides/.
    expect(room.entities.length).toBeLessThanOrEqual(260);
    // Several objects of one model (atelier Meshs: « Cet objet seul » or « Tous »).
    expect(room.entities.filter(entity => entity.model === room.entities.find(item => item.id === 'accueil-chaise-1')!.model)).toHaveLength(4);
    // Cables, pipes, floor lines and painted traces; the yellow floor pipe is solid.
    const profiles = (room.routes ?? []).map(route => route.profile);
    for (const profile of ['floor-line', 'cable', 'pipe', 'barrier']) expect(profiles).toContain(profile);
    expect(room.routes!.find(route => route.id === 'tuyau-sol')!.bodies?.length).toBeGreaterThan(0);
    for (const look of ['tray', 'protector']) expect(room.routes!.some(route => route.profile === 'cable' && route.look === look)).toBe(true);
    // « Animer »: the alarm lamp of the red room, CLERK looking for the next in line (CLERK-2), the goodbye of the Z-PET (docs/199) the orange arm (JOINTS-1), and the barrier and the blade of the room set high, the slab of ZIA's storey (docs/224).
    // The dog that listens at the end of its way and the vacuum cleaner that shakes itself (docs/238).
    expect(room.animations?.clips).toHaveLength(10);
    // R-01 leaves its capsule with free arms: the unboxing station is validated (docs/178).
    expect(room.settings?.trainee).toBeUndefined();
    expect(room.settings?.capabilities?.gripper).toBe('start');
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

  it('étage au-dessus de la capsule de départ : R-01 y garde sa vue, la capsule ne tient la vue robot qu’à sa hauteur', () => {
    const room = complexeRoom();
    const [x, , z] = startCapsule(room)!.position;
    const world = new World(room);
    expect(world.capsuleView).toBe(true);
    // ZIA's storey, right above the capsule, where the drill's line begins (greg 2026-12-28).
    world.player.splice(0, 3, x, up, z);
    expect(world.capsuleView).toBe(false);
  });

  it('se joue de bout en bout : boutons des portes, passage en salle rouge, code sous la lampe, cage du tank, terminal, sortie', () => {
    const world = new World(direct());
    settle(world);
    for (const door of ['porte-rouge', 'porte-sombre']) expect(world.active(`plan-door-${door}`)).toBe(false);
    at(world, 8.4, 2.65, -Math.PI / 2);
    expect(use(world, 'bouton-rouge')).toBe(true);
    settle(world, 2);
    expect(world.active('plan-door-porte-rouge')).toBe(true);
    // R-01 seen in the red room: ZIA and Bleu hear of it (docs/178, in place of the plate).
    expect(world.active('rouge-presence')).toBe(false);
    at(world, 10.5, 1.75);
    settle(world, 1);
    expect(world.active('rouge-presence')).toBe(true);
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
    // The hall's duct leads into the dark room once CLERK has opened its hatch (docs/197); its wire outlives a change of the plan.
    const wire = { from: 'clerk-guichet', to: 'plan-duct-conduit-sombre-hatch-1' };
    expect(applyFloorPlan(room, room.floorPlan!).links.filter(link => link.from === wire.from && link.to === wire.to)).toHaveLength(1);
    const crawl = new World(room);
    crawl.placeRobot(0.45, 4.68, 0);
    expect(crawl.apply({ type: 'interact', entity: 'clerk-formulaire' })).toBe(true);
    crawl.placeRobot(1.4, 4.6, 0);
    crawl.step(0, 0, 1 / 30);
    expect(crawl.apply({ type: 'interact', entity: 'clerk-guichet' })).toBe(true);
    for (let i = 0; i < 8 * 30; i++) crawl.step(0, 0, 1 / 30);
    crawl.placeRobot(6.4, 6.3, -Math.PI / 2);
    expect(crawl.apply({ type: 'mode', mode: 'compact' })).toBe(true);
    drive(crawl, [[9.5, 6.3], [12.6, 6.3]]);
    expect(crawl.player[0]).toBeGreaterThan(12.3);
    expect(crawl.disconnections).toBe(0);
  });

  it('montre les presets de surfaces et les lampes suspendues à l’étage (MS-1, MS-3, MS-5)', () => {
    const plan = floorPlanSchema.parse(complexePlan());
    expect(plan.rooms.find(item => item.id === 'zia')).toMatchObject({ floor: { material: 'resin' }, skirting: 'cove', fixtures: { kind: 'pendant' } });
    expect(plan.rooms.find(item => item.id === 'accueil')).toMatchObject({ fixtures: { kind: 'glow' } });
  });
});
