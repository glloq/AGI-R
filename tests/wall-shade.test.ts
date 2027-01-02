import { describe, expect, it } from 'vitest';
import { BoxGeometry, Group, Mesh, MeshBasicMaterial, PerspectiveCamera, Raycaster, Scene, Vector3 } from 'three';
import { complexeAccueilRoom } from './fixtures/maps/complexe-valides-accueil';
import { behind, FULL_LEAVES, fullWalls, joinWalls, WallShade } from '../src/rendering/wall-shade';
import { buildKitAsset } from '../src/rendering/kit/build';
import { loadKitAssets } from '../src/rendering/kit/decor-lots';

const room = complexeAccueilRoom();
const walls = joinWalls(fullWalls(room.entities).filter(wall => !wall.leaves));
const hides = (eye: number[], centre: readonly number[], half: number | number[], cut?: number) => walls.some(wall => behind(wall, eye, centre, typeof half === 'number' ? [half, half, half] : half, cut));

describe('ce que les murs cachent (docs/141)', () => {
  it('la guirlande du grand hall est cachée depuis l’accueil, pas depuis le grand hall ni par le passage', () => {
    const lamp = room.entities.find(entity => entity.id === 'guirlande-16')!;
    expect(hides([4.4, 1, 4], lamp.position, 0.12)).toBe(true);
    // Through the window of the south wall (FENETRES-1).
    expect(hides([1.9, 1.5, 4], [1.9, 1.5, 9], 0.12)).toBe(false);
    expect(hides([2.2, 1, 9], lamp.position, 0.12)).toBe(false);
    // In line with the open passage of the south wall.
    expect(hides([6.4, 1, 5], [6.4, 0.6, 9], 0.2)).toBe(false);
    // Over the wall, once the storey above is cut away.
    expect(hides([4.4, 2.4, 4], [4.4, 2.4, 7.4], 0.1)).toBe(true);
    expect(hides([4.4, 2.4, 4], [4.4, 2.4, 7.4], 0.1, 2)).toBe(false);
  });

  it('ne cache jamais ce qu’un rayon peut atteindre', () => {
    // The very boxes of the level: from any eye, no point of a hidden box can be seen.
    const group = new Group();
    for (const { structure, id, position, size } of room.entities) if (structure === 'wall' && /^plan-wall-\d/.test(id)) {
      const mesh = new Mesh(new BoxGeometry(...size as [number, number, number]), new MeshBasicMaterial());
      mesh.position.set(...position as [number, number, number]);
      group.add(mesh);
    }
    group.updateMatrixWorld(true);
    let seed = 7;
    const next = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const ray = new Raycaster();
    let hidden = 0;
    for (let k = 0; k < 4000; k++) {
      const eye = [0.4 + next() * 12, 0.2 + next() * 2.4, 0.4 + next() * 11], centre = [next() * 13, next() * 2.6, next() * 12], half = [0.05 + next() * 0.5, 0.05 + next() * 0.5, 0.05 + next() * 0.5];
      if (!hides(eye, centre, half)) continue;
      hidden++;
      const from = new Vector3(...eye);
      for (let point = 0; point < 4; point++) {
        const to = new Vector3(...centre.map((value, k) => value + (next() < 0.5 ? -1 : 1) * half[k]!) as [number, number, number]);
        ray.set(from, to.clone().sub(from).normalize());
        ray.far = from.distanceTo(to);
        expect(ray.intersectObject(group, true).length, `${eye} → ${to.toArray()}`).toBeGreaterThan(0);
      }
    }
    expect(hidden).toBeGreaterThan(300);
  });

  it('une porte pleine fermée prolonge son mur ; ouverte, non', () => {
    const shade = new WallShade(room.entities, room.entities);
    const scene = new Scene(), camera = new PerspectiveCamera();
    camera.position.set(2, 1, 1.75);
    // Behind the middle of the red room's door.
    const table = new Mesh(new BoxGeometry(0.4, 0.4, 0.4), new MeshBasicMaterial());
    table.position.set(11, 0.5, 1.75);
    scene.add(table, camera);
    scene.updateMatrixWorld(true);
    const seen = (open: boolean, shadows = false) => {
      shade.follow(leaf => !(open && leaf.id === 'plan-door-porte-rouge'));
      shade.hide(scene, camera, 720, shadows, Infinity);
      const mask = table.layers.mask;
      shade.restore();
      expect(table.layers.mask).toBe(1);
      return mask !== 0;
    };
    expect(seen(true)).toBe(true);
    expect(seen(false)).toBe(false);
    // What casts a shadow stays for the images that draw the shadows again.
    table.castShadow = true;
    expect(seen(false, true)).toBe(true);
    expect(seen(false)).toBe(false);
  });

  it('un battant fermé de ces portes remplit toute son ouverture', async () => {
    await loadKitAssets([...FULL_LEAVES] as Parameters<typeof loadKitAssets>[0]);
    const model = (name: string, size: [number, number, number]) => buildKitAsset(name as Parameters<typeof buildKitAsset>[0], { size, color: '#808080' });
    for (const name of FULL_LEAVES) for (const size of [[0.9, 2.1, 0.06], [0.55, 2.1, 0.06]] as [number, number, number][]) {
      const { body, light } = model(name, size);
      const corners = [body, light].flatMap(part => Array.from({ length: part.triangles }, (_, index) => Array.from({ length: 3 }, (__, k) => [part.positions[index * 9 + k * 3]!, part.positions[index * 9 + k * 3 + 1]!])));
      const side = (a: number[], b: number[], x: number, y: number) => (b[0]! - a[0]!) * (y - a[1]!) - (b[1]! - a[1]!) * (x - a[0]!);
      for (let i = 0; i < 24; i++) for (let j = 0; j < 40; j++) {
        const x = ((i + 0.5) / 24 - 0.5) * size[0], y = ((j + 0.5) / 40 - 0.5) * size[1];
        const full = corners.some(([a, b, c]) => {
          const sides = [side(a!, b!, x, y), side(b!, c!, x, y), side(c!, a!, x, y)];
          return sides.every(value => value >= 0) || sides.every(value => value <= 0);
        });
        if (!full) expect.fail(`${name} laisse un jour en ${x.toFixed(2)}, ${y.toFixed(2)}`);
      }
    }
  });
});
