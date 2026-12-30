/**
 * Deterministic reference controller for the mono-track slime. No rendering, physics,
 * graph, timers, allocations in update(), or access to the world singleton.
 * Not registered in World yet. The future host owns collisions, terrain, and actual movement.
 *
 * All tick values use the existing fixed 30 Hz world clock, not the render frame.
 */
export const SLIME_FOLLOW_DEFAULTS = {
  detectionRange: 6,
  loseRange: 8,
  stopDistance: .8,
  resumeDistance: 1.1,
  speed: 1.15,
  turnRate: 120 * Math.PI / 180,
  memoryTicks: 60,
  decisionTicks: 6,
  nearIdleTicks: 15,
  farIdleTicks: 30,
  detourHoldTicks: 12,
} as const;

export interface SlimeFollowConfig {
  readonly detectionRange: number;
  readonly loseRange: number;
  readonly stopDistance: number;
  readonly resumeDistance: number;
  readonly speed: number;
  /** Radians per second. +Z at heading zero, +X at pi/2. */
  readonly turnRate: number;
  readonly memoryTicks: number;
  readonly decisionTicks: number;
  readonly nearIdleTicks: number;
  readonly farIdleTicks: number;
  readonly detourHoldTicks: number;
}

export type SlimeSteeringMode = 'sleep' | 'follow' | 'observe' | 'search';

export interface SlimeSteering {
  mode: SlimeSteeringMode;
  enabled: boolean;
  detected: boolean;
  blocked: boolean;
  dueTick: number;
  readonly phase: number;
  lastSeenTick: number;
  targetX: number;
  targetZ: number;
  /** Steering intent, never a resolved world position. */
  heading: number;
  speed: number;
  detourHeading: number;
  detourUntil: number;
  side: -1 | 1;
}

export interface SlimeDecisionInput {
  readonly tick: number;
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
  readonly playerX: number;
  readonly playerZ: number;
  readonly enabled: boolean;
  /** Explicit host gate: same walkable area/floor, not just camera visibility. */
  readonly sameArea: boolean;
  /** Spawn/reset, teleport, changed floor/area, or authoring discontinuity. */
  readonly discontinuity?: boolean;
}

export interface SlimeDecisionHost {
  /** Called at most once per due decision, only inside range and same area. */
  seesPlayer(): boolean;
  /** A noise of R-01 reaches it: it goes and looks there, without seeing it. */
  hearsPlayer?(): boolean;
  /** Short conservative probe. No move or side effects. Include body margin/ground.
   * Position and actual full collision resolution remain the host's responsibility.
   */
  canAdvance(heading: number, distance: number): boolean;
}

const TAU = 2*Math.PI;
const wrap = (angle: number): number => ((angle+Math.PI)%TAU+TAU)%TAU-Math.PI;
const distance2 = (dx: number,dz: number): number => dx*dx+dz*dz;
const positiveMod = (value: number, mod: number): number => ((value%mod)+mod)%mod;

/** Hash once when scanning room entities, not per tick. */
export function slimeSeed(id: string): number {
  let hash=2166136261;
  for (let i=0;i<id.length;i++) hash=Math.imul(hash^id.charCodeAt(i),16777619);
  return hash>>>0;
}

export function createSlimeSteering(seed: number, tick = 0, config: SlimeFollowConfig = SLIME_FOLLOW_DEFAULTS): SlimeSteering {
  return {
    mode:'sleep',enabled:true,detected:false,blocked:false,
    dueTick:tick+positiveMod(seed,config.decisionTicks),phase:positiveMod(seed,config.decisionTicks),lastSeenTick:-1,
    targetX:0,targetZ:0,heading:0,speed:0,detourHeading:0,detourUntil:-1,
    side:(seed&1)===0?1:-1,
  };
}

/** Explicit invalidation; never chase a stale position through teleport/reset/disable. */
export function resetSlimeSteering(s: SlimeSteering, tick: number, yaw: number): void {
  s.mode='sleep';s.enabled=false;s.detected=false;s.blocked=false;
  s.dueTick=tick;s.lastSeenTick=-1;s.targetX=0;s.targetZ=0;
  s.heading=yaw;s.speed=0;s.detourHeading=yaw;s.detourUntil=-1;
}

/** Cheap early-out. Hosts may use this to avoid even writing input/sight-probe data for sleepers.
 * A disable/reset transition is never gated by this predicate: handle explicitly.
 */
export function slimeDecisionDue(s: SlimeSteering, tick: number): boolean {
  return !s.enabled || tick>=s.dueTick;
}

/** Return true when a decision ran (or a live controller was disabled).
 * Input/host are caller-owned, reused records. No new objects or arrays are produced.
 */
export function updateSlimeSteering(
  s: SlimeSteering, input: SlimeDecisionInput, host: SlimeDecisionHost,
  config: SlimeFollowConfig = SLIME_FOLLOW_DEFAULTS,
): boolean {
  const {tick,x,z,yaw,playerX,playerZ}=input;
  if (!input.enabled || !input.sameArea || input.discontinuity) {
    if (!s.enabled) return false;
    resetSlimeSteering(s,tick,yaw);
    return true;
  }
  if (!s.enabled) {
    s.enabled=true;
    s.dueTick=tick+s.phase;
  }
  if (tick<s.dueTick) return false;

  const dx=playerX-x,dz=playerZ-z;
  const d2=distance2(dx,dz);
  // A remembered target retains the larger loss radius for the short search window.
  const remembered=s.lastSeenTick>=0 && tick-s.lastSeenTick<=config.memoryTicks;
  const range=remembered?config.loseRange:config.detectionRange;
  const seen=d2<=range*range && host.seesPlayer();
  s.detected=seen;
  s.blocked=false;

  if (seen) {
    s.lastSeenTick=tick;
    s.targetX=playerX;s.targetZ=playerZ;
    const stop=s.mode==='observe'?config.resumeDistance:config.stopDistance;
    s.mode=d2<=stop*stop?'observe':'follow';
  } else if (host.hearsPlayer?.()) {
    s.lastSeenTick=tick;
    s.targetX=playerX;s.targetZ=playerZ;
    s.mode='search';
  } else if (remembered && distance2(s.targetX-x,s.targetZ-z)>.10*.10) {
    s.mode='search';
  } else {
    s.mode='sleep';
    s.lastSeenTick=-1;
  }

  if (s.mode==='sleep') {
    s.speed=0;s.detourUntil=-1;
    s.dueTick=tick+(d2<=config.loseRange*config.loseRange?config.nearIdleTicks:config.farIdleTicks);
    return true;
  }
  s.dueTick=tick+config.decisionTicks;
  const goalX=s.targetX-x,goalZ=s.targetZ-z;
  const goal2=distance2(goalX,goalZ);
  const desired=goal2>1e-8?Math.atan2(goalX,goalZ):yaw;
  s.heading=desired;
  s.speed=0;
  if (s.mode==='observe') {
    s.detourUntil=-1;
    return true;
  }

  // Never probe farther than the next decision horizon, nor beyond the target.
  // The host sweeps all actual 30 Hz steps separately.
  const gap=s.mode==='follow'?config.stopDistance:0;
  const remaining=Math.max(0,Math.sqrt(goal2)-gap);
  const distance=Math.min(config.speed*config.decisionTicks/30,remaining);
  if (distance<1e-5) return true;
  s.speed=Math.min(config.speed,remaining*30/config.decisionTicks);

  // Try a recently chosen detour for 0.4 s, then direct, then fixed side alternatives.
  // Maximum six probes per due decision; one in unobstructed following.
  if (tick<s.detourUntil && Math.cos(wrap(s.detourHeading-desired))>=0
      && host.canAdvance(s.detourHeading,distance)) {
    s.heading=s.detourHeading;
    return true;
  }
  s.detourUntil=-1;
  if (host.canAdvance(desired,distance)) return true;

  // Prefer one stable side; no random search, no object/array creation.
  for (let index=0;index<4;index++) {
    const sign=(index&1)===0?s.side:-s.side;
    const angle=wrap(desired+sign*(index<2?Math.PI/4:Math.PI/2));
    if (!host.canAdvance(angle,distance)) continue;
    s.side=sign===1?1:-1;
    s.heading=s.detourHeading=angle;
    s.detourUntil=tick+config.detourHoldTicks;
    return true;
  }
  // No unsafe fallback, jump or spin. Retry less often until space changes.
  s.speed=0;s.blocked=true;
  s.dueTick=tick+config.nearIdleTicks;
  return true;
}

/** World tick helper: limit turn, then refuse forward motion until aligned.
 * Use its result to request a movement; the World alone accepts/rejects the step.
 */
export function turnSlimeToward(current: number, target: number, maxTurn: number): number {
  const difference=wrap(target-current);
  return wrap(current+Math.max(-maxTurn,Math.min(maxTurn,difference)));
}

export function slimeForwardAllowed(current: number, target: number): boolean {
  return Math.abs(wrap(target-current))<=Math.PI/4;
}
