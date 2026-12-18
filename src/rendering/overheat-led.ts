import { Box3, BoxGeometry, Mesh, MeshBasicMaterial, type Object3D } from 'three';

/**
 * The LED behind R-01's head (lot ROBOT, greg 2026-12-16): a tiny red cube that blinks while the
 * head lamp overheated. 12 triangles, an unlit material (no light, no shader of its own), hidden
 * the rest of the time. The view decides when it is lit (`RobotRig.warn`), never per frame.
 */
const SIZE = 0.014;

export function createOverheatLed() {
  const led = new Mesh(new BoxGeometry(SIZE, SIZE * 0.7, SIZE * 0.5), new MeshBasicMaterial({ color: 0xff2414 }));
  led.name = 'overheat-led';
  led.visible = false;
  led.castShadow = false;
  led.receiveShadow = false;
  return led;
}

/** Puts the LED on the back of `head` (+Z is behind: the robot looks along −Z), a little above its middle. */
export function placeOnBack(led: Mesh, head: Object3D) {
  head.updateMatrixWorld(true);
  const inverse = head.matrixWorld.clone().invert();
  const box = new Box3();
  const part = new Box3();
  head.traverse(node => {
    const mesh = node as Mesh;
    if (!mesh.isMesh || mesh === led || !mesh.geometry) return;
    if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
    part.copy(mesh.geometry.boundingBox!).applyMatrix4(inverse.clone().multiply(mesh.matrixWorld));
    box.union(part);
  });
  if (box.isEmpty()) return;
  led.position.set((box.min.x + box.max.x) / 2, box.min.y + (box.max.y - box.min.y) * 0.6, box.max.z + SIZE * 0.2);
  head.add(led);
}

export function disposeLed(led: Mesh) {
  led.geometry.dispose();
  (led.material as MeshBasicMaterial).dispose();
}
