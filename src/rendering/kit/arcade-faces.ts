import { AdditiveBlending, BufferGeometry, DoubleSide, Color, CanvasTexture, Float32BufferAttribute, Mesh, MeshBasicMaterial, SRGBColorSpace, type Object3D } from 'three';
import { CABINET_COLORS, gameLook, inkOn, MINI_GAMES, ALL_MINI_GAME_IDS, type MiniGameId } from '../../content/mini-games';
import { miniGameIcon } from '../../content/mini-game-icons';
import { arcadeMarqueeLayout, arcadeScreenLayout } from '../../content/terminal-screen';

type Vec3 = readonly [number, number, number];

type Look = ReturnType<typeof gameLook>;
export function cabinetLook(mechanism: unknown) {
  const grid = (mechanism as { grid?: Parameters<typeof gameLook>[0] } | undefined)?.grid;
  return grid?.generation ? gameLook(grid) : undefined;
}

/** The game a cabinet shows: its terminal grid's game, `paddle` for an unknown one. */
export function cabinetGame(mechanism: unknown): MiniGameId {
  const game = (mechanism as { grid?: { game?: string } } | undefined)?.grid?.game;
  return (ALL_MINI_GAME_IDS as readonly string[]).includes(game ?? '') ? game as MiniGameId : 'paddle';
}

/** Canvas pixels per metre of the faces: enough to read the title from 2 m, a few kB of texture. */
const PIXELS_PER_METRE = 320;

interface Face { readonly width: number; readonly height: number; readonly center: Vec3; readonly right: Vec3; readonly up: Vec3 }

/**
 * One mesh for both faces: a canvas whose upper band is the title and lower band the screen, each
 * band mapped on its own quad. `lit`: the triangles of the cabinet's light part (marquee, stick
 * knob, buttons) joined to it in `tint`, mapped on a white strip of the canvas, so the cabinet
 * still costs one call for its lights and pictures together.
 */
function faces(title: Face, screen: Face, paintTitle: Paint, paintScreen: Paint, painted: () => void, lit?: { readonly positions: ArrayLike<number>; readonly tint: Color }) {
  const canvas = document.createElement('canvas');
  const width = Math.max(64, Math.round(Math.max(title.width, screen.width) * PIXELS_PER_METRE));
  const top = Math.max(16, Math.round(title.height * PIXELS_PER_METRE));
  const bottom = Math.max(32, Math.round(screen.height * PIXELS_PER_METRE));
  canvas.width = width;
  const strip = 4;
  canvas.height = top + bottom + strip;
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  const positions: number[] = [];
  const uvs: number[] = [];
  const colors: number[] = [];
  const quad = (face: Face, v0: number, v1: number) => {
    const at = (a: number, b: number) => [0, 1, 2].map(k => face.center[k]! + face.right[k]! * a * face.width / 2 + face.up[k]! * b * face.height / 2);
    const corners = [at(-1, -1), at(1, -1), at(1, 1), at(-1, -1), at(1, 1), at(-1, 1)];
    const uv = [[0, v0], [1, v0], [1, v1], [0, v0], [1, v1], [0, v1]];
    for (const corner of corners) positions.push(...corner);
    for (const pair of uv) uvs.push(...pair);
    for (let i = 0; i < 6; i++) colors.push(1, 1, 1);
  };
  // Canvas rows run down, texture v up: the title band (top rows) is v from 1 - top/H to 1.
  const split = 1 - top / canvas.height;
  const floor = strip / canvas.height;
  quad(title, split, 1);
  quad(screen, floor, split);
  if (lit) {
    for (let i = 0; i < lit.positions.length; i += 3) {
      positions.push(lit.positions[i]!, lit.positions[i + 1]!, lit.positions[i + 2]!);
      uvs.push(0.5, floor / 2);
      colors.push(lit.tint.r, lit.tint.g, lit.tint.b);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  const mesh = new Mesh(geometry, new MeshBasicMaterial({ map: texture, vertexColors: true, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2 }));
  mesh.name = 'agir-arcade-faces';
  const g = canvas.getContext('2d');
  if (g) {
    const done = () => { texture.needsUpdate = true; painted(); };
    g.fillStyle = '#ffffff';
    g.fillRect(0, top + bottom, width, strip);
    g.save();
    paintTitle(g, width, top, done);
    g.restore();
    const lower = document.createElement('canvas');
    lower.width = width;
    lower.height = bottom;
    const h = lower.getContext('2d');
    if (h) paintScreen(h, width, bottom, () => { g.drawImage(lower, 0, top); done(); });
  }
  return mesh;
}

type Paint = (g: CanvasRenderingContext2D, w: number, h: number, done: () => void) => void;

/** The title of the game, as large as fits, in the ink that reads on its colour. */
function paintTitle(game: MiniGameId, look?: Look) {
  return (g: CanvasRenderingContext2D, w: number, h: number, done: () => void) => {
    const color = look?.accent ?? CABINET_COLORS[game];
    g.fillStyle = color;
    g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(255,255,255,0.18)';
    g.fillRect(0, 0, w, h * 0.12);
    const text = MINI_GAMES[game].label.toUpperCase();
    let size = Math.floor(h * 0.62);
    g.font = `900 ${size}px system-ui, sans-serif`;
    const fit = g.measureText(text).width;
    if (fit > w * 0.9) size = Math.floor(size * w * 0.9 / fit);
    g.font = `900 ${size}px system-ui, sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = inkOn(color);
    g.fillText(text, w / 2, h / 2 + size * 0.05);
    done();
  };
}

/** The attract picture: the game's icon large on a dark, scan-lined CRT, framed in its colour. */
function paintAttract(game: MiniGameId, look?: Look) {
  return (g: CanvasRenderingContext2D, w: number, h: number, done: () => void) => {
    const color = look?.accent ?? CABINET_COLORS[game];
    g.fillStyle = look?.background ?? '#061012';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = color;
    g.lineWidth = Math.max(2, w * 0.025);
    g.strokeRect(g.lineWidth, g.lineWidth, w - 2 * g.lineWidth, h - 2 * g.lineWidth);
    const scan = () => {
      g.fillStyle = 'rgba(0,0,0,0.28)';
      for (let y = 0; y < h; y += 4) g.fillRect(0, y, w, 1);
      done();
    };
    done();
    if (typeof Image === 'undefined') return scan();
    const side = Math.min(w, h) * 0.66;
    const image = new Image();
    image.onload = () => { g.drawImage(image, (w - side) / 2, (h - side) / 2, side, side); scan(); };
    image.onerror = scan;
    image.src = `data:image/svg+xml,${encodeURIComponent(miniGameIcon(game, Math.round(side), color).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" '))}`;
  };
}

/**
 * BORNES-2: the glass of a compact cabinet (G0, G2, G3), which has no marquee: the game's picture
 * with its title in a band below, painted once on a small canvas.
 */
export function glassTexture(game: MiniGameId, look: Look | undefined, width: number, height: number, painted: () => void) {
  const canvas = document.createElement('canvas');
  const w = canvas.width = Math.round(width * 512), h = canvas.height = Math.round(height * 512);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  const g = canvas.getContext('2d');
  if (g) {
    const band = Math.round(h * 0.24);
    const picture = document.createElement('canvas');
    picture.width = w;
    picture.height = h - band;
    const done = () => { texture.needsUpdate = true; painted(); };
    g.save();
    g.translate(0, h - band);
    paintTitle(game, look)(g, w, band, done);
    g.restore();
    const p = picture.getContext('2d');
    if (p) paintAttract(game, look)(p, w, h - band, () => { g.drawImage(picture, 0, 0); done(); });
  }
  return texture;
}

/** The screen's light on the floor: how far round the foot of the cabinet (m), and how strong at its heart. */
export const SPILL = { far: 1.05, strong: 0.16 } as const;

/**
 * JOUEUR-2: the floor round a cabinet takes a little of its screen's colour. A drawing that fades out,
 * in the cabinet's frame, not a light: nothing else is lit, no shader changes, one draw call.
 */
export function screenSpill(size: Vec3, game: MiniGameId, look?: Look) {
  const tint = new Color(look?.accent ?? CABINET_COLORS[game]);
  const positions: number[] = [], colors: number[] = [], index: number[] = [];
  const sides = 20, rings = [[0, 1], [0.35, 0.72], [0.65, 0.28], [1, 0]] as const;
  for (const [far, strong] of rings) for (let k = 0; k < sides; k++) {
    const angle = k / sides * 2 * Math.PI;
    positions.push(Math.cos(angle) * far * SPILL.far, 0.005 - size[1] / 2, size[2] / 2 + 0.1 + Math.sin(angle) * far * SPILL.far);
    for (const part of [tint.r, tint.g, tint.b]) colors.push(part * strong * SPILL.strong);
  }
  for (let ring = 0; ring < rings.length - 1; ring++) for (let k = 0; k < sides; k++) {
    const a = ring * sides + k, b = ring * sides + (k + 1) % sides;
    index.push(a, b, a + sides, b, b + sides, a + sides);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  geometry.setIndex(index);
  // The same settings as the light under the doors (door-light.ts): the same program.
  const mesh = new Mesh(geometry, new MeshBasicMaterial({ vertexColors: true, transparent: true, blending: AdditiveBlending, fog: false, depthWrite: false, side: DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
  mesh.name = 'agir-arcade-spill';
  // A click on the lit floor chooses the floor, not the cabinet.
  mesh.raycast = () => undefined;
  return mesh;
}

/**
 * Lot BA-1 (docs/94, greg 2026-12-14): the faces of an arcade cabinet that follow its game, the
 * title on the lit marquee and the game's picture on the screen, as ONE small unlit mesh (one draw
 * call) in the cabinet's frame (`size`: its box before the quarter turns). Painted once; a new game
 * rebuilds the entity, so new faces.
 */
export class ArcadeFaces {
  readonly mesh: Mesh<BufferGeometry, MeshBasicMaterial>;
  /** Its light on the floor; none in Éco. */
  readonly spill: ReturnType<typeof screenSpill> | undefined;
  /** The kit's light part, taken out of the cabinet while the faces carry its triangles. */
  private readonly light: Mesh | undefined;
  private readonly parent: Object3D | undefined;

  /**
   * `painted`: called when the picture changes after the first frame (the icon loads). `cabinet`:
   * the kit visual; its light part (the indicator) is joined to the faces: one draw call less.
   */
  constructor(size: Vec3, game: MiniGameId, painted: () => void = () => undefined, cabinet?: Object3D, color = '#ffffff', look?: Look, spill = false) {
    this.spill = spill ? screenSpill(size, game, look) : undefined;
    const marquee = arcadeMarqueeLayout(size);
    const screen = arcadeScreenLayout(size);
    const lift = screen.half[2] + 0.004;
    const center = [0, 1, 2].map(k => screen.center[k]! + screen.axes[2][k]! * lift) as unknown as Vec3;
    this.light = cabinet?.children.find(child => child.userData.agirIndicator && (child as Mesh).isMesh) as Mesh | undefined;
    const source = this.light?.geometry.index ? this.light.geometry.toNonIndexed() : this.light?.geometry;
    const positions = source?.getAttribute('position')?.array;
    this.mesh = faces(
      { width: marquee.width, height: marquee.height, center: marquee.center, right: [1, 0, 0], up: marquee.up },
      { width: screen.glass.width, height: screen.glass.height, center, right: screen.axes[0], up: screen.axes[1] },
      paintTitle(game, look), paintAttract(game, look), painted, positions ? { positions, tint: new Color(color) } : undefined);
    if (source && source !== this.light?.geometry) source.dispose();
    if (this.light && positions) {
      this.parent = this.light.parent ?? undefined;
      this.light.removeFromParent();
    }
    this.lit(false);
  }

  /** The indicator: the lights glow full when the cabinet is on, dimmed otherwise. */
  lit(on: boolean) {
    this.mesh.material.color.setScalar(on ? 1 : 0.72);
    this.spill?.material.color.setScalar(on ? 1 : 0.6);
  }

  dispose() {
    this.mesh.removeFromParent();
    this.spill?.removeFromParent();
    this.spill?.geometry.dispose();
    this.spill?.material.dispose();
    // The kit visual goes back to its pool whole.
    if (this.light && this.parent) this.parent.add(this.light);
    this.mesh.geometry.dispose();
    this.mesh.material.map?.dispose();
    this.mesh.material.dispose();
  }
}
