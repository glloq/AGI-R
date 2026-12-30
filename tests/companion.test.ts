import { QuadrupedBody } from '../src/rendering/kit/quadruped';
import { Object3D } from 'three';
import { describe, expect, it } from 'vitest';
import { layParts } from '../src/content/animation/edit';
import { gestureClip, momentChoice, setMoment } from '../src/content/clerk-moments';
import { COMPANION_GESTURES, companionGestures } from '../src/content/companion';
import { companionUsed } from '../src/content/companion-moments';
import { hasKitJoints } from '../src/content/jointed-models';
import { kitJoints } from '../src/content/kit-joint-list';
import { jointShare, QUADRUPED_JOINTS } from '../src/content/kit-joints';
import { kitAssets } from '../src/content/kit-catalog';
import { createPiece } from '../src/content/pieces';
import { PUPPETS } from '../src/content/puppets';
import { ROOM_SCHEMA_VERSION, type Room } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { decorLot34Rigs } from '../src/rendering/kit/assets-decor-34';
import { gestureTime, quadrupedGestureKeys } from '../src/rendering/kit/quadruped';
import { World } from '../src/runtime/world';

// Lot CHIEN-1 (docs/201, ADR 0273): the quadruped has joints, gestures, and minds R-01.
const rig = () => decorLot34Rigs.quadruped!({ size: [0.56, 0.5, 0.56], color: '#e9ad20', home: 0.25, takesOff: false });
const points = (item: ReturnType<typeof rig>) => Array.from(item.geometry.getAttribute('position').array as Float32Array);
const furthest = (a: number[], b: number[]) => a.reduce((most, value, k) => Math.max(most, Math.abs(value - b[k]!)), 0);
const asked = (id: (typeof companionGestures)[number], seconds: number) => ({ on: true, companion: { watch: false, robot: [0, 0, 9], gesture: { id, seconds, lasts: COMPANION_GESTURES[id].seconds } } });
const still = () => { const object = new Object3D(); object.position.y = 0.25; object.updateMatrixWorld(); return object; };

describe('gestes du quadrupède', () => {
  it.each(companionGestures)('%s : ses clés tiennent dans les courses, et redonnent sa pose', gesture => {
    const tracks = quadrupedGestureKeys(gesture), { seconds } = COMPANION_GESTURES[gesture];
    for (const { keys } of tracks) for (const [t, share] of keys) {
      expect(share).toBeGreaterThanOrEqual(0);
      expect(share).toBeLessThanOrEqual(1);
      expect(t).toBeLessThanOrEqual(seconds);
    }
    for (const part of [0.15, 0.5, 0.85]) {
      const free = rig(), driven = rig(), t = seconds * part, object = still();
      for (const { part: joint, keys, ease } of tracks) {
        const next = keys.findIndex(key => key[0] >= t), b = keys[next < 0 ? keys.length - 1 : next]!, a = keys[Math.max(0, (next < 0 ? keys.length : next) - 1)]!;
        const line = b[0] === a[0] ? 1 : (t - a[0]) / (b[0] - a[0]);
        driven.pose!(joint, a[1] + (b[1] - a[1]) * (ease ? line * line * (3 - 2 * line) : line));
      }
      driven.update(object, 0);
      free.update(object, 0, asked(gesture, t));
      expect(furthest(points(free), points(driven)), `${part}`).toBeLessThan(0.02);
    }
  });

  it('aucun geste ne passe sous le sol ni ne finit hors de sa pose de départ', () => {
    for (const gesture of companionGestures) {
      const item = rig(), object = still(), { seconds } = COMPANION_GESTURES[gesture];
      item.update(object, 0);
      const rest = points(item);
      for (let t = 0; t < seconds; t += 0.1) {
        item.update(object, 0, asked(gesture, t));
        const at = points(item);
        expect(Math.min(...at.filter((_, k) => k % 3 === 1)), `${gesture} à ${t.toFixed(1)} s`).toBeGreaterThan(-0.25 - 0.016);
      }
      item.update(object, 0);
      expect(furthest(rest, points(item))).toBeLessThan(1e-4);
    }
  });

  it('un geste demandé plus longtemps tient sa pose puis se relève à temps', () => {
    expect(gestureTime('sit', 3, 20)).toBe(2);
    expect(gestureTime('sit', 12, 20)).toBe(2);
    expect(gestureTime('sit', 19, 20)).toBeCloseTo(3);
    expect(gestureTime('dance', 5, 20)).toBeCloseTo(1.8);
  });

  it('une articulation lâchée rend la main à la marche ; la tête suit R-01', () => {
    const item = rig(), object = still();
    item.update(object, 0);
    const before = points(item);
    item.pose!('cuisse-avant-droite', jointShare(QUADRUPED_JOINTS.find(({ id }) => id === 'cuisse-avant-droite')!, -80));
    item.update(object, 0);
    expect(furthest(before, points(item))).toBeGreaterThan(0.05);
    item.release!('cuisse-avant-droite');
    item.update(object, 0);
    expect(furthest(before, points(item))).toBeLessThan(1e-4);
    item.update(object, 0, { on: true, companion: { watch: true, robot: [1, -0.25, 0.5] } } as never);
    expect(furthest(before, points(item))).toBeGreaterThan(0.01);
  });

  it('la liste légère du jeu dit les mêmes modèles que les articulations', () => {
    for (const model of Object.keys(kitAssets)) expect(hasKitJoints(model), model).toBe(kitJoints(model) !== undefined);
  });
});

const dog = { ...createPiece({ entities: [] }, 'kit:quadruped', 0, 0), id: 'chien', label: 'Chien' };
const level = (change: object = {}, rest: Partial<Room> = {}) => roomSchema.parse({
  schemaVersion: ROOM_SCHEMA_VERSION, id: 'chien', title: 'Chien', spawn: [0, 0, 4], links: [], entities: [{ ...dog, ...change }], ...rest,
});

const set = (room: Room, event: string, choice: Parameters<typeof setMoment>[3]) => setMoment(room, 'chien', event, choice, PUPPETS.companion);

describe('le quadrupède et R-01', () => {
  it('posé, il voit R-01 ; seul le quadrupède le peut', () => {
    expect(level().entities[0]!.companion).toEqual({ range: 1.5, watch: true, knock: { falls: 1.4, down: 1.5 } });
    const bad = roomSchema.safeParse({ ...level(), entities: [{ ...level().entities[0], model: 'desk' }] });
    expect(bad.error?.issues.map(issue => issue.message)).toContain('Seul un robot chien ou un robot mobile réagit ainsi à R-01 ; seul un robot chien tombe.');
  });

  it('la fiche choisit un geste par moment : une réaction ordinaire, changée, copiée dans Animer, retirée', () => {
    const chosen = set(level(), 'arrives', 'g:sit');
    expect(roomSchema.safeParse(chosen).success).toBe(true);
    expect([momentChoice(chosen, 'chien', 'arrives', PUPPETS.companion), companionUsed(chosen, 'chien')]).toEqual(['g:sit', true]);
    const made = gestureClip(chosen, chosen.entities[0]!, 'sit', quadrupedGestureKeys('sit'), PUPPETS.companion)!;
    const played = set(made.room, 'arrives', `c:${made.clip}`);
    expect(roomSchema.safeParse(played).error?.issues ?? []).toEqual([]);
    expect(played.reactions).toHaveLength(1);
    expect(layParts(played.animations!.clips[0]!, 'chien', quadrupedGestureKeys('paw'), COMPANION_GESTURES.paw.seconds, 5)!.duration).toBeCloseTo(8);
    expect(set(played, 'arrives', undefined).reactions).toBeUndefined();
    // A reaction on a quadruped that no longer minds R-01 is refused.
    const { companion: _companion, ...deaf } = chosen.entities[0]!;
    void _companion;
    expect(roomSchema.safeParse({ ...chosen, entities: [deaf] }).success).toBe(false);
  });

  it('arrives, leaves : un geste, une fois, sans va-et-vient sur la limite', () => {
    const world = new World(set(set(level(), 'arrives', 'g:nod'), 'leaves', 'g:wag'));
    const go = (z: number, seconds: number) => { world.player[2] = z; for (let t = 0; t < seconds * 30; t++) world.step(0, 0, 1 / 30); return world.companions!.show('chien')!; };
    expect(go(4, 0.2)).toEqual({ watch: false });
    expect(go(1.4, 0.2)).toMatchObject({ watch: true, gesture: { id: 'nod' } });
    expect(go(1.6, 2)).toEqual({ watch: true });
    expect(go(1.9, 0.2)).toMatchObject({ watch: false, gesture: { id: 'wag' } });
  });

  /** R-01 runs into it from `x`, with or without the boost, for `seconds`. */
  const run = (boost: boolean, x = 3, change: object = {}, seconds = 6) => {
    const world = new World(level({ yaw: 0, ...change }, { spawn: x ? [x, 0, 0] : [0, 0, 3] })), seen = new Set<string>();
    world.heading = Math.atan2(world.player[0], world.player[2]);
    let side: number | undefined, at = 0;
    for (let t = 0; t < seconds * 30; t++) {
      world.drive(world.bumps ? 0 : 1, 0, 1 / 30, boost);
      const gesture = world.companions!.show('chien')!.gesture;
      if (gesture) { seen.add(gesture.id); side = gesture.side; at += 1 / 30; }
    }
    return { world, seen: [...seen], side, lasts: at };
  };
  it('heurté sur le côté, il perd l’équilibre ; au boost, il tombe à l’opposé et se relève', () => {
    expect(run(false).seen).toEqual(['stagger']);
    const thrown = run(true);
    expect(thrown.seen).toEqual(['fall']);
    // It faces +z: +x is its left, it falls to its right.
    expect([thrown.side, run(true, -3).side]).toEqual([1, -1]);
    expect(thrown.lasts).toBeCloseTo(3.2, 1);
    expect(thrown.world.companions!.show('chien')!.gesture).toBeUndefined();
  });
  it('de face, ou sans ce réglage, il ne sent rien', () => {
    expect(run(true, 0).seen).toEqual([]);
    expect(run(true, 3, { companion: { range: 1.5, watch: true } }).seen).toEqual([]);
  });
  it('au sol, il ne fait pas d’autre geste, le dit quand il se relève, et la sauvegarde s’en souvient', () => {
    const world = new World(set(level({}, { spawn: [0.6, 0, 0] }), 'rises', 'g:refuse')), go = (seconds: number) => { for (let t = 0; t < seconds * 30; t++) world.step(0, 0, 1 / 30); return world.companions!.show('chien')!.gesture; };
    world.knock(world.room.entities[0]!, 2);
    world.companions!.order('chien', 'paw');
    expect(go(1)).toMatchObject({ id: 'fall', side: 1 });
    expect(world.companions!.stays('chien')).toBe(true);
    const saved = World.restore(world.room, JSON.parse(JSON.stringify(world.snapshot())))!;
    expect(saved.companions!.show('chien')!.gesture).toMatchObject({ id: 'fall', side: 1 });
    expect(go(2.4)).toMatchObject({ id: 'refuse' });
  });
  it('la version de l’auteur se retourne aussi de l’autre côté', () => {
    const pose = (side: 1 | -1) => {
      const body = new QuadrupedBody();
      body.drive('corps-bascule', 0.9);
      body.update({ going: 0, seconds: 0, phase: 0 } as never, 0, undefined, { id: 'fall', seconds: 1, lasts: 3, side });
      return body.value('corps-bascule');
    };
    expect(pose(1)).toBeGreaterThan(10);
    expect(pose(-1)).toBeCloseTo(-pose(1));
  });
  it('tombe en miroir de l’autre côté', () => {
    const at = (side: 1 | -1) => { const item = rig(); item.update(still(), 0, { on: true, companion: { watch: false, robot: [0, 0, 9], gesture: { id: 'fall', seconds: 1, lasts: 3, side } } }); const all = points(item).filter((_, k) => k % 3 === 0); return [Math.min(...all), Math.max(...all)]; };
    const [low, high] = at(1), [left, right] = at(-1);
    expect(high!).toBeGreaterThan(0.25);
    expect([-right!, -left!].map(value => Math.round(value * 50))).toEqual([low!, high!].map(value => Math.round(value * 50)));
  });

  it('un mur lui cache R-01, pas un meuble bas ; un poteau qui passe ne le lui fait pas perdre', () => {
    const wall = (height: number, width = 3) => ({ id: 'mur', label: 'Mur', position: [0, height / 2, 0.7], size: [width, height, 0.1], color: '#ffffff', solid: true });
    const seen = (screen: object) => {
      const world = new World(roomSchema.parse({ ...level(), entities: [level().entities[0], screen] }));
      world.player[2] = 1.3;
      const go = (x: number, seconds: number) => { world.player[0] = x; for (let t = 0; t < seconds * 30; t++) world.step(0, 0, 1 / 30); return world.companions!.show('chien')!.watch; };
      return go;
    };
    expect(seen(wall(2.4))(0, 1)).toBe(false);
    expect(seen(wall(0.2))(0, 1)).toBe(true);
    const post = seen(wall(2.4, 0.3));
    expect([post(0, 0.5), post(0.7, 0.2), post(0, 0.3), post(0, 0.5)]).toEqual([false, true, true, false]);
  });

  it('un geste des pattes arrête son trajet, un geste de la tête non ; la sauvegarde garde tout', () => {
    const route = { points: [[4, 0, 0]] as [number, number, number][], mode: 'cycle' as const, speed: 0.5, dwell: 0 };
    const room = level({ route }), entity = room.entities[0]!;
    const world = new World(room), x = () => world.position(entity)[0];
    const run = (seconds: number) => { for (let t = 0; t < seconds * 30; t++) world.step(0, 0, 1 / 30); };
    run(3);
    const before = x();
    expect(before).toBeGreaterThan(0.3);
    world.companions!.order('chien', 'nod');
    run(1);
    const walked = x();
    expect(walked).toBeGreaterThan(before + 0.2);
    world.companions!.order('chien', 'sit', 2);
    run(1.5);
    expect(x()).toBeCloseTo(walked, 1);
    const other = World.restore(room, JSON.parse(JSON.stringify(world.snapshot())))!;
    expect(other.companions!.show('chien')).toEqual(world.companions!.show('chien'));
    run(2);
    expect(x()).toBeGreaterThan(walked + 0.2);
  });

  it('dit une seule fois que R-01 lui barre la route', () => {
    const route = { points: [[4, 0, 0]] as [number, number, number][], mode: 'cycle' as const, speed: 0.5, dwell: 0 };
    const world = new World(set(level({ route }), 'blocked', 'g:refuse'));
    world.player[0] = 1.6;
    world.player[2] = 0;
    let gestures = 0, had = false;
    for (let t = 0; t < 10 * 30; t++) {
      world.step(0, 0, 1 / 30);
      const now = world.companions!.show('chien')!.gesture !== undefined;
      if (now && !had) gestures++;
      had = now;
    }
    expect(gestures).toBe(1);
  });
});
