import { expect, test } from 'vitest';
import { BoxGeometry, Group, Mesh, MeshStandardMaterial, Texture } from 'three';
import { ResourceLease } from '../src/rendering/lease';

test('une vue utilise ses propres copies des ressources partagées et les libère seule', () => {
  const texture = new Texture();
  const geometry = new BoxGeometry();
  const material = new MeshStandardMaterial({ map: texture });
  const shared = new Group();
  shared.add(new Mesh(geometry, material), new Mesh(geometry, material));
  const released: string[] = [];
  for (const [name, resource] of [['geometry', geometry], ['material', material], ['texture', texture]] as const) {
    resource.addEventListener('dispose', () => released.push(name));
  }
  const lease = new ResourceLease();
  const view = lease.adopt(shared.clone(true));
  const [a, b] = view.children as Mesh[];
  expect(a!.geometry).not.toBe(geometry);
  expect(a!.geometry).toBe(b!.geometry);
  expect(a!.material).not.toBe(material);
  expect((a!.material as MeshStandardMaterial).map).not.toBe(texture);
  expect((a!.material as MeshStandardMaterial).map).toBe((b!.material as MeshStandardMaterial).map);
  let copies = 0;
  for (const resource of [a!.geometry, a!.material as MeshStandardMaterial, (a!.material as MeshStandardMaterial).map!]) {
    resource.addEventListener('dispose', () => copies++);
  }
  lease.dispose();
  expect(copies).toBe(3);
  expect(released).toEqual([]);
});
