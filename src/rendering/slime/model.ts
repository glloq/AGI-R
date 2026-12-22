/** Validated mono-track silhouette; coordinates are in units of the body radius. */
export type SlimeLod = 0 | 1;
export const SLIME_RADIUS = 0.35;
export const SLIME_TREAD_TILES = 16;
export const SLIME_TEXTURE_SIZE = 64;
export const SLIME_TRIANGLES = [168, 80] as const;
const PI = Math.PI;
const TAU = 2 * PI;
type Vec3 = [number, number, number];
type Vec2 = [number, number];
const sub = (a: Vec3, b: Vec3): Vec3 => [a[0]-b[0], a[1]-b[1], a[2]-b[2]];
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
const dot = (a: Vec3, b: Vec3) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];

export interface SlimeGeometryData {
  /** XYZ, normal XYZ, UV; contiguous, 32 bytes per vertex. */
  vertices: Float32Array;
  indices: Uint16Array;
}

export function buildSlimeGeometry(lod: SlimeLod): SlimeGeometryData {
  const segments = lod === 0 ? 12 : 8;
  const rings = lod === 0
    ? [-PI/2,-1.1,-.7,-.28,0,.28,.7,1.1,PI/2]
    : [-PI/2,-.85,-.28,0,.28,.85,PI/2];
  const vertices: number[] = [];
  const indices: number[] = [];
  const point = (a: number, t: number): Vec3 => {
    const r = Math.abs(a) <= .281 ? 1.038 : 1;
    return [r*Math.sin(a), r*Math.cos(a)*Math.cos(t), r*Math.cos(a)*Math.sin(t)];
  };
  for (let i=0; i<rings.length-1; i++) {
    for (let j=0; j<segments; j++) {
      const a = rings[i]!, b = rings[i+1]!, t = TAU*j/segments, u = TAU*(j+1)/segments;
      const track = a >= -.281 && b <= .281;
      const pts = [point(a,t),point(b,t),point(b,u),point(a,u)] as const;
      const uv = (lat: number, angle: number): Vec2 => track
        ? [2+(lat+.28)/.56, angle/TAU*SLIME_TREAD_TILES]
        : [lat/PI+.5, angle/TAU];
      const coords = [uv(a,t),uv(b,t),uv(b,u),uv(a,u)] as const;
      let n = cross(sub(pts[1],pts[0]),sub(pts[2],pts[0]));
      if (Math.hypot(...n)<1e-8) n = cross(sub(pts[2],pts[0]),sub(pts[3],pts[0]));
      const length = Math.hypot(...n);
      const reverse = dot(n, [
        pts[0][0]+pts[1][0]+pts[2][0]+pts[3][0],
        pts[0][1]+pts[1][1]+pts[2][1]+pts[3][1],
        pts[0][2]+pts[1][2]+pts[2][2]+pts[3][2],
      ]) < 0;
      const sign = reverse ? -1/length : 1/length;
      n = [n[0]*sign,n[1]*sign,n[2]*sign];
      // The poles have one real triangle, not two. Do not retain dead vertices.
      const remap = [-1,-1,-1,-1];
      for (const [x,y,z] of [[0,1,2],[0,2,3]] as const) {
        if (Math.hypot(...cross(sub(pts[y],pts[x]),sub(pts[z],pts[x])))<1e-8) continue;
        for (const k of reverse ? [x,z,y] : [x,y,z]) {
          if (remap[k] === -1) {
            remap[k] = vertices.length/8;
            vertices.push(...pts[k], ...n, ...coords[k]);
          }
          indices.push(remap[k]!);
        }
      }
    }
  }
  return {vertices: new Float32Array(vertices), indices: new Uint16Array(indices)};
}

/** CPU-only deterministic rasterisation of the approved 64x64 tread; no DOM/image download. */
export function buildSlimeTread(): Uint8Array {
  const size = SLIME_TEXTURE_SIZE;
  const pixels = new Uint8Array(size*size*4);
  const polygon = (rgb: number, points: readonly Vec2[]) => {
    const r = rgb>>16, g = (rgb>>8)&255, b = rgb&255;
    for (let y=0;y<size;y++) for (let x=0;x<size;x++) {
      let inside = false;
      for (let i=0,j=points.length-1;i<points.length;j=i++) {
        const [ax,ay] = points[i]!, [bx,by] = points[j]!;
        if ((ay>y+.5)!==(by>y+.5) && x+.5<(bx-ax)*(y+.5-ay)/(by-ay)+ax) inside = !inside;
      }
      if (!inside) continue;
      const p = (y*size+x)*4;
      pixels[p]=r; pixels[p+1]=g; pixels[p+2]=b; pixels[p+3]=255;
    }
  };
  const rect = (rgb: number, x: number, y: number, w: number, h: number) =>
    polygon(rgb, [[x,y],[x+w,y],[x+w,y+h],[x,y+h]]);
  rect(0x101114,0,0,64,64);
  polygon(0x24282b,[[3,3],[61,3],[64,7],[64,57],[61,61],[3,61],[0,57],[0,7]]);
  polygon(0x555b60,[[2,6],[62,6],[64,9],[64,53],[60,57],[4,57],[0,53],[0,9]]);
  polygon(0x34393e,[[0,51],[64,51],[64,55],[61,59],[3,59],[0,55]]);
  polygon(0x737a80,[[2,6],[62,6],[64,9],[64,14],[60,11],[4,11],[0,14],[0,9]]);
  polygon(0x43484d,[[0,14],[4,12],[60,12],[64,14],[64,49],[60,51],[4,51],[0,49]]);
  polygon(0x25282c,[[0,29],[32,19],[64,29],[64,43],[32,33],[0,43]]);
  polygon(0x676d72,[[0,25],[32,15],[64,25],[64,35],[32,25],[0,35]]);
  polygon(0x7d8489,[[0,25],[32,15],[64,25],[64,29],[32,19],[0,29]]);
  polygon(0x42484d,[[0,35],[32,25],[64,35],[64,39],[32,29],[0,39]]);
  rect(0x111114,0,0,2,64);
  rect(0x111114,62,0,2,64);
  return pixels;
}
