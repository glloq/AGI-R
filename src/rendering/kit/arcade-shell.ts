import { Box3, Float32BufferAttribute, Mesh, MeshBasicMaterial, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { compactCabinets } from '../../content/arcade-variants';
import { cabinetGame, cabinetLook, glassTexture, screenSpill } from './arcade-faces';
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

/** The picture's coordinates on the glass, seen from the front: the models have none. */
export function mapGlass(glass: Mesh, id: Compact) {
  const { tilt, glass: [width, height] } = compactCabinets[id];
  const angle = tilt * Math.PI / 180;
  const position = glass.geometry.getAttribute('position');
  const middle = new Box3().setFromBufferAttribute(position as never).getCenter(new Vector3());
  const up = new Vector3(0, Math.cos(angle), -Math.sin(angle));
  const uv: number[] = [];
  const point = new Vector3();
  for (let i = 0; i < position.count; i++) {
    point.fromBufferAttribute(position, i).sub(middle);
    uv.push(0.5 + point.x / width, 0.5 + point.dot(up) / height);
  }
  glass.geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2));
}

/** `mechanism`: the terminal whose game the glass shows; without it the glass stays neutral (pictures of the Lab). */
export async function loadShell(id: Compact, size: readonly number[], mechanism?: unknown, painted: () => void = () => undefined, lights = false) {
  const { scene } = await new GLTFLoader().parseAsync(await source(id), '');
  const bounds = new Box3().setFromObject(scene);
  const center = bounds.getCenter(new Vector3());
  const extent = bounds.getSize(new Vector3());
  const scale = Math.min(size[0]! / extent.x, size[1]! / extent.y, size[2]! / extent.z);
  scene.scale.setScalar(scale);
  scene.position.set(-center.x * scale, -size[1]! / 2 - bounds.min.y * scale, -center.z * scale);
  scene.name = 'arcade-' + id;
  let glass: MeshBasicMaterial | undefined;
  scene.traverse(child => {
    if (!(child instanceof Mesh)) return;
    child.receiveShadow = true;
    if (child.name === 'Ecran' && mechanism) {
      // The game on the glass itself: no object more to draw.
      mapGlass(child, id);
      const [width, height] = compactCabinets[id].glass;
      for (const material of [child.material].flat()) material.dispose();
      glass = new MeshBasicMaterial({ map: glassTexture(cabinetGame(mechanism), cabinetLook(mechanism), width, height, painted), toneMapped: false });
      child.material = glass;
    }
  });
  const spill = lights && mechanism ? screenSpill(size as [number, number, number], cabinetGame(mechanism), cabinetLook(mechanism)) : undefined;
  return {
    scene,
    /** Its light on the floor, in the cabinet's own frame. */
    spill,
    lit(on: boolean) {
      glass?.color.setScalar(on ? 1 : 0.72);
      spill?.material.color.setScalar(on ? 1 : 0.6);
    },
    dispose() {
      scene.removeFromParent();
      glass?.map?.dispose();
      spill?.removeFromParent();
      spill?.geometry.dispose();
      spill?.material.dispose();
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
