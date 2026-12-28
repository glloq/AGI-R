import { Object3D, Vector3 } from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { clerkExits, clerkText, CLERK_DISPLAY, CLERK_SECONDS } from '../src/content/clerk';
import { addExit, exitConditions, freeExits, removeExit, setExitCondition } from '../src/content/clerk-exits';
import { builtinBehaviours } from '../src/content/builtin-logic';
import { roomSchema } from '../src/content/room-migrations';
import { ROOM_SCHEMA_VERSION, type Room } from '../src/content/room';
import { kitBuilders } from '../src/rendering/kit/assets';
import { loadKitAssets } from '../src/rendering/kit/decor-lots';
import { Mesher } from '../src/rendering/kit/mesher';
import { emissiveMechanisms } from '../src/rendering/kit/scene';
import { kitRigs } from '../src/rendering/kit/rigs';
import { World } from '../src/runtime/world';

/** A counter in the middle facing +z, two doors to the east, a switch for the file and one for the door B. */
const level = (mechanism: object = {}, more: object = {}): Room => roomSchema.parse({
  schemaVersion: ROOM_SCHEMA_VERSION, id: 'guichet', title: 'Guichet', spawn: [0, 0, 4],
  entities: [
    { id: 'clerk', label: 'CLERK', position: [0, 1.115, 0], size: [2.66, 2.23, 1.82], color: '#e9ad20', solid: true, model: 'clerk-station', mechanism: { type: 'clerk', range: 1.2, code: '0306', ...mechanism } },
    { id: 'door-a', label: 'Trappe A', position: [4, 0.4, 3], size: [0.1, 0.8, 0.8], color: '#888888', solid: true, mechanism: { type: 'door', travel: [0, 1, 0] } },
    { id: 'door-b', label: 'Trappe B', position: [4, 0.4, -3], size: [0.1, 0.8, 0.8], color: '#888888', solid: true, mechanism: { type: 'door', travel: [0, 1, 0] } },
    { id: 'file', label: 'Dossier', position: [-1, 0.4, 2], size: [0.2, 0.2, 0.1], color: '#888888', solid: false, mechanism: { type: 'switch', initial: false } },
    { id: 'badge', label: 'Badge', position: [1, 0.4, 2], size: [0.2, 0.2, 0.1], color: '#888888', solid: false, mechanism: { type: 'switch', initial: false } },
  ],
  links: [{ from: 'clerk', to: 'door-a', input: 'in' }, { from: 'clerk', to: 'door-b', input: 'in' }],
  ...more,
});
const run = (world: World, seconds: number) => { for (let t = 0; t < seconds * 30 - 1e-6; t++) world.step(0, 0, 1 / 30); };
const FRONT = [0, 1.5] as const, AWAY = [0, 4.2] as const;
const put = (world: World, [x, z]: readonly [number, number]) => { world.player[0] = x; world.player[2] = z; };
const DONE = CLERK_SECONDS.greet + CLERK_SECONDS.check + CLERK_SECONDS.stamp + 0.2;

describe('CLERK, le guichet de transit (docs/197)', () => {
  it('reçoit R-01, contrôle, tamponne et ouvre ses sorties ; elles restent ouvertes', () => {
    const world = new World(level());
    run(world, 1);
    expect(world.clerk('clerk')).toMatchObject({ phase: 'work', text: 'OCCUPE' });
    put(world, FRONT);
    run(world, 0.5);
    expect(world.clerk('clerk')!.text).toBe('ATTENDRE');
    run(world, 2);
    expect(world.clerk('clerk')!.text).toBe('CONTROLE');
    expect(world.active('door-a')).toBe(false);
    run(world, DONE - 2.5);
    expect(world.clerk('clerk')).toMatchObject({ phase: 'open', text: 'CODE 0306' });
    expect([world.active('door-a'), world.active('door-b')]).toEqual([true, true]);
    run(world, 4);
    expect(world.clerk('clerk')!.text).toBe('ACCES A B');
    put(world, AWAY);
    run(world, 0.2);
    expect(world.clerk('clerk')!.text).toBe('SUIVANT');
    run(world, 3);
    expect(world.clerk('clerk')!.text).toBe('OCCUPE');
    expect(world.active('door-a')).toBe(true);
    // Back at the counter: the code can be read again, nothing is checked twice.
    put(world, FRONT);
    run(world, 0.1);
    expect(world.clerk('clerk')!.text).toBe('CODE 0306');
  });

  it('montre la sortie qui vient de s’ouvrir, pas la première de la liste (greg, 2026-12-27)', () => {
    const room = level({ exits: [{ door: 'door-b', when: 'badge' }] }), world = new World(room);
    const at = (id: string) => room.entities.find(entity => entity.id === id)!.position;
    put(world, FRONT);
    run(world, DONE);
    expect(world.clerk('clerk')!.exit).toEqual(at('door-a'));
    put(world, [1, 1.6]);
    world.apply({ type: 'interact', entity: 'badge' });
    run(world, 0.2);
    expect(world.active('door-b')).toBe(true);
    expect(world.clerk('clerk')!.exit).toEqual(at('door-b'));
    // Two that open at once: the first of the list, as before.
    const both = new World(level());
    put(both, FRONT);
    run(both, DONE);
    expect(both.clerk('clerk')!.exit).toEqual(at('door-a'));
  });

  it('partir pendant le contrôle ne vaut pas validation ; ni être derrière le comptoir', () => {
    const world = new World(level());
    put(world, FRONT);
    run(world, 3);
    put(world, AWAY);
    run(world, 6);
    expect(world.clerk('clerk')!.phase).toBe('work');
    expect(world.active('door-a')).toBe(false);
    put(world, [0, -1.5]);
    run(world, 6);
    expect(world.clerk('clerk')!.phase).toBe('work');
  });

  it('refuse un dossier incomplet, puis le reprend dès qu’il est en règle', () => {
    const world = new World(level({}, { links: [{ from: 'clerk', to: 'door-a', input: 'in' }, { from: 'file', to: 'clerk', input: 'in' }] }));
    put(world, FRONT);
    run(world, 6);
    expect(world.clerk('clerk')!.text).toBe('REFUSE');
    expect(world.active('door-a')).toBe(false);
    put(world, [-1, 1.6]);
    expect(world.apply({ type: 'interact', entity: 'file' })).toBe(true);
    run(world, 3 + CLERK_SECONDS.check + CLERK_SECONDS.stamp);
    expect(world.active('door-a')).toBe(true);
  });

  it('une sortie à condition n’ouvre qu’avec elle, et l’afficheur nomme celles qui sont ouvertes', () => {
    const world = new World(level({ exits: [{ door: 'door-b', when: 'badge' }], code: undefined }));
    put(world, FRONT);
    run(world, DONE + 0.2);
    expect([world.active('door-a'), world.active('door-b')]).toEqual([true, false]);
    expect(world.clerk('clerk')!.text).toBe('ACCES A');
    put(world, [1, 1.6]);
    world.apply({ type: 'interact', entity: 'badge' });
    run(world, 0.2);
    expect(world.active('door-b')).toBe(true);
    expect(world.clerk('clerk')!.text).toBe('ACCES A B');
  });

  it('« referme derrière R-01 » attend qu’il soit passé et loin de la porte', () => {
    const world = new World(level({ shut: true }));
    put(world, FRONT);
    run(world, DONE);
    put(world, [3.95, 3]);
    run(world, 1);
    expect(world.active('door-a')).toBe(true);
    put(world, [4.6, 3]);
    run(world, 0.5);
    expect(world.active('door-a')).toBe(true);
    put(world, [5.6, 3]);
    run(world, 0.5);
    expect(world.active('door-a')).toBe(false);
  });

  it('sauvegarde et reprend où il en était, la sortie à condition comprise', () => {
    const room = level({ exits: [{ door: 'door-b', when: 'badge' }] });
    const world = new World(room);
    put(world, FRONT);
    run(world, DONE);
    const again = World.restore(room, world.snapshot())!;
    expect(again).toBeDefined();
    expect(again.clerk('clerk')).toEqual(world.clerk('clerk'));
    run(again, 0.2);
    expect([again.active('door-a'), again.active('door-b')]).toEqual([true, false]);
  });

  it('les réactions entendent l’arrivée, le refus et le passage', () => {
    const heard = (event: string) => ({ id: `r-${event}`, label: event, when: [{ on: 'clerk', entity: 'clerk', event }], do: [{ do: 'set-memory', memory: `m-${event}`, value: true }] });
    const events = ['arrives', 'denied', 'passed'];
    const room = level({}, {
      links: [{ from: 'file', to: 'clerk', input: 'in' }, { from: 'clerk', to: 'door-a', input: 'in' }],
      memories: events.map(event => ({ id: `m-${event}`, label: event, kind: 'flag', initial: false })), reactions: events.map(heard),
    });
    const world = new World(room);
    const known = () => events.map(event => world.signalValue(`m-${event}`));
    put(world, FRONT);
    run(world, 0.3);
    expect(known()).toEqual([true, false, false]);
    run(world, 5);
    expect(known()).toEqual([true, true, false]);
    put(world, [-1, 1.6]);
    world.apply({ type: 'interact', entity: 'file' });
    run(world, 9);
    put(world, [4, 3]);
    run(world, 0.2);
    put(world, [5.6, 3]);
    run(world, 0.2);
    expect(known()).toEqual([true, true, true]);
    expect(() => level({}, { reactions: [{ ...heard('arrives'), when: [{ on: 'clerk', entity: 'file', event: 'arrives' }], do: [{ do: 'say', text: 'x' }] }] })).toThrow(/guichet/);
  });

  it('au plus quatre sorties, et une condition qui répond oui ou non', () => {
    expect(() => level({ exits: [{ door: 'door-b', when: 'absent' }] })).toThrow(/oui ou non/);
    expect(() => level({ code: 'dossier' })).toThrow();
  });

  it('Orchestrer dit ce qu’il fait, sans logique cachée', () => {
    const room = level({ exits: [{ door: 'door-b', when: 'badge' }] });
    const [told] = builtinBehaviours(room.entities, id => room.entities.find(entity => entity.id === id)!.label);
    expect(told).toMatchObject({ entity: 'clerk', kind: 'Guichet de CLERK', follows: ['badge'] });
    expect(told!.sentences.join(' ')).toMatch(/CODE 0306.*« Badge ».*« Trappe B »/);
  });

  it('les sorties se règlent d’une fiche : ajouter, poser une condition, retirer', () => {
    let room: Room = { ...level(), links: [] };
    expect(freeExits(room, 'clerk').map(({ id }) => id)).toEqual(['door-a', 'door-b']);
    room = addExit(addExit(room, 'clerk', 'door-b'), 'clerk', 'door-a');
    expect(clerkExits('clerk', room.links)).toEqual(['door-b', 'door-a']);
    expect(freeExits(room, 'clerk')).toEqual([]);
    expect(exitConditions(room, 'clerk', 'door-b').map(({ id }) => id)).toEqual(['door-a', 'file', 'badge']);
    room = setExitCondition(room, 'clerk', 'door-b', 'badge');
    expect(room.entities[0]!.mechanism).toMatchObject({ exits: [{ door: 'door-b', when: 'badge' }] });
    expect(roomSchema.safeParse(room).success).toBe(true);
    room = removeExit(room, 'clerk', 'door-b');
    expect(clerkExits('clerk', room.links)).toEqual(['door-a']);
    expect(room.entities[0]!.mechanism).not.toHaveProperty('exits');
  });
});

describe('CLERK à l’image', () => {
  beforeAll(() => loadKitAssets(['clerk-station']));
  const spec = { size: [2.66, 2.23, 1.82] as [number, number, number], color: '#e9ad20', home: 1.115, takesOff: false };

  it('tient dans sa boîte, en un seul dessin léger', () => {
    const body = new Mesher(), light = new Mesher(), turn = new Mesher();
    kitBuilders['clerk-station']!({ body, light, turn }, { size: spec.size, color: spec.color });
    expect(light.triangles + turn.triangles).toBe(0);
    expect(body.triangles).toBeLessThanOrEqual(2000);
    for (let k = 0; k < body.positions.length; k++) expect(Math.abs(body.positions[k]!)).toBeLessThanOrEqual(spec.size[k % 3]! / 2 + 0.006);
  });

  it('son afficheur sait écrire tout ce que dit la machine', () => {
    for (const phase of ['work', 'greet', 'check', 'stamp', 'denied', 'open', 'next'] as const) for (let t = 0; t < 12; t++) {
      expect(clerkText(phase, t, 'ABCDEFG', 'ABCD').length).toBeLessThanOrEqual(CLERK_DISPLAY);
    }
  });

  it('E présente le dossier, le représente après un refus, agace CLERK pendant le contrôle, remontre la sortie', () => {
    const room = level({ call: true, refusal: 'Il manque le tampon bleu.' }, { links: [{ from: 'file', to: 'clerk', input: 'in' }, { from: 'clerk', to: 'door-a', input: 'in' }] });
    const world = new World(room), press = () => world.apply({ type: 'interact', entity: 'clerk' }), counter = () => world.clerk('clerk')!;
    run(world, 0.5);
    expect(press()).toBe(false);
    put(world, FRONT);
    run(world, 4);
    // It waits as long as it takes.
    expect(counter()).toMatchObject({ phase: 'greet' });
    expect(world.interactables().map(item => item.id)).toContain('clerk');
    expect(press()).toBe(true);
    run(world, 0.1);
    expect(counter().phase).toBe('check');
    for (const [text, gesture] of [['PATIENCE', 'patience'], ['SILENCE', 'knock'], ['SOUPIR', 'facepalm']]) {
      expect(press()).toBe(true);
      expect(counter()).toMatchObject({ text, gesture: { id: gesture } });
    }
    // Saved in the middle, the same goes on.
    const twin = World.restore(room, world.snapshot())!;
    expect(twin.clerk('clerk')).toEqual(counter());
    run(world, CLERK_SECONDS.check);
    expect(counter()).toMatchObject({ phase: 'denied', text: 'REFUSE' });
    expect(world.announcements()[0]!.message).toBe('Il manque le tampon bleu.');
    run(world, 4);
    expect(counter().phase).toBe('denied');
    world.apply({ type: 'interact', entity: 'file' });
    run(world, 4);
    expect(counter().phase).toBe('denied');
    if (!world.active('file')) { put(world, [-1, 2.4]); world.apply({ type: 'interact', entity: 'file' }); put(world, FRONT); run(world, 0.1); }
    expect(world.active('file')).toBe(true);
    press();
    run(world, CLERK_SECONDS.check + 0.2);
    expect(counter().phase).toBe('stamp');
    expect(press()).toBe(false);
    run(world, CLERK_SECONDS.stamp);
    expect(counter().phase).toBe('open');
    run(world, 3);
    press();
    expect(counter()).toMatchObject({ text: 'CODE 0306', gesture: { id: 'point' }, exit: [4, 0.4, 3] });
  });

  it('ses moments déclenchent des réactions ; un geste ou un texte demandé passe devant le sien', () => {
    const say = (event: string, step: object) => ({ id: `r-${event}`, label: event, when: [{ on: 'clerk', entity: 'clerk', event }], do: [step] });
    const world = new World(level({}, { reactions: [
      say('arrives', { do: 'clerk', entity: 'clerk', gesture: 'dance', text: 'BONJOUR', seconds: 2 }), say('stamps', { do: 'clerk', entity: 'clerk', gesture: 'nod' }), say('leaves', { do: 'clerk', entity: 'clerk', text: 'AU REVOIR' }),
    ] }));
    put(world, FRONT);
    run(world, 0.5);
    expect(world.clerk('clerk')).toMatchObject({ phase: 'greet', text: 'BONJOUR', gesture: { id: 'dance' } });
    // The check starts all the same; the gesture ends when asked.
    run(world, 1);
    expect(world.clerk('clerk')).toMatchObject({ phase: 'check', gesture: { id: 'dance' } });
    run(world, 1.5);
    expect(world.clerk('clerk')!.gesture).toBeUndefined();
    run(world, DONE - 3);
    put(world, AWAY);
    run(world, 0.3);
    expect(world.clerk('clerk')!.text).toBe('AU REVOIR');
    for (const step of [{ do: 'clerk', entity: 'file', gesture: 'nod' }, { do: 'clerk', entity: 'clerk' }]) expect(() => level({}, { reactions: [say('arrives', step)] })).toThrow();
  });

  it('bouge à chaque image de près, dix fois par seconde de loin, pas du tout hors de l’image', () => {
    const rig = kitRigs['clerk-station']!(spec), object = new Object3D();
    const moves = (from: number, change: object) => {
      let count = 0;
      for (let k = 0; k < 60; k++) if (rig.update(object, from + k / 30, { on: true, clerk: { phase: 'work', seconds: 0, text: 'OCCUPE', robot: [0, 0, 3], far: false, hidden: false, ...change } })) count++;
      return count;
    };
    moves(0, {});
    expect(moves(2, {})).toBe(60);
    expect(moves(6, { far: true })).toBeLessThanOrEqual(21);
    expect(moves(8, { hidden: true })).toBe(0);
    rig.dispose();
  });

  it('ses mains restent au bout de ses bras, et rien ne saute d’une image à l’autre', () => {
    const rig = kitRigs['clerk-station']!(spec), object = new Object3D();
    const positions = () => rig.geometry.getAttribute('position').array as Float32Array;
    let before: Float32Array | undefined;
    const point = new Vector3();
    for (let t = 0; t < 66; t += 0.1) {
      rig.update(object, t, { on: true, clerk: { phase: t < 50 ? 'work' : 'greet', seconds: t - 50, text: 'OCCUPE', robot: [0, 0, 3], far: false, hidden: false } });
      const now = positions().slice();
      for (let k = 0; k < now.length; k += 3) {
        point.set(now[k]!, now[k + 1]!, now[k + 2]!);
        if (!Number.isFinite(point.x + point.y + point.z)) throw new Error(`sommet ${k / 3} perdu à ${t.toFixed(1)} s`);
        if (before && Math.hypot(now[k]! - before[k]!, now[k + 1]! - before[k + 1]!, now[k + 2]! - before[k + 2]!) > 0.4) throw new Error(`saut à ${t.toFixed(1)} s, sommet ${k / 3}`);
      }
      before = now;
    }
    rig.dispose();
  });
});

it('garde ses couleurs : le guichet n’est pas dessiné en entier comme un voyant', () => {
  expect(emissiveMechanisms.has('clerk')).toBe(false);
});
