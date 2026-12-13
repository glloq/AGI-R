import { audioCost } from '../src/content/resources/audio-cost';
import { beforeAll, describe, expect, it } from 'vitest';
import { loadStudioDecor } from '../src/apps/studio-decor';
import { darkRooms } from '../src/content/engine-settings';
import { checkFloorPlan } from '../src/content/floor-plan';
import { complexePlan, complexeRoom, COMPLEXE_CODE } from '../src/content/maps/complexe';
import { noirPlan, noirRoom, NOIR_CODE } from '../src/content/maps/noir';
import { floorPlanSchema } from '../src/content/room';
import { storeyElevation, storeyFall } from '../src/content/floor-plan-storeys';
import { cageShape } from '../src/content/floor-plan-cages';
import { planRoomGroups } from '../src/content/room-groups';
import { fixedPosters } from '../src/content/static-entity';
import { jumpLinks, mainTop } from '../src/runtime/jump-reach';
import { World } from '../src/runtime/world';
import { announcementSeconds, TUNE_DELAY } from '../src/runtime/announcements';
import { successMemory } from '../src/content/puzzle-rewards';
import { roomSchema } from '../src/content/room-migrations';
import { insideCapsule } from '../src/content/capsule';
import { robotStart, startCapsule, withRobotStart } from '../src/apps/robot-settings';
import { applyFloorPlan } from '../src/content/floor-plan';
import { gameLevel } from '../src/content/game-export';
import { soundBarriers, soundPath, spatialSoundGain } from '../src/audio/occlusion';
import { resolvedActionSound } from '../src/audio/action-sounds';
import { ziaReach, ziaSupports } from '../src/runtime/zia-reach';

beforeAll(loadStudioDecor);

function at(world: World, x: number, z: number, heading = 0) {
  world.player[0] = x;
  world.player[2] = z;
  world.heading = heading;
}
const settle = (world: World, seconds = 0.5) => { for (let t = 0; t < seconds * 30; t++) world.step(0, 0, 1 / 30); };

/** Complexe with R-01 set straight on the floor (« Directement en mode robot »), for the tests of its rooms. */
const direct = () => roomSchema.parse(withRobotStart(complexeRoom(), 'direct'));
const drive = (world: World, route: readonly (readonly [number, number])[], until?: () => boolean) => {
  for (const [tx, tz] of route) {
    for (let i = 0; i < 600; i++) {
      if (until?.()) return;
      const [dx, dz] = [tx - world.player[0], tz - world.player[2]];
      const d = Math.hypot(dx, dz);
      if (d < 0.05) break;
      world.step(dx / d, dz / d, 1 / 30);
    }
  }
};

describe('Complexe, carte légère (CX-1)', () => {
  const up = storeyElevation(floorPlanSchema.parse(complexePlan()), 1);

  it('a un accueil sur deux étages, deux portes à bouton vers une salle rouge et une pièce sombre, et reste légère', () => {
    const plan = floorPlanSchema.parse(complexePlan());
    expect(checkFloorPlan(plan)).toEqual([]);
    expect(plan.rooms.map(item => [item.id, item.light, item.storey ?? 0])).toEqual([['accueil', 'warm', 0], ['rouge', 'emergency', 0], ['sombre', 'dark', 0], ['zia', 'cold', 1]]);
    expect(plan.rooms.find(item => item.id === 'zia')).toMatchObject({ x: 0, z: 0, width: 9, depth: 7, height: 4.5 });
    const room = complexeRoom();
    expect(darkRooms(room.floorPlan!, room.entities)).toEqual([false, true, true, false]);
    // The two doors of the hall open by hand: E on the button beside each (a link, no self-opening zone).
    for (const [door, button] of [['porte-rouge', 'bouton-rouge'], ['porte-sombre', 'bouton-sombre']]) {
      expect(plan.doors.find(item => item.id === door)).toMatchObject({ x: 9, kind: 'door', auto: false });
      expect(room.links).toContainEqual(expect.objectContaining({ from: button, to: `plan-door-${door}` }));
      expect(room.entities.some(entity => entity.id === `plan-zone-${door}`)).toBe(false);
    }
    // Far under the former map (275 objects): a light map for an old PC.
    expect(room.entities.length).toBeLessThanOrEqual(130);
    // Several objects of one model (atelier Meshs: « Cet objet seul » or « Tous »).
    expect(room.entities.filter(entity => entity.model === room.entities.find(item => item.id === 'accueil-chaise-1')!.model)).toHaveLength(4);
    // Cables, pipes, floor lines and painted traces; the yellow floor pipe is solid.
    const profiles = (room.routes ?? []).map(route => route.profile);
    for (const profile of ['floor-line', 'cable', 'pipe', 'barrier']) expect(profiles).toContain(profile);
    expect(room.routes!.find(route => route.id === 'tuyau-sol')!.bodies?.length).toBeGreaterThan(0);
    for (const look of ['tray', 'protector']) expect(room.routes!.some(route => route.profile === 'cable' && route.look === look)).toBe(true);
    // « Animer »: the alarm lamp of the red room.
    expect(room.animations?.clips).toHaveLength(1);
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
    expect(world.interact('bouton-rouge')).toBe(true);
    settle(world, 2);
    expect(world.active('plan-door-porte-rouge')).toBe(true);
    // The crate pushed east then south onto the plate.
    const crateAt = () => world.position(world.room.entities.find(entity => entity.id === 'caisse')!);
    for (let push = 0; push < 120 && crateAt()[0] < 12.15; push++) {
      const crate = crateAt();
      at(world, crate[0] - 0.55, crate[2], -Math.PI / 2);
      expect(world.interact('caisse'), `poussée est ${push + 1}`).toBe(true);
    }
    for (let push = 0; push < 120 && !world.active('plaque-rouge'); push++) {
      const crate = crateAt();
      at(world, crate[0], crate[2] - 0.55, Math.PI);
      expect(world.interact('caisse'), `poussée sud ${push + 1}`).toBe(true);
    }
    settle(world, 1);
    expect(world.active('plaque-rouge')).toBe(true);
    // The dark room: its button, then the code shows only under the robot's lamp.
    at(world, 8.4, 4.35, -Math.PI / 2);
    expect(world.interact('bouton-sombre')).toBe(true);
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
    expect(plan.ducts.find(duct => duct.id === 'conduit-chute')!.levels).toEqual([0, 0.4, 0.4]);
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

  it('montre ZIA en trois teintes à l’étage, ses objets comptent pour l’étage, pas pour l’accueil dessous', () => {
    const room = complexeRoom();
    const screens = room.entities.filter(entity => entity.zia);
    expect(screens.map(entity => entity.zia!.tint).sort()).toEqual(['amber', 'blue', 'green']);
    for (const entity of screens) expect(entity.position[1]).toBeGreaterThan(up);
    const zia = planRoomGroups(room)!.groups.find(group => group.id === 'zia')!;
    for (const id of ['zia-ecran-vert', 'zia-ecran-bleu', 'zia-ecran-ambre', 'terminal', 'zia-tremplin']) expect(zia.members).toContain(id);
  });

  it('a trois plateformes de saut à l’étage, que l’aide au saut classe (P-1, P-0)', () => {
    const room = complexeRoom();
    const block = (id: string) => room.entities.find(entity => entity.id === id)!;
    const links = jumpLinks(mainTop(block('saut-marche'))!, room.entities);
    expect(links.find(link => link.to === 'saut-caisse')!.up).toBe('charged');
    const caisse = jumpLinks(mainTop(block('saut-caisse'))!, room.entities);
    expect(caisse.find(link => link.to === 'saut-palier')!.up).toBe('charged');
    expect(caisse.find(link => link.to === 'floor')).toBeDefined();
    expect(links.find(link => link.to === 'floor')!.up).toBe('hop');
  });

  it('joué : R-01 saute de bloc en bloc jusqu’au palier de 48 cm (P-1, P-0)', () => {
    const world = new World(direct());
    world.placeRobot(3.5, 2.9, Math.PI / 2);
    world.player[1] = up;
    let last = -Infinity;
    for (let i = 0, landed = 0; i < 400 && landed < 3; i++) {
      landed = Math.abs(world.player[1] - up - 0.48) < 1e-3 ? landed + 1 : 0;
      const stalled = world.player[0] < last + 1e-4;
      last = world.player[0];
      if (i > 3 && stalled) world.apply({ type: 'jump', power: world.player[1] > up + 0.01 ? 1 : 0 });
      world.step(1, 0, 1 / 30);
    }
    for (let i = 0; i < 20; i++) world.drive(0, 0, 1 / 30);
    expect(world.player[1]).toBeCloseTo(up + 0.48, 2);
  });

  it('joué : la dalle piégée s’effondre, R-01 tombe dans le trou noir et repart du point de reprise ; les autres suivent l’interrupteur (P-3, P-3b)', () => {
    const world = new World(direct());
    const tile = (id: string) => world.position(world.room.entities.find(entity => entity.id === id)!);
    const pit = world.room.entities.find(entity => entity.id === 'zia-trou-noir')!;
    const rest = tile('zia-piege-effondre')[1];
    expect(pit.position[1] - pit.size[1] / 2).toBeCloseTo(up, 3);
    world.placeRobot(1.4, 3.9, 0);
    world.player[1] = up;
    for (let i = 0; i < 40; i++) world.step(0, 0, 1 / 30);
    for (let i = 0; i < 60 && world.player[2] < 4.8; i++) world.step(0, 1, 1 / 30);
    expect(world.player[1] - up).toBeCloseTo(0.07, 2);
    expect(world.falls).toBe(0);
    for (let i = 0; i < 2 * 30; i++) world.step(0, 0, 1 / 30);
    expect(tile('zia-piege-effondre')[1] - up).toBeLessThan(-2);
    expect(world.falls).toBe(1);
    expect(world.player[0]).toBeCloseTo(1.4, 3);
    expect(world.player[2]).toBeCloseTo(3.9, 3);
    expect(world.player[1]).toBeCloseTo(up, 2);
    for (let i = 0; i < 5 * 30; i++) world.step(0, 0, 1 / 30);
    expect(tile('zia-piege-effondre')[1]).toBeCloseTo(rest, 3);
    expect(tile('zia-piege-signal')[1]).toBeCloseTo(rest, 3);
    world.player[0] = 2.15; world.player[2] = 4;
    for (let i = 0; i < 5; i++) world.step(0, 0, 1 / 30);
    expect(tile('zia-piege-apparait')[1] - up).toBeLessThan(-2);
    expect(world.interact('zia-interrupteur-piege')).toBe(true);
    for (let i = 0; i < 2 * 30; i++) world.step(0, 0, 1 / 30);
    expect(tile('zia-piege-signal')[1] - up).toBeLessThan(-2);
    expect(tile('zia-piege-apparait')[1]).toBeCloseTo(rest, 3);
  });

  it('joué : le tremplin de l’étage lance R-01 à 1 m (P-4)', () => {
    const world = new World(direct());
    expect(world.room.entities.find(entity => entity.id === 'zia-tremplin')!.spring?.height).toBe(1);
    world.placeRobot(5, 5.6, Math.PI / 2);
    world.player[1] = up;
    for (let i = 0; i < 30; i++) world.step(0, 0, 1 / 30);
    let top = world.player[1];
    for (let i = 0; i < 90; i++) { world.step(i < 30 ? -1 : 0, 0, 1 / 30); top = Math.max(top, world.player[1]); }
    expect(world.springThrows).toBeGreaterThan(0);
    expect(top - up).toBeGreaterThan(0.95);
  });

  it('joué : la plateforme mobile emmène R-01 par ses deux points avec le cône posé dessus, puis revient (P-2)', () => {
    const world = new World(direct());
    const platform = world.room.entities.find(entity => entity.id === 'zia-plateforme-mobile')!;
    expect(platform.route?.mode).toBe('auto');
    world.placeRobot(0.3, 3, Math.PI / 2);
    world.player[1] = up;
    for (let i = 0; i < 30; i++) world.step(0, 0, 1 / 30);
    expect(world.position(platform)[0]).toBeCloseTo(0.9, 3);
    for (let i = 0; i < 60 && world.player[0] < 0.9; i++) world.step(1, 0, 1 / 30);
    for (let i = 0; i < 11 * 30; i++) world.step(0, 0, 1 / 30);
    const [x, y, z] = world.position(platform);
    const cone = world.position(world.room.entities.find(entity => entity.id === 'zia-plateforme-cone')!);
    expect(cone[0]).toBeCloseTo(1.15 + 2.6, 2);
    expect(cone[2]).toBeCloseTo(2.75 - 0.6, 2);
    expect(x).toBeCloseTo(3.5, 2);
    expect(z).toBeCloseTo(2.4, 2);
    expect(y - up).toBeCloseTo(0.035 + 0.3, 2);
    expect(world.player[1] - up).toBeCloseTo(0.37, 2);
    // Gets off to the south, back on the floor, out of its way: after its wait it comes back.
    for (let i = 0; i < 30; i++) world.step(0, 1, 1 / 30);
    expect(world.player[1]).toBeCloseTo(up, 2);
    for (let i = 0; i < 18 * 30; i++) world.step(0, 0, 1 / 30);
    expect(world.position(platform)[0]).toBeCloseTo(0.9, 2);
  });

  it('joué : la borne d’arcade du mur sud propose tous les mini-jeux, ZIA félicite (MJ-1 à MJ-3)', () => {
    const world = new World(direct());
    const screen = world.room.entities.find(entity => entity.id === 'puzzle-paddle-1-screen')!;
    expect(screen.label).toBe('Borne d’arcade');
    const grid = screen.mechanism?.type === 'terminal' ? screen.mechanism.grid : undefined;
    expect(grid).toMatchObject({ game: 'paddle', window: { frame: 'arcade', size: 'large' } });
    expect(grid?.choice).toHaveLength(18);
    expect(world.room.reactions?.find(reaction => reaction.id === 'zia-borne')?.when).toEqual([{ on: 'turns-on', entity: screen.id }]);
    at(world, screen.position[0], 5.9);
    expect(world.submitAnswer(screen.id, 'raquettes')).toBe('accepted');
  });

  it('joué : les écrans Taquin, Interrupteurs et Tuyaux de l’accueil allument leur voyant (E-7a, E-7b, E-8)', () => {
    const world = new World(direct());
    const screen = world.room.entities.find(entity => entity.id === 'puzzle-pipes-1-screen')!;
    expect(screen.mechanism?.type === 'terminal' && screen.mechanism.grid).toEqual({ game: 'pipes', size: 4, seed: 4127 });
    for (const [game, x, answer] of [['pipes', 7.4, 'tuyaux'], ['lights', 6.5, 'interrupteurs'], ['sliding', 5.6, 'taquin']] as const) {
      expect(world.active(`puzzle-${game}-1-lamp`)).toBe(false);
      at(world, x, 0.75);
      expect(world.submitAnswer(`puzzle-${game}-1-screen`, answer)).toBe('accepted');
      for (let i = 0; i < 10; i++) world.step(0, 0, 1 / 30);
      expect(world.active(`puzzle-${game}-1-lamp`)).toBe(true);
    }
    const reactions = (world as unknown as { reactions?: { memory(id: string): unknown } }).reactions;
    expect(reactions?.memory(successMemory('puzzle-sliding-1-screen'))).toBe(true);
    expect(world.room.memories?.find(memory => memory.id === successMemory('puzzle-sliding-1-screen'))?.label).toBe('Réussi : Écran Taquin');
  });

  it('joué : la caméra de l’accueil voit R-01 et le suit sans dépasser son haut-bas (CM-1)', () => {
    const world = new World(direct());
    const camera = world.room.entities.find(entity => entity.id === 'accueil-camera')!;
    expect(camera.mechanism).toMatchObject({ type: 'security-camera', tilt: 0.35, coneColor: 'amber' });
    world.placeRobot(2.6, 4.8, 0);
    let seen = false;
    for (let i = 0; i < 12 * 30; i++) { world.step(0, 0, 1 / 30); seen ||= world.cameraSees('accueil-camera'); }
    expect(seen).toBe(true);
    const pose = world.cameraPose('accueil-camera')!;
    expect(pose.pitch).toBeGreaterThanOrEqual(0.55 - 0.35 - 1e-6);
    expect(pose.pitch).toBeLessThanOrEqual(0.55 + 0.35 + 1e-6);
  });

  it('montre les presets de surfaces et les lampes suspendues à l’étage (MS-1, MS-3, MS-5)', () => {
    const plan = floorPlanSchema.parse(complexePlan());
    expect(plan.rooms.find(item => item.id === 'zia')).toMatchObject({ floor: { material: 'resin' }, skirting: 'cove', fixtures: { kind: 'pendant' } });
    expect(plan.rooms.find(item => item.id === 'accueil')).toMatchObject({ fixtures: { kind: 'glow' } });
  });
});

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
    const world = new World(direct());
    const supports = ziaSupports(world.room.entities);
    expect(supports.some(support => support.id === 'zia-haut-parleur' && support.kind === 'speaker')).toBe(true);
    world.placeRobot(4.6, 0.75, 0);
    world.player[1] = up;
    settle(world, 0.2);
    expect(ziaReach(supports, world.player, world.room.floorPlan)?.id).toBe('zia-haut-parleur');
    expect(world.interact('zia-haut-parleur')).toBe(true);
    settle(world, 0.2);
    expect(world.announcements().find(item => item.entity.id === 'zia-haut-parleur')?.message).toMatch(/Ici ZIA/);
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

describe('Complexe, écran sur pied (EC-1)', () => {
  it('l’écran sur pied de la salle de ZIA passe trois images, deux secondes chacune (EC-1)', async () => {
    const { flatScreenView } = await import('../src/runtime/zia-screen');
    const screen = complexeRoom().entities.find(entity => entity.id === 'zia-ecran-ambre')!;
    expect(screen.screen?.show).toBe('slides');
    expect([0, 2, 4, 6].map(t => flatScreenView(screen, [0, 0, 0], t).image)).toEqual(['blueprint', 'machine-photo', 'robot-poster', 'blueprint']);
  });
});
