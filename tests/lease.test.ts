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

test('deux matériaux réglés pareil, venus de deux modèles, ne font plus qu’un matériau dans la vue', () => {
  const zone = (grainZone: string) => {
    const material = new MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.6, metalness: 0.1, name: grainZone });
    material.userData = { agirMaterialGrain: { level: 'fin' }, agirGrainZone: grainZone };
    return material;
  };
  const shiny = new MeshStandardMaterial({ vertexColors: true, roughness: 0.2 });
  const glowing = new MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.1, emissive: 0x00ff00 });
  glowing.userData = { agirMaterialGrain: { level: 'fin' } };
  const patched = new MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.1 });
  patched.userData = { agirMaterialGrain: { level: 'fin' } };
  patched.onBeforeCompile = () => undefined;
  const geometry = new BoxGeometry();
  const lease = new ResourceLease();
  const first = lease.adopt(new Mesh(geometry, zone('a'))) as Mesh;
  const second = lease.adopt(new Mesh(geometry, [zone('b'), shiny, glowing, patched])) as Mesh;
  const [same, other, lit, custom] = second.material as MeshStandardMaterial[];
  expect(same).toBe(first.material);
  expect(other).not.toBe(first.material);
  expect(lit).not.toBe(first.material);
  expect(custom).not.toBe(first.material);
  let disposed = 0;
  (first.material as MeshStandardMaterial).addEventListener('dispose', () => disposed++);
  lease.dispose();
  expect(disposed).toBe(1);
});
