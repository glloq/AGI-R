import { SLIME_RADIUS, type SlimeLod } from './model';
import { advanceSlimeTread, chooseSlimeLod, sampleSlimeJump, type SlimeJumpKind, type SlimeJumpSample } from './motion';
import type { SlimeRenderState } from './batch';

/** Adapter contract for the resolved world pose. Centre includes any authoritative
 * route height; the renderer never adds a second ballistic displacement. */
export interface SlimeWorldPose {
  x: number;
  y: number;
  z: number;
  yaw: number;
  /** Render pixel diameter after camera zoom/resolution. */
  diameter: number;
  /** Actual signed travel measured at simulation ticks (0 if stopped/blocked). */
  travel: number;
  discontinuity?: boolean;
  forceDetail?: boolean;
  visible?: boolean;
  lean?: number;
  jump?: SlimeJumpKind;
  /** Seconds since the authoritative animation cue, including charge. */
  jumpElapsed?: number;
  gazeX?: number;
  gazeY?: number;
  blink?: number;
}

/** One persistent mutable record per entity: no per-frame array or object allocation.
 * The caller may evaluate hidden poses at a lower rate, but world gameplay stays at 30Hz. */
export function createSlimePose(id: string): SlimeRenderState {
  return {id,lod:0,x:0,y:0,z:0,yaw:0,lean:0,sx:1,sy:1,phase:0,gazeX:0,gazeY:0,blink:1};
}

// Shared synchronous scratch; no nested calls or persistent references escape.
const sample: SlimeJumpSample = {height:0,sx:1,sy:1,total:0,airborne:false};

export function updateSlimePose(render: SlimeRenderState, source: SlimeWorldPose, radius = SLIME_RADIUS): void {
  const prior: SlimeLod = render.lod;
  render.lod=chooseSlimeLod(source.diameter,prior,source.forceDetail);
  render.phase=advanceSlimeTread(render.phase,source.travel,radius,source.discontinuity);
  render.visible=source.visible;
  render.x=source.x;
  render.z=source.z;
  render.yaw=source.yaw;
  render.lean=source.lean??0;
  let sx=1,sy=1;
  if (source.jump!==undefined && source.jumpElapsed!==undefined) {
    // Only the visual deformation is consumed; sample.height is intentionally ignored.
    sampleSlimeJump(source.jump,source.jumpElapsed,.30,sample);
    sx=sample.sx;sy=sample.sy;
  }
  render.sx=sx;render.sy=sy;
  const extent=Math.hypot(sx*Math.sin(render.lean),sy*Math.cos(render.lean));
  render.y=source.y+radius*1.038*(extent-1);
  // Eye detail can sleep at small sizes, unless the author needs it as a clue.
  const eyes=source.diameter>=36||source.forceDetail;
  render.gazeX=eyes?(source.gazeX??0):0;
  render.gazeY=eyes?(source.gazeY??0):0;
  render.blink=eyes?(source.blink??1):1;
}
