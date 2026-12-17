import { describe, expect, it } from 'vitest';
import { complexePlan, complexeRoom } from '../src/content/maps/complexe';
import { floorPlanSchema } from '../src/content/room';
import { storeyElevation } from '../src/content/floor-plan-storeys';
import { planRoomGroups } from '../src/content/room-groups';
import { jumpLinks, mainTop } from '../src/runtime/jump-reach';
import { World } from '../src/runtime/world';
import { direct } from './complexe-kit';
import { platformChoice } from '../src/geometry/platform';

// Complexe, the crash test map (docs/90 CF-3): one test file per part of the map, as the map itself.
describe('Complexe, l’étage de ZIA', () => {
  const up = storeyElevation(floorPlanSchema.parse(complexePlan()), 1);

  it('montre ZIA en trois teintes à l’étage, ses objets comptent pour l’étage, pas pour l’accueil dessous', () => {
    const room = complexeRoom();
    const screens = room.entities.filter(entity => entity.zia);
    // Lot IA-1: two more screens show other AIs of the cast (parties/94-distribution).
    expect(screens.filter(entity => entity.id.startsWith('zia-')).map(entity => entity.zia!.tint).sort()).toEqual(['amber', 'blue', 'green']);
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
});

describe('Complexe, écran sur pied (EC-1)', () => {
  it('l’écran sur pied de la salle de ZIA passe trois images, deux secondes chacune (EC-1)', async () => {
    const { flatScreenView } = await import('../src/runtime/zia-screen');
    const screen = complexeRoom().entities.find(entity => entity.id === 'zia-ecran-ambre')!;
    expect(screen.screen?.show).toBe('slides');
    expect([0, 2, 4, 6].map(t => flatScreenView(screen, [0, 0, 0], t).image)).toEqual(['blueprint', 'machine-photo', 'robot-poster', 'blueprint']);
  });

  it('le palier de 48 cm est sur pieds, bleu (lot PF-1, docs/92)', () => {
    const landing = complexeRoom().entities.find(entity => entity.id === 'saut-palier')!;
    expect(platformChoice(landing.form!.params)).toMatchObject({ mount: 'legs', tint: 2 });
  });
});
