import { Object3D } from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { zPetSamples, zPetServos, zPetSpeech } from '../src/audio/z-pet-voice';
import { puppetIn, PUPPETS } from '../src/content/puppets';
import { gestureClip, momentChoice, setMoment } from '../src/content/clerk-moments';
import { builtinBehaviours } from '../src/content/builtin-logic';
import { Z_PET_JOINTS } from '../src/content/kit-joints';
import { ROOM_SCHEMA_VERSION, type Room } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { Z_PET_GESTURES, zPetGestureKeys, zPetMotors, zPetPhrase, zPetPose } from '../src/content/z-pet-gestures';
import { zPetGestures } from '../src/content/z-pet';
import { Z_PET_PARTS } from '../src/content/z-pet-parts';
import { kitBuilders } from '../src/rendering/kit/assets';
import { loadKitAssets } from '../src/rendering/kit/decor-lots';
import { Mesher } from '../src/rendering/kit/mesher';
import { kitRigs, type RigWork } from '../src/rendering/kit/rigs';
import { World } from '../src/runtime/world';

/** Lot Z-PET-1 (docs/199): greg's toy, its behaviour, its gestures, its voice and its model. */
const level = (mechanism: object = {}, more: object = {}): Room => roomSchema.parse({
  schemaVersion: ROOM_SCHEMA_VERSION, id: 'jouet', title: 'Jouet', spawn: [0, 0, 6],
  entities: [
    { id: 'pet', label: 'Z-PET', position: [0, 0.155, 0], size: [0.36, 0.31, 0.23], color: '#465267', solid: true, model: 'z-pet', mechanism: { type: 'z-pet', range: 2, ...mechanism } },
    { id: 'allowed', label: 'Autorisé', position: [0.7, 0.4, 0.7], size: [0.2, 0.2, 0.1], color: '#888888', solid: false, mechanism: { type: 'switch', initial: true } },
  ],
  links: [], ...more,
});
const run = (world: World, seconds: number) => { for (let t = 0; t < seconds * 30 - 1e-6; t++) world.step(0, 0, 1 / 30); };
const put = (world: World, z: number) => { world.player[0] = 0; world.player[2] = z; };
const pet = (world: World) => world.zPet('pet')!;
const press = (world: World) => world.apply({ type: 'interact', entity: 'pet' });
const said = (world: World) => world.zPetCues.splice(0).map(cue => cue.gesture);

describe('Z-PET, le jouet qui parle à R-01', () => {
  it('se réveille quand R-01 arrive, le salue, l’appelle quand il part et s’endort', () => {
    const world = new World(level());
    run(world, 1);
    expect(pet(world)).toEqual({ awake: false, near: false });
    expect(world.active('pet')).toBe(false);
    put(world, 1);
    run(world, 0.1);
    expect(pet(world)).toMatchObject({ awake: true, near: true, gesture: { id: 'hello' } });
    expect(world.active('pet')).toBe(true);
    expect(said(world)).toEqual(['hello']);
    run(world, 30);
    // By itself, now and then.
    expect(said(world)).toEqual(['look']);
    put(world, 5);
    run(world, 0.1);
    expect(said(world)).toEqual(['call']);
    run(world, 40);
    expect(said(world)).toEqual(['tired']);
    expect(pet(world)).toEqual({ awake: false, near: false });
  });

  it('répond à E, chaque fois autre chose, et refuse quand on insiste', () => {
    const world = new World(level({ calm: true }));
    put(world, 0.7);
    run(world, 3);
    said(world);
    const answers = [0, 1, 2].map(() => { expect(press(world)).toBe(true); run(world, 0.2); return said(world)[0]; });
    expect(new Set(answers).size).toBe(3);
    press(world);
    expect(said(world)).toEqual(['no']);
    run(world, 60);
    expect(said(world)).toEqual([]);
  });

  it('dort sans un bruit tant que son entrée est inactive', () => {
    const world = new World(level({}, { links: [{ from: 'allowed', to: 'pet', input: 'in' }] }));
    put(world, 0.7);
    run(world, 0.2);
    expect(pet(world).awake).toBe(true);
    said(world);
    world.player[0] = 0.3;
    expect(world.apply({ type: 'interact', entity: 'allowed' })).toBe(true);
    run(world, 0.2);
    expect(world.active('allowed')).toBe(false);
    expect(pet(world).awake).toBe(false);
    // What it was saying stops at once.
    expect(said(world)).toEqual([undefined]);
    expect(world.interactables().some(item => item.id === 'pet')).toBe(false);
    run(world, 30);
    expect(said(world)).toEqual([]);
  });

  it('obéit aux réactions : un geste, dormir jusqu’à nouvel ordre, et ses propres moments', () => {
    const world = new World(level({}, { reactions: [
      { id: 'a', label: 'a', when: [{ on: 'z-pet', entity: 'pet', event: 'sees' }], do: [{ do: 'z-pet', entity: 'pet', gesture: 'dance' }] },
      { id: 'b', label: 'b', when: [{ on: 'z-pet', entity: 'pet', event: 'pressed' }], do: [{ do: 'z-pet', entity: 'pet', order: 'sleep' }] },
    ] }));
    put(world, 0.7);
    run(world, 0.2);
    expect(pet(world).gesture?.id).toBe('dance');
    press(world);
    run(world, 0.2);
    expect(pet(world).awake).toBe(false);
    run(world, 10);
    expect(pet(world).awake).toBe(false);
    expect(press(world)).toBe(false);
  });

  it('se sauvegarde et repart au même point', () => {
    const room = level(), world = new World(room);
    put(world, 1);
    run(world, 0.5);
    press(world);
    expect(pet(World.restore(room, world.snapshot())!)).toEqual(pet(world));
  });

  it('refuse une réaction vide ou vers un objet qui n’est pas un Z-PET, et dit tout dans Orchestrer', () => {
    const reactions = (step: object) => ({ reactions: [{ id: 'a', label: 'a', when: [{ on: 'level-starts' }], do: [step] }] });
    expect(() => level({}, reactions({ do: 'z-pet', entity: 'pet' }))).toThrow();
    expect(() => level({}, reactions({ do: 'z-pet', entity: 'allowed', gesture: 'joy' }))).toThrow();
    const text = JSON.stringify(builtinBehaviours(level().entities, id => id));
    for (const words of ['dit bonjour', 'appuie sur E', 's’endort']) expect(text).toContain(words);
  });
});

describe('ses gestes', () => {
  it('partent du repos, y reviennent et restent dans la course de chaque articulation', () => {
    for (const gesture of zPetGestures) {
      const { seconds } = Z_PET_GESTURES[gesture], values = new Map<string, number>();
      for (let t = 0; t <= seconds; t += 0.02) {
        zPetPose(gesture, t, values);
        for (const joint of Z_PET_JOINTS) {
          expect(values.get(joint.id)!, `${gesture} ${joint.id}`).toBeGreaterThanOrEqual(joint.from - 1e-6);
          expect(values.get(joint.id)!, `${gesture} ${joint.id}`).toBeLessThanOrEqual(joint.to + 1e-6);
        }
      }
      if ('loop' in Z_PET_GESTURES[gesture]) continue;
      for (const at of [0, seconds]) {
        zPetPose(gesture, at, values);
        for (const joint of Z_PET_JOINTS) expect(values.get(joint.id)!, `${gesture} ${joint.id} à ${at}`).toBeCloseTo(joint.rest, 3);
      }
    }
  });

  it('se posent en clés dans Animer, et par moment depuis sa fiche, la voix gardée', () => {
    const keys = zPetGestureKeys('joy');
    expect(keys).toHaveLength(Z_PET_JOINTS.length);
    expect(keys.every(track => track.keys.every(([, share]) => share >= 0 && share <= 1))).toBe(true);
    const entity = level().entities[0]!, puppet = PUPPETS['z-pet'];
    const made = gestureClip(level(), entity, 'joy', keys, puppet)!;
    let room = setMoment(made.room, 'pet', 'pressed', 'g:laugh', puppet);
    room = setMoment(room, 'pet', 'pressed', `c:${made.clip}`, puppet);
    expect(momentChoice(room, 'pet', 'pressed', puppet)).toBe(`c:${made.clip}`);
    expect(room.reactions).toHaveLength(1);
    expect(room.reactions![0]!.do).toEqual([{ do: 'play', clip: made.clip }, { do: 'z-pet', entity: 'pet', gesture: 'laugh' }]);
    expect(() => roomSchema.parse(room)).not.toThrow();
    expect(setMoment(room, 'pet', 'pressed', undefined, puppet).reactions).toBeUndefined();
  });
});

describe('sa voix', () => {
  it('dure ce que dure sa phrase, sans jamais saturer, la même à chaque fois', () => {
    for (const gesture of zPetGestures) {
      const phrase = zPetPhrase(gesture), samples = zPetSpeech(gesture);
      if (!phrase) { expect(samples).toHaveLength(0); continue; }
      const seconds = phrase.reduce((sum, { ms }) => sum + ms, 0) / 1000;
      expect(samples.length / 8000).toBeCloseTo(seconds + 0.055, 1);
      const peak = samples.reduce((max, value) => Math.max(max, Math.abs(value)), 0);
      expect(peak, gesture).toBeGreaterThan(0.2);
      expect(samples.every(Number.isFinite)).toBe(true);
      expect([...zPetSpeech(gesture).slice(0, 400)]).toEqual([...samples.slice(0, 400)]);
      const mixed = zPetSamples(gesture, {}, { voice: true, motors: true });
      expect(mixed.reduce((max, value) => Math.max(max, Math.abs(value)), 0), gesture).toBeLessThan(0.6);
    }
  });
  it('va plus vite avec le débit ; ses moteurs suivent ses gestes, sauf quand il dort', () => {
    expect(zPetSpeech('joy', { pace: 1.4 }).length).toBeLessThan(zPetSpeech('joy').length * 0.8);
    expect(zPetMotors('sleep')).toEqual([]);
    expect(zPetServos('dance').some(value => Math.abs(value) > 0.05)).toBe(true);
  });
});

describe('son modèle', () => {
  beforeAll(() => loadKitAssets(['z-pet']));
  const make = () => kitRigs['z-pet']!({ size: [0.36, 0.31, 0.23], color: '#465267', home: 0.155, takesOff: false });
  const work = (over: object = {}): RigWork => ({ on: true, pet: { awake: true, near: false, robot: [0, 0.2, 3], far: false, hidden: false, ...over } }) as RigWork;
  const shape = (rig: ReturnType<typeof make>) => [...rig.geometry.getAttribute('position').array];

  it('tient dans sa boîte, sous le budget de triangles', () => {
    const body = new Mesher();
    kitBuilders['z-pet']!({ body, emissive: new Mesher() } as never, { size: [0.36, 0.31, 0.23], color: '#465267' } as never);
    expect(body.triangles).toBeLessThan(600);
    for (let i = 0; i < body.positions.length; i += 3) {
      expect(Math.abs(body.positions[i]!)).toBeLessThanOrEqual(0.181);
      expect(Math.abs(body.positions[i + 1]!)).toBeLessThanOrEqual(0.156);
      expect(Math.abs(body.positions[i + 2]!)).toBeLessThanOrEqual(0.118);
    }
  });

  it('ne se redessine que s’il bouge ; suit R-01 des yeux ; caché, ne calcule rien', () => {
    const rig = make(), object = new Object3D();
    expect(rig.update(object, 2, work())).toBe(true);
    expect(rig.update(object, 2.05, work())).toBe(false);
    const still = shape(rig);
    for (let t = 2.1; t < 2.6; t += 0.05) rig.update(object, t, work({ near: true, robot: [2, 0.2, 2] }));
    expect(shape(rig)).not.toEqual(still);
    expect(rig.update(object, 3, work({ hidden: true, gesture: { id: 'joy', seconds: 0.3 } }))).toBe(false);
    expect(rig.update(object, 3.1, work({ gesture: { id: 'joy', seconds: 0.3 } }))).toBe(true);
  });

  it('suit une animation, articulation par articulation, puis reprend', () => {
    const rig = make(), object = new Object3D();
    rig.update(object, 2, work());
    const before = shape(rig);
    rig.pose!('oreille-droite', 1);
    expect(rig.update(object, 2.1, work())).toBe(true);
    expect(shape(rig)).not.toEqual(before);
    rig.release!('oreille-droite');
    for (let t = 2.2; t < 2.8; t += 0.05) rig.update(object, t, work());
    shape(rig).forEach((value, k) => expect(value).toBeCloseTo(before[k]!, 3));
  });

  it('a une pièce par articulation dans Meshs, reconnue comme les siennes', () => {
    const parts = Z_PET_PARTS.map(({ id, from, to }) => ({ id, travel: to, min: from }));
    expect(puppetIn(parts)?.puppet.id).toBe('z-pet');
    expect(new Set(Z_PET_PARTS.map(part => part.joint.id)).size).toBe(Z_PET_JOINTS.length);
  });
});
