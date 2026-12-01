import { describe, expect, test } from 'vitest';
import { kitAssetIds } from '../src/content/asset-kit';
import { BoxGeometry, Group, Mesh, MeshBasicMaterial } from 'three';
import { measurePreview } from '../src/rendering/thumbnails';

describe('métriques des aperçus', () => {
  test('compte une boîte indexée et les buffers uniques', () => {
    const geometry = new BoxGeometry(1, 2, 3);
    const material = new MeshBasicMaterial();
    const group = new Group();
    group.add(new Mesh(geometry, material), new Mesh(geometry, material));
    const stats = measurePreview(group);
    expect(stats.triangles).toBe(24);
    expect(stats.vertices).toBe(48);
    expect(stats.meshes).toBe(2);
    expect(stats.materials).toBe(1);
    expect(stats.size).toEqual([1, 2, 3]);
    expect(stats.geometryBytes).toBe(geometry.attributes.position!.array.byteLength + geometry.attributes.normal!.array.byteLength + geometry.attributes.uv!.array.byteLength + geometry.index!.array.byteLength);
    geometry.dispose(); material.dispose();
  });
  test('les identifiants du registre sont uniques', () => {
    expect(new Set(kitAssetIds).size).toBe(kitAssetIds.length);
  });
});
