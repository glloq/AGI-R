// Recensement de la scène du Resource Monitor (docs/51 § 7) : géométries et textures partagées
// comptées une fois, instances comptées à chaque dessin, objets imbriqués comptés une fois.
import * as T from 'three';
import { describe, expect, it } from 'vitest';
import { sceneCensus } from '../src/rendering/resource-census';

describe('recensement de la scène', () => {
  it('déduplique géométries et textures, compte les instances et n’entre pas dans un autre objet d’entité', () => {
    const box = new T.BoxGeometry();
    const map = new T.DataTexture(new Uint8Array(4 * 16 * 16), 16, 16);
    const material = new T.MeshStandardMaterial({ map });
    const a = new T.Mesh(box, material);
    const b = new T.Mesh(box, material);
    const lamp = new T.Mesh(new T.SphereGeometry(0.1, 8, 6), new T.MeshBasicMaterial());
    // The lamp hangs under the ceiling object a: counted for itself only.
    a.add(lamp);
    const many = new T.InstancedMesh(box, material, 5);
    const robot = new T.Group();
    robot.add(new T.Mesh(new T.BoxGeometry(), new T.MeshBasicMaterial()));
    const census = sceneCensus({
      entities: [{ id: 'a', object: a }, { id: 'b', object: b }, { id: 'lamp', object: lamp }, { id: 'many', object: many }],
      global: [{ id: 'robot', label: 'Robot', object: robot }],
      perEntity: true,
    });
    expect(census.entities.get('a')).toMatchObject({ triangles: 12, meshes: 1 });
    expect(census.entities.get('b')!.geometries).toEqual(census.entities.get('a')!.geometries);
    expect(census.entities.get('many')!.triangles).toBe(60);
    expect(census.entities.get('lamp')!.triangles).toBe(new T.SphereGeometry(0.1, 8, 6).index!.count / 3);
    // Box shared by a, b and many: one geometry entry; plus the sphere and the robot's box.
    expect(census.geometries.size).toBe(3);
    expect(census.geometries.get(box.uuid)!.triangles).toBe(12);
    expect(census.geometries.get(box.uuid)!.bytes).toBeGreaterThan(0);
    expect(census.textures.size).toBe(1);
    expect(census.textures.get(map.uuid)!.bytes).toBe(16 * 16 * 4);
    expect(census.global[0]).toMatchObject({ id: 'robot', triangles: 12, meshes: 1 });
  });
});
