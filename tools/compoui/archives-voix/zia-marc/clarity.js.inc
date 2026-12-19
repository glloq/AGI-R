// Nominal vowel resonance targets (Hz), deliberately stylized, not speaker fits.
const resonances={
 a:[730,1380,2520],aa:[690,1160,2400],ai:[560,1730,2540],
 e:[435,2120,2700],i:[290,2310,3010],u:[306,1710,2230],ou:[310,740,2310],
 o:[400,800,2410],or:[565,1020,2460],eu:[409,1480,2210],oeu:[565,1440,2330],
 schwa:[465,1350,2350],an:[610,1100,2400],in:[505,1730,2500],
 on:[430,860,2350],un:[500,1360,2220],
};
const nasal=new Set(['an','in','on','un']);
const places={p:[710,.72],b:[710,.65],t:[3450,1.05],d:[3100,.9],k:[2050,.9],g:[1830,.81]};
const frication={ch:[2900,1],zh:[2650,.70],f:[5100,.78],v:[3900,.54],s:[5700,1],z:[5100,.72]};
function bandAdd(dest,src,frequency,bandwidth,weight,from=frequency,duration=0){
 let y1=0,y2=0,r=Math.exp(-Math.PI*bandwidth/ZZFX_RATE),a0=2*r*Math.cos(2*Math.PI*frequency/ZZFX_RATE),a=a0;
 let aa=2*r*Math.cos(2*Math.PI*from/ZZFX_RATE), n=Math.min(src.length,duration);
 for(let i=0;i<src.length;i++){
  if(i<n && i%8===0) a=aa+(a0-aa)*i/n;
  if(i===n)a=a0;
  let y=src[i] - (i>=2?src[i-2]:0) + a*y1 - r*r*y2;
  dest[i]+=y*weight*(1-r);y2=y1;y1=y;
 }
}
function excitation(length, hz, type, seed){
 const attack=Math.min(.002,length/ZZFX_RATE*.12);
 const q=[1,0,hz,attack,Math.max(0,(length+1)/ZZFX_RATE-attack),0,type,1];
 // Native ZzFX starts its oscillator and envelope; no extra audio asset.
 return zzfxSamples(q,seed).subarray(0,length);
}
function transposeHint(prev){
 if(prev==='p'||prev==='b'||prev==='m'||prev==='f'||prev==='v')return 780;
 if(prev==='t'||prev==='d'||prev==='n'||prev==='s'||prev==='z')return 1850;
 if(prev==='k'||prev==='g')return 1550;
 if(prev==='zh'||prev==='ch'||prev==='r')return 1320;
 return null;
}
function blendClarity(buf,name,settings,prev,next,seed){
 const length=buf.length;
 const target=resonances[name], place=places[name], fric=frication[name];
 if(!target&&!place&&!fric&&name!=='r')return buf;
 const out=new Float32Array(length);
 const hz=Math.max(42,Math.min(800,132*settings.f*(1+settings.contour)));
 const tone=Math.max(.84,Math.min(1.16,Math.pow(settings.profiles.tone*settings.tone,.22)));
 if(target){
  const source=excitation(length,hz,2,seed);
  const pivot=transposeHint(prev), transition=pivot?ms(Math.min(17,12/Math.sqrt(settings.rate))):0;
  bandAdd(out,source,target[0],110,.95,pivot?target[0]*.78:target[0],transition);
  bandAdd(out,source,target[1]*tone,155,target[1]>1700?.72:.78,pivot?(.55*pivot+.45*target[1])*tone:target[1]*tone,transition);
  bandAdd(out,source,target[2]*tone,235,.30);
  if(nasal.has(name))bandAdd(out,source,280,130,.74);
  const mix=settings.f>2.6?.29:(nasal.has(name)?.63:.66);
  const scale=mix*power(buf)/Math.max(1e-8,power(out));
  return buf.map((x,i)=>x*(1-mix)+out[i]*scale);
 }
 const sound=excitation(length,400,4,seed);
 const voice=excitation(length,hz,2,seed+7);
 if(place){
  const [freq,weight]=place, nextF2=resonances[next]?.[1]??1450;
  const centre=name==='k'||name==='g'?freq+(nextF2-1450)*.35:freq;
  bandAdd(out,sound,centre,name==='p'||name==='b'?430:970,weight);
 }else if(fric){
  bandAdd(out,sound,fric[0]*tone,name==='s'||name==='z'?1450:1900,fric[1]);
 }else{
  bandAdd(out,sound,840,690,.49);
 }
 let dry=.38, breath=.62, voiced=0;
 if(name==='zh'||name==='v'||name==='z'){dry=.24;breath=name==='v'?.27:.36;voiced=1-dry-breath;}
 if(name==='r'){dry=.40;breath=.21;voiced=.39;}
 if(name==='b'||name==='d'||name==='g'){dry=.32;breath=.44;voiced=.24;}
 const ref=power(buf);
 const noiseGain=breath*ref/Math.max(1e-8,power(out));
 const voiceGain=voiced*ref/Math.max(1e-8,power(voice));
 return buf.map((x,i)=>{
  const p=i/Math.max(1,length-1);
  const env=place?Math.exp(-p*(name==='p'||name==='b'?6:4.3)):1;
  const grain=name==='r'?.70+.30*Math.cos(2*Math.PI*27*i/ZZFX_RATE):1;
  return dry*x+noiseGain*out[i]*env*grain+voiceGain*voice[i]*(place?Math.min(1,2*p):grain);
 });
}
