import * as T from 'three';
import { expect, test } from 'vitest';
import { World } from '../src/runtime/world';
import { AnimationBinder, type AnimatedItem } from '../src/rendering/animation/binder';
import { RoomLights } from '../src/rendering/room-lights';
import { animationPresets, presetRefusal } from '../src/content/animation/presets';
import { animatedRoom, light, prop, ticks } from './animation-helpers';

/**
 * What each ready-made behaviour costs once in a level: pictures it asks for per second (the view
 * draws on demand, 20 per second at most) and values it writes per picture. A decor and a light,
 * the clip started with the level.
 */
function measure(presetId: string) {
  const preset = animationPresets.find(item => item.id === presetId)!;
  const entities = [prop('decor', [0, 1, 0], [1, 0.2, 1]), light('lampe', [1, 2.6, 0], true)];
  const room = animatedRoom({ entities });
  const targets = room.entities.filter(entity => (entity.id === 'decor' || entity.id === 'lampe') && presetRefusal(preset, entity, false) === undefined);
  const built = preset.build(targets);
  const world = new World({ ...room, animations: { clips: [{ id: 'c', label: 'c', ...built, autoplay: true }], cameras: [] } });
  const scene = new T.Scene();
  const items: AnimatedItem[] = world.room.entities.filter(entity => entity.id === 'decor' || entity.id === 'lampe').map(entity => {
    const object = new T.Mesh(new T.BoxGeometry(), new T.MeshStandardMaterial({ color: '#808080', map: new T.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1) }));
    scene.add(object);
    return { entity, object };
  });
  const lights = new RoomLights(scene, world);
  lights.setBudget('normal', false);
  const binder = new AnimationBinder(lights);
  binder.bind(world.animation, items);
  const seconds = Math.max(4, built.duration);
  let pictures = 0;
  let writes = 0;
  let shadows = 0;
  const count = () => {
    const result = binder.update(world.seconds);
    if (result.changed) pictures++;
    if (result.shadows) shadows++;
    writes += binder.written;
  };
  for (let tick = 0; tick < seconds * 30; tick++) {
    ticks(world, 1);
    if (tick % 3 !== 2) count();
  }
  const during = { pictures: pictures / seconds, writes: pictures ? writes / pictures : 0, shadows: shadows / seconds };
  pictures = 0;
  for (let tick = 0; tick < 60; tick++) {
    ticks(world, 1);
    if (tick % 3 !== 2) count();
  }
  return { preset, loop: built.loop, targets: targets.length, ...during, after: pictures / 2 };
}

test('coût des comportements prêts à l’emploi : images demandées par seconde, écritures, repos après la fin', () => {
  const rows = animationPresets.map(preset => measure(preset.id));
  process.stderr.write(`${rows.map(row => `${row.preset.id.padEnd(14)} ${row.loop.padEnd(9)} cibles ${row.targets}  images/s ${row.pictures.toFixed(1).padStart(5)}  écritures/image ${row.writes.toFixed(1).padStart(4)}  ombres/s ${row.shadows.toFixed(1).padStart(5)}  après ${row.after}`).join('\n')}\n`);
  for (const row of rows) {
    expect(row.targets, row.preset.id).toBeGreaterThan(0);
    // Never more than the picture rate, and nothing once a one-shot behaviour is over.
    expect(row.pictures, row.preset.id).toBeLessThanOrEqual(20);
    if (row.loop === 'none') expect(row.after, row.preset.id).toBe(0);
    // The class shown to the author in the « Comportements » pane says what was measured.
    const measured = row.loop === 'none' ? 'once' : row.pictures < 5 ? 'low' : row.pictures <= 13 ? 'medium' : 'high';
    expect(row.preset.cost, row.preset.id).toBe(measured);
  }
});
