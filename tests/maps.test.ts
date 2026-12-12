import { beforeAll, describe, expect, it } from 'vitest';
import { loadStudioDecor } from '../src/apps/studio-decor';
import { darkRooms } from '../src/content/engine-settings';
import { checkFloorPlan } from '../src/content/floor-plan';
import { complexePlan, complexeRoom, COMPLEXE_CODE } from '../src/content/maps/complexe';
import { noirPlan, noirRoom, NOIR_CODE } from '../src/content/maps/noir';
import { floorPlanSchema, ROOM_LIMITS } from '../src/content/room';
import { storeyElevation, storeyFall } from '../src/content/floor-plan-storeys';
import { cageShape } from '../src/content/floor-plan-cages';
import { planRoomGroups } from '../src/content/room-groups';
import { fixedPosters } from '../src/content/static-entity';
import { compileLevel } from '../src/content/level-manifest';
import { jumpLinks, mainTop } from '../src/runtime/jump-reach';
import { World } from '../src/runtime/world';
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

describe('Complexe (EX-1)', () => {
  it('a neuf pièces valides sur deux étages en six modes d’éclairage, la réserve noire entre le couloir et le sas jaune', () => {
    const plan = floorPlanSchema.parse(complexePlan());
    expect(checkFloorPlan(plan)).toEqual([]);
    expect(plan.rooms.map(room => room.light ?? 'thème')).toEqual(['warm', 'cold', 'dim', 'emergency', 'dark', 'warm', 'dark', 'green', 'cold']);
    expect(plan.rooms.map(room => room.storey ?? 0)).toEqual([0, 0, 0, 0, 0, 0, 0, 0, 1]);
    const room = complexeRoom();
    // Pénombre, secours et noir sont sombres ; la réserve noire n’a aucune lampe ; la pièce verte est éclairée.
    expect(darkRooms(room.floorPlan!, room.entities)).toEqual([false, false, true, true, true, false, true, false, false]);
    // La réserve noire touche une pièce éclairée de chaque côté par une porte qui s’ouvre seule.
    for (const id of ['porte-reserve', 'porte-reserve-sas']) expect(plan.doors.find(door => door.id === id)!.auto).toBe(true);
    expect(room.entities.filter(entity => entity.id.startsWith('reserve-')).length).toBeGreaterThanOrEqual(5);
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
    // Salle d’arrivée : 5 grandes affiches, de la moitié du mur à toute sa hauteur.
    const big = posters.filter(entity => entity.id.startsWith('affiche-accueil-'));
    expect(big).toHaveLength(5);
    expect(Math.min(...big.map(entity => entity.size[1]))).toBeCloseTo(1.4, 2);
    expect(Math.max(...big.map(entity => entity.size[1]))).toBeCloseTo(2.8, 2);
    for (const entity of big) expect(entity.position[1] + entity.size[1] / 2).toBeLessThanOrEqual(2.8 + 1e-6);
    // Fixes et nommées nulle part : le jeu les dessine en un seul lot depuis l’atlas commun.
    const fixed = fixedPosters(room);
    expect(posters.every(entity => fixed.has(entity.id))).toBe(true);
    expect(compileLevel(room).counts.statics).toBeGreaterThanOrEqual(posters.length);
    // AF-2 (docs/77) : six plaques de porte en texte, dans le même atlas et le même lot.
    const plates = room.entities.filter(entity => entity.id.startsWith('plaque-porte-'));
    expect(plates).toHaveLength(6);
    expect(plates.every(entity => entity.mechanism?.type === 'decal' && entity.mechanism.content === 'text' && fixed.has(entity.id))).toBe(true);
    // AF-3 : une feuille A4 couchée sur un bureau et deux affiches mises en page, dans le même lot.
    for (const id of ['feuille-accueil', 'alerte-chaufferie', 'info-sas']) expect(fixed.has(id), id).toBe(true);
    // AF-4 : plaques de porte en relief, chevalet et plaque inclinée sur les bureaux, toujours dans le lot.
    expect(plates.every(entity => entity.mechanism?.type === 'decal' && entity.mechanism.support === 'plate')).toBe(true);
    for (const id of ['chevalet-accueil', 'plaque-direction']) expect(fixed.has(id), id).toBe(true);
    expect(room.entities.filter(entity => entity.mechanism?.type === 'decal' && entity.mechanism.content === 'document').map(entity => entity.mechanism?.type === 'decal' && entity.mechanism.document?.style)).toEqual(expect.arrayContaining(['title', 'alert', 'info']));
  });

  it('départ du robot réglé dans l’inspecteur : « Depuis la capsule » pose une capsule au départ de l’accueil, puis la rend', () => {
    // No capsule kept in the map: hers would cost some eight objects drawn, and the hall and its
    // neighbours are at the « PC modeste » limit. The author makes one from the robot's settings.
    const room = complexeRoom();
    expect(robotStart(room)).toBe('direct');
    expect(room.entities.some(entity => entity.mechanism?.type === 'capsule')).toBe(false);
    const capsule = roomSchema.parse(withRobotStart(room, 'capsule'));
    const made = startCapsule(capsule)!;
    expect(made.position[0]).toBeCloseTo(room.spawn[0], 3);
    expect(made.position[2]).toBeCloseTo(room.spawn[2], 3);
    expect(capsule.entities.length).toBeLessThanOrEqual(ROOM_LIMITS.entities - 8);
    const world = new World(capsule);
    expect(world.capsules.starting).toBe('closed');
    expect(insideCapsule(made, world.player)).toBe(true);
    // « Directement en mode robot » again: R-01 on the floor in front of its exit, out of it.
    const direct = roomSchema.parse(withRobotStart(capsule, 'direct'));
    const free = new World(direct);
    expect(free.capsules.start).toBeUndefined();
    expect(insideCapsule(made, free.player, 0.05)).toBe(false);
    expect(direct.spawn[2]).toBeGreaterThan(made.position[2] + 0.6);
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

describe('Complexe, carte crash test (étages, conduits, ZIA, tracés)', () => {
  const up = storeyElevation(floorPlanSchema.parse(complexePlan()), 1);

  it('a un escalier vers l’étage de ZIA, une chute vers la réserve et une téléportation du sas vers l’étage', () => {
    const room = complexeRoom();
    const plan = floorPlanSchema.parse(complexePlan());
    // Stairs for the humanoid, and a stairwell of the tank (ES-3) on moving belts (ES-5).
    expect(plan.stairs.map(stairs => stairs.steps ?? 'robot')).toEqual(['human', 'switchback']);
    expect(room.entities.some(entity => entity.id.startsWith('plan-stairs'))).toBe(true);
    // Finished (answers 283-286): a railing over the void on its south side, its north side left
    // open. Each railing or handrail is a form drawn on its own, and Complexe keeps room under its
    // object limits (2026-12-12): one railing only.
    expect(room.entities.some(entity => entity.id === 'plan-stairs-escalier-rambarde-droite')).toBe(true);
    expect(room.entities.some(entity => /^plan-stairs-escalier-(rambarde-gauche|main-courante|mur)-?/.test(entity.id))).toBe(false);
    expect(storeyFall(plan, plan.portals.find(portal => portal.id === 'chute-reserve')!)).toBeDefined();
    expect(room.entities.some(entity => entity.id === 'plan-fall-chute-reserve')).toBe(true);
    expect(room.entities.some(entity => entity.id === 'plan-portal-monte-zia')).toBe(true);
    // Un conduit à hauteur par point (PL-19).
    expect(plan.ducts.find(duct => duct.id === 'conduit-chute')!.levels).toEqual([0, 0.4, 0.4]);
  });

  it('montre ZIA en trois teintes à l’étage, et ses objets comptent pour la salle de ZIA, pas pour l’accueil dessous', () => {
    const room = complexeRoom();
    const screens = room.entities.filter(entity => entity.zia);
    expect(screens.map(entity => entity.zia!.tint).sort()).toEqual(['amber', 'blue', 'green']);
    for (const entity of screens) expect(entity.position[1]).toBeGreaterThan(up);
    const zia = planRoomGroups(room)!.groups.find(group => group.id === 'zia')!;
    for (const id of ['zia-ecran-vert', 'zia-ecran-bleu', 'zia-ecran-ambre', 'zia-convoyeur', 'zia-ascenseur']) expect(zia.members).toContain(id);
  });

  it('a un assemblage du catalogue dans la salle de ZIA, gardé comme un tout et qui marche (OU-3)', () => {
    const room = complexeRoom();
    const members = room.entities.filter(entity => entity.assembly === 'weighted-gate-1');
    expect(members.map(entity => entity.id).sort()).toEqual(['block', 'door', 'plate'].map(id => `weighted-gate-1-${id}`));
    for (const entity of members) expect(entity.position[1]).toBeGreaterThan(up);
    const zia = planRoomGroups(room)!.groups.find(group => group.id === 'zia')!;
    expect(zia.members).toContain('weighted-gate-1-door');
    // Turned to face the room: the door against the south wall, the block on the room's side.
    const at = (id: string) => room.entities.find(entity => entity.id === `weighted-gate-1-${id}`)!.position;
    expect(at('door')[2]).toBeGreaterThan(at('plate')[2]);
    expect(at('block')[2]).toBeLessThan(at('plate')[2]);
    const before = new World(room);
    settle(before);
    expect(before.active('weighted-gate-1-door')).toBe(false);
    // The block set on the plate lifts the door.
    const world = new World(roomSchema.parse({ ...room, entities: room.entities.map(entity => entity.id === 'weighted-gate-1-block' ? { ...entity, position: [at('plate')[0], entity.position[1], at('plate')[2]] } : entity) }));
    settle(world);
    expect(world.active('weighted-gate-1-door')).toBe(true);
  });

  it('a des sprinklers générés depuis le tuyau vert, au rez-de-chaussée seulement, et les tracés électriques et peints', () => {
    const room = complexeRoom();
    const branches = (room.routes ?? []).filter(route => route.from === 'retour');
    expect(branches.length).toBeGreaterThanOrEqual(5);
    for (const branch of branches) for (const point of branch.points as readonly (readonly number[])[]) expect(point[1]).toBeLessThan(up);
    const routes = room.routes ?? [];
    expect(routes.some(route => route.profile === 'cable' && route.look === 'tray')).toBe(true);
    expect(routes.some(route => route.profile === 'cable' && route.look === 'protector')).toBe(true);
    expect(routes.filter(route => route.profile === 'barrier' && route.kind === 'paint')).toHaveLength(2);
  });

  it('a trois plateformes de saut dans la salle de ZIA, que l’aide au saut classe (P-1, P-0)', () => {
    const room = complexeRoom();
    const block = (id: string) => room.entities.find(entity => entity.id === id)!;
    const marche = mainTop(block('saut-marche'))!;
    const links = jumpLinks(marche, room.entities);
    expect(links.find(link => link.to === 'saut-caisse')!.up).toBe('charged');
    const caisse = jumpLinks(mainTop(block('saut-caisse'))!, room.entities);
    expect(caisse.find(link => link.to === 'saut-palier')!.up).toBe('charged');
    expect(caisse.find(link => link.to === 'floor')).toBeDefined();
    expect(links.find(link => link.to === 'floor')!.up).toBe('hop');
  });

  it('joué : R-01 saute de bloc en bloc jusqu’au palier de 48 cm (P-1, P-0)', () => {
    const world = new World(complexeRoom());
    world.placeRobot(-2.6, 1.2, Math.PI / 2);
    world.player[1] = up;
    let last = -Infinity;
    for (let i = 0, landed = 0; i < 400 && landed < 3; i++) {
      landed = Math.abs(world.player[1] - up - 0.48) < 1e-3 ? landed + 1 : 0;
      // Stopped against the next block: a hop onto the step, charged jumps onto the others.
      const stalled = world.player[0] < last + 1e-4;
      last = world.player[0];
      if (i > 3 && stalled) world.apply({ type: 'jump', power: world.player[1] > up + 0.01 ? 1 : 0 });
      world.step(1, 0, 1 / 30);
    }
    // Landed on the landing, at rest.
    for (let i = 0; i < 20; i++) world.drive(0, 0, 1 / 30);
    expect(world.player[1]).toBeCloseTo(up + 0.48, 2);
  });

  it('joué : la dalle piégée de la salle de ZIA s’effondre, R-01 tombe dans le trou noir et repart d’un endroit sûr ; l’autre tombe sur interrupteur (P-3)', () => {
    const world = new World(complexeRoom());
    const tile = (id: string) => world.position(world.room.entities.find(entity => entity.id === id)!);
    const pit = world.room.entities.find(entity => entity.id === 'zia-trou-noir')!;
    const rest = tile('zia-piege-effondre')[1];
    expect(pit.position[1] - pit.size[1] / 2).toBeCloseTo(up, 3);
    // R-01 waits south of the pit, then drives north onto the first tile (7 cm: no jump) and stops.
    world.placeRobot(-6, 0.9, 0);
    world.player[1] = up;
    for (let i = 0; i < 40; i++) world.step(0, 0, 1 / 30);
    for (let i = 0; i < 60 && world.player[2] < 1.95; i++) world.step(0, 1, 1 / 30);
    expect(world.player[1] - up).toBeCloseTo(0.07, 2);
    expect(world.falls).toBe(0);
    for (let i = 0; i < 2 * 30; i++) world.step(0, 0, 1 / 30);
    expect(tile('zia-piege-effondre')[1] - up).toBeLessThan(-2);
    expect(world.falls).toBe(1);
    // Back on the checkpoint south of the pit (P-3b), which R-01 went through.
    expect(world.player[0]).toBeCloseTo(-6, 3);
    expect(world.player[2]).toBeCloseTo(0.95, 3);
    expect(world.player[1]).toBeCloseTo(up, 2);
    for (let i = 0; i < 5 * 30; i++) world.step(0, 0, 1 / 30);
    expect(tile('zia-piege-effondre')[1]).toBeCloseTo(rest, 3);
    // The switch by the conveyor sends the second tile away, and back.
    expect(tile('zia-piege-signal')[1]).toBeCloseTo(rest, 3);
    world.player[0] = -5.55; world.player[2] = 0.9;
    world.heading = 0;
    for (let i = 0; i < 5; i++) world.step(0, 0, 1 / 30);
    // P-3b: the third tile is hidden under the floor until the switch is on.
    expect(tile('zia-piege-apparait')[1] - up).toBeLessThan(-2);
    expect(world.interact('zia-interrupteur-piege')).toBe(true);
    for (let i = 0; i < 2 * 30; i++) world.step(0, 0, 1 / 30);
    expect(tile('zia-piege-signal')[1] - up).toBeLessThan(-2);
    expect(tile('zia-piege-apparait')[1]).toBeCloseTo(rest, 3);
  });

  it('joué : les écrans Tuyaux, Interrupteurs et Taquin de la pièce verte allument leur voyant (E-7a, E-7b)', () => {
    const world = new World(complexeRoom());
    const screen = world.room.entities.find(entity => entity.id === 'puzzle-pipes-1-screen')!;
    expect(screen.mechanism?.type === 'terminal' && screen.mechanism.grid).toEqual({ game: 'pipes', size: 4, seed: 4127 });
    expect(world.active('puzzle-pipes-1-lamp')).toBe(false);
    world.placeRobot(-9.8, 1.25, 0);
    expect(world.submitAnswer('puzzle-pipes-1-screen', 'tuyaux')).toBe('accepted');
    for (let i = 0; i < 10; i++) world.step(0, 0, 1 / 30);
    expect(world.active('puzzle-pipes-1-lamp')).toBe(true);
    // E-7b: Taquin and Interrupteurs on the same wall, each with its light.
    for (const [game, x, answer] of [['lights', -10.7, 'interrupteurs'], ['sliding', -11.6, 'taquin']] as const) {
      const other = world.room.entities.find(entity => entity.id === `puzzle-${game}-1-screen`)!;
      expect(other.mechanism?.type === 'terminal' && other.mechanism.grid?.game).toBe(game);
      at(world, x, 1.25);
      expect(world.submitAnswer(other.id, answer)).toBe('accepted');
      for (let i = 0; i < 10; i++) world.step(0, 0, 1 / 30);
      expect(world.active(`puzzle-${game}-1-lamp`)).toBe(true);
    }
    // E-8: the Taquin's success is a state of the level's logic.
    const reactions = (world as unknown as { reactions?: { memory(id: string): unknown } }).reactions;
    expect(reactions?.memory(successMemory('puzzle-sliding-1-screen'))).toBe(true);
    expect(world.room.memories?.find(memory => memory.id === successMemory('puzzle-sliding-1-screen'))?.label).toBe('Réussi : Écran Taquin');
  });

  it('joué : le tremplin de la salle de ZIA lance R-01 à 1 m (P-4)', () => {
    const world = new World(complexeRoom());
    const board = world.room.entities.find(entity => entity.id === 'zia-tremplin')!;
    expect(board.spring?.height).toBe(1);
    // R-01 drives onto it from the east (7 cm: no jump) and is thrown up.
    world.placeRobot(-2.3, 2.6, Math.PI / 2);
    world.player[1] = up;
    for (let i = 0; i < 30; i++) world.step(0, 0, 1 / 30);
    let top = world.player[1];
    for (let i = 0; i < 90; i++) { world.step(i < 30 ? -1 : 0, 0, 1 / 30); top = Math.max(top, world.player[1]); }
    expect(world.springThrows).toBeGreaterThan(0);
    expect(top - up).toBeGreaterThan(0.95);
  });

  it('joué : la plateforme mobile de la salle de ZIA emmène R-01 par ses deux points, puis revient (P-2)', () => {
    const world = new World(complexeRoom());
    const platform = world.room.entities.find(entity => entity.id === 'zia-plateforme-mobile')!;
    expect(platform.route?.mode).toBe('auto');
    // R-01 drives on from the west (7 cm: no jump), stops in the middle; idle until then.
    world.placeRobot(-2.6, 2.2, Math.PI / 2);
    world.player[1] = up;
    for (let i = 0; i < 30; i++) world.step(0, 0, 1 / 30);
    expect(world.position(platform)[0]).toBeCloseTo(-1.5, 3);
    for (let i = 0; i < 60 && world.player[0] < -1.5; i++) world.step(1, 0, 1 / 30);
    // 5,2 s to the first point, 1 s there, 3,5 s up to the second at 30 cm/s (P-2b).
    for (let i = 0; i < 5 * 30; i++) world.step(0, 0, 1 / 30);
    expect(world.position(platform)[2]).toBeCloseTo(2.2, 3);
    for (let i = 0; i < 6 * 30; i++) world.step(0, 0, 1 / 30);
    const [x, y, z] = world.position(platform);
    // The cone placed on it came along.
    const cone = world.position(world.room.entities.find(entity => entity.id === 'zia-plateforme-cone')!);
    expect(cone[0]).toBeCloseTo(-1.25 + 2.6, 2);
    expect(cone[2]).toBeCloseTo(1.95 - 1, 2);
    expect(x).toBeCloseTo(1.1, 2);
    expect(z).toBeCloseTo(1.2, 2);
    expect(y - up).toBeCloseTo(0.035 + 0.3, 2);
    expect(world.player[1] - up).toBeCloseTo(0.37, 2);
    expect(world.player[0]).toBeGreaterThan(0.8);
    expect(world.player[2]).toBeLessThan(1.6);
    // Gets off to the south (+z), back on the floor, and leaves west out of its way: after its
    // wait the platform comes back.
    for (let i = 0; i < 18; i++) world.step(0, 1, 1 / 30);
    for (let i = 0; i < 90; i++) world.step(-1, 0, 1 / 30);
    expect(world.player[0]).toBeLessThan(-2.1);
    expect(world.player[1]).toBeCloseTo(up, 2);
    for (let i = 0; i < 18 * 30; i++) world.step(0, 0, 1 / 30);
    expect(world.position(platform)[0]).toBeCloseTo(-1.5, 2);
  });

  // `step(x, z)` : la direction voulue dans le monde.
  it('joué : l’humanoïde monte l’escalier humain jusqu’à l’étage de ZIA, le tank reste en bas (réponse 287)', () => {
    for (const [mode, reaches] of [['humanoid', true], ['tall', false]] as const) {
      const world = new World(complexeRoom());
      world.placeRobot(-8.2, -0.2, 0);
      if (mode === 'humanoid') expect(world.apply({ type: 'mode', mode })).toBe(true);
      for (let i = 0; i < 300 && world.player[1] < up - 0.05; i++) world.step(1, 0, 1 / 30);
      if (reaches) expect(world.player[1]).toBeGreaterThan(up - 0.05);
      else expect(world.player[1]).toBeLessThan(0.1);
    }
  });

  it('joué : E replie R-01 devant la cage du tank, les tapis et ses volées le montent à l’étage de ZIA (ES-3 à ES-5)', () => {
    const world = new World(complexeRoom());
    const plan = floorPlanSchema.parse(complexePlan());
    const stairs = plan.stairs.find(item => item.id === 'cage')!;
    const shape = cageShape(stairs, up);
    // In front of the way in, facing it: E folds it up.
    world.placeRobot(stairs.x + 0.35, stairs.z, 0);
    world.step(-1, 0, 1 / 60);
    expect(world.apply({ type: 'fold' })).toBe(true);
    expect(world.body.mode).toBe('compact');
    const route: [number, number][] = [];
    for (const flight of shape.flights) {
      const { rect } = flight;
      const [mx, mz] = [rect.x + rect.width / 2, rect.z + rect.depth / 2];
      const ends = { '+x': [[rect.x - 0.15, mz], [rect.x + rect.width + 0.3, mz]], '-x': [[rect.x + rect.width + 0.15, mz], [rect.x - 0.3, mz]], '+z': [[mx, rect.z - 0.15], [mx, rect.z + rect.depth + 0.3]], '-z': [[mx, rect.z + rect.depth + 0.15], [mx, rect.z - 0.3]] }[flight.slope] as [number, number][];
      route.push(...ends);
    }
    route.push([shape.top[0], shape.top[1]]);
    for (const [tx, tz] of route) {
      for (let i = 0; i < 600; i++) {
        const [dx, dz] = [tx - world.player[0], tz - world.player[2]];
        const d = Math.hypot(dx, dz);
        if (d < 0.05) break;
        world.step(dx / d, dz / d, 1 / 30);
      }
    }
    expect(world.player[1]).toBeCloseTo(up, 2);
  });

  it('joué : replié dans le conduit de l’étage, R-01 tombe dans celui de la réserve noire', () => {
    const world = new World(complexeRoom());
    world.placeRobot(-3.6, 3.2, 0);
    world.player[1] = up;
    expect(world.apply({ type: 'mode', mode: 'compact' })).toBe(true);
    for (let i = 0; i < 400 && world.player[1] > 0.05; i++) world.step(1, 0, 1 / 30);
    expect(world.player[1]).toBeLessThan(0.05);
    expect(world.player[0]).toBeGreaterThan(2);
    expect(world.player[0]).toBeLessThan(6);
  });

  // Rafraîchissement du point 308 de greg (2026-12-11).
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

  it('a une petite pièce sombre et une petite pièce verte à côté de l’accueil, un étage éclairé de 4,5 m sous plafond (point 308)', () => {
    const plan = floorPlanSchema.parse(complexePlan());
    const room = complexeRoom();
    const rooms = Object.fromEntries(plan.rooms.map(item => [item.id, item]));
    expect(rooms.sombre).toMatchObject({ light: 'dark', width: 3 });
    expect(rooms.verte).toMatchObject({ light: 'green', width: 3 });
    expect(rooms.zia).toMatchObject({ storey: 1, light: 'cold', height: 4.5 });
    // The dark room's door opens by itself (answer 320 of greg: 150 elements a storey), the green one is an arch.
    expect(plan.doors.find(door => door.id === 'porte-sombre')).toMatchObject({ x: -9, kind: 'sliding', auto: true });
    expect(plan.doors.find(door => door.id === 'passage-verte')).toMatchObject({ x: -9, kind: 'arch' });
    // Green lamps in the green room (hanging shades of its preset, MS-3), none in the dark one.
    const lamps = room.entities.filter(entity => /^plan-(lamp|light)-/.test(entity.id));
    expect(lamps.find(entity => entity.position[0] < -9 && entity.position[2] > 0.5)?.color).toBe('#5dff8a');
    expect(lamps.some(entity => entity.position[0] < -9 && entity.position[2] < 0.5)).toBe(false);
    // Every duct of the ground storey without light; the tank's stairwell on belts that start as R-01 comes near.
    expect(plan.ducts.every(duct => !duct.light)).toBe(true);
    const belts = room.entities.filter(entity => entity.id.startsWith('plan-stairs-cage-volee'));
    expect(belts.length).toBeGreaterThan(0);
    for (const belt of belts) expect(belt.mechanism).toMatchObject({ type: 'conveyor', approach: 1.5 });
  });

  it('joué : les tapis de la cage ne tournent qu’à l’approche de R-01, et s’arrêtent après son départ', () => {
    const world = new World(complexeRoom());
    const belt = 'plan-stairs-cage-volee-1';
    world.placeRobot(-2, 2.5, 0);
    settle(world, 2);
    expect(world.beltTravel(belt)).toBe(0);
    // In front of the stairwell's way in: the belts start.
    const plan = floorPlanSchema.parse(complexePlan());
    const stairs = plan.stairs.find(item => item.id === 'cage')!;
    at(world, stairs.x + 0.6, stairs.z);
    settle(world, 1);
    expect(Math.abs(world.beltTravel(belt))).toBeGreaterThan(0.1);
    // Gone: they slow down to a stop.
    at(world, -2, 2.5);
    settle(world, 2);
    const stopped = world.beltTravel(belt);
    settle(world, 1);
    expect(world.beltTravel(belt)).toBe(stopped);
  });

  it('joué : le conduit piège de l’accueil fait tomber R-01 dans le noir et le renvoie à son départ', () => {
    const world = new World(complexeRoom());
    world.placeRobot(-7.4, 2.2, 0);
    expect(world.apply({ type: 'mode', mode: 'compact' })).toBe(true);
    drive(world, [[-4.4, 2.2]], () => world.disconnections > 0);
    expect(world.disconnections).toBe(1);
    expect(world.player[0]).toBeCloseTo(complexeRoom().spawn[0], 1);
    expect(world.player[2]).toBeCloseTo(complexeRoom().spawn[2], 1);
  });

  it('joué : le conduit sans lumière de la pièce verte ressort dans l’accueil', () => {
    const world = new World(complexeRoom());
    world.placeRobot(-10.5, 1.6, 0);
    expect(world.apply({ type: 'mode', mode: 'compact' })).toBe(true);
    drive(world, [[-10.5, 3.3], [-6.4, 3.3]]);
    expect(world.player[0]).toBeGreaterThan(-6.6);
    expect(world.player[2]).toBeCloseTo(3.3, 1);
    expect(world.disconnections).toBe(0);
  });

  it('joué : l’impasse du conduit du sas envoie R-01 dans le conduit de la salle de ZIA', () => {
    const world = new World(complexeRoom());
    world.placeRobot(6.8, 1.6, 0);
    expect(world.apply({ type: 'mode', mode: 'compact' })).toBe(true);
    for (let i = 0; i < 90; i++) world.step(0, 1, 1 / 30);
    for (let i = 0; i < 300 && world.player[1] < up - 0.05; i++) world.step(1, 0, 1 / 30);
    expect(world.player[1]).toBeGreaterThan(up - 0.05);
    expect(world.player[0]).toBeLessThan(-6.5);
  });

  it('la trappe du conduit de la pièce verte s’ouvre seule à l’approche (CD-3), et le reste au plan redessiné', () => {
    const room = complexeRoom();
    const wire = { from: 'plan-duct-conduit-entree-approach-1', to: 'plan-duct-conduit-entree-hatch-1' };
    expect(room.links).toContainEqual(expect.objectContaining(wire));
    const redrawn = applyFloorPlan(room, room.floorPlan!);
    expect(redrawn.links.filter(link => link.from === wire.from)).toHaveLength(1);
  });
});

describe('Complexe, carte crash test : l’atelier Sons (SO-7, docs/76)', () => {
  const up = storeyElevation(floorPlanSchema.parse(complexePlan()), 1);

  it('a une variante sur la porte du sas, une sur la poussée des cartons, toutes deux gardées à l’export et au plan redessiné', () => {
    const room = complexeRoom();
    const door = room.entities.find(entity => entity.id === 'plan-door-porte-sas')!;
    expect(door.soundCues).toEqual({ 'door-open': 'son-sas-hydraulique', 'door-close': 'son-sas-hydraulique' });
    expect(resolvedActionSound(room, 'push')).toBe('son-carton');
    expect(Object.keys(gameLevel(room).room.settings?.soundLibrary ?? {}).sort()).toEqual(['son-carton', 'son-sas-hydraulique']);
    const redrawn = applyFloorPlan(room, room.floorPlan!);
    expect(redrawn.entities.find(entity => entity.id === 'plan-door-porte-sas')!.soundCues).toEqual(door.soundCues);
  });

  it('le sas montre le moteur SO-V5 : souffle tenu en passe-bande, balayage régulier, variation à chaque ouverture', () => {
    const recipe = complexeRoom().settings!.soundLibrary!['son-sas-hydraulique']!.recipe;
    expect(recipe.vary).toEqual({ pitch: 1, gain: 2 });
    expect(recipe.layers?.map(layer => layer.decay)).toEqual(['hold', 'linear', undefined]);
    expect(recipe.layers?.[0]).toMatchObject({ filter: 'bandpass', q: 3 });
    const level = gameLevel(complexeRoom()).room;
    expect(level.settings?.soundLibrary?.['son-sas-hydraulique']?.recipe).toEqual(recipe);
  });

  it('joué : le jingle d’accueil sonne une seule fois, au départ, sans sous-titre (SO-U4 : le type « ambiance » du Plan sonore)', () => {
    const world = new World(complexeRoom());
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

  it('joué : la ventilation de la salle de ZIA sonne au départ puis toutes les 10 s, sans sous-titre ; à 20 % derrière son mur, plus du tout de loin', () => {
    const world = new World(complexeRoom());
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
    const inside = spatialSoundGain(hum, [0, up + 0.5, 1.5], barriers, closed);
    const behind = spatialSoundGain(hum, [3.5, up + 0.5, 1.5], barriers, closed);
    expect(inside).toBeGreaterThan(0.5);
    // Through the east wall of her room: 20 % of what the distance leaves.
    expect(behind).toBeGreaterThan(0);
    expect(behind).toBeLessThanOrEqual(0.2);
    expect(spatialSoundGain(hum, [10, 0.5, -7], barriers, closed)).toBe(0);
    // SO-U9: clear in her room, muffled behind its wall (the duct to the chute, east of it).
    expect(soundPath(hum, [0, up + 0.5, 1.5], barriers, closed).muffled).toBe(false);
    expect(soundPath(hum, [3.5, up + 0.5, 1.5], barriers, closed).muffled).toBe(true);
    expect(soundPath(hum, [10, 0.5, -7], barriers, closed)).toEqual({ gain: 0, muffled: false });
    // SO-U10: under her room, in the Réserve noire, it comes through the floor, at 20 % and muffled.
    const world2 = new World(complexeRoom());
    world2.placeRobot(1, 2, 0);
    const under = soundPath(hum, world2.player, barriers, closed);
    expect(under.muffled).toBe(true);
    expect(under.gain).toBeGreaterThan(0.05);
    expect(under.gain).toBeLessThanOrEqual(0.2 * (1 - 5.46 / 9));
    // The author may let the floor through, or shut it.
    expect(soundPath({ ...hum, soundTransmission: { wall: 0.2, openDoor: 1, floor: 1 } }, world2.player, barriers, closed).muffled).toBe(false);
    expect(soundPath({ ...hum, soundTransmission: { wall: 0.2, openDoor: 1, floor: 0 } }, world2.player, barriers, closed).gain).toBe(0);
  });

  it('joué : la porte du sas ouverte par la plaque de la chaufferie s’entend assourdie depuis la plaque, à 20 % (SO-U9)', () => {
    const room = complexeRoom();
    const barriers = soundBarriers(room.entities);
    const plate = room.entities.find(entity => entity.id === 'plaque-sas')!;
    const door = room.entities.find(entity => entity.id === 'plan-door-porte-sas')!;
    expect(room.links.some(link => link.from === plate.id && link.to === door.id)).toBe(true);
    const world = new World(room);
    world.placeRobot(plate.position[0], plate.position[2], 0);
    expect(soundPath(door, world.player, barriers, () => false)).toEqual({ gain: 0.2, muffled: true });
    // The railing of the stairs and the guards upstairs are no walls for the sound (they were, as boxes).
    const jingle = room.entities.find(entity => entity.id === 'accueil-jingle')!;
    expect(soundPath(jingle, [-3.68, 0, 1.53], barriers, () => false).muffled).toBe(false);
    const zia = room.entities.find(entity => entity.id === 'zia-haut-parleur')!;
    expect(soundPath(zia, [-4, up, 1.5], barriers, () => false).muffled).toBe(false);
  });

  it('joué : à l’étage, le haut-parleur de ZIA est un support de sa boîte et parle quand R-01 appuie sur E', () => {
    const world = new World(complexeRoom());
    const supports = ziaSupports(world.room.entities);
    expect(supports.some(support => support.id === 'zia-haut-parleur' && support.kind === 'speaker')).toBe(true);
    world.placeRobot(-3.6, -2.4, Math.PI);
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
