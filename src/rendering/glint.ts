import { Color, type Mesh, type Object3D } from 'three';
import { OUTLINE_COLOR, OUTLINE_HULL, type Outlines } from './outline';

/**
 * The glint of useful things (GRAPHISME-12, docs/257): when R-01 gets in reach of something it can
 * take or work, the ink line of that thing turns gold for a moment. The line is already drawn:
 * nothing more on the graphics card. Same thing as the « E » of the screen, told in the room.
 */
export const GLINT = 0.8;
/** The same thing does not glint again before this (s): passing back and forth is not a blinker. */
const AGAIN = 8;
const gold = new Color(0xffc53d);

/** How bright the line is `age` seconds after the start: up at once, then down slowly. */
export const glintAt = (age: number) => age < 0 || age >= GLINT ? 0 : Math.min(1, age / 0.1) * (1 - Math.max(0, age - 0.1) / (GLINT - 0.1)) ** 1.5;

export class Glint {
  private target?: string;
  private readonly last = new Map<string, number>();
  private lit?: { readonly hulls: Mesh[]; readonly lent?: Object3D; readonly since: number };

  constructor(private readonly outlines: Outlines) {}

  /** The line of something is gold: the view draws again until it is over. */
  get shining() { return this.lit !== undefined; }

  /** `target`: what E would act on now; `find`: how it is drawn. `on`: not in Éco, not « animations réduites ». */
  update(seconds: number, target: string | undefined, find: (id: string) => Object3D | undefined, on: boolean) {
    if (target !== this.target) {
      this.target = target;
      const before = target === undefined ? undefined : this.last.get(target);
      if (on && target !== undefined && !(before !== undefined && seconds - before < AGAIN)) this.start(seconds, target, find(target));
    }
    if (!this.lit) return;
    const shine = on ? glintAt(seconds - this.lit.since) : 0;
    if (shine <= 0 && seconds !== this.lit.since) { this.stop(); return; }
    this.outlines.flash.color.setHex(OUTLINE_COLOR).lerp(gold, shine);
  }

  private start(seconds: number, id: string, object: Object3D | undefined) {
    this.stop();
    if (!object) return;
    const worn = () => {
      const hulls: Mesh[] = [];
      object.traverse(node => { if (node.userData[OUTLINE_HULL] && (node as Mesh).material === this.outlines.material) hulls.push(node as Mesh); });
      return hulls;
    };
    let hulls = worn(), lent: Object3D | undefined;
    // A plain box wears no line: it is lent one for the time of the glint.
    if (!hulls.length) {
      this.outlines.add(object, id);
      hulls = worn();
      lent = object;
    }
    if (!hulls.length) return;
    this.last.set(id, seconds);
    this.lit = { hulls, lent, since: seconds };
    for (const hull of hulls) hull.material = this.outlines.flash;
  }

  private stop() {
    if (!this.lit) return;
    const { hulls, lent } = this.lit;
    for (const hull of hulls) hull.material = this.outlines.material;
    if (lent) {
      this.outlines.forget(lent);
      for (const hull of hulls) hull.removeFromParent();
    }
    this.lit = undefined;
  }
}
