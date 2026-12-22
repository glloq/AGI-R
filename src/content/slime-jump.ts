import type { AnimationClip } from './animation/schema';

export type SlimeJumpKind = 'small' | 'big';
export const SLIME_JUMPS = {
  small: {height: .175, charge: .10, land: .14, elasticity: .62, stretch: .52},
  big: {height: .85, charge: .24, land: .27, elasticity: 1, stretch: .82},
} as const;
const clamp = (x: number, min: number, max: number) => Math.min(max,Math.max(min,x));

/** Pure authoring/visual profile, never a second physics simulation.
 * World/route remains authoritative for height and collision in the game. */
export interface SlimeJumpSample { height: number; sx: number; sy: number; total: number; airborne: boolean }

export function sampleSlimeJump(kind: SlimeJumpKind, elapsed: number, elasticity = .30, out: SlimeJumpSample = {height:0,sx:1,sy:1,total:0,airborne:false}): SlimeJumpSample {
  const p = SLIME_JUMPS[kind], gravity = 9.81;
  const v = Math.sqrt(2*gravity*p.height), air = 2*v/gravity;
  const total = p.charge+air+p.land;
  const t = clamp(elapsed,0,total);
  const e = clamp(elasticity,0,.45);
  let height = 0, squash = 0;
  if (t<p.charge) {
    squash = -e*p.elasticity*Math.sin(t/p.charge*Math.PI/2);
  } else if (t<p.charge+air) {
    const a = t-p.charge;
    height = Math.max(0,v*a-.5*gravity*a*a);
    const stretch = e*p.stretch*clamp((v-gravity*a)/5,-.35,.8);
    // Blend takeoff and landing, avoiding a discontinuity at contact.
    const blend = clamp(a/.055,0,1);
    const landing = clamp((air-a)/.055,0,1);
    squash = (-e*p.elasticity*(1-blend)+stretch*blend)*landing;
  } else if (t<total) {
    squash = -e*p.elasticity*Math.sin((t-p.charge-air)/p.land*Math.PI);
  }
  const sy = 1+squash;
  out.height=height;out.sy=sy;out.sx=1/Math.sqrt(sy);out.total=total;out.airborne=t>=p.charge && t<p.charge+air;
  return out;
}

/** Authoring helper for existing Automatiser clip format.
 * Additive Y only: a normal route continues to own the horizontal position.
 * No physics changes, timers, or custom serialized properties.
 * Callers should place the two clips in the same exclusive group (refuse), and
 * validate actual collision/blocked-motion behaviour before enabling on a level. */
export function makeSlimeJumpClip(id: string, entityId: string, kind: SlimeJumpKind, exclusiveGroup: string): AnimationClip {
  const profile=SLIME_JUMPS[kind];
  const air=2*Math.sqrt(2*profile.height/9.81);
  const duration=profile.charge+air+profile.land;
  const times=[0,profile.charge*.5,profile.charge];
  // Eight airborne pieces include the exact apex; land has three pieces.
  for (let i=1;i<=8;i++) times.push(profile.charge+air*i/8);
  for (let i=1;i<=3;i++) times.push(profile.charge+air+profile.land*i/3);
  const keys=times.map(t=>({t,v:[0,sampleSlimeJump(kind,t).height,0]}));
  return {
    id,label:kind==='small'?'Slime : petit saut':'Slime : grand saut',
    folder:'Slime',duration,delay:0,speed:1,loop:'none',end:'reset',autoplay:false,
    phase:0,priority:1,exclusive:{group:exclusiveGroup,policy:'refuse'},
    tracks:[
      {id:'altitude',type:'keys',enabled:true,targets:[entityId],property:'motion.offset',blend:'add',keys},
      // The visual bridge can read this clock rather than starting an independent timer.
      {id:'phase',type:'signal',enabled:true,channel:'slime-jump-clock',kind:'number',
        keys:[{t:0,v:0},{t:duration,v:duration}]},
    ],
  };
}
