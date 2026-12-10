import * as T from 'three';

/**
 * Moving surface of a functional conveyor: one quad on top of the belt whose small chevron
 * texture scrolls by the distance the simulation says the belt has run. No geometry moves, no
 * shadow map is drawn again; one draw call per belt. The chevrons point where the belt carries.
 */
const PERIOD = 0.25;
const WIDTH = 32;
const HEIGHT = 16;

/** Chevron pattern (dark rubber, lighter marks), built once and shared by every belt of the page. */
let pattern: T.DataTexture | undefined;
function chevrons() {
  if (pattern) return pattern;
  const data = new Uint8Array(WIDTH * HEIGHT * 4);
  for (let y = 0; y < HEIGHT; y++) {
    for (let x = 0; x < WIDTH; x++) {
      // A « > » whose tip points to +u: the mark sits where u + |v − centre| falls in its band.
      const band = (x + Math.abs(y - (HEIGHT - 1) / 2) * 1.2) % WIDTH;
      const mark = band >= WIDTH - 7;
      const shade = mark ? 122 : 30 + ((x * 7 + y * 13) % 5);
      const at = (y * WIDTH + x) * 4;
      data[at] = shade;
      data[at + 1] = mark ? shade - 6 : shade + 2;
      data[at + 2] = mark ? shade - 34 : shade + 5;
      data[at + 3] = 255;
    }
  }
  pattern = new T.DataTexture(data, WIDTH, HEIGHT, T.RGBAFormat);
  pattern.colorSpace = T.SRGBColorSpace;
  pattern.wrapS = pattern.wrapT = T.RepeatWrapping;
  pattern.magFilter = T.LinearFilter;
  pattern.minFilter = T.LinearMipmapLinearFilter;
  pattern.generateMipmaps = true;
  pattern.needsUpdate = true;
  return pattern;
}

let quad: T.PlaneGeometry | undefined;
function surface() {
  if (!quad) {
    quad = new T.PlaneGeometry(1, 1);
    // Flat, facing up: u runs along local +x.
    quad.rotateX(-Math.PI / 2);
  }
  return quad;
}

export class BeltVisual {
  readonly mesh: T.Mesh;
  private readonly map: T.Texture;
  private readonly material: T.MeshStandardMaterial;
  private shown = Number.NaN;

  /** Height of the quad over the middle of the entity: its top, or over the nosing line of a slope. */
  private readonly lift: number;

  /** `slope`: a belt up a flight of stairs or a ramp (ES-5), laid along its rise. */
  constructor(axis: 'x' | 'z', private readonly size: readonly [number, number, number], slope?: '+x' | '-x' | '+z' | '-z') {
    this.map = chevrons().clone();
    this.map.needsUpdate = true;
    const run = axis === 'x' ? size[0] : size[2];
    const tilted = slope !== undefined && slope[1] === axis;
    const along = tilted ? Math.hypot(run, size[1]) : run;
    const across = axis === 'x' ? size[2] : size[0];
    this.map.repeat.set(along / PERIOD, Math.max(1, Math.round(across / 0.3)));
    this.material = new T.MeshStandardMaterial({ map: this.map, roughness: 0.92, metalness: 0 });
    this.mesh = new T.Mesh(surface(), this.material);
    this.mesh.scale.set(along, 1, across * 0.8);
    // Local +x on world +z for a belt that runs along z.
    if (axis === 'z') this.mesh.rotation.y = -Math.PI / 2;
    // Raised towards the way it rises (turned about the belt's width before its own turn).
    if (tilted) this.mesh.rotation.z = Math.atan2(size[1], run) * (slope[0] === '+' ? 1 : -1);
    this.lift = tilted ? 0.035 : size[1] / 2 + 0.004;
    this.mesh.receiveShadow = true;
    this.mesh.name = 'belt';
  }

  /** Follows its conveyor; returns true when the picture changed (the belt ran). */
  update(position: { readonly x: number; readonly y: number; readonly z: number }, travel: number, visible: boolean) {
    this.mesh.visible = visible;
    this.mesh.position.set(position.x, position.y + this.lift, position.z);
    if (travel === this.shown) return false;
    this.shown = travel;
    // The pattern moves with the belt: a mark at texture u sits at x = (u − offset) × PERIOD.
    this.map.offset.x = -((travel / PERIOD) % 1);
    return true;
  }

  dispose() {
    this.mesh.removeFromParent();
    this.map.dispose();
    this.material.dispose();
  }
}
