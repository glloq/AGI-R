import { BufferGeometry, CanvasTexture, Float32BufferAttribute, Mesh, MeshStandardMaterial, PlaneGeometry, SRGBColorSpace, type Texture } from 'three';
import type { Entity } from '../../content/room';
import { atlasPoster } from '../../content/static-entity';

type Decal = Extract<NonNullable<Entity['mechanism']>, { type: 'decal' }>;
import { paintArtwork, paintDocument } from './artworks';
import { decalExtent, paintMarking, SCREEN_GREY } from './marking';

export { decalExtent, paintMarking, SCREEN_GREY };

/** Side of a page of the shared poster atlas, in cells, and side of a cell in pixels. */
const ATLAS_CELLS = 4;
const ATLAS_CELL = 256;
/** Border of a cell repeating the edge of its picture, so mipmaps never bleed a neighbour in. */
const ATLAS_PAD = 6;
/** Largest side of a poster's picture: a cell less its border (≈ 400 px per metre on a 0.6 m poster). */
const ATLAS_PICTURE = ATLAS_CELL - 2 * ATLAS_PAD;

type Rect = readonly [number, number, number, number];
type Page = { canvas: HTMLCanvasElement; texture: CanvasTexture; material: MeshStandardMaterial; used: number };
/** Paints the picture of a cell once it is known: at once for an artwork, once loaded for an image. */
type Fill = (picture: CanvasImageSource) => void;

/**
 * One picture and one material per page of 16 posters (artwork displays and pictures, no glow, no
 * screen): each distinct picture (artwork or image, frame, size) is drawn once into a cell of a
 * shared atlas page, reduced to the size the poster shows in the world (an imported 2048 px
 * picture becomes a cell of 244 px at most). A map full of posters costs one texture and one
 * material per page, and the game merges the fixed ones into one draw call per page
 * (KitLibrary.buildStatic).
 */
export class SharedDecals {
  private readonly pages: Page[] = [];
  private readonly cells = new Map<string, { page: Page; rect: Rect }>();

  /** The page material and the UV rectangle of a poster's picture of aspect `aspect` (width / height). */
  acquire(key: string, aspect: number, paint: (fill: Fill) => void, transparent = false) {
    let cell = this.cells.get(key);
    if (!cell) {
      let page = this.pages.at(-1);
      if (!page || page.used === ATLAS_CELLS * ATLAS_CELLS) this.pages.push(page = this.open());
      const index = page.used++;
      const width = Math.round(aspect >= 1 ? ATLAS_PICTURE : ATLAS_PICTURE * aspect);
      const height = Math.round(aspect >= 1 ? ATLAS_PICTURE / aspect : ATLAS_PICTURE);
      const x = (index % ATLAS_CELLS) * ATLAS_CELL + ATLAS_PAD;
      const y = Math.floor(index / ATLAS_CELLS) * ATLAS_CELL + ATLAS_PAD;
      const side = ATLAS_CELLS * ATLAS_CELL;
      // CanvasTexture flips Y: the top of the canvas is v = 1.
      cell = { page, rect: [x / side, 1 - (y + height) / side, (x + width) / side, 1 - y / side] };
      this.cells.set(key, cell);
      const { canvas, texture } = page;
      paint(picture => {
        const g = canvas.getContext('2d');
        if (!g) return;
        // A stretched copy behind fills the border with the edge colours. A picture with see-through
        // parts (a text without plate, a symbol) keeps a clear border instead: the copy would show.
        if (!transparent) g.drawImage(picture, x - ATLAS_PAD, y - ATLAS_PAD, width + 2 * ATLAS_PAD, height + 2 * ATLAS_PAD);
        g.drawImage(picture, x, y, width, height);
        texture.needsUpdate = true;
      });
    }
    return { material: cell.page.material, rect: cell.rect };
  }

  private open(): Page {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = ATLAS_CELLS * ATLAS_CELL;
    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    const material = decalMaterial(texture, false, false);
    material.name = `marking:atlas-${this.pages.length + 1}`;
    return { canvas, texture, material, used: 0 };
  }

  /** Frees the atlas with its library (KitLibrary.dispose): its pictures live as long as the view. */
  dispose() {
    for (const { material, texture } of this.pages) {
      material.dispose();
      texture.dispose();
    }
    this.pages.length = 0;
    this.cells.clear();
  }
}

function decalMaterial(map: Texture | undefined, glow: boolean, screen: boolean) {
  return new MeshStandardMaterial({
    // A grey screen, like a real projection screen: room light barely shows on it while the
    // projector (far stronger) still reaches full white, so the revealed secret keeps its contrast.
    color: screen ? SCREEN_GREY : 0xffffff,
    map, transparent: true, alphaTest: 0.05, depthWrite: false, roughness: 0.9,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    emissive: glow ? 0xffffff : 0x000000, emissiveMap: glow ? map ?? null : null, emissiveIntensity: glow ? 0.45 : 0,
  });
}

type Vec = readonly [number, number, number];
type UV = readonly [number, number];

/**
 * The solid holder of a display (lot AF-4, docs/77), in the display's own frame (front towards +Z,
 * centred in its box of `width` × `height` × `depth`), as a triangle soup: the picture on its
 * front faces (UVs in `rect`), its edges and sides sampled from the picture's corner, so that the
 * holder shares the poster's material, the atlas page and the one batch of the fixed posters. Only
 * convex shapes and outward faces: drawn without depth writes, they never hide one another.
 */
function supportGeometry(support: 'plate' | 'tent' | 'tilted', width: number, height: number, depth: number, rect: Rect) {
  const positions: number[] = [];
  const uvs: number[] = [];
  const [u0, v0, u1, v1] = rect;
  const edge: UV = [u0 + (u1 - u0) * 0.02, v0 + (v1 - v0) * 0.02];
  const quad = (a: Vec, b: Vec, c: Vec, d: Vec, uv?: readonly [UV, UV, UV, UV]) => {
    // Counter-clockwise seen from outside: a b c, a c d.
    for (const [index, point] of [a, b, c, a, c, d].entries()) {
      positions.push(...point);
      const corner = [0, 1, 2, 0, 2, 3][index]!;
      uvs.push(...(uv ? uv[corner]! : edge));
    }
  };
  const triangle = (a: Vec, b: Vec, c: Vec) => {
    for (const point of [a, b, c]) {
      positions.push(...point);
      uvs.push(...edge);
    }
  };
  const W = width / 2;
  const H = height / 2;
  const D = depth / 2;
  const picture: readonly [UV, UV, UV, UV] = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
  if (support === 'plate') {
    // A box against its wall: the picture in front, four edges (the back is never seen).
    quad([-W, -H, D], [W, -H, D], [W, H, D], [-W, H, D], picture);
    quad([-W, H, D], [W, H, D], [W, H, -D], [-W, H, -D]);
    quad([-W, -H, -D], [W, -H, -D], [W, -H, D], [-W, -H, D]);
    quad([W, -H, D], [W, -H, -D], [W, H, -D], [W, H, D]);
    quad([-W, -H, -D], [-W, -H, D], [-W, H, D], [-W, H, -D]);
  } else if (support === 'tent') {
    // Folded in two along its ridge: the picture on both slopes, read from either side.
    quad([-W, -H, D], [W, -H, D], [W, H, 0], [-W, H, 0], picture);
    quad([W, -H, -D], [-W, -H, -D], [-W, H, 0], [W, H, 0], picture);
    triangle([W, -H, D], [W, -H, -D], [W, H, 0]);
    triangle([-W, -H, -D], [-W, -H, D], [-W, H, 0]);
  } else {
    // Leaning back by the box's depth on a low base along the front.
    const base = Math.min(0.02, height * 0.25);
    const thick = Math.min(0.006, depth * 0.2);
    quad([-W, -H, D], [W, -H, D], [W, -H + base, D], [-W, -H + base, D]);
    quad([-W, -H + base, D], [W, -H + base, D], [W, -H + base, -D], [-W, -H + base, -D]);
    quad([W, -H, D], [W, -H, -D], [W, -H + base, -D], [W, -H + base, D]);
    quad([-W, -H, -D], [-W, -H, D], [-W, -H + base, D], [-W, -H + base, -D]);
    quad([-W, -H + base, D - thick], [W, -H + base, D - thick], [W, H, -D + thick], [-W, H, -D + thick], picture);
    quad([W, -H + base, D - 2 * thick], [-W, -H + base, D - 2 * thick], [-W, H, -D], [W, H, -D]);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  geometry.computeVertexNormals();
  return geometry;
}

/** The plane of a marking, 2 mm in front of its box (local to the entity), its UVs in `rect`. */
function decalGeometry(entity: Entity, marking: Decal, extent: [number, number], rect?: Rect) {
  const axis = marking.facing[1];
  const sign = marking.facing[0] === '+' ? 1 : -1;
  if (marking.support) {
    // A holder (lot AF-4) fills the entity's box: built facing +Z, then turned to its side.
    const depth = entity.size[axis === 'x' ? 0 : axis === 'y' ? 1 : 2];
    const height = axis === 'y' ? entity.size[2] : entity.size[1];
    const geometry = supportGeometry(marking.support, extent[0], height, depth, rect ?? [0, 0, 1, 1]);
    if (axis === 'x') geometry.rotateY(sign * Math.PI / 2);
    else if (axis === 'y') geometry.rotateX(-sign * Math.PI / 2);
    else if (sign < 0) geometry.rotateY(Math.PI);
    return geometry;
  }
  const geometry = new PlaneGeometry(extent[0], extent[1]);
  if (rect) {
    const uv = geometry.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) uv.setXY(i, rect[0] + uv.getX(i) * (rect[2] - rect[0]), rect[1] + uv.getY(i) * (rect[3] - rect[1]));
  }
  if (axis === 'x') geometry.rotateY(sign * Math.PI / 2);
  else if (axis === 'y') geometry.rotateX(-sign * Math.PI / 2);
  else if (sign < 0) geometry.rotateY(Math.PI);
  const offset = entity.size[axis === 'x' ? 0 : axis === 'y' ? 1 : 2] / 2 + 0.002;
  geometry.translate(axis === 'x' ? sign * offset : 0, axis === 'y' ? sign * offset : 0, axis === 'z' ? sign * offset : 0);
  return geometry;
}

/**
 * A poster drawn from the shared atlas: its plane (local to the entity) and the material of its
 * page. `draw` hands over an imported picture once loaded. Undefined for any other marking.
 */
export function atlasDecal(entity: Entity, shared: SharedDecals, draw?: (id: string, use: (image: CanvasImageSource) => void) => void) {
  const marking = entity.mechanism;
  if (marking?.type !== 'decal' || !atlasPoster(entity)) return undefined;
  const { artwork, texture, frame } = marking;
  const extent = decalExtent(entity, marking.facing);
  const size = `${extent[0].toFixed(3)}x${extent[1].toFixed(3)}`;
  if (marking.content === 'text' || marking.content === 'symbol' || marking.content === 'document') {
    // Same words, look, colour and size: same cell (lot AF-2, docs/77).
    const look = marking.content === 'document' ? marking.document : [marking.text, marking.symbol, marking.textStyle, frame, entity.color];
    const key = `${marking.content}:${JSON.stringify(look)}:${size}`;
    const transparent = marking.content !== 'document' && !marking.textStyle?.background && !marking.support;
    const { material, rect } = shared.acquire(key, extent[0] / extent[1], fill => {
      fill(marking.content === 'document' && marking.document ? paintDocument(marking.document, extent, ATLAS_PICTURE) : paintMarking(marking, entity.color, extent, ATLAS_PICTURE));
    }, transparent);
    return { geometry: decalGeometry(entity, marking, extent, rect), material };
  }
  // Same picture, frame and size: same cell.
  const key = `${artwork ?? texture}:${frame}:${size}`;
  const { material, rect } = shared.acquire(key, extent[0] / extent[1], fill => {
    if (artwork) fill(paintArtwork(artwork, extent, frame, ATLAS_PICTURE));
    else if (texture) draw?.(texture, fill);
  });
  return { geometry: decalGeometry(entity, marking, extent, rect), material };
}

/**
 * A painted marking: a plane 2 mm in front of its box, on the side named by `facing`. It never
 * casts shadows, and a clue marking glows a little (emissive copy of its own picture) so it stays
 * readable whatever the lighting budget or quality profile. A plain poster shares the atlas of
 * `shared` (one material for all); the fixed ones are merged by the game (buildStatic).
 */
export function buildDecal(entity: Entity, imported?: (id: string) => Texture, shared?: SharedDecals, draw?: (id: string, use: (image: CanvasImageSource) => void) => void) {
  const marking = entity.mechanism;
  if (marking?.type !== 'decal') throw new Error('Not a marking');
  const extent = decalExtent(entity, marking.facing);
  const poster = shared ? atlasDecal(entity, shared, draw) : undefined;
  let geometry: BufferGeometry;
  let material: MeshStandardMaterial;
  let resources: { dispose(): void }[];
  if (poster) {
    ({ geometry, material } = poster);
    resources = [geometry];
  } else {
    const picture = marking.content === 'artwork' && marking.artwork ? paintArtwork(marking.artwork, extent, marking.frame)
      : marking.content === 'document' && marking.document ? paintDocument(marking.document, extent)
        // Several lines of text get a sharper picture, so a text clue stays readable in every profile.
        : marking.content === 'texture' ? undefined : paintMarking(marking, entity.color, extent, marking.text?.includes('\n') ? 512 : 256);
    const ownedTexture = picture ? new CanvasTexture(picture) : undefined;
    if (ownedTexture) ownedTexture.colorSpace = SRGBColorSpace;
    const map = ownedTexture ?? (marking.texture && imported ? imported(marking.texture) : undefined);
    // A superimposition screen (visual secret) only reflects light: glowing would add its own
    // picture everywhere and wash out what the projected photo reveals.
    material = decalMaterial(map, Boolean(marking.clue && !marking.match), Boolean(marking.match));
    material.name = `marking:${entity.id}`;
    geometry = decalGeometry(entity, marking, extent);
    resources = [geometry, material, ...(ownedTexture ? [ownedTexture] : [])];
  }
  const mesh = new Mesh(geometry, material);
  mesh.name = entity.id;
  mesh.receiveShadow = true;
  mesh.castShadow = false;
  mesh.renderOrder = 1;
  mesh.userData.agirMarking = true;
  return { mesh, resources };
}

