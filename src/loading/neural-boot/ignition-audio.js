// Neural Boot — validated V8 mix (2026-12-15). Independent of DOM and game.
export const sampleRate = 16000;
export const flashTime = 1.6;
export const duration = flashTime + .95 * .6;

// Closed form of the discrete pulse phase, no FFT or integration in the render loop.
export function ignitionPulse(t) {
  const i = Math.floor(Math.max(0, Math.min(flashTime, t)) * sampleRate);
  const sum = i * (i + 1) * (2 * i + 1) / 6;
  const phase = 2 * Math.PI * .5 / sampleRate * (3 * (i + 1) + 24 * sum / (sampleRate * flashTime)**2);
  return .2 + .8 * Math.sin(phase)**6;
}
export function ignitionOffset(elapsed) {
  return Number.isFinite(elapsed) && elapsed < flashTime ? Math.max(0, elapsed) : undefined;
}
// Yield after 1024 samples; fill directly into AudioBuffer, no second PCM allocation.
export function* fillIgnition(data) {
  if (data.length !== Math.ceil(duration * sampleRate)) throw new RangeError('Ignition buffer length');
  const TAU = 2 * Math.PI, clamp = x => Math.max(0, Math.min(1, x));
  const sm = x => { x = clamp(x); return x*x*(3-2*x); };
  let seed=0x5be719, lo=0, mid=0, hi=0, phase=0;
  const attack=.022, decay=.15*.6;
  for(let i=0;i<data.length;i++) {
    const t=i/sampleRate,d=t-flashTime,u=Math.max(0,d),x=clamp(t/flashTime);
    seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;
    const n=(seed>>>0)/2147483648-1;
    lo+=.045*(n-lo);mid+=.32*(n-mid);hi+=.78*(n-hi);
    const hum=.54*Math.sin(TAU*100*t)+.21*Math.sin(TAU*200*t)+.10*Math.sin(TAU*300*t)+.18*lo;
    const harmon=.36*Math.sin(TAU*400*t)+.22*Math.sin(TAU*600*t)+.13*Math.sin(TAU*900*t)+.09*Math.sin(TAU*1200*t);
    const grit=(mid-lo)*1.3,bright=(hi-mid)*1.65,ripple=.72+.28*Math.cos(TAU*100*t);
    phase+=TAU*(3+24*x*x)*.5/sampleRate;
    const load=(.08+.78*x**1.4)*(1-.43*1.3+.43*1.3*Math.sin(phase)**2);
    const texture=hum+harmon*.5*x+grit*.28*x+2.3*(.27*Math.sin(TAU*60*1.14*t)+.18*Math.sin(TAU*120*1.14*t))*(.2+.8*Math.sin(phase)**6);
    const pre=sm(t/.18)*(1-sm((d+.012)/.035))*load*texture*.64*1.5;
    const flare=sm(d/attack)*Math.exp(-Math.max(0,u-attack)/decay);
    const arc=(grit*.8+bright*.4)*(1+.18*Math.sin(TAU*83*t));
    const electric=(harmon*.85+.17*Math.sin(TAU*1550*t)+.11*Math.sin(TAU*2150*t))*ripple;
    const snap=bright*(.65+.35*Math.cos(TAU*115*t));
    const thud=(.62*Math.sin(TAU*(125*u-35*u*u)*1.03)+.25*Math.sin(TAU*205*1.03*u))*sm(d/.008)*Math.exp(-u/.043);
    const flash=.8*(flare*(.78*arc+1.15*electric+.42*snap)*.95+.6*.3*thud);
    const residual=sm(d/.03)*Math.exp(-u/(.20*.6))*(hum*.38+harmon*.38+grit*.45);
    data[i]=.87*Math.tanh((pre+flash+residual)*1.55)*sm((duration-t)/.10);
    if ((i & 1023) === 1023 && i + 1 < data.length) yield;
  }
}
export function renderIgnition() {
  const data = new Float32Array(Math.ceil(duration * sampleRate));
  const iterator = fillIgnition(data);
  while (!iterator.next().done) { /* synchronous reference */ }
  return data;
}
const cache = new WeakMap();
export function cachedIgnition(context) { return cache.get(context); }
export function rememberIgnition(context, buffer) { cache.set(context, buffer); }
