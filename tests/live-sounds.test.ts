import { describe, expect, it } from 'vitest';
import { LiveRun } from '../src/apps/animation-editor/live-run';
import { LiveSounds } from '../src/apps/animation-editor/live-sounds';
import { silentSounds, type SessionSounds } from '../src/audio/sound-loader';
import type { LoopLevel } from '../src/audio/sound-player';
import { usineRoom } from '../src/content/maps/usine';
import type { Room } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';

const usine = roomSchema.parse(usineRoom()) as Room;

function listen(room: Room, at: () => readonly number[]) {
  const run = new LiveRun(room);
  const cues: { key: string; gain: number; source?: string }[] = [];
  let loops: readonly LoopLevel[] = [];
  let stops = 0;
  const player: SessionSounds = {
    ...silentSounds(),
    play: (key, _now, gain = 1, _settings, _muffled, origin) => { if (key) cues.push({ key, gain, ...(origin?.source ? { source: origin.source } : {}) }); return key !== undefined; },
    loops: levels => { loops = levels.map(level => ({ ...level })); },
    stop: () => { stops++; },
  };
  const sounds = new LiveSounds(player, at);
  sounds.attach(run.world);
  run.stepped = () => sounds.cues();
  const seconds = (count: number) => { for (let i = 0; i < count * 30; i++) { run.tick(); sounds.tick(); } };
  return { run, sounds, cues, seconds, heard: () => loops.filter(level => level.gain > 0), stops: () => stops };
}
const belt = usine.entities.find(entity => entity.mechanism?.type === 'conveyor')!;

describe('les sons de « Voir tourner » (docs/227)', () => {
  it('les tapis s’entendent tant qu’ils tournent, d’où la vue regarde', () => {
    const { run, seconds, heard } = listen(usine, () => belt.position);
    seconds(3);
    expect(heard().map(level => level.id)).toContain(belt.id);
    run.press('marche', false);
    seconds(4);
    expect(heard().map(level => level.id)).not.toContain(belt.id);
  });

  it('un objet qui porte à 3 m se tait quand la vue s’éloigne', () => {
    const near = { ...usine, entities: usine.entities.map(entity => (entity.id === belt.id ? { ...entity, soundReach: 3 } : entity)) };
    let eye: readonly number[] = belt.position;
    const { seconds, heard } = listen(near, () => eye);
    seconds(3);
    const close = heard().find(level => level.id === belt.id)!.gain;
    expect(close).toBeGreaterThan(0);
    eye = [belt.position[0] + 2, belt.position[1], belt.position[2]];
    seconds(1);
    expect(heard().find(level => level.id === belt.id)!.gain).toBeLessThan(close);
    eye = [belt.position[0] + 4, belt.position[1], belt.position[2]];
    seconds(1);
    expect(heard().map(level => level.id)).not.toContain(belt.id);
  });

  it('une commande et le son d’une animation du niveau s’entendent, même à grande vitesse', () => {
    const room: Room = { ...usine, animations: { cameras: [], ...usine.animations, clips: [...usine.animations?.clips ?? [], { id: 'tic', label: 'Tic', duration: 1, delay: 0, speed: 1, phase: 0, loop: 'loop', end: 'hold', autoplay: true, priority: 0, tracks: [{ id: 'son', type: 'events', enabled: true, events: [{ t: 0.5, do: 'sound', cue: 'shutter' }] }] }] } } as Room;
    const { run, seconds, cues } = listen(room, () => belt.position);
    run.speed = 4;
    seconds(1);
    expect(cues.filter(cue => cue.key === 'shutter')).toHaveLength(4);
    run.press('marche', false);
    seconds(1);
    run.press('marche', true);
    seconds(1);
    expect(cues.some(cue => cue.source === 'marche')).toBe(true);
  });

  it('coupés, ils se taisent aussitôt et n’accumulent rien ; finis, plus rien n’est écouté', () => {
    const { run, sounds, seconds, heard, cues, stops } = listen(usine, () => belt.position);
    seconds(2);
    sounds.on = false;
    sounds.hush();
    expect(heard()).toHaveLength(0);
    const count = cues.length;
    run.press('marche', false);
    seconds(1);
    expect(cues).toHaveLength(count);
    sounds.on = true;
    run.press('marche', true);
    seconds(2);
    expect(heard().length).toBeGreaterThan(0);
    sounds.end();
    expect(heard()).toHaveLength(0);
    expect(stops()).toBe(2);
    const after = cues.length;
    run.press('marche', false);
    for (let i = 0; i < 30; i++) run.tick();
    expect(cues).toHaveLength(after);
  });

  it('un réglage changé pendant la marche garde l’écoute', () => {
    const { run, sounds, seconds, heard } = listen(usine, () => belt.position);
    seconds(2);
    run.follow({ ...usine });
    sounds.attach(run.world);
    seconds(1);
    expect(heard().map(level => level.id)).toContain(belt.id);
  });
});
