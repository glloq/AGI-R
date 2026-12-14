import { CanvasTexture, Group, Matrix4, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace, Vector3 } from 'three';
import { CABINET_COLORS, inkOn, MINI_GAMES, MINI_GAME_IDS, type MiniGameId } from '../../content/mini-games';
import { miniGameIcon } from '../../content/mini-game-icons';
import { arcadeMarqueeLayout, arcadeScreenLayout } from '../../content/terminal-screen';

type Vec3 = readonly [number, number, number];

/** The game a cabinet shows: its terminal grid's game, `paddle` for an unknown one. */
export function cabinetGame(mechanism: unknown): MiniGameId {
  const game = (mechanism as { grid?: { game?: string } } | undefined)?.grid?.game;
  return (MINI_GAME_IDS as readonly string[]).includes(game ?? '') ? game as MiniGameId : 'paddle';
}

/** Canvas pixels per metre of the faces: enough to read the title from 2 m, a few kB of texture. */
const PIXELS_PER_METRE = 320;

function face(width: number, height: number, center: Vec3, right: Vec3, up: Vec3, normal: Vec3, paint: (g: CanvasRenderingContext2D, w: number, h: number, done: () => void) => void, painted: () => void) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(32, Math.round(width * PIXELS_PER_METRE));
  canvas.height = Math.max(16, Math.round(height * PIXELS_PER_METRE));
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  const mesh = new Mesh(new PlaneGeometry(width, height), new MeshBasicMaterial({ map: texture, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2 }));
  mesh.quaternion.setFromRotationMatrix(new Matrix4().makeBasis(new Vector3(...right), new Vector3(...up), new Vector3(...normal)));
  mesh.position.set(...center);
  const g = canvas.getContext('2d');
  if (g) paint(g, canvas.width, canvas.height, () => { texture.needsUpdate = true; painted(); });
  return mesh;
}

/** The title of the game, as large as fits, in the ink that reads on its colour. */
function paintTitle(game: MiniGameId) {
  return (g: CanvasRenderingContext2D, w: number, h: number, done: () => void) => {
    const color = CABINET_COLORS[game];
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
function paintAttract(game: MiniGameId) {
  return (g: CanvasRenderingContext2D, w: number, h: number, done: () => void) => {
    const color = CABINET_COLORS[game];
    g.fillStyle = '#061012';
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
    image.src = `data:image/svg+xml,${encodeURIComponent(miniGameIcon(game, Math.round(side)).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" '))}`;
  };
}

/**
 * Lot BA-1 (docs/94, greg 2026-12-14): the faces of an arcade cabinet that follow its game, the
 * title on the lit marquee and the game's picture on the screen, as two small unlit planes in
 * the cabinet's frame (`size`: its box before the quarter turns). Painted once; a new game
 * rebuilds the entity, so new faces.
 */
export class ArcadeFaces {
  readonly group = new Group();

  /** `painted`: called when a face's picture changes after the first frame (the icon loads). */
  constructor(size: Vec3, game: MiniGameId, painted: () => void = () => undefined) {
    this.group.name = 'agir-arcade-faces';
    const marquee = arcadeMarqueeLayout(size);
    this.group.add(face(marquee.width, marquee.height, marquee.center, [1, 0, 0], marquee.up, marquee.normal, paintTitle(game), painted));
    const screen = arcadeScreenLayout(size);
    const lift = screen.half[2] + 0.004;
    const center: Vec3 = [0, 1, 2].map(k => screen.center[k]! + screen.axes[2][k]! * lift) as unknown as Vec3;
    this.group.add(face(screen.glass.width, screen.glass.height, center, screen.axes[0], screen.axes[1], screen.axes[2], paintAttract(game), painted));
  }

  dispose() {
    this.group.removeFromParent();
    this.group.traverse(node => {
      if (!(node instanceof Mesh)) return;
      node.geometry.dispose();
      (node.material as MeshBasicMaterial).map?.dispose();
      (node.material as MeshBasicMaterial).dispose();
    });
  }
}
