import { BufferGeometry, CanvasTexture, Float32BufferAttribute, Mesh, MeshStandardMaterial, PlaneGeometry, SRGBColorSpace, type Texture } from 'three';
import { TWO_SIDED_SUPPORTS, type Entity } from '../../content/room';
import { textMemories } from '../../content/live-text';
import { atlasPoster } from '../../content/static-entity';

type Decal = Extract<NonNullable<Entity['mechanism']>, { type: 'decal' }>;
import { paintArtwork, paintDocument } from './artworks';
import { fitPicture } from './board';
import { decalExtent, paintMarking, SCREEN_GREY, textResolution } from './marking';

export { decalExtent, paintArtwork, paintMarking, SCREEN_GREY };
export { buildSelectorFace } from './selector-face';

/** Side of a page of the shared poster atlas, in cells, and side of a cell in pixels. */
const ATLAS_CELLS = 4;
const ATLAS_CELL = 256;
const ATLAS_SIDE = ATLAS_CELLS * ATLAS_CELL;
/** Border of a cell repeating the edge of its picture, so mipmaps never bleed a neighbour in. */
const ATLAS_PAD = 6;
/** Largest side of a poster's picture: a cell less its border (≈ 400 px per metre on a 0.6 m poster). */
const ATLAS_PICTURE = ATLAS_CELL - 2 * ATLAS_PAD;
/** A text this many times as wide as high goes to a strip: the longest then fits in the height of a cell. */
const STRIP_ASPECT = ATLAS_CELLS + 0.2;
/** Longest picture of a strip: the width of a page less its border. */
const ATLAS_STRIP = ATLAS_SIDE - 2 * ATLAS_PAD;

type Rect = readonly [number, number, number, number];
type Page = { canvas: HTMLCanvasElement; texture: CanvasTexture; material: MeshStandardMaterial; /** The same page on a holder that stands in the room, made for the first one. */ solid?: MeshStandardMaterial; used: number; /** Rows of cells taken from the bottom by the strips. */ bands: number };
/** A row of cells given to the strips, filled line under line, and a line: long, low pictures side by side. */
type Band = { page: Page; top: number; taken: number };
type Line = { page: Page; x: number; y: number; high: number };
/** Paints the picture of a cell once it is known: at once for an artwork, once loaded for an image. */
type Fill = (picture: CanvasImageSource) => void;
/** Hands over an image once loaded; `small`: a poster's cell is all it fills (`ATLAS_PICTURE`). */
export type DrawPicture = (id: string, use: Fill, small?: boolean) => void;
/** Keeps the loading of a cell's image for later: whoever takes it calls it (more than once is fine). */
type Later = (start: () => void) => void;

/**
 * One picture and one material per page of 16 posters (artwork displays and pictures, no glow, no
 * screen): each distinct picture (artwork or image, frame, size) is drawn once into a cell of a
 * shared atlas page, reduced to the size the poster shows in the world (an imported 2048 px
 * picture becomes a cell of 244 px at most). A map full of posters costs one texture and one
 * material per page, and the game merges the fixed ones into one draw call per page
 * (KitLibrary.buildStatic).
 *
 * A long, low text would use a sliver of its cell, its letters a few pixels high: it goes to a strip
 * instead, as wide as its letters ask, several to a row of cells.
 */
export class SharedDecals {
  private readonly pages: Page[] = [];
  private readonly bands: Band[] = [];
  private readonly lines: Line[] = [];
  private readonly cells = new Map<string, { page: Page; rect: Rect; /** Asks for its picture, while nobody has. */ start?: (() => void) | undefined }>();

  /** The page material and the UV rectangle of a poster's picture of aspect `aspect` (width / height). */
  acquire(key: string, aspect: number, paint: (fill: Fill) => void, transparent = false, later?: Later, long = ATLAS_PICTURE, solid = false) {
    let cell = this.cells.get(key);
    if (!cell) {
      const width = Math.round(aspect >= 1 ? long : long * aspect);
      const height = Math.round(aspect >= 1 ? long / aspect : long);
      const { page, x, y } = width > ATLAS_PICTURE ? this.strip(width, height) : this.cell();
      // CanvasTexture flips Y: the top of the canvas is v = 1.
      cell = { page, rect: [x / ATLAS_SIDE, 1 - (y + height) / ATLAS_SIDE, (x + width) / ATLAS_SIDE, 1 - y / ATLAS_SIDE] };
      this.cells.set(key, cell);
      const { canvas, texture } = page;
      const made = cell;
      cell.start = () => {
        if (!made.start) return;
        made.start = undefined;
        paint(fill);
      };
      const fill: Fill = picture => {
        const g = canvas.getContext('2d');
        if (!g) return;
        // A stretched copy behind fills the border with the edge colours. A picture with see-through
        // parts (a text without plate, a symbol) keeps a clear border instead: the copy would show.
        if (!transparent) g.drawImage(picture, x - ATLAS_PAD, y - ATLAS_PAD, width + 2 * ATLAS_PAD, height + 2 * ATLAS_PAD);
        g.drawImage(picture, x, y, width, height);
        texture.needsUpdate = true;
      };
    }
    // The same picture on two walls: the first one seen brings it.
    if (cell.start) (later ?? (start => start()))(cell.start);
    const { page } = cell;
    if (solid && !page.solid) {
      page.solid = decalMaterial(page.texture, false, false, true);
      page.solid.name = `${page.material.name}-solid`;
    }
    return { material: solid ? page.solid! : page.material, rect: cell.rect };
  }

  /** The first page with so many cells left, between its cells and its strips. */
  private withRoom(cells: number) {
    let page = this.pages.find(item => item.used + cells <= (ATLAS_CELLS - item.bands) * ATLAS_CELLS);
    if (!page) this.pages.push(page = this.open());
    return page;
  }

  private cell() {
    const page = this.withRoom(1);
    const index = page.used++;
    return { page, x: (index % ATLAS_CELLS) * ATLAS_CELL + ATLAS_PAD, y: Math.floor(index / ATLAS_CELLS) * ATLAS_CELL + ATLAS_PAD };
  }

  /** The place of a strip: after others on a line high enough, else on a line of its own. */
  private strip(width: number, height: number) {
    const [w, h] = [width + 2 * ATLAS_PAD, height + 2 * ATLAS_PAD];
    let line = this.lines.find(item => item.x + w <= ATLAS_SIDE && h <= item.high);
    if (!line) {
      let band = this.bands.find(item => item.taken + h <= ATLAS_CELL);
      if (!band) {
        const page = this.withRoom(ATLAS_CELLS);
        this.bands.push(band = { page, top: ATLAS_SIDE - ++page.bands * ATLAS_CELL, taken: 0 });
      }
      this.lines.push(line = { page: band.page, x: 0, y: band.top + band.taken, high: h });
      band.taken += h;
    }
    const place = { page: line.page, x: line.x + ATLAS_PAD, y: line.y + ATLAS_PAD };
    line.x += w;
    return place;
  }

  private open(): Page {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = ATLAS_SIDE;
    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    const material = decalMaterial(texture, false, false);
    material.name = `marking:atlas-${this.pages.length + 1}`;
    return { canvas, texture, material, used: 0, bands: 0 };
  }

  /** Frees the atlas with its library (KitLibrary.dispose): its pictures live as long as the view. */
  dispose() {
    for (const { material, solid, texture } of this.pages) {
      material.dispose();
      solid?.dispose();
      texture.dispose();
    }
    this.pages.length = 0;
    this.bands.length = 0;
    this.lines.length = 0;
    this.cells.clear();
  }
}

/**
 * `solid`: a display on a holder (`support`) is an object of the room, not paint on a wall. It is drawn
 * with the objects and written in the depth buffer: what stands behind it (another display, a shadow on
 * the floor, a marking) never shows through. Only the cut-out corners of a paper are left out.
 */
function decalMaterial(map: Texture | undefined, glow: boolean, screen: boolean, solid = false) {
  return new MeshStandardMaterial({
    // A grey screen, like a real projection screen: room light barely shows on it while the
    // projector (far stronger) still reaches full white, so the revealed secret keeps its contrast.
    color: screen ? SCREEN_GREY : 0xffffff,
    map, transparent: !solid, alphaTest: solid ? 0.5 : 0.05, depthWrite: solid, roughness: 0.9,
    polygonOffset: !solid, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    emissive: glow ? 0xffffff : 0x000000, emissiveMap: glow ? map ?? null : null, emissiveIntensity: glow ? 0.45 : 0,
  });
}

type Vec = readonly [number, number, number];
type UV = readonly [number, number];

/**
 * The solid holder of a display (lot AF-4, docs/77), in the display's own frame (front towards +Z,
 * centred in its box of `width` × `height` × `depth`), as a triangle soup: the picture on its
 * front faces (UVs in `rect`), its edges and sides sampled from the picture's corner, so that the
 * holder shares the poster's atlas page and the batch of the displays on a holder (`solid`).
 */
function supportGeometry(support: NonNullable<Decal['support']>, width: number, height: number, depth: number, rect: Rect, back: Rect = rect, cable = HANGING_CABLE) {
  const positions: number[] = [];
  const uvs: number[] = [];
  const [u0, v0, u1, v1] = rect;
  // Edges, legs and cables take the colour of the picture's bottom border, in its middle: a paper's
  // corners may be rounded (transparent), which would hide them.
  const edge: UV = [(u0 + u1) / 2, v0 + (v1 - v0) * 0.03];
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
  /** A box between two corners, its six faces outward, in the colour of the picture's edge. */
  const box = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) => {
    quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]);
    quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]);
    quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]);
    quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]);
    quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]);
    quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]);
  };
  const W = width / 2;
  const H = height / 2;
  const D = depth / 2;
  const picture: readonly [UV, UV, UV, UV] = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
  const verso: readonly [UV, UV, UV, UV] = [[back[0], back[1]], [back[2], back[1]], [back[2], back[3]], [back[0], back[3]]];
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
    quad([W, -H, -D], [-W, -H, -D], [-W, H, 0], [W, H, 0], verso);
    triangle([W, -H, D], [W, -H, -D], [W, H, 0]);
    triangle([-W, -H, -D], [-W, -H, D], [-W, H, 0]);
  } else if (support === 'tilted') {
    // Leaning back by the box's depth on a low base along the front.
    const base = Math.min(0.02, height * 0.25);
    const thick = Math.min(0.006, depth * 0.2);
    quad([-W, -H, D], [W, -H, D], [W, -H + base, D], [-W, -H + base, D]);
    quad([-W, -H + base, D], [W, -H + base, D], [W, -H + base, -D], [-W, -H + base, -D]);
    quad([W, -H, D], [W, -H, -D], [W, -H + base, -D], [W, -H + base, D]);
    quad([-W, -H, -D], [-W, -H, D], [-W, -H + base, D], [-W, -H + base, -D]);
    quad([-W, -H + base, D - thick], [W, -H + base, D - thick], [W, H, -D + thick], [-W, H, -D + thick], picture);
    quad([W, -H + base, D - 2 * thick], [-W, -H + base, D - 2 * thick], [-W, H, -D], [W, H, -D]);
  } else if (support === 'stand') {
    // A lectern (answer 245): a foot plate, a thin leg, a top leaning towards the reader.
    const rise = standRise(depth);
    const slab = 0.015;
    const low = H - rise;
    const leg = 0.015;
    box(-W * 0.7, -H, -D * 0.7, W * 0.7, -H + 0.012, D * 0.7);
    box(-leg, -H + 0.012, -leg, leg, H - rise / 2 - slab, leg);
    quad([W, low - slab, D], [-W, low - slab, D], [-W, H - slab, -D], [W, H - slab, -D]);
    quad([-W, low - slab, D], [W, low - slab, D], [W, low, D], [-W, low, D]);
    quad([W, H - slab, -D], [-W, H - slab, -D], [-W, H, -D], [W, H, -D]);
    quad([W, low - slab, D], [W, H - slab, -D], [W, H, -D], [W, low, D]);
    quad([-W, H - slab, -D], [-W, low - slab, D], [-W, low, D], [-W, H, -D]);
    quad([-W, low, D], [W, low, D], [W, H, -D], [-W, H, -D], picture);
  } else if (support === 'rollup') {
    // A roll-up banner: two feet, its cassette on the floor, the sheet up to a top bar.
    const casing = Math.min(D, 0.06);
    box(-W, -H, -D, -W + 0.04, -H + ROLLUP_FOOT, D);
    box(W - 0.04, -H, -D, W, -H + ROLLUP_FOOT, D);
    box(-W, -H + ROLLUP_FOOT, -casing, W, -H + ROLLUP_FOOT + ROLLUP_CASSETTE, casing);
    const bottom = -H + ROLLUP_FOOT + ROLLUP_CASSETTE;
    quad([W, bottom, -0.002], [-W, bottom, -0.002], [-W, H - ROLLUP_BAR, -0.002], [W, H - ROLLUP_BAR, -0.002]);
    box(-W, H - ROLLUP_BAR, -0.01, W, H, 0.01);
    quad([-W, bottom, 0.002], [W, bottom, 0.002], [W, H - ROLLUP_BAR, 0.002], [-W, H - ROLLUP_BAR, 0.002], picture);
  } else {
    // Hung from the ceiling by two cables, a rail on top, the picture on both sides.
    const drop = Math.min(cable, height - 0.05);
    const top = H - drop;
    const d = Math.min(D, 0.004);
    for (const x of [-W + 0.05, W - 0.05]) box(x - 0.002, top, -0.002, x + 0.002, H, 0.002);
    box(-W, top - 0.015, -Math.max(d, 0.006), W, top, Math.max(d, 0.006));
    quad([-W, -H, -d], [W, -H, -d], [W, -H, d], [-W, -H, d]);
    quad([W, -H, d], [W, -H, -d], [W, top, -d], [W, top, d]);
    quad([-W, -H, -d], [-W, -H, d], [-W, top, d], [-W, top, -d]);
    quad([W, -H, -d], [-W, -H, -d], [-W, top - 0.015, -d], [W, top - 0.015, -d], verso);
    quad([-W, -H, d], [W, -H, d], [W, top - 0.015, d], [-W, top - 0.015, d], picture);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  geometry.computeVertexNormals();
  return geometry;
}

/** Rise of a lectern's top over its depth (about 25°). */
const standRise = (depth: number) => depth * 0.47;
/** Heights of a roll-up's feet, cassette and top bar; default cable length of a hanging poster. */
const ROLLUP_FOOT = 0.02;
const ROLLUP_CASSETTE = 0.09;
const ROLLUP_BAR = 0.025;
const HANGING_CABLE = 0.4;

/**
 * Size in metres of the picture a display shows: its face, or on a lectern, a roll-up or a hanging
 * poster (lot AF-5) the part of the holder that carries it.
 */
export function pictureExtent(entity: Pick<Entity, 'size' | 'yaw'>, marking: Decal): [number, number] {
  const extent = decalExtent(entity, marking.facing);
  const axis = marking.facing[1];
  const depth = entity.size[axis === 'x' ? 0 : axis === 'y' ? 1 : 2];
  const [width, height] = extent;
  if (marking.support === 'stand') return [width, Math.hypot(depth, standRise(depth))];
  if (marking.support === 'rollup') return [width, Math.max(0.05, height - ROLLUP_FOOT - ROLLUP_CASSETTE - ROLLUP_BAR)];
  if (marking.support === 'hanging') return [width, Math.max(0.05, height - Math.min(marking.cable ?? HANGING_CABLE, height - 0.05) - 0.015)];
  return extent;
}

/** The plane of a marking, 2 mm in front of its box (local to the entity), its UVs in `rect`. */
function decalGeometry(entity: Entity, marking: Decal, extent: [number, number], rect?: Rect, back?: Rect) {
  const axis = marking.facing[1];
  const sign = marking.facing[0] === '+' ? 1 : -1;
  // On a wall, turning the object changes `facing`; on a floor or a ceiling, only which way the picture reads.
  const turn = axis === 'y' ? (entity.yaw ?? 0) * Math.PI / 2 : 0;
  if (marking.support) {
    // A holder (lot AF-4) fills the entity's box: built facing +Z, then turned to its side.
    const depth = entity.size[axis === 'x' ? 0 : axis === 'y' ? 1 : 2];
    const [width, height] = decalExtent(entity, marking.facing);
    const geometry = supportGeometry(marking.support, width, height, depth, rect ?? [0, 0, 1, 1], back ?? rect, marking.cable);
    if (axis === 'x') geometry.rotateY(sign * Math.PI / 2);
    else if (axis === 'y') geometry.rotateX(-sign * Math.PI / 2);
    else if (sign < 0) geometry.rotateY(Math.PI);
    if (turn) geometry.rotateY(turn);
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
  if (turn) geometry.rotateY(turn);
  const offset = entity.size[axis === 'x' ? 0 : axis === 'y' ? 1 : 2] / 2 + 0.002;
  geometry.translate(axis === 'x' ? sign * offset : 0, axis === 'y' ? sign * offset : 0, axis === 'z' ? sign * offset : 0);
  return geometry;
}

/**
 * A poster drawn from the shared atlas: its plane (local to the entity) and the material of its
 * page. `draw` hands over an imported picture once loaded, asked for through `later` if given.
 * Undefined for any other marking.
 */
export function atlasDecal(entity: Entity, shared: SharedDecals, draw?: DrawPicture, later?: Later) {
  const marking = entity.mechanism;
  if (marking?.type !== 'decal' || !atlasPoster(entity)) return undefined;
  const extent = pictureExtent(entity, marking);
  const front = atlasCell(entity, marking, extent, shared, draw, later);
  // A two-sided holder with its own back (lot AF-5, answer 244): a second cell of the same page set.
  const { verso } = marking;
  const back = verso && marking.support && TWO_SIDED_SUPPORTS.includes(marking.support)
    ? atlasCell(entity, { ...marking, ...verso, document: verso.document ? { ...verso.document, style: marking.document?.style } : marking.document }, extent, shared, draw, later)
    : undefined;
  // Both cells must be on the same page (one material): otherwise the back shows the front again.
  const rect = back && back.material === front.material ? back.rect : undefined;
  return { geometry: decalGeometry(entity, marking, extent, front.rect, rect), material: front.material };
}

/** The atlas cell of one side of a display: same look and size, same cell. */
function atlasCell(entity: Entity, marking: Decal, extent: [number, number], shared: SharedDecals, draw?: DrawPicture, later?: Later) {
  const { artwork, texture, frame } = marking;
  const size = `${extent[0].toFixed(3)}x${extent[1].toFixed(3)}`;
  if (marking.content === 'text' || marking.content === 'symbol' || marking.content === 'document') {
    // Same words, look, colour and size: same cell (lot AF-2, docs/77).
    const look = marking.content === 'document' ? marking.document : [marking.text, marking.symbol, marking.textStyle, frame, entity.color, marking.board];
    const key = `${marking.content}:${JSON.stringify(look)}:${size}`;
    const transparent = marking.content !== 'document' && !marking.textStyle?.background && !marking.support && !marking.board;
    // Wide enough to be a strip, and not one side of a holder (both sides share a page: `atlasDecal`).
    const long = extent[0] >= STRIP_ASPECT * extent[1] && !marking.support ? textResolution(marking, extent, ATLAS_PICTURE, ATLAS_STRIP) : ATLAS_PICTURE;
    return shared.acquire(key, extent[0] / extent[1], fill => {
      fill(marking.content === 'document' && marking.document ? paintDocument(marking.document, extent, ATLAS_PICTURE) : paintMarking(marking, entity.color, extent, long));
    }, transparent, undefined, long, Boolean(marking.support));
  }
  // Same picture, frame and size: same cell.
  // An image keeps how it fills the surface (lot AF-6): stretched, whole on its board, or cropped.
  const { board, fit, focus } = marking;
  const placed = artwork ? '' : `:${fit ?? 'stretch'}:${focus ?? ''}:${board ?? ''}`;
  const key = `${artwork ?? texture}:${frame}:${size}${placed}`;
  return shared.acquire(key, extent[0] / extent[1], fill => {
    if (artwork) fill(paintArtwork(artwork, extent, frame, ATLAS_PICTURE));
    else if (texture) {
      draw?.(texture, image => fill(fit || board || frame !== 'none'
        ? fitPicture(image as HTMLImageElement, extent, { fit, focus, board, frame, resolution: ATLAS_PICTURE })
        // Cropped, a part of the image fills the cell: its full size.
        : image), fit !== 'fill');
    }
  }, false, artwork ? undefined : later, ATLAS_PICTURE, Boolean(marking.support));
}

/**
 * A painted marking: a plane 2 mm in front of its box, on the side named by `facing`. It never
 * casts shadows, and a clue marking glows a little (emissive copy of its own picture) so it stays
 * readable whatever the lighting budget or quality profile. A plain poster shares the atlas of
 * `shared` (one material for all); the fixed ones are merged by the game (buildStatic).
 */
export function buildDecal(entity: Entity, imported?: (id: string) => Texture, shared?: SharedDecals, draw?: DrawPicture, later?: Later) {
  const marking = entity.mechanism;
  if (marking?.type !== 'decal') throw new Error('Not a marking');
  const extent = pictureExtent(entity, marking);
  const poster = shared ? atlasDecal(entity, shared, draw, later) : undefined;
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
        : marking.content === 'texture' ? undefined : paintMarking(marking, entity.color, extent, textResolution(marking, extent, marking.text?.includes('\n') ? 512 : 256, ATLAS_STRIP));
    const ownedTexture = picture ? new CanvasTexture(picture) : undefined;
    if (ownedTexture) ownedTexture.colorSpace = SRGBColorSpace;
    const map = ownedTexture ?? (marking.texture && imported ? imported(marking.texture) : undefined);
    // A superimposition screen (visual secret) only reflects light: glowing would add its own
    // picture everywhere and wash out what the projected photo reveals.
    material = decalMaterial(map, Boolean(marking.clue && !marking.match), Boolean(marking.match), Boolean(marking.support));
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
  if (!poster && marking.content === 'text' && textMemories(marking.text).length) {
    // VALEURS-1: the same picture painted again when a value it shows has changed.
    const texture = material.map as CanvasTexture;
    mesh.userData.write = (text: string) => {
      texture.dispose();
      texture.image = paintMarking({ ...marking, text }, entity.color, extent, textResolution({ ...marking, text }, extent, text.includes('\n') ? 512 : 256, ATLAS_STRIP));
      texture.needsUpdate = true;
    };
  }
  return { mesh, resources };
}

