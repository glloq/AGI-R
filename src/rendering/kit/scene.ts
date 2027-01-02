import { castsShadow, drawnInPlay, markStanding, receivesShadow } from '../casts-shadow';
import {
  BoxGeometry, BufferGeometry, Color, Float32BufferAttribute, Group, Mesh, MeshStandardMaterial, type Material,
  type Object3D, type Texture,
} from 'three';
import { kitAssetFor, kitFinish, type KitFinish } from '../../content/asset-kit';
import { localSize, orientationMatrix, visualQuarterTurns } from '../../content/room-edit';
import { type FacePatch } from '../surfaces/geometry';
import { surfacePatches } from '../surfaces/patches';
import { SurfaceLibrary } from '../surfaces/library';
import type { DrawPicture, SharedDecals } from '../surfaces/decal';
import { visuals } from '../visuals';
import { staticEntity } from '../../content/static-entity';
import { mechanismTraits } from '../../content/mechanism-traits';
import { operated, type Entity } from '../../content/room';
import { ACTIVE_GLOW } from '../../content/light-language';
import { snapGlow } from '../../content/theme-palette';
import { makeWallFinish } from '../wall-finish';
import type { LaidBoard } from '../../content/tables/kinds';
import { buildKitAsset } from './build';
import { shadeRelief } from './relief';
import type { Mesher } from './mesher';
import { subdivide, type FaceTest } from '../subdivide';
import { FIXED_CELL } from '../fixed-lights';
import { NO_OUTLINE, OUTLINE_APART, OUTLINE_WHOLE, inkedFoot, outlinedEntity } from '../outline';
import { patchTones } from '../bd-tones';
import { edgeShade, FOOT, FOOT_ITEMS, footOf, patchFeet, RIM, rimCuts, rimOf, setFoot, SHADE, splitBands, type EdgeShade, type ShellBox } from '../ink-feet';

/** Group data: the handle a turning control turns instead of the whole object (lot ACT-2, view.ts). */
export const TURNING_PART = 'agirTurningPart';

/** Kit models whose light part is a lever drawn up, turned down while on (lot AC-8). */
const FLIPPED_WHEN_ON = new Set<string>(['toggle-switch']);

/** Mechanisms whose state is a functional clue: their indicator must light up when active. */
/** What a conveyor's look adds to a cache key (lot CONVOYEURS-1): its axis, sides and legs. */
const dressKey = (entity: Entity) => (entity.mechanism?.type === 'conveyor' ? `|${entity.mechanism.axis}|${entity.mechanism.sides ?? ''}|${entity.mechanism.legs ?? ''}|${entity.mechanism.look === 'rollers'}|${entity.mechanism.sidesOpen?.join(',') ?? ''}|${entity.mechanism.curve ? `${entity.mechanism.curve.centre.join()},${entity.mechanism.curve.inner},${entity.mechanism.curve.bank ?? 0}` : ''}|${entity.fittings?.map(item => `${item.kind}${item.side ?? ''}`).join(',') ?? ''}` : entity.mechanism?.type === 'terminal' && entity.mechanism.circuit ? JSON.stringify(entity.mechanism.circuit) : entity.mechanism?.type === 'terminal' && entity.mechanism.table ? `|table:${entity.mechanism.table.kind}` : entity.mechanism?.type === 'selector' ? `|${(entity.mechanism.labels as readonly string[] | undefined)?.length}|${entity.mechanism.face !== undefined}` : '');

export const emissiveMechanisms: ReadonlySet<string> = new Set(
  Object.entries(mechanismTraits).flatMap(([type, traits]) => traits.showsState ? [type] : []),
);

/** Merged into the static batches: the rule the level manifest counts with (content/static-entity.ts). */
export const isStatic = staticEntity;

export { castsShadow, drawnInPlay, markStanding, receivesShadow };

/** `idle`: the off indicator of a control the player operates, with its night glow. */
type IndicatorState = 'dim' | 'idle' | 'base' | 'active';
export type Indicator = (active: boolean) => void;

interface Parts {
  body?: BufferGeometry;
  light?: BufferGeometry;
  /** The whole visual acts as indicator (plain blocks such as photo readers). */
  whole: boolean;
  /** The handle the view turns alone (lot ACT-2), in the body's material. */
  turn?: BufferGeometry;
}

/** How the static decor is cut for the lamps lit at the vertices (docs/engine/22). */
export interface StaticGrid {
  readonly maxEdge: number;
  readonly wanted?: FaceTest;
}

/** What each still object, or each face of the shell, is drawn with (content/room-sight.ts). */
export interface StaticZones {
  /** Its zone; −1: with every room. */
  of(entity: Entity, patch?: FacePatch): number;
  /** Given the area of the faces of each zone, the few zones to keep. */
  join(areas: ReadonlyMap<number, number>): (zone: number) => number;
}
/** On a merged batch: its room (`userData`). */
export const STATIC_ZONE = 'agiZone';

/** The painted faces of the shell, each with its zone. */
function shellFaces(entities: readonly Entity[], zones?: StaticZones) {
  const faces = new Map(entities.filter(entity => entity.surface && entity.mechanism?.type !== 'decal')
    .map(entity => [entity, surfacePatches(entity).map(patch => ({ patch, zone: zones?.of(entity, patch) ?? -1 }))]));
  if (!zones) return faces;
  const areas = new Map<number, number>();
  for (const list of faces.values()) for (const { patch, zone } of list) areas.set(zone, (areas.get(zone) ?? 0) + areaOf(patch.positions));
  const kept = zones.join(areas);
  for (const list of faces.values()) for (const face of list) face.zone = kept(face.zone);
  return faces;
}

/** Area of a list of triangles (m²). */
function areaOf(positions: readonly number[]) {
  let area = 0;
  for (let i = 0; i + 8 < positions.length; i += 9) {
    const [ax, ay, az] = [positions[i + 3]! - positions[i]!, positions[i + 4]! - positions[i + 1]!, positions[i + 5]! - positions[i + 2]!];
    const [bx, by, bz] = [positions[i + 6]! - positions[i]!, positions[i + 7]! - positions[i + 1]!, positions[i + 8]! - positions[i + 2]!];
    area += Math.hypot(ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx) / 2;
  }
  return area;
}

class BatchBuffer {
  readonly positions: number[] = [];
  readonly normals: number[] = [];
  readonly colors: number[] = [];
  readonly uvs: number[] = [];
  /** Edge ink per vertex, four floats (rendering/ink-feet.ts): 0 where none; empty while no part has any. */
  readonly feet: number[] = [];

  /** Pads the feet of the vertices appended before the first footed part. */
  private footed(added: number) {
    if (this.feet.length === 0) for (let i = 0; i < (this.positions.length / 3 - added) * FOOT_ITEMS; i++) this.feet.push(0);
  }

  /** Appends a geometry turned by `quarters` quarter turns around Y, then moved to `offset`. */
  /** `turn`: quarter turns about Y, or a row-major rotation matrix (props lying on a side). */
  append(geometry: BufferGeometry, offset: readonly number[], color?: readonly number[], turn: number | readonly number[] = 0) {
    const position = geometry.getAttribute('position');
    const normal = geometry.getAttribute('normal');
    const colors = geometry.getAttribute('color');
    const uv = geometry.getAttribute('uv');
    const foot = geometry.getAttribute(FOOT);
    // +90° around Y maps (x, z) to (z, -x), like Object3D.rotation.y.
    const rotate = (x: number, y: number, z: number): [number, number, number] => {
      if (typeof turn !== 'number') return [turn[0]! * x + turn[1]! * y + turn[2]! * z, turn[3]! * x + turn[4]! * y + turn[5]! * z, turn[6]! * x + turn[7]! * y + turn[8]! * z];
      for (let q = 0; q < turn; q++) [x, z] = [z, -x];
      return [x, y, z];
    };
    for (let i = 0; i < position.count; i++) {
      const [px, py, pz] = rotate(position.getX(i), position.getY(i), position.getZ(i));
      const [nx, ny, nz] = rotate(normal.getX(i), normal.getY(i), normal.getZ(i));
      this.positions.push(px + offset[0]!, py + offset[1]!, pz + offset[2]!);
      this.normals.push(nx, ny, nz);
      if (color) this.colors.push(color[0]!, color[1]!, color[2]!);
      else this.colors.push(colors.getX(i), colors.getY(i), colors.getZ(i));
      if (uv) this.uvs.push(uv.getX(i), uv.getY(i));
    }
    if (foot) this.footed(position.count);
    if (foot || this.feet.length) {
      for (let i = 0; i < position.count; i++) {
        if (foot) this.feet.push(foot.getX(i), foot.itemSize > 1 ? foot.getY(i) : 0, foot.itemSize > 2 ? foot.getZ(i) : 0, foot.itemSize > 3 ? foot.getW(i) : 0);
        else this.feet.push(0, 0, 0, 0);
      }
    }
  }

  /**
   * Appends a painted face moved to `offset` (UVs are already in world texture repeats).
   * `height`: the height of its box, when its foot takes ink. `shell`: the walls of the room, when
   * the face is a wall's (its corners and the line under the ceiling, lot GR-7). `shade`: its edges
   * that take the soft shade of the room's corners (COINS-1).
   */
  appendPatch(patch: FacePatch, offset: readonly number[], height?: number, shell?: readonly ShellBox[], origin: readonly number[] = offset, shade?: EdgeShade, ceiling?: number) {
    // Beside a doorway, the face is cut under the lintel: its end takes a line below only (RENDU-1b).
    // A slanted side (CONDUITS-13) is no rectangle: never cut in bands, its lines follow its edges.
    if (shell && ceiling === undefined && !patch.edges) {
      const world = patch.positions.map((value, index) => value + origin[index % 3]!);
      const cuts = rimCuts(world, patch.normals, shell);
      if (cuts.length) {
        let top = -Infinity;
        for (let i = 1; i < world.length; i += 3) top = Math.max(top, world[i]!);
        const bands = splitBands(patch.positions, patch.uvs, patch.normals, cuts.map(cut => cut - origin[1]!));
        for (const band of bands) this.appendPatch({ ...patch, ...band }, offset, height, shell, origin, shade, top);
        return;
      }
    }
    const count = patch.positions.length / 3;
    for (let i = 0; i < patch.positions.length; i += 3) {
      this.positions.push(patch.positions[i]! + offset[0]!, patch.positions[i + 1]! + offset[1]!, patch.positions[i + 2]! + offset[2]!);
      this.normals.push(patch.normals[i]!, patch.normals[i + 1]!, patch.normals[i + 2]!);
      this.colors.push(...patch.tint);
    }
    this.uvs.push(...patch.uvs);
    // A lintel takes the line under the ceiling (its rim) without a foot line over the doorway (RENDU-1).
    const inked = height !== undefined || shell !== undefined;
    if (inked) this.footed(count);
    if (inked || this.feet.length) {
      // The rim is measured on the face where it stands in the room.
      const rim = shell ? rimOf(patch.positions.map((value, index) => value + origin[index % 3]!), patch.normals.slice(0, 3), shell, ceiling, shade, patch.edges !== undefined) : undefined;
      const edges = patch.edges;
      for (let i = 0, v = 0; i < patch.positions.length; i += 3, v++) {
        if (edges) this.feet.push(height === undefined || Math.abs(patch.normals[i + 1]!) >= 0.5 ? 0 : edges[v * 2]! + 1);
        else {
          const foot = height === undefined ? 0 : footOf(patch.positions[i + 1]! - (patch.base ?? 0), patch.normals[i + 1]!, height);
          this.feet.push(foot && shade?.foot ? foot - 1 + SHADE : foot);
        }
        if (rim) this.feet.push(edges && rim[v * 3] ? edges[v * 2 + 1]! + RIM : rim[v * 3]!, rim[v * 3 + 1]!, rim[v * 3 + 2]!);
        else this.feet.push(0, 0, 0);
      }
    }
  }

  /** `grid`: the large flat faces it wants are cut into cells of that size (lamps lit at the vertices). */
  geometry(grid?: StaticGrid) {
    if (!this.positions.length) return undefined;
    const soup = grid ? subdivide(this, grid.maxEdge, grid.wanted) : this;
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(soup.positions, 3));
    geometry.setAttribute('normal', new Float32BufferAttribute(soup.normals, 3));
    geometry.setAttribute('color', new Float32BufferAttribute(soup.colors, 3));
    if (soup.uvs.length) geometry.setAttribute('uv', new Float32BufferAttribute(soup.uvs, 2));
    if (soup.feet?.length) geometry.setAttribute(FOOT, new Float32BufferAttribute(soup.feet, FOOT_ITEMS));
    // Where each vertex looks up its room of the floor plan (rendering/fixed-lights.ts).
    if ('cells' in soup) geometry.setAttribute(FIXED_CELL, new Float32BufferAttribute(soup.cells, 3));
    geometry.computeBoundingSphere();
    return geometry;
  }
}

const WHITE = [1, 1, 1];
/** Turn about Y, row by row, like Object3D.rotation.y (a prop placed at a free angle, lot DESSINS-1). */
const turnMatrix = (angle: number) => {
  const cos = Math.cos(angle), sin = Math.sin(angle);
  return [cos, 0, sin, 0, 1, 0, -sin, 0, cos];
};

const linear = (hex: string, factor = 1) => {
  const color = new Color(hex);
  return [color.r * factor, color.g * factor, color.b * factor];
};

/** How light plays on each finish: roughness and metalness of its shared material. */
export const FINISHES: Record<KitFinish, { roughness: number; metalness: number }> = {
  paint: { roughness: 0.72, metalness: 0.08 },
  metal: { roughness: 0.38, metalness: 0.6 },
  gloss: { roughness: 0.3, metalness: 0.05 },
  matte: { roughness: 0.95, metalness: 0 },
};

function geometryOf(mesher: Mesher) {
  return mesher.geometry(true);
}

/**
 * Owns every GPU resource of the low-poly kit for one view: one vertex-coloured material for all
 * bodies, cached geometries per (asset, size, colour, axis) and state materials per colour.
 */
export class KitLibrary {
  readonly bodyMaterial = new MeshStandardMaterial({ vertexColors: true, roughness: FINISHES.paint.roughness, metalness: FINISHES.paint.metalness });
  /** One body material per finish (metal, gloss, matte; paint is `bodyMaterial`). */
  private readonly finishes = new Map<KitFinish, MeshStandardMaterial>([['paint', this.bodyMaterial]]);
  private reflective = true;
  private readonly cache = new Map<string, Parts>();
  private readonly stateMaterials = new Map<string, MeshStandardMaterial>();
  private nightGlow = 0;
  private readonly owned = new Set<{ dispose(): void }>();
  /** Identical bundled displays share one picture and one material. */
  private sharedDecals: SharedDecals | undefined;
  private get decals() { return this.sharedDecals ??= new (visuals.get('decals').SharedDecals)(); }
  /** Resources that belong to one instance only (markings): freed when that instance is released. */
  private readonly perObject = new Map<Object3D, readonly { dispose(): void }[]>();
  private finishMaterial?: MeshStandardMaterial;
  private finishTexture?: Texture;

  /** Body material of a finish, shared by every asset with that finish. */
  body(finish: KitFinish) {
    let material = this.finishes.get(finish);
    if (!material) {
      const { roughness, metalness } = FINISHES[finish];
      material = new MeshStandardMaterial({ vertexColors: true, roughness, metalness: this.reflective ? metalness : metalness * 0.4 });
      material.name = `kit:${finish}`;
      patchTones(material);
      patchFeet(material);
      this.finishes.set(finish, material);
    }
    return material;
  }

  /**
   * Without environment reflections (economy profile), metal would look dark: its metalness is
   * lowered so it stays readable. Applied in place (no recompilation).
   */
  setReflective(reflective: boolean) {
    this.reflective = reflective;
    for (const [finish, material] of this.finishes) material.metalness = reflective ? FINISHES[finish].metalness : FINISHES[finish].metalness * 0.4;
  }

  /** Surface materials (walls, floors, ceilings…); created on first use, owned by this library. */
  /**
   * `atlas: false` gives every display its own small picture instead of a cell of the shared
   * atlas: the catalogue thumbnails draw one display at a time, and each new cell would send a
   * whole 1024 px atlas page to the GPU again (docs/77, AF-2).
   */
  constructor(private surfaceLibrary?: SurfaceLibrary, private readonly options: { atlas?: boolean } = {}) {
    // Flat tones of the comic look on the bodies of the kit (the surfaces get theirs in SurfaceLibrary; not screens or glows).
    patchTones(this.bodyMaterial);
    patchFeet(this.bodyMaterial);
    if (surfaceLibrary) this.owned.add(surfaceLibrary);
  }

  /** Hands an imported picture to the poster atlas once loaded. */
  private readonly draw: DrawPicture = (id, use, small) => this.surfaces.draw(id, use, small);

  private get surfaces() {
    if (!this.surfaceLibrary) {
      this.surfaceLibrary = new SurfaceLibrary();
      this.owned.add(this.surfaceLibrary);
    }
    return this.surfaceLibrary;
  }

  /**
   * The walls and pillars of the room (rendering/ink-feet.ts `shellOf`), set by the view before it
   * builds: their faces ink the corners of the room and the line under the ceiling (lot GR-7).
   */
  shell: readonly ShellBox[] = [];
  /** The slabs over the walls (`ceilingsOf`), set with the shell: the top of a wall is shaded under one only. */
  ceilings: readonly Entity[] = [];
  /**
   * Objects laid on another object of their assembly (lot RENDU-1, set by the view): no foot line,
   * the assembly has one contour and no line inside.
   */
  footless: ReadonlySet<string> = new Set();

  private footed(entity: Entity) {
    return inkedFoot(entity) && !this.footless.has(entity.id);
  }

  /** The shell a face of this entity measures its edges against, if it is a wall's or a pillar's. */
  private rimmed(entity: Entity) {
    // A lintel too (RENDU-1): the line under the ceiling ran along the walls and stopped over each door.
    return (entity.structure === 'wall' || entity.structure === 'pillar' || entity.structure === 'lintel') && !entity.tilt && entity.mesh?.outline !== false ? this.shell : undefined;
  }

  /** The edges of this wall that take the soft shade of the room's corners (COINS-1). */
  private shaded(entity: Entity) {
    return this.rimmed(entity) && edgeShade(entity, this.footed(entity), this.ceilings);
  }

  /** Painted box of a surfaced entity: one mesh per material, faces exactly on the collider. */
  private surfaced(entity: Entity) {
    const group = new Group();
    const byMaterial = new Map<string, BatchBuffer>();
    for (const patch of surfacePatches(entity)) {
      let buffer = byMaterial.get(patch.material);
      if (!buffer) byMaterial.set(patch.material, buffer = new BatchBuffer());
      buffer.appendPatch(patch, [0, 0, 0], this.footed(entity) ? entity.size[1] : undefined, this.rimmed(entity), entity.position, this.shaded(entity));
    }
    for (const [material, buffer] of byMaterial) {
      const geometry = buffer.geometry()!;
      this.owned.add(geometry);
      const mesh = new Mesh(geometry, this.surfaces.material(material));
      mesh.castShadow = castsShadow(entity);
      mesh.receiveShadow = receivesShadow(entity);
      group.add(mesh);
    }
    return group;
  }

  /** `board`: what the player laid on a components table (CIRCUIT-3); these parts belong to one object. */
  private parts(entity: Entity, board?: LaidBoard): Parts {
    const asset = kitAssetFor(entity);
    const axis = entity.mechanism && 'axis' in entity.mechanism ? entity.mechanism.axis : '';
    const clue = entity.mechanism !== undefined && emissiveMechanisms.has(entity.mechanism.type);
    // An operated control keeps its light part apart too: it carries the night glow.
    const glows = operated(entity);
    // Clue status decides how the indicator is split off: it must be part of the cache key.
    const foot = this.footed(entity);
    const key = `${asset}|${entity.size.join(',')}|${entity.color}|${axis}|${entity.slope ?? ''}|${clue}|${glows}|${visualQuarterTurns(entity) % 2}|${entity.tilt?.join(',') ?? ''}|${foot}${dressKey(entity)}`;
    const cached = board ? undefined : this.cache.get(key);
    if (cached) return cached;
    // Turned visuals are modelled in their local size, then rotated by the instance.
    const size = visualQuarterTurns(entity) || entity.tilt ? localSize(entity) : [...entity.size] as [number, number, number];
    // A control that turns keeps its handle apart (lot ACT-2): the view turns it alone.
    const turns = entity.mechanism !== undefined && 'axis' in entity.mechanism && mechanismTraits[entity.mechanism.type].rotates === true;
    const { body, light, turn } = buildKitAsset(asset, { size, color: entity.color, mechanism: entity.mechanism, slope: entity.slope, riser: entity.riser, open: entity.open, board, fittings: entity.fittings }, false, turns);
    const emissive = clue;
    // Free relief of the body (lot GR-1), except a body drawn whole as a clue light (below).
    if (!emissive || light.triangles) shadeRelief(body, size[1]);
    let parts: Parts;
    const footed = (geometry: BufferGeometry | undefined) => geometry && foot ? setFoot(geometry, size[1]) : geometry;
    if ((emissive || glows) && light.triangles) {
      parts = { body: footed(geometryOf(body)), light: light.geometry(false), whole: false };
    } else if (emissive) {
      parts = { light: body.geometry(false), whole: true };
    } else {
      // Non-functional highlights (lens, glass) simply join the body.
      const merged = new BatchBuffer();
      const bodyGeometry = footed(geometryOf(body));
      const lightGeometry = geometryOf(light);
      for (const geometry of [bodyGeometry, lightGeometry]) if (geometry) merged.append(geometry, [0, 0, 0]);
      bodyGeometry?.dispose();
      lightGeometry?.dispose();
      parts = { body: merged.geometry(), whole: false };
    }
    if (turn.triangles) parts = { ...parts, turn: geometryOf(turn) };
    for (const geometry of [parts.body, parts.light, parts.turn]) if (geometry) this.owned.add(geometry);
    if (!board) this.cache.set(key, parts);
    return parts;
  }

  /**
   * Night glow of the level (content/light-language.ts): emissive share of the idle indicator of
   * the controls. A uniform of materials that always carry an emissive term: no shader is built.
   */
  setNightGlow(glow: number) {
    this.nightGlow = glow;
    for (const [key, material] of this.stateMaterials) if (key.startsWith('idle:')) material.emissiveIntensity = glow;
  }

  /**
   * `color` near a glowing colour of the theme is drawn as that colour (content/theme-palette.ts):
   * three ambers of the catalogue that nobody tells apart make one material, not three.
   */
  stateMaterial(given: string, state: IndicatorState) {
    const color = snapGlow(given.toLowerCase());
    const key = `${state}:${color}`;
    let material = this.stateMaterials.get(key);
    if (!material) {
      material = state === 'active'
        ? new MeshStandardMaterial({ color, emissive: color, emissiveIntensity: ACTIVE_GLOW })
        : state === 'idle'
          ? new MeshStandardMaterial({ color: new Color(color).multiplyScalar(0.4), roughness: 0.6, emissive: color, emissiveIntensity: this.nightGlow })
          : new MeshStandardMaterial({ color: state === 'dim' ? new Color(color).multiplyScalar(0.4) : color, roughness: 0.6 });
      this.stateMaterials.set(key, material);
      this.owned.add(material);
    }
    return material;
  }

  /**
   * A dynamic kit visual for one entity, plus the indicator switch when it carries a clue.
   * `later`: as in {@link buildStatic}, for a fixed poster the air of a grille moves.
   */
  instantiate(entity: Entity, board?: LaidBoard, later?: (start: () => void) => void): { object: Object3D; indicator?: Indicator } {
    if (entity.mechanism?.type === 'decal') {
      const { mesh, resources } = visuals.get('decals').buildDecal(entity, id => this.surfaces.texture(id), this.options.atlas === false ? undefined : this.decals, this.draw, later);
      for (const resource of resources) this.owned.add(resource);
      const group = new Group();
      group.name = entity.id;
      group.add(mesh);
      this.perObject.set(group, resources);
      return { object: group };
    }
    if (entity.surface) {
      const group = this.surfaced(entity);
      group.name = entity.id;
      if (entity.mechanism && emissiveMechanisms.has(entity.mechanism.type)) {
        const glow = glbIndicator(group, entity.color);
        this.owned.add(glow);
        return { object: group, indicator: glow.indicator };
      }
      return { object: group };
    }
    const parts = this.parts(entity, board);
    const group = new Group();
    group.name = entity.id;
    if (board) this.perObject.set(group, [parts.body, parts.light].flatMap(geometry => geometry ?? []));
    // Body and indicator never move apart: one outline for both. A turning handle moves alone: it
    // wears its own outline, which turns with it.
    group.userData[OUTLINE_WHOLE] = true;
    const cast = castsShadow(entity);
    if (parts.body) {
      const mesh = new Mesh(parts.body, this.body(kitFinish(kitAssetFor(entity))));
      mesh.castShadow = cast;
      mesh.receiveShadow = receivesShadow(entity);
      group.add(mesh);
    }
    if (parts.turn) {
      const handle = new Mesh(parts.turn, this.body(kitFinish(kitAssetFor(entity))));
      handle.castShadow = cast;
      handle.receiveShadow = receivesShadow(entity);
      group.add(handle);
      handle.userData[OUTLINE_APART] = true;
      group.userData[TURNING_PART] = handle;
    }
    if (entity.mechanism?.type === 'selector' && entity.mechanism.face && kitAssetFor(entity) === 'selector-knob') {
      const names = visuals.get('decals').buildSelectorFace(entity, visualQuarterTurns(entity) ? localSize(entity) : entity.size, this.decals);
      if (names) {
        group.add(names);
        this.owned.add(names.geometry);
        this.perObject.set(group, [...this.perObject.get(group) ?? [], names.geometry]);
      }
    }
    let indicator: Indicator | undefined;
    if (parts.light) {
      // The lamp of a components table is that of its game, amber, whatever the bench (CIRCUIT-3).
      const glow = kitAssetFor(entity) === 'logic-table' ? '#ffd257' : entity.color;
      const inactive = this.stateMaterial(glow, parts.whole ? 'base' : operated(entity) ? 'idle' : 'dim');
      const active = this.stateMaterial(glow, 'active');
      const light = new Mesh(parts.light, inactive);
      light.userData.agirIndicator = true;
      light.castShadow = cast && parts.whole;
      light.receiveShadow = receivesShadow(entity);
      group.add(light);
      // A toggle's bat is its light part, drawn up: on, it is mirrored down (lot AC-8, no rebuild).
      const flips = FLIPPED_WHEN_ON.has(kitAssetFor(entity));
      indicator = on => {
        light.material = on ? active : inactive;
        if (flips) light.scale.y = on ? -1 : 1;
      };
    }
    group.rotation.y = visualQuarterTurns(entity) * Math.PI / 2;
    // A prop lying on a side: Rz·Rx·Ry, i.e. Euler order ZXY.
    if (entity.tilt) group.rotation.set(entity.tilt[0] * Math.PI / 2, (entity.yaw ?? 0) * Math.PI / 2, entity.tilt[1] * Math.PI / 2, 'ZXY');
    const mechanism = entity.mechanism;
    if (mechanism?.type === 'projector' || mechanism?.type === 'photo-projector') group.rotation.set(mechanism.elevation ?? 0, -mechanism.radians, 0, 'YXZ');
    if (mechanism?.type === 'light' && mechanism.style === 'spot') group.rotation.set(mechanism.pitch, -mechanism.yaw, 0, 'YXZ');
    return { object: group, indicator };
  }

  /** Frees what an instance owns alone (edit mode replaces visuals); shared kit parts stay cached. */
  releaseInstance(object: Object3D) {
    for (const resource of this.perObject.get(object) ?? []) {
      resource.dispose();
      this.owned.delete(resource);
    }
    this.perObject.delete(object);
  }

  /**
   * Merges static props by material and shadow role: a closed room with decor costs a handful of
   * draw calls instead of one per entity. Industrial walls keep their shared finish texture.
   * `later` keeps the picture of a fixed poster waiting until its `start` is called.
   */
  buildStatic(entities: readonly Entity[], grid?: StaticGrid, zones?: StaticZones, later?: (entity: Entity, start: () => void) => void) {
    const batches = new Map<string, BatchBuffer>();
    const batch = (key: string) => {
      let buffer = batches.get(key);
      if (!buffer) batches.set(key, buffer = new BatchBuffer());
      return buffer;
    };
    const built = new Map<string, BufferGeometry[]>();
    const meshes: Mesh[] = [];
    const faces = shellFaces(entities, zones);
    // Fixed posters (view.ts): one batch per page of the shared atlas (and one for its displays on a holder), never outlined.
    const posters = new Map<Material, BatchBuffer>();
    for (const entity of entities) {
      const poster = entity.mechanism?.type === 'decal' ? visuals.get('decals').atlasDecal(entity, this.decals, this.draw, later && (start => later(entity, start))) : undefined;
      if (!poster) continue;
      let buffer = posters.get(poster.material);
      if (!buffer) posters.set(poster.material, buffer = new BatchBuffer());
      // The batch is a triangle soup: the indexed plane is unrolled first.
      const soup = poster.geometry.index ? poster.geometry.toNonIndexed() : poster.geometry;
      buffer.append(soup, entity.position, WHITE);
      if (soup !== poster.geometry) soup.dispose();
      poster.geometry.dispose();
    }
    for (const [material, buffer] of posters) {
      const geometry = buffer.geometry()!;
      const mesh = new Mesh(geometry, material);
      mesh.name = 'static-posters';
      mesh.receiveShadow = true;
      mesh.renderOrder = 1;
      mesh.userData[NO_OUTLINE] = true;
      this.owned.add(geometry);
      meshes.push(mesh);
    }
    for (const entity of entities) {
      if (entity.mechanism?.type === 'decal') continue;
      // Shadow roles split the batches: one more draw call only where an author asked for it.
      const cast = `${castsShadow(entity) ? 'cast' : 'none'}${receivesShadow(entity) ? '' : '-unlit'}`;
      // The shell of the room (walls, floors, ceilings) gets no ink outline: its batches stay apart.
      const ink = outlinedEntity(entity) ? 'object' : 'shell';
      const foot = this.footed(entity);
      if (entity.surface) {
        const shade = this.shaded(entity);
        for (const { patch, zone } of faces.get(entity)!) batch(`${zone}~surface|${cast}|${patch.material}|${ink}`).appendPatch(patch, entity.position, foot ? entity.size[1] : undefined, this.rimmed(entity), entity.position, shade);
        continue;
      }
      if (entity.finish && !entity.model) {
        const box = new BoxGeometry(...entity.size).toNonIndexed();
        if (foot) setFoot(box, entity.size[1]);
        batch(`${zones?.of(entity) ?? -1}~finish|${cast}`).append(box, entity.position, linear(entity.color));
        box.dispose();
        continue;
      }
      const quarters = visualQuarterTurns(entity);
      const size = quarters || entity.tilt ? localSize(entity) : [...entity.size] as [number, number, number];
      // Repeated props (same asset, size and colour) are meshed once for the whole merge.
      const asset = kitAssetFor(entity);
      const key = `${asset}|${size.join(',')}|${entity.color}|${entity.slope ?? ''}|${foot}${dressKey(entity)}`;
      let geometries = built.get(key);
      if (!geometries) {
        // A conveyor merged with the decor (lot CONVOYEURS-1) keeps its axis, legs and sides.
        const belt = entity.mechanism?.type === 'conveyor' ? { mechanism: entity.mechanism, fittings: entity.fittings } : {};
        const { body, light } = buildKitAsset(asset, { size, color: entity.color, slope: entity.slope, riser: entity.riser, open: entity.open, ...belt });
        shadeRelief(body, size[1]);
        const bodyGeometry = body.geometry(true);
        if (bodyGeometry && foot) setFoot(bodyGeometry, size[1]);
        geometries = [bodyGeometry, light.geometry(true)].flatMap(geometry => geometry ?? []);
        built.set(key, geometries);
      }
      for (const geometry of geometries) {
        batch(`${zones?.of(entity) ?? -1}~kit|${cast}|${kitFinish(asset)}|${ink}`).append(geometry, entity.position, undefined, entity.tilt ? orientationMatrix(entity) : entity.angle ? turnMatrix(quarters * Math.PI / 2 + entity.angle * Math.PI / 180) : quarters);
      }
    }
    for (const geometries of built.values()) for (const geometry of geometries) geometry.dispose();
    for (const [key, buffer] of batches) {
      const geometry = buffer.geometry(grid);
      if (!geometry) continue;
      this.owned.add(geometry);
      const cut = key.indexOf('~');
      const [kind, cast, surface, ink] = key.slice(cut + 1).split('|');
      const material: Material = kind === 'finish' ? this.finish() : kind === 'surface' ? this.surfaces.material(surface!) : this.body(surface as KitFinish);
      const mesh = new Mesh(geometry, material);
      mesh.name = `static-${kind}-${cast}`;
      const zone = Number(key.slice(0, cut));
      if (zone >= 0) mesh.userData[STATIC_ZONE] = zone;
      // Wall-finish boxes are walls too.
      if (kind === 'finish' || ink === 'shell') mesh.userData[NO_OUTLINE] = true;
      mesh.castShadow = cast!.startsWith('cast');
      mesh.receiveShadow = !cast!.endsWith('-unlit');
      meshes.push(mesh);
    }
    return meshes;
  }

  private finish() {
    if (!this.finishMaterial) {
      this.finishTexture = makeWallFinish();
      this.finishMaterial = new MeshStandardMaterial({ vertexColors: true, roughness: 0.86, map: this.finishTexture });
      patchFeet(this.finishMaterial);
      this.owned.add(this.finishTexture);
      this.owned.add(this.finishMaterial);
    }
    return this.finishMaterial;
  }

  /** Releases a merged batch built by buildStatic (it is replaced by a new set of batches). */
  release(mesh: Mesh) {
    mesh.removeFromParent();
    mesh.geometry.dispose();
    this.owned.delete(mesh.geometry);
    this.releaseInstance(mesh);
  }

  /** Number of distinct cached geometries (diagnostics). */
  get geometries() {
    return this.cache.size;
  }

  dispose() {
    this.sharedDecals?.dispose();
    for (const resource of this.owned) resource.dispose();
    this.owned.clear();
    this.perObject.clear();
    this.cache.clear();
    this.stateMaterials.clear();
    for (const material of this.finishes.values()) material.dispose();
    this.finishes.clear();
  }
}

/**
 * Indicator for an imported GLB node: marked meshes (`agirIndicator`) or, failing that, every mesh
 * gets per-entity material copies whose emissive term follows the signal. Textures stay intact.
 * `idle`: night glow of an operated control while it is off, on marked meshes only (a whole
 * model that glows would lose its shading) and where the model has no emissive of its own.
 */
export function glbIndicator(object: Object3D, color: string, idle = 0): { indicator: Indicator; dispose(): void; setIdle(glow: number): void } {
  const marked: Mesh[] = [];
  const all: Mesh[] = [];
  object.traverse(node => {
    if (!(node instanceof Mesh)) return;
    all.push(node);
    if (node.userData.agirIndicator) marked.push(node);
  });
  const targets = marked.length ? marked : all;
  const copies: { material: MeshStandardMaterial; emissive: Color; intensity: number; own: boolean }[] = [];
  for (const mesh of targets) {
    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const cloned = materials.map(material => {
      const copy = material.clone();
      if (copy instanceof MeshStandardMaterial) {
        const own = copy.emissiveIntensity > 0 && copy.emissive.r + copy.emissive.g + copy.emissive.b > 0;
        copies.push({ material: copy, emissive: copy.emissive.clone(), intensity: copy.emissiveIntensity, own });
      }
      return copy;
    });
    mesh.material = Array.isArray(mesh.material) ? cloned : cloned[0]!;
  }
  const glow = new Color(color);
  let on = false;
  const apply = () => {
    for (const { material, emissive, intensity } of copies) {
      material.emissive.copy(on ? glow : emissive);
      material.emissiveIntensity = on ? ACTIVE_GLOW : intensity;
    }
  };
  const setIdle = (value: number) => {
    if (!marked.length) return;
    for (const copy of copies) {
      if (copy.own) continue;
      copy.emissive.copy(glow);
      copy.intensity = value;
    }
    apply();
  };
  if (idle > 0) setIdle(idle);
  return {
    indicator: active => {
      on = active;
      apply();
    },
    setIdle,
    dispose: () => { for (const { material } of copies) material.dispose(); },
  };
}
