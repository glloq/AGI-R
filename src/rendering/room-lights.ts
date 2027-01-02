import * as T from 'three';
import { hexColor } from '../content/animation/easing';
import type { Entity } from '../content/room';
import { CAPSULE_LAMP, capsuleToWorld } from '../content/capsule';
import { followPlan, isDuctStrip, LIGHT_BUDGET, planLights, type LightPlan, type LightProfile } from '../content/light-budget';
import { pointShadowSide } from '../core/graphics-profiles';
import { gridRoom, roomGrid, storeyAt, storeyFloor, type RoomGrid } from './room-mask';
import { FIXED_DECAY, patchFixedLights, writeFixedLights, type FixedLight } from './fixed-lights';
import { LAMP_UP, lampGain, lampRange, SPOT_PENUMBRA, visualAngle, visualRange } from '../content/light-shape';
import { turnedAbout } from '../runtime/facing';
import { lightDirection } from '../runtime/lighting';
import type { World } from '../runtime/world';
import type { GlowLamp } from './lamp-glows';
import type { LampShadowRule } from '../content/engine-settings';

type Profile = LightProfile;
export { LIGHT_BUDGET };

/** Who got a shadow slot in the current budget. */
export interface ShadowPlan {
  readonly sun: boolean;
  readonly robotLamp: boolean;
  /** Room lights casting a shadow (clue spots included). */
  readonly roomLights: number;
}

/**
 * `intensity` in room data is a human-scale power (1 soft, 5 strong). Three.js lights use
 * physical units (candela) with distance decay; these factors map one onto the other.
 */
const CANDELA_PER_POWER = { point: 9, spot: 16 } as const;
const DECAY = FIXED_DECAY;
/** The capsule's light (ADR 0148): warm, soft, short. */
const CAPSULE_LIGHT = { color: '#ffc98a', intensity: 1.6, range: 2.6 } as const;

/** Glow of a duct for one unit of its strips' intensity, as irradiance (0.8 for a strip of the plan). */
const STRIP_GLOW = 5;

/** A strip of a duct: no light of the scene, its share of the even glow of its duct (`isDuctStrip`). */
interface DuctStrip {
  readonly entity: Entity;
  readonly duct: string;
  /** Linear colour. */
  readonly color: T.Color;
  /** Changed in the editor: the world does not know it yet (`RoomLight.own`). */
  readonly own?: true;
  on?: boolean;
  factor?: number | undefined;
  forced?: boolean | undefined;
}

interface RoomLight {
  /** Replaced when the editor moves the lamp (`moveLight`). */
  entity: Entity;
  readonly light: T.PointLight | T.SpotLight;
  readonly intensity: number;
  readonly wantsShadow: boolean;
  /** A spot with a shadow carries a clue (shadow puzzles): always lit, always casting. */
  readonly clue: boolean;
  /** A point lamp: soft, lit at the vertices without a shadow (light-budget.ts). */
  readonly point: boolean;
  /** Lights the renderer counts together (kind and shadow): swaps happen inside a group. */
  readonly group: string;
  /** Room of the floor plan it hangs in (index + 1, 0 outside or without a plan). */
  room: number;
  /** Its description for the fixed path (the colour follows the Three.js light). */
  still: FixedLight;
  /** Lit by the fixed path: not a Three.js light of the scene. */
  fixed: boolean;
  /** The light of a workshop capsule: its power is the World's (`Capsules.lamp`), not a signal. */
  readonly capsule?: true;
  /**
   * Added or changed in the editor (lot LAMPES-1): the world does not know it yet, its state at
   * the start is the one of its mechanism (« Allumée au départ »).
   */
  readonly own?: true;
  on?: boolean;
  /** Written by an animation: intensity factor, colour, and (Studio preview only) the lit state. */
  factor?: number | undefined;
  tint?: string | undefined;
  forced?: boolean | undefined;
  /** On something R-01 moves (PORTER-2): its place is read again in play. */
  readonly rides: boolean;
  /** Where its light was last put in play, and its turn. */
  last?: readonly [number, number, number, number];
}

/** How far around a lamp R-01 can move the decor is ready for its light (m), beyond its reach. */
const RIDES_ABOUT = 4;

/**
 * Three.js lights for the room's `light` entities. Lights are created once; switching one on or
 * off only changes its intensity, so no shader is recompiled during play. The profile decides
 * which lights exist at all and which ones cast shadows (only spots may).
 */
export class RoomLights {
  private readonly lights: RoomLight[] = [];
  /** The strips of the ducts, by entity, and the glow they give each duct now (rebuilt when one changes). */
  private strips = new Map<string, DuctStrip>();
  private glows?: Map<string, readonly [number, number, number]> | undefined;
  /** Lights left out by the budget: their fixture still glows, the logic is unaffected. */
  culled = 0;
  /** Lamps lit by the fixed path (docs/engine/22). */
  fixedCount = 0;
  /** Materials given the fixed path so far (for the diagnostics). */
  patched = 0;
  private stills: readonly FixedLight[] = [];
  /** The light of these lamps past the open doors (door-spill.ts), lit by the fixed path too. */
  private doors: readonly FixedLight[] = [];
  private readonly grid?: RoomGrid;
  /** The budget as applied by `setBudget` (document order), and where `follow` last chose. */
  private base?: Pick<LightPlan, 'enabled' | 'casting' | 'fixed'>;
  private map = 512;
  /** The editor's view (no fixed path): every lamp shares the dynamic lights by place, the author's too. */
  private byPlace = false;
  private followed?: { room: number; x: number; z: number };

  constructor(private readonly scene: T.Scene, private readonly world: World) {
    const plan = world.room.floorPlan;
    if (plan?.rooms.length) this.grid = roomGrid(plan);
    for (const entity of world.room.entities) {
      const mechanism = entity.mechanism;
      if (mechanism?.type === 'capsule' && mechanism.light) {
        this.addCapsule(scene, entity);
        continue;
      }
      const strip = this.strip(entity);
      if (strip) this.strips.set(entity.id, strip);
      const item = this.create(entity);
      if (item) this.lights.push(item);
    }
  }

  private strip(entity: Entity): DuctStrip | undefined {
    if (entity.mechanism?.type !== 'light' || !isDuctStrip(entity.id)) return undefined;
    return { entity, duct: entity.id.replace(/^plan-duct-(.+)-light-\d+$/, '$1'), color: new T.Color(entity.color) };
  }

  /**
   * The light inside a duct with strips of its own (r, g, b, as irradiance): the mean of its strips,
   * switched, dimmed and tinted like any lamp. Nothing for a duct without strips.
   */
  ductGlow(duct: string) {
    if (!this.glows) {
      const sums = new Map<string, [number, number, number, number]>();
      for (const { duct: of, entity, color, on, factor } of this.strips.values()) {
        const sum = sums.get(of) ?? [0, 0, 0, 0];
        const level = on ? (entity.mechanism as { intensity: number }).intensity * STRIP_GLOW * (factor ?? 1) : 0;
        sums.set(of, [sum[0] + color.r * level, sum[1] + color.g * level, sum[2] + color.b * level, sum[3] + 1]);
      }
      this.glows = new Map([...sums].map(([of, [r, g, b, count]]) => [of, [r / count, g / count, b / count]]));
    }
    return this.glows.get(duct);
  }

  /** Height of a lamp above the floor of its storey (m). */
  private heightOf(entity: Entity) {
    const y = entity.position[1];
    const plan = this.world.room.floorPlan;
    return this.grid && plan ? y - storeyFloor(plan, storeyAt(this.grid.fold, y)) : y;
  }

  /** The Three.js light of a lamp entity, added to the scene unseen (the budget shows it). */
  private create(entity: Entity): RoomLight | undefined {
    const mechanism = entity.mechanism;
    if (mechanism?.type !== 'light' || isDuctStrip(entity.id)) return undefined;
    const scene = this.scene;
    const color = new T.Color(entity.color);
    let light: T.PointLight | T.SpotLight;
    const up = mechanism.style === 'ceiling' || mechanism.style === 'strip' || entity.structure === 'light' ? LAMP_UP : 1;
    let spot: FixedLight['spot'];
    // The plan's own lamps reach the floor, as bright, whatever the height of their room (LUMIERE-3).
    const range = entity.structure === 'light' ? Math.max(mechanism.range, this.heightOf(entity)) : mechanism.range;
    const reach = mechanism.kind === 'spot' ? visualRange(range) : lampRange(range);
    if (mechanism.kind === 'spot') {
      // Wider than the logical cone and range: their limits fall in the middle of the fade.
      const angle = visualAngle(mechanism.angle, SPOT_PENUMBRA);
      const lamp = new T.SpotLight(color, 0, reach, angle, SPOT_PENUMBRA, DECAY);
      const [dx, dy, dz] = lightDirection(mechanism);
      lamp.target.position.set(entity.position[0] + dx, entity.position[1] + dy, entity.position[2] + dz);
      lamp.shadow.bias = -0.0005;
      lamp.shadow.normalBias = 0.02;
      lamp.shadow.camera.near = 0.05;
      scene.add(lamp.target);
      light = lamp;
      // The cone as the renderer gives it to its shaders (WebGLLights: coneCos, penumbraCos).
      spot = { axis: new T.Vector3(dx, dy, dz).normalize(), coneCos: Math.cos(angle), penumbraCos: Math.cos(angle * (1 - SPOT_PENUMBRA)) };
    } else {
      const point = new T.PointLight(color, 0, reach, up);
      // A point light's shadow is a cube (six views): rendered only when something moved.
      point.shadow.bias = -0.002;
      point.shadow.normalBias = 0.03;
      point.shadow.camera.near = 0.05;
      point.shadow.camera.far = reach;
      light = point;
    }
    // Ceiling panels and bulbs emit just below their housing.
    const drop = mechanism.style === 'ceiling' || mechanism.style === 'bulb' ? entity.size[1] / 2 + 0.02 : 0;
    light.position.set(entity.position[0], entity.position[1] - drop, entity.position[2]);
    light.visible = false;
    scene.add(light);
    const room = this.grid ? gridRoom(this.grid, entity.position[0], entity.position[2], entity.position[1]) : 0;
    return {
      entity, light, room, rides: this.world.riderOn(entity.id) !== undefined, fixed: false, still: { position: light.position, color: new T.Color(), range: reach, spot, up, room },
      intensity: mechanism.intensity * CANDELA_PER_POWER[mechanism.kind] * (mechanism.kind === 'point' ? lampGain(range) * range / mechanism.range : 1), point: mechanism.kind === 'point',
      wantsShadow: mechanism.shadows, clue: mechanism.kind === 'spot' && mechanism.shadows,
      group: `${mechanism.kind}|${mechanism.shadows}`,
    };
  }

  /**
   * Editor (lot BUGS-1): a lamp moved, turned or resized, nothing else changed (same id, kind,
   * power, colour, shadow): its light goes to the new place without a new view. Same count of
   * lights per group: no shader recompiles. False when the lamp is not one of these lights.
   */
  moveLight(entity: Entity): boolean {
    // A strip lights its duct evenly, wherever it hangs in it.
    if (this.strips.has(entity.id)) return true;
    const item = this.lights.find(candidate => candidate.entity.id === entity.id);
    if (!item) return false;
    const mechanism = entity.mechanism;
    if (item.capsule) {
      if (mechanism?.type !== 'capsule') return false;
      item.light.position.set(...capsuleToWorld(entity, CAPSULE_LAMP));
    } else {
      if (mechanism?.type !== 'light') return false;
      this.put(item, entity, entity.position, 0);
    }
    item.entity = entity;
    this.enter(item);
    this.followed = undefined;
    this.writeFixed();
    return true;
  }

  /** The light of a lamp at `position`, turned by `turn` about the vertical from its own direction. */
  private put(item: RoomLight, entity: Entity, [x, y, z]: readonly [number, number, number], turn: number) {
    const mechanism = entity.mechanism;
    if (mechanism?.type !== 'light') return;
    const drop = mechanism.style === 'ceiling' || mechanism.style === 'bulb' ? entity.size[1] / 2 + 0.02 : 0;
    item.light.position.set(x, y - drop, z);
    if (item.light instanceof T.SpotLight) {
      const [dx, dy, dz] = turnedAbout(lightDirection(mechanism), turn);
      item.light.target.position.set(x + dx, y + dy, z + dz);
      item.still.spot?.axis.set(dx, dy, dz).normalize();
    }
  }

  /** The room of the floor plan a lamp is in now. */
  private enter(item: RoomLight) {
    const { x, y, z } = item.light.position;
    item.room = this.grid ? gridRoom(this.grid, x, z, y) : 0;
    item.still = { ...item.still, room: item.room };
  }

  /**
   * In play (PORTER-2): the lamps on what R-01 moves light from where they are now. Only numbers
   * change, no shader is recompiled. Returns whether one moved, and whether one that casts did.
   */
  carry(world: World): 'none' | 'moved' | 'casting' {
    let result: 'none' | 'moved' | 'casting' = 'none';
    for (const item of this.lights) {
      if (!item.rides) continue;
      const at = world.position(item.entity), turn = world.riderAngle(item.entity.id);
      const last = item.last ??= [...item.entity.position, 0];
      if (last[0] === at[0] && last[1] === at[1] && last[2] === at[2] && last[3] === turn) continue;
      item.last = [...at, turn];
      this.put(item, item.entity, at, turn);
      this.enter(item);
      if (item.fixed) this.writeFixed();
      if (result !== 'casting') result = item.light.castShadow && item.light.intensity > 0 ? 'casting' : 'moved';
    }
    return result;
  }

  /**
   * Editor (lot LAMPES-1, greg 2026-12-18): the lamps of the document after an edit (a lamp added,
   * removed, or set otherwise: colour, power, reach, kind, shadow, state at the start). The lights
   * that did not change are kept; the others are made again, in document order, without a new
   * view. The caller applies the budget again. False when a capsule's light is not one of these
   * lights (the caller then builds a new view).
   */
  sync(entities: readonly Entity[]): boolean {
    const known = new Map(this.lights.map(item => [item.entity.id, item]));
    const lit = entities.filter(entity => entity.mechanism?.type === 'light' || (entity.mechanism?.type === 'capsule' && entity.mechanism.light));
    if (lit.some(entity => entity.mechanism?.type === 'capsule' && !known.get(entity.id)?.capsule)) return false;
    const next: RoomLight[] = [];
    const strips = new Map<string, DuctStrip>();
    this.glows = undefined;
    for (const entity of lit) {
      const strip = this.strip(entity);
      if (strip) {
        const before = this.strips.get(entity.id);
        strips.set(entity.id, before && JSON.stringify(before.entity) === JSON.stringify(entity) ? before : { ...strip, own: true });
        continue;
      }
      const item = known.get(entity.id);
      if (item?.capsule) {
        next.push(item);
        known.delete(entity.id);
        continue;
      }
      if (item && JSON.stringify(item.entity) === JSON.stringify(entity)) {
        next.push(item);
        known.delete(entity.id);
        continue;
      }
      const made = this.create(entity);
      if (!made) continue;
      next.push({ ...made, own: true });
    }
    for (const gone of new Set([...known.values()].filter(item => !next.includes(item)))) this.drop(gone);
    // Lights replaced: the old one leaves the scene too.
    for (const item of this.lights) if (!next.includes(item) && item.light.parent) this.drop(item);
    this.strips = strips;
    this.lights.splice(0, this.lights.length, ...next);
    this.followed = undefined;
    return true;
  }

  /** Takes a light out of the scene, its shadow map freed. */
  private drop(item: RoomLight) {
    item.light.shadow?.dispose();
    item.light.removeFromParent();
    if (item.light instanceof T.SpotLight) item.light.target.removeFromParent();
  }

  /**
   * The soft light of a workshop capsule (ADR 0148): a warm point light at its mouth, short, never
   * casting, as strong as the World says (`Capsules.lamp`). It shares the room lights' budget and fixed path; the light puzzles never see it (the World does not read it).
   */
  private addCapsule(scene: T.Scene, entity: Entity) {
    const reach = lampRange(CAPSULE_LIGHT.range);
    const light = new T.PointLight(new T.Color(CAPSULE_LIGHT.color), 0, reach, 1);
    light.position.set(...capsuleToWorld(entity, CAPSULE_LAMP));
    light.visible = false;
    scene.add(light);
    const room = this.grid ? gridRoom(this.grid, light.position.x, light.position.z, light.position.y) : 0;
    this.lights.push({
      entity, light, room, rides: false, fixed: false, capsule: true, still: { position: light.position, color: new T.Color(), range: reach, room },
      intensity: CAPSULE_LIGHT.intensity * CANDELA_PER_POWER.point * lampGain(CAPSULE_LIGHT.range), wantsShadow: false, clue: false, point: true, group: 'point|false',
    });
  }

  /**
   * Applies a profile budget. Clue spots are always lit and always cast their shadow, whatever
   * the profile. Other lights share the dynamic lights left after the robot head lamp; culled
   * ones keep their glowing fixture. Shadow slots left after the clue spots go to the room lights
   * that ask for one, then the sun (when the room has it), then the robot lamp. Changing the
   * budget recompiles shaders once, on an explicit user action.
   */
  setBudget(profile: Profile, sunOn: boolean, lamp: LampShadowRule = 'budget', fixedPath = true): ShadowPlan {
    const budget = LIGHT_BUDGET[profile];
    const plan = planLights(this.lights, profile, sunOn, lamp, fixedPath);
    this.culled = plan.culled;
    this.map = budget.map;
    this.base = plan;
    this.byPlace = !fixedPath;
    this.followed = undefined;
    this.lights.forEach((item, index) => {
      item.light.visible = plan.enabled[index]!;
      item.fixed = plan.fixed[index]!;
      this.cast(item, plan.casting[index]!);
      item.on = undefined;
    });
    this.writeFixed();
    return { sun: plan.sun, robotLamp: plan.robotLamp, roomLights: plan.casting.filter(Boolean).length };
  }

  /** Gives a light its shadow (map sized by the profile) or takes it back (map freed). */
  private cast(item: RoomLight, cast: boolean) {
    item.light.castShadow = cast;
    // A point light renders six faces: half the texels per face keeps its cost near a spot's.
    const size = item.light instanceof T.PointLight ? pointShadowSide(this.map) : this.map;
    if (cast) item.light.shadow.mapSize.set(size, size);
    item.light.shadow.map?.dispose();
    item.light.shadow.map = null;
  }

  /**
   * The dynamic lights follow `position` (the robot, or the editor's camera): after the author's own
   * lights, the plan's lit lamps of its room, then the nearest, take the lit and shadow slots of
   * their group (followPlan). The lamps left are all lit at the vertices in play; in the editor's
   * view, which has only the dynamic ones, the author's lamps go by place like the plan's, else
   * those of the last rooms would never light there (docs/209). Checked when it
   * changes room or moves half a metre; returns true when lights were swapped (no shader
   * recompiles: the counts per group stay the same).
   */
  follow(position: readonly number[]) {
    if (!this.base || this.lights.length < 2) return false;
    const [x, y, z] = position as [number, number, number];
    const room = this.grid ? gridRoom(this.grid, x, z, y) : 0;
    if (this.followed && this.followed.room === room && Math.hypot(x - this.followed.x, z - this.followed.z) < 0.5) return false;
    this.followed = { room, x, z };
    // In play, the author's lights keep their slots in document order (a puzzle may rely on them); the
    // lights generated by the plan share the rest: lit ones first, those of its room, the nearest.
    const priority = this.lights.map((item, index) => !this.byPlace && item.entity.structure !== 'light' ? index - 1e9
      : (item.on === false ? 1e5 : 0) + (room && item.room === room ? 0 : 1000) + Math.hypot(item.entity.position[0] - x, item.entity.position[2] - z));
    const next = followPlan(this.lights, this.base, priority);
    let changed = false;
    this.lights.forEach((item, index) => {
      if (item.light.visible !== next.enabled[index]) {
        item.light.visible = next.enabled[index]!;
        changed = true;
      }
      if (item.light.castShadow !== next.casting[index]) {
        this.cast(item, next.casting[index]!);
        changed = true;
      }
      if (item.fixed !== next.fixed[index]) {
        item.fixed = next.fixed[index]!;
        changed = true;
      }
    });
    if (changed) this.writeFixed();
    return changed;
  }

  /** Follows the world signals; returns true when a light changed (shadow maps need a refresh). */
  update(world: World, allOn = false) {
    let changed = false;
    for (const strip of this.strips.values()) {
      const on = strip.forced ?? (allOn || (strip.own ? (strip.entity.mechanism as { on?: boolean }).on !== false : world.active(strip.entity.id)));
      if (on === strip.on) continue;
      strip.on = on;
      this.glows = undefined;
    }
    for (const item of this.lights) {
      // `allOn`: the editor previews every light lit, whatever its wiring says.
      if (item.capsule && item.forced === undefined && !allOn) {
        // A start capsule open at the front lights up once open; the others brighten as they open.
        const factor = Math.round(world.capsules.lamp(item.entity.id) * 20) / 20;
        if (item.on && item.factor === factor) continue;
        item.on = true;
        item.factor = factor;
        item.light.intensity = item.intensity * factor;
        changed = true;
        continue;
      }
      const on = item.forced ?? (allOn || (item.own ? (item.entity.mechanism as { on?: boolean }).on !== false : world.active(item.entity.id)));
      if (on === item.on) continue;
      item.on = on;
      item.light.intensity = on ? item.intensity * (item.factor ?? 1) : 0;
      changed = true;
    }
    // A lamp switched on or off: the slots are shared again at the next `follow`.
    if (changed) {
      this.followed = undefined;
      this.writeFixed();
    }
    return changed;
  }

  /**
   * An animation dims, tints or (Studio preview) switches a light. Only numbers change: the light
   * stays in its group, no shader is recompiled and no shadow map is drawn again. Undefined values
   * give the light back its own look.
   */
  animate(id: string, factor: number | undefined, tint: string | undefined, forced: boolean | undefined) {
    const strip = this.strips.get(id);
    if (strip) {
      strip.factor = factor;
      strip.forced = forced;
      if (forced !== undefined) strip.on = forced;
      if (tint === undefined) strip.color.set(strip.entity.color);
      else strip.color.setHex(hexColor(tint));
      this.glows = undefined;
      return;
    }
    let item: (typeof this.lights)[number] | undefined;
    for (const light of this.lights) if (light.entity.id === id) { item = light; break; }
    if (!item) return;
    item.factor = factor;
    item.forced = forced;
    if (tint !== item.tint) {
      item.tint = tint;
      // Called at each picture of a colour fade: the colour is read without a regular expression.
      if (tint === undefined) item.light.color.set(item.entity.color);
      else item.light.color.setHex(hexColor(tint));
    }
    if (forced !== undefined) item.on = forced;
    if (item.on !== undefined) item.light.intensity = item.on ? item.intensity * (factor ?? 1) : 0;
    if (item.fixed) this.writeFixed();
  }

  /**
   * Direction (unit vector) from `position` towards the closest lit room light within its range:
   * the robot's soft shadow stretches away from it in rooms without sun. Undefined in the dark.
   * `anyLit`: every lit lamp counts, drawn this frame or not (the still shadows of RENDU-2).
   */
  towardsNearestLit(position: readonly number[], anyLit = false) {
    let best: { light: T.Light; distance: number } | undefined;
    for (const { light, fixed } of this.lights) {
      if (!(anyLit || light.visible || fixed) || light.intensity <= 0) continue;
      const distance = Math.hypot(light.position.x - position[0]!, light.position.y - position[1]!, light.position.z - position[2]!);
      const range = (light as T.PointLight).distance || Infinity;
      if (distance <= range && (!best || distance < best.distance)) best = { light, distance };
    }
    if (!best) return undefined;
    const { x, y, z } = best.light.position;
    return new T.Vector3(x - position[0]!, y - position[1]!, z - position[2]!).normalize();
  }

  /** The lamps lit now, as one key (the still shadows are stretched again when it changes). */
  litKey() {
    return this.lights.filter(item => item.light.intensity > 0).map(item => item.entity.id).join(',');
  }

  /** Gives the small lamps of the openings (`DoorSpill`), or takes their new light. */
  through(doors: readonly FixedLight[]) {
    this.doors = doors;
    this.writeFixed();
  }

  /** Gives the lamps of the fixed path, in their current state, to the shaders. */
  private writeFixed() {
    const fixed = this.lights.filter(item => item.fixed);
    this.fixedCount = fixed.length;
    for (const item of fixed) item.still.color.copy(item.light.color).multiplyScalar(item.light.intensity);
    this.stills = [...fixed.map(item => item.still), ...this.doors];
    writeFixedLights(this.stills);
  }

  /**
   * Before each render of the scene: lit materials not seen yet learn the fixed path (only in a
   * room that uses it), and the shared arrays are those of this view.
   */
  prepare(scene?: T.Scene) {
    scene?.traverse(object => {
      const material = (object as T.Mesh).material;
      if (material) for (const item of Array.isArray(material) ? material : [material]) this.patchMaterial(item);
    });
    writeFixedLights(this.stills);
  }

  /** The same for one material of the scene, during the walk of the room mask (`RoomLightMask.prepare`). */
  readonly patchMaterial = (material: T.Material) => {
    if ((this.fixedCount || this.doors.length) && patchFixedLights(material)) this.patched++;
  };

  /**
   * The lamps the decor is cut for, when the profile lights some by the fixed path: every lamp
   * that may take a place there as the robot moves (all but the clue spots).
   */
  get fixable(): readonly FixedLight[] {
    return [...this.fixedCount ? this.lights.filter(item => !item.clue).map(item => (item.rides ? { ...item.still, range: item.still.range + RIDES_ABOUT } : item.still)) : [], ...this.doors];
  }

  get count() {
    return this.lights.length;
  }

  /** The room of the floor plan at a place: index + 1, 0 outside or without a plan. */
  roomAt(x: number, y: number, z: number) {
    return this.grid ? gridRoom(this.grid, x, z, y) : 0;
  }

  /**
   * The lamps as their glows read them (GR-13): live position and colour, power, and how lit each
   * is now (switched, dimmed by an animation, a capsule opening). Lit by the fixed path or culled
   * by the budget, a lamp still glows: its glow follows the lamp, not its slot.
   */
  glowLamps(): (GlowLamp & { readonly range: number; readonly room: number; readonly candela: number })[] {
    return this.lights.map(item => ({
      id: item.entity.id,
      position: item.light.position,
      color: item.light.color,
      power: item.capsule ? CAPSULE_LIGHT.intensity : (item.entity.mechanism as { intensity?: number } | undefined)?.intensity ?? 1,
      ...(item.rides ? { moving: true } : {}),
      range: item.light.distance || 12,
      room: item.room,
      get candela() { return item.point ? item.light.intensity : 0; },
      get level() { return item.intensity > 0 ? item.light.intensity / item.intensity : 0; },
    }));
  }

  dispose() {
    for (const { light } of this.lights) {
      light.shadow?.dispose();
      light.removeFromParent();
      if (light instanceof T.SpotLight) light.target.removeFromParent();
    }
  }
}
