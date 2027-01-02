import * as T from 'three';
import { STANDARD_LIGHTING, type FloorPlan } from '../content/room';
import { roomCeilingY, roomFloorY, roomRects, roomTint } from '../content/room-rects';
import type { DoorLamp } from './door-light';
import { storeyFloor } from './room-mask';

/** A lamp as the mist reads it: its power and how lit it is now, spots included. */
type MistLamp = Omit<DoorLamp, 'candela'> & { readonly power: number; readonly level: number };

/**
 * The mist of a room (GRAPHISME-17, docs/257): its author's choice, none by default. It fills the
 * box of the room and stops at its walls: seen through a door from a clear room, it starts at the
 * door. Nothing is drawn for it: every material counts how much of its line of sight crosses the
 * misty rooms, in place of Three.js's fog. Lit by the room: grey in a lit one, nearly black once its lamps are
 * out. On demand (`visuals.ts`), none in Éco.
 */

/** Boxes counted at once: the one the eye is in, then the nearest it looks towards. Every pixel pays each of them. */
export const MIST_BOXES = 4;
/** Of a mist at 100 %: how much a metre hides, and the most it ever hides. */
const THICK = 0.17, MOST = 0.85;
/** Its own grey, in linear light. */
const GREY = [0.42, 0.47, 0.5] as const;

export interface MistBox {
  /** Room of the plan, index + 1. */
  readonly room: number;
  readonly low: readonly [number, number, number];
  readonly high: readonly [number, number, number];
  /** 0 to 1, as its author set it. */
  readonly mist: number;
  /** The ambience of the room. */
  readonly tint: readonly [number, number, number];
}

/** The boxes of the misty rooms of a plan (pure). */
export function mistBoxes(plan: Pick<FloorPlan, 'rooms' | 'height' | 'storeys'>): MistBox[] {
  return plan.rooms.flatMap((room, index) => {
    const { mist } = room;
    if (!mist) return [];
    const ground = storeyFloor(plan, room.storey ?? 0);
    return roomRects(room).map(({ x, z, width, depth }): MistBox => ({
      room: index + 1, mist, tint: roomTint(room) ?? [1, 1, 1],
      low: [x, ground + roomFloorY(room), z], high: [x + width, ground + roomCeilingY(plan, room), z + depth],
    }));
  });
}

/** Three vectors a box: low and its thickness, high (both from the eye), its light. Shared by every material (one active view at a time). */
const values = Array.from({ length: MIST_BOXES * 3 }, () => new T.Vector4());

/** Puts the mist in the place of Three.js's fog, before any material of a misty level is compiled. */
function install() {
  const chunk = T.ShaderChunk;
  if (chunk.fog_fragment === '') return;
  if (![chunk.fog_vertex, chunk.fog_fragment].every(text => text.includes('vFogDepth'))) throw new Error('Three.js : brouillard inattendu (brume des pièces).');
  chunk.fog_pars_vertex = '#ifdef USE_FOG\nvarying vec3 vAgiSight;\n#endif\n';
  // From the eye to the point, along the axes of the world.
  chunk.fog_vertex = '#ifdef USE_FOG\nvAgiSight = mvPosition.xyz * mat3( viewMatrix );\n#endif\n';
  chunk.fog_pars_fragment = `#ifdef USE_FOG\nvarying vec3 vAgiSight;\nuniform vec4 agiMist[ ${MIST_BOXES * 3} ];
// The share of the sight inside a box, times its thickness: its light, and how much (a).
vec4 agiThrough( vec4 low, vec3 high, vec3 light, vec3 slope ) {
	vec3 one = low.xyz * slope, two = high * slope, near = min( one, two ), far = max( one, two );
	return vec4( light, 1.0 ) * ( low.w * max( min( min( far.x, far.y ), min( far.z, 1.0 ) ) - max( max( near.x, near.y ), max( near.z, 0.0 ) ), 0.0 ) );
}
#endif
`;
  chunk.fog_fragment = '';
  // Before the tone mapping, as a light among the others.
  chunk.tonemapping_fragment = `#ifdef USE_FOG
{
	vec3 agiSlope = 1.0 / vAgiSight;
	vec4 agiVeil = ${Array.from({ length: MIST_BOXES }, (_, k) => `agiThrough( agiMist[ ${k * 3} ], agiMist[ ${k * 3 + 1} ].xyz, agiMist[ ${k * 3 + 2} ].rgb, agiSlope )`).join(' + ')};
	// How much is left of what stands behind: no exponential, every pixel counts it.
	float agiThick = agiVeil.a * length( vAgiSight );
	gl_FragColor.rgb = mix( gl_FragColor.rgb, agiVeil.rgb / max( agiVeil.a, 1e-5 ), ${MOST.toFixed(2)} * agiThick / ( 1.0 + agiThick ) );
}
#endif
${chunk.tonemapping_fragment}`;
  for (const { uniforms } of Object.values(T.ShaderLib)) if ('fogColor' in uniforms) uniforms.agiMist = { value: values };
}
install();

export class Mist {
  /** Given to the scene: Three.js then asks every material for its fog, which is this mist. */
  readonly fog = new T.Fog(0);
  private readonly lamps: readonly (readonly MistLamp[])[];

  constructor(private readonly boxes: readonly MistBox[], lamps: readonly MistLamp[], private readonly ambient: number) {
    this.lamps = boxes.map(box => lamps.filter(lamp => lamp.room === box.room));
  }

  /** The light in a box: the ambience of the room, and what its lamps add now, as lit as they are. */
  private light(index: number): [number, number, number] {
    const { tint } = this.boxes[index]!, own = this.lamps[index]!, all = own.reduce((sum, { power }) => sum + power, 0) || 1;
    return tint.map((part, axis) => Math.min(1, part * this.ambient + own.reduce((sum, { color, level, power }) => sum + (axis ? axis > 1 ? color.b : color.g : color.r) * Math.min(1, level) * power, 0) / all * 0.6)) as [number, number, number];
  }

  /** Before each picture, whichever camera takes it: the boxes as it sees them, and their light now. */
  update(camera: T.Camera) {
    const at = camera.matrixWorld.elements, eye = [at[12]!, at[13]!, at[14]!], back = [at[8]!, at[9]!, at[10]!];
    const near = this.boxes.map(({ low, high, mist }, index) => {
      const from = low.map((value, axis) => value - eye[axis]!), to = high.map((value, axis) => value - eye[axis]!);
      const away = Math.hypot(...from.map((value, axis) => Math.max(value, -to[axis]!, 0)));
      // Its corner the furthest ahead is behind the eye: nothing of it is seen.
      const behind = back.reduce((sum, way, axis) => sum + way * (way > 0 ? from : to)[axis]!, 0) > 0;
      return { index, from, to, mist, away: behind ? Infinity : away };
    }).sort((a, b) => (a.away < b.away ? -1 : a.away > b.away ? 1 : 0));
    for (let slot = 0; slot < MIST_BOXES; slot++) {
      const box = near[slot], [low, high, light] = [0, 1, 2].map(k => values[slot * 3 + k]!) as [T.Vector4, T.Vector4, T.Vector4];
      low.w = 0;
      if (!box) continue;
      low.fromArray([...box.from, box.mist * THICK]);
      high.fromArray([...box.to, 0]);
      light.fromArray([...this.light(box.index).map((part, axis) => part * GREY[axis]!), 0]);
    }
  }
}

/** The mist of a level, undefined when no room has any. `ambient`: the ambience of the level. */
export function mistOf(plan: FloorPlan | undefined, lamps: readonly MistLamp[], ambient: number) {
  const boxes = plan ? mistBoxes(plan) : [];
  return boxes.length ? new Mist(boxes, lamps, ambient / STANDARD_LIGHTING.ambient) : undefined;
}
