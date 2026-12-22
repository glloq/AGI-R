import { Box3, Mesh, MeshStandardMaterial, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import logic from '../../../tools/arcade-cabinet/variants/arcade-g0.glb?url';
import industrial from '../../../tools/arcade-cabinet/variants/arcade-g2.glb?url';
import neural from '../../../tools/arcade-cabinet/variants/arcade-g3.glb?url';

const files = { g0: logic, g2: industrial, g3: neural };
type Compact = keyof typeof files;

// No shared mutable scene graph. Cache only the small source files,
// and release every geometry/material as its owner leaves the room.
const sources = new Map<Compact, Promise<ArrayBuffer>>();
function source(id: Compact) {
  let bytes = sources.get(id);
  if (!bytes) {
    bytes = fetch(files[id]).then(response => {
      if (!response.ok) throw new Error('Borne ' + id + ' · HTTP ' + response.status);
      return response.arrayBuffer();
    });
    sources.set(id, bytes);
    bytes.catch(() => sources.delete(id));
  }
  return bytes;
}

export async function loadShell(id: Compact, size: readonly number[]) {
  const { scene } = await new GLTFLoader().parseAsync(await source(id), '');
  const bounds = new Box3().setFromObject(scene);
  const center = bounds.getCenter(new Vector3());
  const extent = bounds.getSize(new Vector3());
  const scale = Math.min(size[0]! / extent.x, size[1]! / extent.y, size[2]! / extent.z);
  scene.scale.setScalar(scale);
  scene.position.set(-center.x * scale, -size[1]! / 2 - bounds.min.y * scale, -center.z * scale);
  scene.name = 'arcade-' + id;
  let glass: MeshStandardMaterial | undefined;
  scene.traverse(child => {
    if (!(child instanceof Mesh)) return;
    child.receiveShadow = true;
    if (child.name === 'Ecran' && child.material instanceof MeshStandardMaterial) {
      glass = child.material.clone();
      child.material = glass;
    }
  });
  return {
    scene,
    lit(on: boolean) {
      if (glass) glass.emissive.setHex(on ? 0x419c78 : 0);
    },
    dispose() {
      scene.removeFromParent();
      const resources = new Set<{ dispose(): void }>();
      scene.traverse(child => {
        if (!(child instanceof Mesh)) return;
        resources.add(child.geometry);
        for (const material of [child.material].flat()) resources.add(material);
      });
      resources.forEach(resource => resource.dispose());
    },
  };
}
