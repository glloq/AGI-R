import { BufferAttribute, BufferGeometry, Matrix4, Object3D, Skeleton, SkinnedMesh, Sphere, Vector3, type Bone, type Material } from 'three';
import { OUTLINE_JOINED, OUTLINE_NORMAL, outlineNormals } from './outline';

/**
 * A rigid part of R-01 (lot DESSINS-1, docs/141, ADR 0213): a node that carries its geometry in its
 * own frame, but draws nothing itself. The robot is drawn by {@link RobotSkin}, all the parts of
 * one material in one mesh.
 */
export class RobotPart extends Object3D {
  constructor(public geometry: BufferGeometry) {
    super();
  }
}

/** R-01's box in every pose, about its feet (m): wide of the arms stretched out and of a jump. */
const REACH = new Sphere(new Vector3(0, 0.4, 0), 1.6);

/**
 * Parts drawn together: each vertex follows its part (a skeleton whose bones are the parts), so
 * eight meshes and their eight outlines cost two draw calls per material. The parts keep their
 * geometry: its arrays are now windows on the joined ones, so what moves vertices (the shins'
 * slide, the arms) writes there as before, then says it with {@link moved}.
 */
export class RobotSkin {
  readonly mesh: SkinnedMesh;
  private readonly at = new Map<RobotPart, { vertex: number; corner: number }>();

  /** The last part's indices come last: it may be cut short ({@link cut}). */
  constructor(parts: readonly RobotPart[], material: Material) {
    const names = Object.keys(parts[0]!.geometry.attributes);
    const count = (part: RobotPart) => part.geometry.getAttribute('position').count;
    const total = parts.reduce((sum, part) => sum + count(part), 0);
    const joined = new BufferGeometry();
    for (const name of names) {
      const size = parts[0]!.geometry.getAttribute(name).itemSize;
      joined.setAttribute(name, new BufferAttribute(new Float32Array(total * size), size));
    }
    const ink = new BufferAttribute(new Int8Array(total * 3), 3, true);
    joined.setAttribute(OUTLINE_NORMAL, ink);
    const bone = new Uint8Array(total * 4), weight = new Uint8Array(total * 4);
    const index: number[] = [];
    let vertex = 0;
    parts.forEach((part, rank) => {
      const { geometry } = part;
      const size = count(part);
      this.at.set(part, { vertex, corner: index.length });
      // Each part keeps the outline it had alone, never welded with its neighbour's.
      ink.array.set(outlineNormals(geometry).array, vertex * 3);
      for (const name of names) {
        const own = geometry.getAttribute(name) as BufferAttribute;
        const window = (joined.getAttribute(name).array as Float32Array).subarray(vertex * own.itemSize, (vertex + size) * own.itemSize);
        window.set(own.array);
        geometry.setAttribute(name, new BufferAttribute(window, own.itemSize));
      }
      for (let i = vertex; i < vertex + size; i++) { bone[i * 4] = rank; weight[i * 4] = 255; }
      const corners = geometry.index?.count ?? size;
      for (let i = 0; i < corners; i++) index.push(vertex + (geometry.index?.getX(i) ?? i));
      vertex += size;
    });
    joined.setAttribute('skinIndex', new BufferAttribute(bone, 4));
    joined.setAttribute('skinWeight', new BufferAttribute(weight, 4, true));
    joined.setIndex(index);
    this.mesh = new SkinnedMesh(joined, material);
    this.mesh.name = 'R01_skin';
    this.mesh.bind(new Skeleton(parts as unknown as Bone[], parts.map(() => new Matrix4())), new Matrix4());
    this.mesh.boundingSphere = REACH.clone();
    this.mesh.userData[OUTLINE_JOINED] = true;
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
  }

  /** Vertices of `part` were moved in its geometry: they are sent again, and no others. */
  moved(part: RobotPart) {
    const place = this.at.get(part);
    if (!place) return;
    for (const name of ['position', 'normal']) {
      const attribute = this.mesh.geometry.getAttribute(name) as BufferAttribute | undefined;
      const size = part.geometry.getAttribute(name)?.array.length;
      if (!attribute || !size) continue;
      // Moved again before it was sent (a picture not drawn): once is enough.
      if (!attribute.updateRanges.some(range => range.start === place.vertex * 3)) attribute.addUpdateRange(place.vertex * 3, size);
      attribute.needsUpdate = true;
    }
  }

  /** Draws only the first `corners` indices of `part`, the last one (Infinity: all of it). */
  cut(part: RobotPart, corners: number) {
    const place = this.at.get(part);
    if (place) this.mesh.geometry.setDrawRange(0, place.corner + corners);
  }

  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.skeleton.dispose();
  }
}
