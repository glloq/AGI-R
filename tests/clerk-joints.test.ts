import { describe, expect, it } from 'vitest';
import { Object3D } from 'three';
import { clerkGestures, CLERK_GESTURES } from '../src/content/clerk-gestures';
import { layParts } from '../src/content/animation/edit';
import { gestureClip, momentChoice, setMoment } from '../src/content/clerk-moments';
import { roomSchema } from '../src/content/room-migrations';
import { ROOM_SCHEMA_VERSION } from '../src/content/room';
import { CLERK_JOINTS, jointShare, jointValue } from '../src/content/kit-joints';
import { clerkAim, clerkGestureKeys, decorLot40Rigs } from '../src/rendering/kit/assets-decor-40';

const rig = () => decorLot40Rigs['clerk-station']({ size: [2, 1.95, 1.05], color: '#c9a227', home: 0.975, takesOff: false, fittings: undefined } as never);
const points = (item: ReturnType<typeof rig>) => Array.from(item.geometry.getAttribute('position').array as Float32Array);
const work = { on: true, clerk: { phase: 'work' as const, seconds: 0, text: '', robot: [0, 0.3, 3], far: false, hidden: false, still: true } };
const furthest = (a: number[], b: number[]) => a.reduce((most, value, k) => Math.max(most, Math.abs(value - b[k]!)), 0);

describe('Articulations de CLERK (CLERK-2)', () => {
  it('chaque geste tient dans les courses et se pose en clés', () => {
    for (const gesture of clerkGestures) {
      const tracks = clerkGestureKeys(gesture);
      expect(tracks.map(track => track.part)).toEqual(CLERK_JOINTS.map(joint => joint.id));
      expect(Math.max(...tracks.map(track => track.keys.length))).toBeLessThan(80);
      for (const { keys } of tracks) for (const [t, share] of keys) {
        expect(share).toBeGreaterThanOrEqual(0);
        expect(share).toBeLessThanOrEqual(1);
        expect(t).toBeLessThanOrEqual(CLERK_GESTURES[gesture].seconds);
      }
    }
  });

  it('au repos, chaque articulation est là où elle est quand rien ne l’anime', () => {
    for (const { part, keys } of clerkGestureKeys('type')) {
      const joint = CLERK_JOINTS.find(item => item.id === part)!;
      expect.soft(Math.abs(jointValue(joint, keys[0]![1]) - joint.rest), part).toBeLessThan((joint.to - joint.from) / 90);
    }
  });

  it('les clés d’un geste redonnent sa pose', () => {
    const object = new Object3D();
    object.updateMatrixWorld();
    for (const gesture of clerkGestures) {
      const tracks = clerkGestureKeys(gesture);
      for (const share of [0.2, 0.5, 0.8]) {
        const free = rig(), driven = rig();
        const t = CLERK_GESTURES[gesture].seconds * share;
        for (const { part, keys } of tracks) {
          const next = keys.findIndex(key => key[0] >= t), b = keys[next < 0 ? keys.length - 1 : next]!, a = keys[Math.max(0, (next < 0 ? keys.length : next) - 1)]!;
          driven.pose!(part, b[0] === a[0] ? a[1] : a[1] + (b[1] - a[1]) * (t - a[0]) / (b[0] - a[0]));
        }
        driven.update(object, 0, { ...work, clerk: { ...work.clerk, text: 'OCCUPE' } });
        const far = () => furthest(points(free), points(driven));
        free.update(object, 0, { ...work, clerk: { ...work.clerk, gesture: { id: gesture, seconds: t }, text: 'OCCUPE', robot: [0, 0.4 - 0.975, 2.2] } });
        expect.soft(far(), `${gesture} à ${share}`).toBeLessThan(0.05);
      }
    }
  });

  it('montre la sortie où qu’elle soit : devant, à côté, derrière, au sol ou en hauteur (greg, 2026-12-27)', () => {
    for (let degrees = -165; degrees <= 165; degrees += 15) for (const height of [0.3, 2.4]) {
      const round = degrees * Math.PI / 180, [way, down] = clerkAim([4 * Math.sin(round), height, 4 * Math.cos(round)]);
      expect.soft(Math.abs(Math.atan2(Math.sin(way - round), Math.cos(way - round))), `${degrees}°, ${height} m`).toBeLessThan(0.3);
      // Its hand is up over the counter: an exit on the floor is lower, a high one is not.
      if (height < 1) expect.soft(down, `${degrees}°`).toBeGreaterThan(0.05);
      else expect.soft(down, `${degrees}°`).toBeLessThan(0.1);
    }
  });

  it('une articulation lâchée reprend son geste', () => {
    const object = new Object3D(), item = rig(), start = points(item);
    item.update(object, 0, work);
    const before = points(item);
    expect(before.length).toBe(start.length);
    item.pose!('tete-tourne', jointShare(CLERK_JOINTS[2]!, -60));
    item.update(object, 0, work);
    expect(furthest(before, points(item))).toBeGreaterThan(0.03);
    item.release!('tete-tourne');
    item.update(object, 0, work);
    expect(furthest(before, points(item))).toBeLessThan(1e-4);
  });
});

describe('Gestes de CLERK dans Animer et dans sa fiche', () => {
  const room = roomSchema.parse({
    schemaVersion: ROOM_SCHEMA_VERSION, id: 'guichet', title: 'Guichet', spawn: [0, 0, 4], links: [],
    entities: [{ id: 'clerk', label: 'CLERK', position: [0, 1.115, 0], size: [2.66, 2.23, 1.82], color: '#e9ad20', solid: true, model: 'clerk-station', mechanism: { type: 'clerk' } }],
  });
  const clerk = room.entities[0]!;

  it('chaque geste devient une animation que le niveau accepte, modifiable et jouée', () => {
    for (const gesture of clerkGestures) {
      const made = gestureClip(room, clerk, gesture, clerkGestureKeys(gesture))!;
      expect(roomSchema.safeParse(made.room).error?.issues ?? []).toEqual([]);
      expect(made.room.animations!.clips[0]!.tracks).toHaveLength(CLERK_JOINTS.length);
    }
  });

  it('un second geste prend la place des clés qu’il recouvre et garde les autres', () => {
    const { room: with1 } = gestureClip(room, clerk, 'wave', clerkGestureKeys('wave'))!;
    const clip = with1.animations!.clips[0]!;
    const laid = layParts(clip, 'clerk', clerkGestureKeys('nod'), CLERK_GESTURES.nod.seconds, 3)!;
    expect(laid.duration).toBeCloseTo(4.6);
    expect(laid.tracks).toHaveLength(CLERK_JOINTS.length);
    for (const track of laid.tracks) if (track.type === 'keys') {
      const before = clip.tracks.find(item => item.id === track.id)!;
      expect(track.keys.slice(0, 1)).toEqual((before as typeof track).keys.slice(0, 1));
      expect(track.keys.map(key => key.t)).toEqual([...new Set(track.keys.map(key => key.t))].sort((a, b) => a - b));
    }
    expect(roomSchema.safeParse({ ...with1, animations: { ...with1.animations, clips: [laid] } }).success).toBe(true);
  });

  it('la fiche choisit un geste par moment : une réaction ordinaire, changée puis retirée', () => {
    const chosen = setMoment(room, 'clerk', 'denied', 'g:shrug');
    expect(chosen.reactions).toHaveLength(1);
    expect(roomSchema.safeParse(chosen).success).toBe(true);
    expect(momentChoice(chosen, 'clerk', 'denied')).toBe('g:shrug');
    const made = gestureClip(chosen, clerk, 'shrug', clerkGestureKeys('shrug'))!;
    const played = setMoment(made.room, 'clerk', 'denied', `c:${made.clip}`);
    expect(played.reactions).toHaveLength(1);
    expect(roomSchema.safeParse(played).success).toBe(true);
    expect(momentChoice(played, 'clerk', 'denied')).toBe(`c:${made.clip}`);
    expect(setMoment(played, 'clerk', 'denied', undefined).reactions).toBeUndefined();
  });
});
