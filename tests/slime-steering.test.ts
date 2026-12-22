import { describe, expect, it } from 'vitest';
import {
  createSlimeSteering, resetSlimeSteering, slimeDecisionDue, slimeForwardAllowed,
  slimeSeed, turnSlimeToward, updateSlimeSteering, type SlimeDecisionInput,
} from '../src/runtime/slime-steering';

function fixture(seed = 0) {
  const state=createSlimeSteering(seed);
  const input={tick:0,x:0,z:0,yaw:0,playerX:0,playerZ:4,enabled:true,sameArea:true};
  let see=true;
  let probe:(heading:number,distance:number)=>boolean=()=>true;
  let rays=0,probes=0;
  const host={
    seesPlayer:()=>{rays++;return see;},
    canAdvance:(heading:number,distance:number)=>{probes++;return probe(heading,distance);},
  };
  return {
    state,input,host,
    setSee:(next:boolean)=>{see=next;},
    setProbe:(next:typeof probe)=>{probe=next;},
    stats:()=>({rays,probes}),
    update:(tick:number,patch:Partial<SlimeDecisionInput>={})=>{
      Object.assign(input,{tick,...patch});
      return updateSlimeSteering(state,input,host);
    },
  };
}

describe('slime steering reference (fixed 30 Hz)',()=>{
  it('stably staggers initial work by ID, no queries between decisions',()=>{
    const counts=new Set(Array.from({length:64},(_,i)=>createSlimeSteering(slimeSeed('slime-'+i)).dueTick));
    expect(counts.size).toBe(6);
    const f=fixture(3);
    expect(f.update(0)).toBe(false);
    expect(f.stats()).toEqual({rays:0,probes:0});
    expect(slimeDecisionDue(f.state,3)).toBe(true);
    expect(f.update(3)).toBe(true);
    expect(f.state.mode).toBe('follow');
    expect(f.update(4)).toBe(false);
    expect(f.stats()).toEqual({rays:1,probes:1});
  });
  it('sleeps outside range, with a cheap squared-distance gate',()=>{
    const f=fixture();
    f.update(0,{playerZ:9});
    expect(f.state.mode).toBe('sleep');
    expect(f.state.speed).toBe(0);
    expect(f.state.dueTick).toBe(30);
    expect(f.stats()).toEqual({rays:0,probes:0});
    expect(f.update(29,{playerZ:4})).toBe(false);
    expect(f.update(30)).toBe(true);
    expect(f.state.mode).toBe('follow');
    expect(f.state.dueTick).toBe(36);
  });
  it('uses the true stop/restart hysteresis and only looks at a close player',()=>{
    const f=fixture();
    f.update(0,{playerZ:.7});
    expect(f.state.mode).toBe('observe');
    expect(f.state.speed).toBe(0);
    expect(f.stats().probes).toBe(0);
    f.update(6,{playerZ:.95});
    expect(f.state.mode).toBe('observe');
    f.update(12,{playerZ:1.2});
    expect(f.state.mode).toBe('follow');
    expect(f.state.speed).toBeCloseTo(1.15);
  });
  it('remembers only the last seen position, not the new hidden player coordinates',()=>{
    const f=fixture();
    f.update(0);
    f.setSee(false);
    f.update(6,{playerX:6,playerZ:3});
    expect(f.state.mode).toBe('search');
    expect(f.state.detected).toBe(false);
    expect(f.state.targetX).toBe(0);
    expect(f.state.targetZ).toBe(4);
    expect(f.state.heading).toBeCloseTo(0);
    f.update(60);
    expect(f.state.mode).toBe('search');
    f.update(66);
    expect(f.state.mode).toBe('sleep');
    expect(f.state.speed).toBe(0);
  });
  it('keeps the larger detection radius only for remembered targets',()=>{
    const f=fixture();
    f.update(0,{playerZ:7});
    expect(f.stats().rays).toBe(0);
    f.update(15,{playerZ:5});
    expect(f.state.detected).toBe(true);
    f.update(21,{playerZ:7});
    expect(f.state.detected).toBe(true);
    f.update(27,{playerZ:9});
    expect(f.state.detected).toBe(false);
  });
  it('does not track through floors, teleport or disabled state even before next decision',()=>{
    const f=fixture();
    f.update(0);
    f.update(1,{sameArea:false});
    expect(f.state.mode).toBe('sleep');
    expect(f.state.lastSeenTick).toBe(-1);
    expect(f.state.speed).toBe(0);
    expect(f.update(2)).toBe(false);
    expect(f.stats().rays).toBe(1);
    f.update(3,{sameArea:true});
    expect(f.state.mode).toBe('follow');
    f.update(4,{discontinuity:true});
    expect(f.state.lastSeenTick).toBe(-1);
    f.update(5,{discontinuity:false,enabled:false});
    expect(f.state.speed).toBe(0);
    resetSlimeSteering(f.state,6,.9);
    expect(f.state.heading).toBe(.9);
  });
  it('chooses a deterministic local detour, then holds it briefly',()=>{
    const f=fixture();
    f.setProbe(h=>h>0);
    f.update(0);
    expect(f.state.heading).toBeCloseTo(Math.PI/4);
    expect(f.state.detourUntil).toBe(12);
    expect(f.stats().probes).toBe(2);
    f.setProbe(()=>true);
    f.update(6);
    expect(f.state.heading).toBeCloseTo(Math.PI/4);
    f.update(12);
    expect(f.state.heading).toBeCloseTo(0);
    expect(f.state.detourUntil).toBe(-1);
  });
  it('has a strict bounded probe budget and stops rather than jumping into a wall',()=>{
    const f=fixture();
    f.setProbe(()=>false);
    f.update(0);
    expect(f.stats()).toEqual({rays:1,probes:5});
    expect(f.state.blocked).toBe(true);
    expect(f.state.speed).toBe(0);
    expect(f.state.dueTick).toBe(15);
    expect(f.update(6)).toBe(false);
    f.setProbe(()=>true);
    f.update(15);
    expect(f.state.blocked).toBe(false);
    expect(f.state.speed).toBeGreaterThan(0);
  });
  it('caps speed and probe horizon near the desired stop distance',()=>{
    const f=fixture();
    let horizon=0;
    f.setProbe((_h,d)=>{horizon=d;return true;});
    f.update(0,{playerZ:.82});
    expect(f.state.speed).toBeCloseTo(.1);
    expect(horizon).toBeCloseTo(.02);
  });
  it('limits turn across angle wrap and avoids lateral sliding',()=>{
    expect(turnSlimeToward(0,Math.PI/2,.1)).toBeCloseTo(.1);
    expect(turnSlimeToward(Math.PI-.02,-Math.PI+.02,.1)).toBeCloseTo(-Math.PI+.02);
    expect(slimeForwardAllowed(0,Math.PI/2)).toBe(false);
    expect(slimeForwardAllowed(0,Math.PI/8)).toBe(true);
  });
});
