// Reference state machine, independent of AGI-R runtime. Adapt to its simulation clock and real battery units.
import {samplePose} from './capsule-v4.mjs';
export const DEFAULTS=Object.freeze({opening:'full',openingSeconds:1.6,rechargeSeconds:8,requiredFull:true});
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function createStart({opening='full',openingSeconds=1.6,rechargeSeconds=8,requiredFull=true,capacity=100,energy=0,reserve=100,reserveCapacity=reserve}={}){
  if(!['facade','full'].includes(opening)||!(openingSeconds>0)||!(rechargeSeconds>0&&rechargeSeconds<10)||!(capacity>0)||!(reserveCapacity>=0)||![openingSeconds,rechargeSeconds,capacity,energy,reserve,reserveCapacity].every(Number.isFinite))throw Error('Invalid capsule config');
  return {opening,openingSeconds,rechargeSeconds,requiredFull,capacity,energy:clamp(energy,0,capacity),reserve:clamp(reserve,0,reserveCapacity),reserveCapacity,phase:'await-start',elapsed:0,progress:0,camera:'front',controls:false,robotMode:'compact'};
}
// Inputs are engine facts: bothContacts, exitClear, permittedModes, availableModes (incl. unlocks), fits(mode).
// A movement press starts the sequence but must not move the robot through the closed facade.
export function stepStart(previous,dt,input={}){
  if(!Number.isFinite(dt)||dt<0)throw Error('Invalid timestep');
  const s={...previous};const events=[];
  if(s.phase==='await-start'&&(input.start||input.forward)){
    s.phase='opening';s.elapsed=0;events.push('capsule.opening');
  }
  if(s.phase==='opening'){
    s.elapsed+=dt;s.progress=clamp(s.elapsed/s.openingSeconds,0,1);
    if(s.progress>=1){s.phase='charging';s.elapsed=0;events.push('capsule.opened');}
  }else if(s.phase==='charging'||s.phase==='blocked-energy'){
    if(input.bothContacts&&s.energy<s.capacity&&s.reserve>0){
      const amount=Math.min(s.capacity-s.energy,s.reserve,s.capacity*dt/s.rechargeSeconds);
      s.energy+=amount;s.reserve-=amount;
      if(amount>0)events.push('capsule.energy-transferred');
    }
    if(s.energy>=s.capacity-1e-8||(!s.requiredFull&&s.reserve<=1e-8)){
      s.phase='exit';s.controls=true;s.camera=s.opening==='facade'?'first-person':'third-person';
      events.push(s.energy>=s.capacity-1e-8?'capsule.charged':'capsule.partial','capsule.exit-enabled');
    }else if(s.reserve<=1e-8&&s.phase!=='blocked-energy'){
      s.phase='blocked-energy';events.push('capsule.reserve-empty');
    }else if(s.reserve>0&&s.phase==='blocked-energy'){s.phase='charging';}
  }else if(s.phase==='exit'&&input.exitClear){
    // Leave the actual transformation to the engine; never grant a locked mode or force through geometry.
    const allowed=input.permittedModes??['compact'];const available=input.availableModes??allowed;
    const target=['humanoid','tall','compact'].find(m=>allowed.includes(m)&&available.includes(m)&&input.fits?.(m)===true);
    if(target&&target!==s.robotMode)events.push('robot.request-mode:'+target);
    s.phase='playing';s.camera='third-person';events.push('capsule.departed');
  }
  return {state:s,events,pose:samplePose(s.opening,s.progress,s.reserveCapacity>0?100*s.reserve/s.reserveCapacity:0)};
}
// Non-start docking: only actual simultaneous contact permits transfer. Stop on exit, never create energy.
export function transferEnergy({capacity,energy,reserve,rechargeSeconds=8},dt,bothContacts){
  if(![capacity,energy,reserve,rechargeSeconds,dt].every(Number.isFinite)||capacity<=0||energy<0||energy>capacity||reserve<0||rechargeSeconds<=0||rechargeSeconds>=10||dt<0)throw Error('Invalid charge state');
  const amount=bothContacts?Math.min(capacity-energy,reserve,capacity*dt/rechargeSeconds):0;
  return {energy:energy+amount,reserve:reserve-amount,amount};
}
