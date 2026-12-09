import { describe, expect, it } from 'vitest';
import { motionsLabRoom } from './fixtures/scenes/motions-lab';
import { reactionClips } from '../src/content/reaction-clips';
import { World } from '../src/runtime/world';
import { at, ticks } from './animation-helpers';

describe('scène « mouvements » (docs/46)', () => {
  it('se valide, fabrique ses clips, prend puis rend la main, monte la grille de 1,1 m', () => {
    const room = motionsLabRoom();
    const made = reactionClips(room);
    expect(made.clips.map(clip => clip.id)).toEqual(['~r0-0', '~r0-1', '~r0-2', '~r1-0', '~r1-1', '~r2-0']);
    const world = new World(room);
    // The presentation takes the movement (a shot of R-01, 2 s), then gives it back.
    ticks(world, 2);
    expect(world.controlLock).toBe('move');
    ticks(world, 60);
    expect(world.controlLock).toBe('none');
    const before = at(world, 'gate')[1];
    // The switch is out of R-01's reach from the start: the reaction is launched as « Lancer maintenant » does.
    world.reactions!.launch('open-gate');
    ticks(world, 70);
    // A solid: its position is simulated, 1.1 m higher after the two seconds of the mouvement.
    expect(at(world, 'gate')[1] - before).toBeCloseTo(1.1, 3);
    // The mouvement holds its end; the blinking (« pendant 2 s ») is over and the lamp is back as authored.
    expect(world.animation!.describe().find(clip => clip.id === '~r0-0')!.status).toBe('done');
    expect(world.animation!.describe().find(clip => clip.id === '~r0-1')!.status).toBe('idle');
  });
});
