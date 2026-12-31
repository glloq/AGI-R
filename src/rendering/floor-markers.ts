import * as T from 'three';
import type { Entity } from '../content/room';

/**
 * Marks drawn on the floor for the platform traps (lots P-3, P-3b, docs/73): a hole into the dark,
 * black with a yellow and black striped edge (greg answer 215), and a checkpoint, a teal ring.
 * Unlit, a few hundred bytes each, one draw call, one material shared by all of them. The editor adds the edges of the volume.
 */
export interface FloorMarker {
  readonly object: T.Group;
  readonly resources: { dispose(): void }[];
}

/** Width of the striped edge of a pit, inside its footprint. */
export const PIT_EDGE = 0.08;

/**
 * One texture for every floor mark of a level: yellow and black diagonal stripes in its top half
 * (one period per `PIT_EDGE` × 2 along an edge), black below with a teal block. The black floor of
 * a hole and the teal ring of a checkpoint read one pixel of it (constant UVs: the sharpest level,
 * the exact colour), so holes, edges and rings share one material: one more material for the
 * level, whatever their number (the « PC modeste » budget counts materials, docs/51).
 */
function markerTexture(): T.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 32;
  canvas.height = 64;
  const g = canvas.getContext('2d')!;
  g.fillStyle = '#16161a';
  g.fillRect(0, 0, 32, 16);
  g.fillStyle = '#f2c230';
  for (const x of [-16, 0, 16, 32]) {
    g.beginPath();
    g.moveTo(x, 16); g.lineTo(x + 8, 16); g.lineTo(x + 24, 0); g.lineTo(x + 16, 0);
    g.fill();
  }
  g.fillStyle = '#000000';
  g.fillRect(0, 16, 32, 16);
  g.fillStyle = '#35c9b0';
  g.fillRect(8, 20, 16, 8);
  g.fillStyle = '#4be08a';
  g.fillRect(24, 20, 8, 8);
  // The sign of a hole that cuts the link (PLATEFORMES-1, note 40): signal arcs struck out in red.
  g.fillStyle = '#000000';
  g.fillRect(0, 32, 32, 32);
  g.lineCap = 'round';
  g.strokeStyle = '#e8eef0';
  g.lineWidth = 2.5;
  for (const radius of [5, 10]) {
    g.beginPath();
    g.arc(16, 54, radius, Math.PI * 1.22, Math.PI * 1.78);
    g.stroke();
  }
  g.fillStyle = '#e8eef0';
  g.beginPath();
  g.arc(16, 54, 2, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = '#ff3b30';
  g.lineWidth = 3;
  g.beginPath();
  g.arc(16, 48, 13, 0, Math.PI * 2);
  g.moveTo(7, 39);
  g.lineTo(25, 57);
  g.stroke();
  const texture = new T.CanvasTexture(canvas);
  texture.wrapS = T.RepeatWrapping;
  texture.colorSpace = T.SRGBColorSpace;
  return texture;
}

/** Rows of the stripes in V (CanvasTexture flips Y): row 15's centre to the top, never the black below. */
const STRIPES_V: readonly [number, number] = [1 - 15.5 / 64, 1];
/** Pixels read by a hole's floor (black) and a checkpoint's ring (teal). */
const BLACK_UV: readonly [number, number] = [0.5, 1 - 30.5 / 64];
const TEAL_UV: readonly [number, number] = [0.5, 1 - 24 / 64];
const GREEN_UV: readonly [number, number] = [28.5 / 32, 1 - 24 / 64];
/** The sign of a hole (rows 32 to 63). */
const SIGN_V: readonly [number, number] = [0, 0.5];
/** Name of a hole's mesh that ends with its sign, looked for by `view.ts` (`userData.signFrom`: the index where the sign starts). */
const PIT_SIGN = 'pit-sign';

/** The shared material, kept while a mark uses it (a view disposes its marks with the level). */
let shared: { material: T.MeshBasicMaterial; texture: T.Texture; users: number } | undefined;
function markerMaterial(): { material: T.MeshBasicMaterial; release: { dispose(): void } } {
  if (!shared) {
    const texture = markerTexture();
    shared = { material: new T.MeshBasicMaterial({ map: texture }), texture, users: 0 };
    shared.material.name = 'floor-marks';
  }
  const current = shared;
  current.users++;
  let released = false;
  return {
    material: current.material,
    release: {
      dispose() {
        if (released) return;
        released = true;
        if (--current.users > 0) return;
        current.material.dispose();
        current.texture.dispose();
        if (shared === current) shared = undefined;
      },
    },
  };
}

/** Two indexed geometries with position, normal and uv, as one (no import of three's utilities: the game's weight). */
function joined(a: T.BufferGeometry, b: T.BufferGeometry): T.BufferGeometry {
  const geometry = new T.BufferGeometry();
  for (const name of ['position', 'normal', 'uv']) {
    const first = a.getAttribute(name);
    const second = b.getAttribute(name);
    geometry.setAttribute(name, new T.Float32BufferAttribute([...first.array, ...second.array], first.itemSize));
  }
  const offset = a.getAttribute('position').count;
  geometry.setIndex([...a.getIndex()!.array, ...Array.from(b.getIndex()!.array, index => index + offset)]);
  return geometry;
}

/** Every UV of `geometry` at one pixel of the texture. */
function painted(geometry: T.BufferGeometry, [u, v]: readonly [number, number]) {
  const count = geometry.getAttribute('position').count;
  geometry.setAttribute('uv', new T.Float32BufferAttribute(Array.from({ length: count }, () => [u, v]).flat(), 2));
  return geometry;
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
    const [v0, v1] = STRIPES_V;
    uvs.push(0, v0, repeat, v0, repeat, v1, 0, v1);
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

/** A hole into the dark: black floor 3 mm above its bottom, striped edge 4 mm above; one mesh. */
export function pitMarker(entity: Entity, editable: boolean): FloorMarker {
  const [w, h, d] = entity.size;
  const plane = new T.PlaneGeometry(w, d);
  plane.rotateX(-Math.PI / 2);
  plane.translate(0, -h / 2 + 0.003, 0);
  const edge = edgeGeometry(w, d, -h / 2 + 0.004);
  let geometry = joined(painted(plane, BLACK_UV), edge);
  plane.dispose();
  edge.dispose();
  // Its sign in the middle, last in the same geometry (no mesh nor draw call of its own): the view
  // makes it blink by drawing the geometry with or without its last triangles (\`PIT_SIGN\`).
  const side = Math.min(w, d) - 2 * Math.min(PIT_EDGE, w / 4, d / 4);
  let signFrom: number | undefined;
  if (side > 0.2) {
    const size = Math.min(0.8, side * 0.7);
    const sign = new T.PlaneGeometry(size, size);
    sign.rotateX(-Math.PI / 2);
    sign.translate(0, -h / 2 + 0.005, 0);
    const uv = sign.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) uv.setY(i, SIGN_V[0] + uv.getY(i) * (SIGN_V[1] - SIGN_V[0]));
    signFrom = geometry.getIndex()!.count;
    const whole = joined(geometry, sign);
    geometry.dispose();
    sign.dispose();
    geometry = whole;
  }
  const { material, release } = markerMaterial();
  const resources: { dispose(): void }[] = [geometry, release];
  const group = new T.Group();
  group.name = entity.id;
  const mesh = new T.Mesh(geometry, material);
  if (signFrom !== undefined) {
    mesh.name = PIT_SIGN;
    mesh.userData.signFrom = signFrom;
  }
  group.add(mesh);
  if (editable) withEdges(group, resources, entity.size, 0x4cd9ff);
  group.position.set(...entity.position);
  return { object: group, resources };
}

/**
 * A checkpoint: a teal ring on the floor, as wide as the smaller side of its box. The end of the
 * level, when its author marks it (CHOIX-30): a green one with its middle filled, as a target.
 */
export function checkpointMarker(entity: Entity, editable: boolean): FloorMarker {
  const [w, h, d] = entity.size;
  const outer = Math.min(w, d) / 2;
  const end = entity.mechanism?.type === 'exit';
  const circle = new T.RingGeometry(outer * 0.78, outer, 32);
  const ring = end ? joined(circle, new T.CircleGeometry(outer * 0.42, 24)) : circle;
  ring.rotateX(-Math.PI / 2);
  ring.translate(0, -h / 2 + 0.003, 0);
  painted(ring, end ? GREEN_UV : TEAL_UV);
  const { material, release } = markerMaterial();
  const resources: { dispose(): void }[] = [ring, release];
  const group = new T.Group();
  group.name = entity.id;
  group.add(new T.Mesh(ring, material));
  if (editable) withEdges(group, resources, entity.size, 0x35c9b0);
  group.position.set(...entity.position);
  return { object: group, resources };
}
