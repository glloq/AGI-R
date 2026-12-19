// Alternate voiced excitation, built with the same seeded ZzFX generator as the Lab.
// Quadratic shaping of a band-smoothed triangle, with a shorter closing than opening.
// Continuous phase is shared with the French source/filter renderer.
const ziaVariant = Object.freeze({
 ronds:{period:1.04,throat:[.91,.90,.91],breath:.16,roughR:.72,open:.76,curve:1.25,melody:.57,rate:95,pitch:-26},
 points2:{period:1,throat:[.98,.97,.99],breath:.13,roughR:.72,open:.55,curve:1.62,melody:.82,rate:105,pitch:-8},
 smiley:{period:.96,throat:[1.04,1.05,1.04],breath:.19,roughR:.77,open:.57,curve:1.48,melody:1.28,rate:115,pitch:21},
});
function ziaExcitationTable(){
 const n=128;
 const wave=zzfxSamples([1,0,ZZFX_RATE/n,.01,.25,0,1,1],1);
 const start=Math.ceil(.01*ZZFX_RATE/n)*n;
 const cycle=wave.slice(start,start+n);
 let peak=0;for(let i=1;i<n;i++)if(cycle[i]>cycle[peak])peak=i;
 return Array.from({length:n+1},(_,i)=>{
  const at=(peak+i-n/2+n)%n;
  // Circular smoothing preserves the seam when running at different pitches.
  return Math.max(0,(cycle[(at+n-1)%n]+2*cycle[at]+cycle[(at+1)%n])/4);
 });
}
let ziaWavetable;
function ziaPulse(phase,variant){
 ziaWavetable??=ziaExcitationTable();
 const t=phase<variant.open?.5*phase/variant.open:.5+.5*(phase-variant.open)/(1-variant.open);
 const at=t*128,k=Math.min(127,at|0);
 const x=natMix(ziaWavetable[k],ziaWavetable[k+1],at-k);
 return variant.curve>1.5?x*x*(.60+.40*x):x*x*(1.17-.17*x);
}
