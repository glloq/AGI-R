// Z-PET / original retro electronic toy voices. No recordings or external assets.
export const bank = {
 wake:[[ "a",0,100],["o",5,130],["i",9,180]],
 hello:[["a",4,110],["i",7,150],["o",3,130]],
 curious:[["u",-2,140],["e",4,100],["a",10,190]],
 happy:[["i",7,95],["a",12,95],["i",9,95],["u",5,180]],
 laugh:[["a",8,85],["a",10,85],["a",7,85],["a",3,130]],
 hungry:[["m",-3,150],["a",0,170],["m",-5,160]],
 sad:[["e",2,180],["u",-6,280]],
 angry:[["r",-5,120],["a",0,100],["r",-3,180]],
 surprise:[["o",0,70],["a",12,210]],
 scared:[["i",9,110],["e",12,110],["i",5,190]],
 sleepy:[["m",-7,250],["u",-10,330]],
 sleep:[["m",-12,360],["u",-15,450]],
 sneeze:[["s",2,160],["a",9,75],["s",-4,120]],
 error:[["r",0,90],["i",-5,95],["r",-9,180]],
 yes:[["i",6,100],["a",9,160]],
 no:[["u",1,180],["u",-6,220]],
 question:[["e",0,120],["u",3,120],["i",10,220]],
 chatter:[["m",1,80],["a",6,110],["i",3,80],["r",2,70],["o",8,170]],
 goodbye:[["a",6,140],["u",2,150],["m",-7,200]],
 boot:[["i",-8,90],["e",0,100],["a",7,190]],
 shutdown:[["o",2,120],["u",-7,180],["m",-14,240]],
 hiccup:[["i",10,70],["u",-4,100],["i",7,80]],
 whisper:[["s",-2,100],["e",-3,180],["s",-5,120]],
 motor:[["r",-14,180],["r",-8,160]]
};
const formants={a:[760,1250,2450],e:[480,1950,2600],i:[290,2250,3000],o:[480,850,2450],u:[310,690,2200],m:[230,900,2000],r:[550,1250,2050],s:[800,2800,3400]};
const cache=new Map();
const rate=11025;
function tone(sequence, pitch, speed){
 const length=sequence.reduce((sum,x)=>sum+Math.round(rate*x[2]/1000/speed)+Math.round(rate*.026),0);
 const out=new Float32Array(length); let off=0, seed=7331, lp=0, dc=0;
 const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296*2-1;};
 for(const [v,note,ms] of sequence){
  const len=Math.round(rate*ms/1000/speed), f=245*2**((note+pitch)/12), ff=formants[v], amp=[];
  const breath=v==="s", rasp=v==="r", nasal=v==="m";
  for(let h=1;h<=Math.min(24,Math.floor(4400/f));h++){
   const hz=h*f, reson=(c,w)=>Math.exp(-.5*((hz-c)/w)**2);
   amp.push((.12+1.35*reson(ff[0],125)+.77*reson(ff[1],180)+.36*reson(ff[2],260))/Math.sqrt(h));
  }
  const norm=amp.reduce((a,b)=>a+b,0)||1; let phase=0;
  for(let i=0;i<len;i++){
   const t=i/rate, u=i/len;
   const bend=1+.075*Math.sin(u*Math.PI)+.035*Math.sin(t*2*Math.PI*11)-.045*u;
   phase+=2*Math.PI*f*bend/rate;
   let x=0;
   if(!breath) for(let h=0;h<amp.length;h++)x+=amp[h]*Math.sin(phase*(h+1))/norm;
   x=(breath?0.7:1)*(x+random()*(breath?.55:rasp?.22:.035));
   if(rasp)x*=.65+.35*Math.sin(t*2*Math.PI*31);
   if(nasal)x*=.7;
   const env=Math.min(1,i/(rate*.012),(len-i)/(rate*.025));
   dc+=.045*(x-dc); lp+=.69*((x-dc)-lp);
   out[off+i]=Math.round(Math.tanh(lp*2.1)*env*72)/72*.75;
  }
  off+=len+Math.round(rate*.026);
 }
 return out;
}
export function render(name,{pitch=0,speed=1}={}){
 if(!Object.hasOwn(bank,name))throw new Error("Unknown Z-PET reaction: "+name);
 pitch=Math.max(-12,Math.min(12,Number(pitch)||0));speed=Math.max(.5,Math.min(2,Number(speed)||1));
 const key=[name,pitch,speed].join(":");
 if(!cache.has(key)){if(cache.size>=64)cache.delete(cache.keys().next().value);cache.set(key,tone(bank[name],pitch,speed));}
 return {samples:cache.get(key),sampleRate:rate};
}
export async function play(ctx,name,{pitch=0,speed=1,volume=.6,destination=ctx.destination,onSyllable}={}){
 if(ctx.state==="suspended")await ctx.resume();
 const {samples,sampleRate}=render(name,{pitch,speed});
 const buffer=ctx.createBuffer(1,samples.length,sampleRate);buffer.copyToChannel(samples,0);
 const src=ctx.createBufferSource(),gain=ctx.createGain();src.buffer=buffer;gain.gain.value=Math.max(0,Math.min(1,volume));
 src.connect(gain).connect(destination);
 const start=ctx.currentTime+.02;src.start(start);
 if(onSyllable){let offset=0;for(const [v,n,ms] of bank[name]){onSyllable({vowel:v,time:start+offset,duration:ms/1000/Math.max(.5,Math.min(2,speed))});offset+=(ms/1000/Math.max(.5,Math.min(2,speed)))+.026;}}
 src.onended=()=>{src.disconnect();gain.disconnect();};
 return src;
}
