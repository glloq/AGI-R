// Level 3 (docs/204): its document, then the shift played from the capsule to CLERK's way out.
import * as T from 'three';
import { describe, expect, it } from 'vitest';
import '../src/runtime/families-all';
import { withRobotStart } from '../src/apps/robot-settings';
import { checkFloorPlan } from '../src/content/floor-plan';
import { handIssues, levelIssues } from '../src/content/level-checks';
import { niveau3Room } from '../src/content/maps/niveau-3';
import { CIRCUITS } from '../src/content/maps/niveau-3/36-lumieres';
import { HATCH, niveau3Plan, VIEWPOINT } from '../src/content/maps/niveau-3/commun';
import { analyzeLevel } from '../src/content/resources/analysis';
import { limitLines } from '../src/content/resources/verdict';
import { floorPlanSchema, type Entity } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { routeSchema } from '../src/content/route-schema';
import { intersectBox } from '../src/core/segment';
import { AnimationBinder, type AnimatedItem } from '../src/rendering/animation/binder';
import { RoomLights } from '../src/rendering/room-lights';
import { inspectable } from '../src/runtime/affordance';
import { World } from '../src/runtime/world';
import { ROWS } from '../src/content/maps/niveau-3/rayonnages';
import { drive, settle } from './complexe-kit';
import { heardTracks } from './heard-music';

const level = niveau3Room();
/** R-01 straight on the floor, without its capsule: the scene of the start is tested apart. */
const room = roomSchema.parse(withRobotStart(level, 'direct'));
const said = (world: World) => world.zia.state.posts.map(post => post.text ?? '').join('\n');

function stage(world: World, ids: string[]) {
  const scene = new T.Scene();
  const shared = new T.MeshStandardMaterial({ color: '#283646', emissiveIntensity: 0 });
  const items: AnimatedItem[] = ids.map((id) => {
    const entity = world.room.entities.find((item) => item.id === id)!;
    const object = new T.Mesh(new T.BoxGeometry(), shared);
    object.position.set(...entity.position);
    scene.add(object);
    return { entity, object };
  });
  const lights = new RoomLights(scene, world);
  lights.setBudget('normal', false);
  const binder = new AnimationBinder(lights);
  binder.bind(world.animation, items);
  return { scene, shared, items, lights, binder };
}

describe('Niveau 03 · Relève de nuit', { timeout: 60_000 }, () => {
  /** The way from the south of the racks to the north lane, by the four ways through. */
  const maze = [...ROWS].reverse().flatMap(({ z, gap }): [number, number][] => { const x = (gap[0] + gap[1]) / 2; return [[x, z + 0.42], [x, z - 1.05]]; });

  it('se joue de la capsule à la sortie de CLERK : armoire, guichet, ventilation, baies, conduit rouge', () => {
    expect(room.floorPlan!.ducts.slice(0, 3).map(d => d.id)).toEqual(['air', 'vue', 'fin']);
    const w = new World(room);
    expect(['projector', 'photoMemory', 'gripper'].map(id => w.can(id as 'projector'))).toEqual([false, false, false]);
    const sets = room.animations!.clips.slice(0, 4).map(c => c.tracks.flatMap(t => t.type === 'keys' && t.property === 'material.emission' ? t.targets : []));
    for (const ids of sets) expect(ids.length).toBeGreaterThan(5);
    const { items, binder } = stage(w, sets.flat());
    /** The first `on` circuits are lit, the others dark; the music has as many tracks, heard where R-01 works (greg, 2027-01-01). */
    const lights = (on: number) => {
      binder.update(w.seconds);
      for (const { entity, object } of items) {
        const lit = sets.findIndex(ids => ids.includes(entity.id)) < on;
        expect(((object as T.Mesh).material as T.MeshStandardMaterial).emissiveIntensity, entity.id).toBeCloseTo(lit ? 1.6 : 0, 4);
      }
      expect(heardTracks(w)).toEqual(['Clavinet', 'Percussions', 'Basse', 'Cuivre feutré'].slice(0, on).sort());
    };
    const wait = (seconds: number) => { for (let i = 0; i < seconds * 30; i++) w.step(0, 0, 1 / 30); };
    const go = (...points: [number, number][]) => {
      for (const [x, z] of points) {
        const far = () => Math.hypot(w.player[0] - x, w.player[2] - z);
        for (let t = 0; t < 900 && far() > 0.09; t++) { w.heading = Math.atan2(w.player[0] - x, w.player[2] - z); w.drive(1, 0, 1 / 30); }
        expect(far(), JSON.stringify({ x, z, at: w.player })).toBeLessThan(0.16);
      }
    };
    /** Drives up to a button of an assembly, `side` being where R-01 stands (1: south of it), and presses it. */
    const press = (id: string, side: 1 | -1) => {
      const at = room.entities.find(entity => entity.id === id)!.position;
      go([at[0], at[2] + side * 0.7], [at[0], at[2] + side * 0.34]);
      w.heading = side > 0 ? 0 : Math.PI;
      wait(0.3);
      expect(w.apply({ type: 'interact', entity: id }), id).toBe(true);
      wait(0.7);
      go([at[0], at[2] + side * 0.7]);
    };
    const active = (id: string, value = true) => expect(w.active(id), id).toBe(value);

    // ---- The maze, then the cabinet.
    lights(0);
    go([0, 8], [0, 1.6], [6, 1.6], ...maze, [-4, -7.1], [0, -7.1], [0, -8.8]);
    go([0, -11.5]);
    press('armoire-mains', 1);
    press('armoire-start', 1);
    // It cranks first: the loop of the running set comes in once it has caught.
    active('groupe-tourne', false);
    wait(3);
    active('groupe-tourne');
    wait(5);
    active('armoire-voltage');
    press('armoire-couple', 1);
    active('transfo-neon');
    active('hangar-o', false);
    press('armoire-feeder-1-key', 1);
    active('hangar-o');
    press('armoire-feeder-2-key', 1);
    active('secteur', false);
    press('armoire-feeder-3-key', 1);
    active('secteur');
    wait(1);
    lights(1);
    // ---- CLERK, between its two ducts.
    go([0, -11.5], [0, -7.1], [-6.8, -7.1], [-6.8, -8.95]);
    w.heading = 0;
    wait(1);
    expect(w.apply({ type: 'interact', entity: 'clerk' })).toBe(true);
    wait(7);
    active(HATCH.air);
    active(HATCH.out, false);
    expect(w.clerk('clerk')!.exit).toEqual(room.entities.find(entity => entity.id === HATCH.air)!.position);
    lights(2);
    expect(w.apply({ type: 'mode', mode: 'compact' })).toBe(true);
    go([-7.6, -9.8], [-12, -9.8], [-12, -5.2]);
    expect(w.apply({ type: 'mode', mode: 'tall' })).toBe(true);
    // ---- The ventilation, then the racks one by one.
    active('plan-door-serveurs', false);
    go([-11.6, -2]);
    press('baies-vent', -1);
    active('plan-door-serveurs');
    lights(3);
    go([-13, -1], [-13, 2]);
    for (const k of [1, 2, 3]) { press(`baies-rack-${k}-key`, -1); wait(4); active(`baies-rack-${k}`); go([-13, 3]); }
    active('reseau');
    wait(1);
    lights(4);
    // ---- The red duct, over the hangar.
    go([-13, -5], [-13, -6.8], [-15, -7]);
    expect(w.apply({ type: 'mode', mode: 'compact' })).toBe(true);
    go([-15, -3], [-9, -3], [-9, 3], [0, 3]);
    expect(w.player[1]).toBeCloseTo(2);
    go([14, 3], [14, 6.8], [15, 6.8], [15, 1], [9, 1], [9, -6.8], [-6.5, -7]);
    // ---- CLERK opens and shows the way out once R-01 is back before it.
    active(HATCH.out, false);
    go([-6.8, -8.95]);
    wait(1);
    active(HATCH.out);
    active('fin');
    expect(w.clerk('clerk')!.exit).toEqual(room.entities.find(entity => entity.id === HATCH.out)!.position);
    go([-4.9, -9], [-4.9, -14]);
    let out = 0;
    for (let i = 0; i < 120; i++) { w.heading = 0; w.drive(1, 0, 1 / 30); if (w.takeWalkedExit()) out++; }
    expect(out).toBe(1);
  });

  it('a un plan sans défaut, des tracés valides et tient dans les limites d’un PC modeste', () => {
    expect(checkFloorPlan(floorPlanSchema.parse(niveau3Plan()))).toEqual([]);
    for (const route of level.routes ?? []) expect(routeSchema.safeParse(route).success, route.id).toBe(true);
    expect(handIssues(level)).toEqual([]);
    expect(levelIssues(level)).toEqual([]);
    const [objects, view, , lamps] = limitLines(analyzeLevel({ room: level }));
    expect(objects!.percent, objects!.text).toBeLessThanOrEqual(100);
    expect(view!.percent, `${view!.text} ${view!.room}`).toBeLessThanOrEqual(100);
    expect(lamps!.percent, lamps!.text).toBeLessThanOrEqual(100);
  });

  it('ne donne ni projecteur ni mémoire photo, et rien n’en parle (greg, 2026-12-27)', () => {
    expect(level.settings?.capabilities).toMatchObject({ projector: 'off', photoMemory: 'off' });
    expect(level.entities.filter(entity => ['photo-clue', 'photo-reader', 'item'].includes(entity.mechanism?.type ?? '')).map(entity => entity.id)).toEqual([]);
    expect(JSON.stringify([level.reactions, level.memories, level.objectives, level.settings, level.entities.map(({ label, mechanism }) => [label, mechanism])])).not.toMatch(/photograph|projet|mémoire photo|formation/i);
  });

  it('garde la camisole, ne donne rien à lire avec E, et seuls ZIA et Bleu parlent', () => {
    expect(level.settings?.trainee).toBe(true);
    expect(level.entities.filter(inspectable).map(entity => entity.id)).toEqual([]);
    const who = [...JSON.stringify([level.reactions, level.dialogues, level.entities]).matchAll(/"who":"(\w+)"/g)].map(match => match[1]);
    expect(new Set(who)).toEqual(new Set(['bleu']));
  });

  it('aucun meuble n’en traverse un autre', () => {
    const flat = (entity: Entity) => ['zone', 'decal', 'light', 'door', 'exit'].includes(entity.mechanism?.type ?? '') || entity.structure !== undefined || entity.id.startsWith('plan-') || Math.min(...entity.size) <= 0.015;
    const things = level.entities.filter(entity => entity.solid && !flat(entity) && !/^(tole|bord|grille|bandeau|armoire-(line|plinth|cap|exhaust)|baies-rack-\d-plate|ventilateur-barre|gaine|stock-)/.test(entity.id));
    const crossed = things.flatMap((a, index) => things.slice(index + 1).filter(b =>
      ([0, 1, 2] as const).every(axis => (a.size[axis] + b.size[axis]) / 2 - Math.abs(a.position[axis] - b.position[axis]) > 0.025)).map(b => `${a.id} × ${b.id}`));
    expect(crossed).toEqual([]);
  });

  it('le mot se lit depuis la fenêtre du milieu : rien de solide ne cache ses réglettes', () => {
    const eye: [number, number, number] = [VIEWPOINT.x, VIEWPOINT.floor + 0.22, VIEWPOINT.z];
    const solid = level.entities.filter(entity => entity.solid && entity.mesh?.optics !== false && entity.mechanism?.type !== 'zone');
    const hidden = level.entities.filter(entity => entity.id.startsWith('rail-')).flatMap(strip => solid.filter(entity => {
      const boxes = entity.colliders ?? [{ min: [0, 0, 0], max: [1, 1, 1] }];
      return boxes.some(({ min, max }) => {
        const size = min.map((low, axis) => (max[axis]! - low) * entity.size[axis]!) as [number, number, number];
        const middle = min.map((low, axis) => entity.position[axis]! + ((low + max[axis]!) / 2 - 0.5) * entity.size[axis]!) as [number, number, number];
        return intersectBox(eye, strip.position, middle, size) !== null;
      });
    }).map(entity => `${entity.id} devant ${strip.id}`));
    expect(hidden).toEqual([]);
    expect(CIRCUITS).toHaveLength(4);
    // From the two other windows, its four slices slide apart by more than a stroke.
    const across = (id: number, x: number) => { const { position } = level.entities.find(entity => entity.id === `rail-${id}`)!; return (position[0] - x) / (VIEWPOINT.z - position[2]); };
    const u = level.entities.filter(entity => entity.id.startsWith('rail-')).map((_, k) => k).filter(k => Math.abs(across(k, 0) + 0.055) < 0.002);
    expect(u).toHaveLength(4);
    for (const x of [-3.25, 3.25]) expect(Math.max(...u.map(k => across(k, x))) - Math.min(...u.map(k => across(k, x)))).toBeGreaterThan(0.3);
  });

  it('une erreur à l’armoire : ZIA dit quelle règle est enfreinte ; une baie trop tôt : Bleu dit d’attendre', () => {
    const world = new World(room);
    const press = (id: string, side: 1 | -1) => {
      const at = room.entities.find(entity => entity.id === id)!.position;
      world.player.splice(0, 3, at[0], 0, at[2] + side * 0.34);
      world.heading = side > 0 ? 0 : Math.PI;
      settle(world, 0.3);
      expect(world.apply({ type: 'interact', entity: id }), id).toBe(true);
      settle(world, 2);
    };
    press('armoire-start', 1);
    expect(said(world)).toContain('coupez-le d’abord');
    settle(world, 3);
    press('armoire-feeder-1-key', 1);
    expect(said(world)).toContain('barre morte');
    settle(world, 3);
    press('armoire-mains', 1);
    press('armoire-start', 1);
    press('armoire-couple', 1);
    expect(said(world)).toContain('attendez le voyant vert');
    press('baies-vent', -1);
    press('baies-rack-2-key', -1);
    expect(said(world)).toContain('repart de zéro');
    expect(world.active('reseau')).toBe(false);
  });

  it('l’allée est ne s’ouvre qu’au retour : le premier passage se fait par les rayonnages', () => {
    const world = new World(room);
    world.player.splice(0, 3, 9, 0, 0);
    drive(world, [[9, -4]], );
    expect(world.player[2]).toBeGreaterThan(-1.5);
  });

  it('à l’ouverture de la capsule, R-01 se relève et ZIA présente la relève', () => {
    const world = new World(level);
    world.apply({ type: 'capsule-start' });
    settle(world, 4);
    expect(world.body.aim[1]).toBeCloseTo(0, 5);
    drive(world, [[0, 11]]);
    settle(world, 9);
    expect(world.body.mode).toBe('tall');
    expect(said(world)).toContain('les flèches entre les rayonnages');
  });

  it('la salle de repos est facultative et s’ouvre toute seule', () => {
    const world = new World(room);
    world.player[0] = 11.6; world.player[2] = 1.6;
    settle(world, 1);
    drive(world, [[11.6, -1]]);
    settle(world, 3);
    expect(world.player[2]).toBeLessThan(-0.8);
    expect(said(world)).toContain('Ne touchez pas au réveil');
  });

  it('reste sombre : la lampe de R-01 sert jusqu’à la sortie (greg, 2027-01-02)', () => {
    expect(room.lighting.ambient).toBeLessThanOrEqual(0.05);
    const lamps = room.entities.flatMap(({ id, mechanism }) => (mechanism?.type === 'light' ? [{ id, ...mechanism }] : []));
    // Before the power: only the way out of the capsules, the cabinet and CLERK's nightlight; after it, pools of light, never a whole room.
    expect(lamps.filter(lamp => lamp.on).map(lamp => lamp.id).sort()).toEqual(['secours0', 'transfo-secours', 'veilleuse-guichet']);
    for (const lamp of lamps) expect(lamp.range, lamp.id).toBeLessThanOrEqual(4);
  });

  it('fait entendre un vrai groupe diesel, pas un bruit généré', () => {
    const { soundLibrary, soundFiles } = room.settings!;
    for (const id of ['son-diesel-depart', 'son-diesel-marche', 'son-diesel-arret'] as const) {
      const sound = soundLibrary![id]!;
      expect(sound.zzfx).toBeUndefined();
      expect(soundFiles![sound.sample!]?.credit?.license, id).toBe('cc0');
    }
  });
});
