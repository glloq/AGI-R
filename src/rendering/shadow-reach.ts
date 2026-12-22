import { Box3, Sphere, Vector3, type LightShadow, type Object3D, type PointLight, type SpotLight } from 'three';

/** Parts that swing out (an arm, a leg) stay within this many times the size of the object at first. */
const SWING = 2;

type Caster = Object3D & { shadow: LightShadow };

/**
 * Which lights must draw their shadow map again when something moved (lot LAMPE-1, docs/155). An
 * arm that turns in the hall used to redraw every map of the level at each frame, the one of
 * R-01's lamp in the dark room included, although nothing in it had changed. An object only
 * matters to the maps it was in or is in now: tested with a sphere, wide enough for its own parts.
 */
export class ShadowReach {
  private readonly known = new WeakMap<Object3D, { radius: number; readonly last: Vector3 }>();
  private readonly box = new Box3();
  private readonly at = new Vector3();
  private readonly place = new Vector3();
  private readonly sphere = new Sphere();

  /** `size`: the box of its entity. Calls `redraw` for each light of `lights` whose map holds, or held, the object that moved. */
  moved(object: Object3D, size: readonly number[], lights: readonly Caster[], redraw: (light: Caster) => void) {
    object.getWorldPosition(this.at);
    const scale = Math.max(Math.abs(object.scale.x), Math.abs(object.scale.y), Math.abs(object.scale.z)) || 1;
    let known = this.known.get(object);
    // Seen for the first time: where it was drawn before is not known, every map may hold it.
    const first = !known;
    if (!known) {
      this.box.setFromObject(object);
      // Its document size too: a model may still be on its way.
      const far = this.box.isEmpty() ? 0 : Math.hypot(...(['x', 'y', 'z'] as const).map(axis => Math.max(Math.abs(this.box.min[axis] - this.at[axis]), Math.abs(this.box.max[axis] - this.at[axis]))));
      known = { radius: Math.max(far, Math.hypot(...size) / 2) * SWING / scale, last: this.at.clone() };
      this.known.set(object, known);
    }
    const radius = known.radius * scale;
    for (const light of lights) if (light.castShadow && light.visible && (first || this.touches(light, this.at, radius) || this.touches(light, known.last, radius))) redraw(light);
    known.last.copy(this.at);
  }

  private touches(light: Caster, centre: Vector3, radius: number) {
    const { distance = 0 } = light as unknown as Partial<PointLight>;
    // The sun, or a light without a limit.
    if (!distance) return true;
    if (light.getWorldPosition(this.place).distanceTo(centre) > distance + radius) return false;
    // A spot: its cone as its map was last drawn (a lamp that moved draws its map again anyway).
    if (!(light as unknown as SpotLight).isSpotLight || !light.shadow.map) return true;
    return light.shadow.getFrustum().intersectsSphere(this.sphere.set(centre, radius));
  }
}
