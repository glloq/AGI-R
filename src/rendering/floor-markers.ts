import * as T from 'three';
import type { Entity } from '../content/room';

/**
 * Marks drawn on the floor for the platform traps (lots P-3, P-3b, docs/73): a hole into the dark,
 * black with a yellow and black striped edge (greg answer 215), and a checkpoint, a teal ring.
 * Unlit, a few hundred bytes each, one or two draw calls. The editor adds the edges of the volume.
 */
export interface FloorMarker {
  readonly object: T.Group;
  readonly resources: { dispose(): void }[];
}

/** Width of the striped edge of a pit, inside its footprint. */
export const PIT_EDGE = 0.08;

/** Yellow and black diagonal stripes, one period per `PIT_EDGE` × 2 along the edge. */
function stripes(): T.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 32;
  canvas.height = 16;
  const g = canvas.getContext('2d')!;
  g.fillStyle = '#16161a';
  g.fillRect(0, 0, 32, 16);
  g.fillStyle = '#f2c230';
  for (const x of [-16, 0, 16, 32]) {
    g.beginPath();
    g.moveTo(x, 16); g.lineTo(x + 8, 16); g.lineTo(x + 24, 0); g.lineTo(x + 16, 0);
    g.fill();
  }
  const texture = new T.CanvasTexture(canvas);
  texture.wrapS = T.RepeatWrapping;
  texture.colorSpace = T.SRGBColorSpace;
  return texture;
}

/** The four striped strips along the inside of a `w` × `d` rectangle, at height `y`, as one geometry. */
function edgeGeometry(w: number, d: number, y: number): T.BufferGeometry {
  const e = Math.min(PIT_EDGE, w / 4, d / 4);
  const positions: number[] = [];
  const uvs: number[] = [];
  const index: number[] = [];
  // Each strip: from (x0, z0) to (x1, z1) along its length, `e` wide towards the inside (nx, nz).
  const strip = (x0: number, z0: number, x1: number, z1: number, nx: number, nz: number) => {
    const length = Math.hypot(x1 - x0, z1 - z0);
    const base = positions.length / 3;
    positions.push(x0, y, z0, x1, y, z1, x1 + nx * e, y, z1 + nz * e, x0 + nx * e, y, z0 + nz * e);
    const repeat = length / (2 * e);
    uvs.push(0, 0, repeat, 0, repeat, 1, 0, 1);
    index.push(base, base + 2, base + 1, base, base + 3, base + 2);
  };
  const [hw, hd] = [w / 2, d / 2];
  strip(-hw, -hd, hw, -hd, 0, 1);
  strip(hw, hd, -hw, hd, 0, -1);
  strip(-hw, hd, -hw, -hd, 1, 0);
  strip(hw, -hd, hw, hd, -1, 0);
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

function withEdges(group: T.Group, resources: { dispose(): void }[], size: readonly number[], colour: number) {
  const box = new T.BoxGeometry(size[0], size[1], size[2]);
  const edges = new T.EdgesGeometry(box);
  box.dispose();
  const line = new T.LineBasicMaterial({ color: colour });
  resources.push(edges, line);
  group.add(new T.LineSegments(edges, line));
}

/** A hole into the dark: black floor 3 mm above its bottom, striped edge 4 mm above. */
export function pitMarker(entity: Entity, editable: boolean): FloorMarker {
  const [w, h, d] = entity.size;
  const plane = new T.PlaneGeometry(w, d);
  plane.rotateX(-Math.PI / 2);
  plane.translate(0, -h / 2 + 0.003, 0);
  const black = new T.MeshBasicMaterial({ color: 0x000000 });
  const edge = edgeGeometry(w, d, -h / 2 + 0.004);
  const texture = stripes();
  const striped = new T.MeshBasicMaterial({ map: texture });
  const resources: { dispose(): void }[] = [plane, black, edge, texture, striped];
  const group = new T.Group();
  group.name = entity.id;
  group.add(new T.Mesh(plane, black), new T.Mesh(edge, striped));
  if (editable) withEdges(group, resources, entity.size, 0x4cd9ff);
  group.position.set(...entity.position);
  return { object: group, resources };
}

/** A checkpoint: a teal ring on the floor, as wide as the smaller side of its box. */
export function checkpointMarker(entity: Entity, editable: boolean): FloorMarker {
  const [w, h, d] = entity.size;
  const outer = Math.min(w, d) / 2;
  const ring = new T.RingGeometry(outer * 0.78, outer, 32);
  ring.rotateX(-Math.PI / 2);
  ring.translate(0, -h / 2 + 0.003, 0);
  const teal = new T.MeshBasicMaterial({ color: 0x35c9b0 });
  const resources: { dispose(): void }[] = [ring, teal];
  const group = new T.Group();
  group.name = entity.id;
  group.add(new T.Mesh(ring, teal));
  if (editable) withEdges(group, resources, entity.size, 0x35c9b0);
  group.position.set(...entity.position);
  return { object: group, resources };
}
