import { add, dot, faceArea, newell, normalize, scale, vertexCount, type EditableMesh, type MeshFace, type Vec3 } from './mesh';
import { triangulateFace } from './triangulate';

/**
 * Compiles an editable mesh to render buffers (docs/53 § 11): one group per material, corners
 * as render vertices (a face never shares its vertices with a face of another normal, colour or
 * UV), triangles from the deterministic triangulation, and for each triangle the id of the face it
 * comes from (picking in the editor, protections in the optimiser).
 *
 * Pure: typed arrays only. The view turns a group into a BufferGeometry without copying, the asset
 * compiler into a GLB.
 */
export interface CompiledGroup {
  readonly material: number;
  readonly positions: Float32Array;
  readonly normals: Float32Array;
  /** Linear RGB, as the renderer and glTF COLOR_0 expect. */
  readonly colors: Float32Array;
  /** Present when at least one face of the group has UVs (others get 0, 0). */
  readonly uvs?: Float32Array;
  readonly indices: Uint16Array | Uint32Array;
  /** Face id of each triangle. */
  readonly faceOfTriangle: Int32Array;
}

export interface CompiledMesh {
  readonly groups: readonly CompiledGroup[];
  readonly triangles: number;
  readonly renderVertices: number;
}

export interface CompileOptions {
  /** sRGB colour of each material (faces without a colour of their own). */
  readonly materialColor: (material: number) => number;
  /** Smoothing angle of smooth faces, degrees (neighbours beyond it keep a hard edge). */
  readonly smoothAngle?: number;
}

/** sRGB 8-bit channel to linear. */
export function toLinear(channel: number) {
  const c = channel / 255;
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

/** 0xRRGGBB to linear [r, g, b]. */
export function linearRgb(color: number): Vec3 {
  return [toLinear((color >> 16) & 255), toLinear((color >> 8) & 255), toLinear(color & 255)];
}

export function hexColor(color: number) {
  return `#${(color & 0xffffff).toString(16).padStart(6, '0')}`;
}

export function parseColor(text: string) {
  const match = /^#?([0-9a-f]{6})$/i.exec(text.trim());
  return match ? parseInt(match[1]!, 16) : undefined;
}

/** The mesh's vertex under each vertex `compileMesh` writes, in the same order. */
export function renderedVertices(mesh: EditableMesh): number[] {
  const materials = [...new Set(mesh.faces.map(face => face.material))].sort((a, b) => a - b);
  return materials.flatMap(material => mesh.faces.filter(face => face.material === material).flatMap(face => face.verts));
}

export function compileMesh(mesh: EditableMesh, options: CompileOptions): CompiledMesh {
  const cosLimit = Math.cos(((options.smoothAngle ?? 60) * Math.PI) / 180);
  const normals = mesh.faces.map(face => normalize(newell(mesh, face.verts)));
  // Smooth faces around each vertex (only built when one face asks for smoothing).
  let around: number[][] | undefined;
  if (mesh.faces.some(face => face.smooth)) {
    around = Array.from({ length: vertexCount(mesh) }, () => []);
    mesh.faces.forEach((face, index) => { if (face.smooth) for (const v of face.verts) around![v]!.push(index); });
  }
  const byMaterial = new Map<number, number[]>();
  mesh.faces.forEach((face, index) => {
    const list = byMaterial.get(face.material);
    if (list) list.push(index); else byMaterial.set(face.material, [index]);
  });
  const groups: CompiledGroup[] = [];
  let triangles = 0;
  let renderVertices = 0;
  for (const material of [...byMaterial.keys()].sort((a, b) => a - b)) {
    const list = byMaterial.get(material)!;
    let corners = 0;
    let tris = 0;
    let withUv = false;
    const splits = list.map(index => {
      const face = mesh.faces[index]!;
      corners += face.verts.length;
      if (face.uvs) withUv = true;
      const split = triangulateFace(mesh, face.verts);
      tris += split.length / 3;
      return split;
    });
    const positions = new Float32Array(corners * 3);
    const normalsOut = new Float32Array(corners * 3);
    const colors = new Float32Array(corners * 3);
    const uvs = withUv ? new Float32Array(corners * 2) : undefined;
    const indices = corners > 65535 ? new Uint32Array(tris * 3) : new Uint16Array(tris * 3);
    const faceOfTriangle = new Int32Array(tris);
    let c = 0;
    let t = 0;
    list.forEach((index, k) => {
      const face: MeshFace = mesh.faces[index]!;
      const base = c;
      const faceColor = face.color ?? options.materialColor(face.material);
      const flat = normals[index]!;
      face.verts.forEach((v, i) => {
        positions[c * 3] = mesh.positions[v * 3]!;
        positions[c * 3 + 1] = mesh.positions[v * 3 + 1]!;
        positions[c * 3 + 2] = mesh.positions[v * 3 + 2]!;
        let n = flat;
        if (face.smooth && around) {
          let sum: Vec3 = [0, 0, 0];
          for (const other of around[v]!) {
            const on = normals[other]!;
            if (dot(on, flat) >= cosLimit - 1e-9) sum = add(sum, scale(on, Math.max(faceArea(mesh, mesh.faces[other]!), 1e-12)));
          }
          n = normalize(sum);
          if (!n[0] && !n[1] && !n[2]) n = flat;
        }
        normalsOut[c * 3] = n[0]; normalsOut[c * 3 + 1] = n[1]; normalsOut[c * 3 + 2] = n[2];
        const rgb = linearRgb(face.corners?.[i] ?? faceColor);
        colors[c * 3] = rgb[0]; colors[c * 3 + 1] = rgb[1]; colors[c * 3 + 2] = rgb[2];
        if (uvs && face.uvs) { uvs[c * 2] = face.uvs[i * 2]!; uvs[c * 2 + 1] = face.uvs[i * 2 + 1]!; }
        c++;
      });
      const split = splits[k]!;
      for (let s = 0; s < split.length; s += 3) {
        indices[t * 3] = base + split[s]!;
        indices[t * 3 + 1] = base + split[s + 1]!;
        indices[t * 3 + 2] = base + split[s + 2]!;
        faceOfTriangle[t] = face.id;
        t++;
      }
    });
    groups.push({ material, positions, normals: normalsOut, colors, ...(uvs ? { uvs } : {}), indices, faceOfTriangle });
    triangles += tris;
    renderVertices += corners;
  }
  return { groups, triangles, renderVertices };
}
