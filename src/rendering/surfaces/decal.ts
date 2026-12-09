import { CanvasTexture, Mesh, MeshStandardMaterial, PlaneGeometry, SRGBColorSpace, type Texture } from 'three';
import type { Entity } from '../../content/room';
import { atlasPoster } from '../../content/static-entity';

type Decal = Extract<NonNullable<Entity['mechanism']>, { type: 'decal' }>;
import { paintArtwork, paintDocument } from './artworks';
import { decalExtent, paintMarking, SCREEN_GREY } from './marking';

export { decalExtent, paintMarking, SCREEN_GREY };

/** Side of the shared poster atlas, in cells, and side of a cell in pixels. */
const ATLAS_CELLS = 4;
const ATLAS_CELL = 256;
/** Border of a cell repeating the edge of its picture, so mipmaps never bleed a neighbour in. */
const ATLAS_PAD = 6;

type Rect = readonly [number, number, number, number];

/**
 * One picture and one material for every bundled poster (artwork display, no glow, no screen):
 * each distinct picture (artwork, frame, size) is painted once into a cell of a shared atlas, so a
 * map full of posters costs one texture and one material, and the game merges the fixed ones
 * into a single draw call (KitLibrary.buildStatic). A picture that no longer fits keeps its own.
 */
export class SharedDecals {
  private atlas: { canvas: HTMLCanvasElement; texture: CanvasTexture; material: MeshStandardMaterial; cells: Map<string, Rect>; refs: number } | undefined;

  /** The atlas material and the UV rectangle of a poster's picture, or undefined when the atlas is full. */
  acquire(key: string, paint: (resolution: number) => HTMLCanvasElement) {
    const atlas = this.atlas ?? this.open();
    let rect = atlas.cells.get(key);
    if (!rect) {
      const index = atlas.cells.size;
      if (index >= ATLAS_CELLS * ATLAS_CELLS) {
        if (!atlas.refs) this.close();
        return undefined;
      }
      const picture = paint(ATLAS_CELL - 2 * ATLAS_PAD);
      const x = (index % ATLAS_CELLS) * ATLAS_CELL + ATLAS_PAD;
      const y = Math.floor(index / ATLAS_CELLS) * ATLAS_CELL + ATLAS_PAD;
      const g = atlas.canvas.getContext('2d');
      if (g) {
        // The stretched copy behind fills the border with the edge colours.
        g.drawImage(picture, x - ATLAS_PAD, y - ATLAS_PAD, picture.width + 2 * ATLAS_PAD, picture.height + 2 * ATLAS_PAD);
        g.clearRect(x, y, picture.width, picture.height);
        g.drawImage(picture, x, y);
      }
      const side = atlas.canvas.width;
      // CanvasTexture flips Y: the top of the canvas is v = 1.
      rect = [x / side, 1 - (y + picture.height) / side, (x + picture.width) / side, 1 - y / side];
      atlas.cells.set(key, rect);
      atlas.texture.needsUpdate = true;
    }
    atlas.refs += 1;
    // Each handle is disposed once (KitLibrary forgets it as it frees it).
    const dispose = () => {
      if (--atlas.refs <= 0 && this.atlas === atlas) this.close();
    };
    return { material: atlas.material, rect, handle: { dispose } };
  }

  private open() {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = ATLAS_CELLS * ATLAS_CELL;
    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    const material = decalMaterial(texture, false, false);
    material.name = 'marking:atlas';
    this.atlas = { canvas, texture, material, cells: new Map(), refs: 0 };
    return this.atlas;
  }

  private close() {
    this.atlas?.material.dispose();
    this.atlas?.texture.dispose();
    this.atlas = undefined;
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

/** The plane of a marking, 2 mm in front of its box (local to the entity), its UVs in `rect`. */
function decalGeometry(entity: Entity, marking: Decal, extent: [number, number], rect?: Rect) {
  const geometry = new PlaneGeometry(extent[0], extent[1]);
  if (rect) {
    const uv = geometry.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) uv.setXY(i, rect[0] + uv.getX(i) * (rect[2] - rect[0]), rect[1] + uv.getY(i) * (rect[3] - rect[1]));
  }
  const axis = marking.facing[1];
  const sign = marking.facing[0] === '+' ? 1 : -1;
  if (axis === 'x') geometry.rotateY(sign * Math.PI / 2);
  else if (axis === 'y') geometry.rotateX(-sign * Math.PI / 2);
  else if (sign < 0) geometry.rotateY(Math.PI);
  const offset = entity.size[axis === 'x' ? 0 : axis === 'y' ? 1 : 2] / 2 + 0.002;
  geometry.translate(axis === 'x' ? sign * offset : 0, axis === 'y' ? sign * offset : 0, axis === 'z' ? sign * offset : 0);
  return geometry;
}

/** The atlas cell of a poster: same artwork, frame and size, same picture. */
function atlasKey(marking: Decal, extent: [number, number]) {
  return `${marking.artwork}:${marking.frame}:${extent[0].toFixed(3)}x${extent[1].toFixed(3)}`;
}

/**
 * A poster drawn from the shared atlas: its plane (local to the entity) and the atlas material,
 * plus the handle that gives its picture back. Undefined for any other marking or a full atlas.
 */
export function atlasDecal(entity: Entity, shared: SharedDecals) {
  const marking = entity.mechanism;
  if (marking?.type !== 'decal' || !atlasPoster(entity) || !marking.artwork) return undefined;
  const artwork = marking.artwork;
  const extent = decalExtent(entity, marking.facing);
  const acquired = shared.acquire(atlasKey(marking, extent), resolution => paintArtwork(artwork, extent, marking.frame, resolution));
  if (!acquired) return undefined;
  return { geometry: decalGeometry(entity, marking, extent, acquired.rect), material: acquired.material, handle: acquired.handle };
}

/**
 * A painted marking: a plane 2 mm in front of its box, on the side named by `facing`. It never
 * casts shadows, and a clue marking glows a little (emissive copy of its own picture) so it stays
 * readable whatever the lighting budget or quality profile. A plain poster shares the atlas of
 * `shared` (one material for all); the fixed ones are merged by the game (buildStatic).
 */
export function buildDecal(entity: Entity, imported?: (id: string) => Texture, shared?: SharedDecals) {
  const marking = entity.mechanism;
  if (marking?.type !== 'decal') throw new Error('Not a marking');
  const extent = decalExtent(entity, marking.facing);
  const poster = shared ? atlasDecal(entity, shared) : undefined;
  let geometry: PlaneGeometry;
  let material: MeshStandardMaterial;
  let resources: { dispose(): void }[];
  if (poster) {
    ({ geometry, material } = poster);
    resources = [geometry, poster.handle];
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

