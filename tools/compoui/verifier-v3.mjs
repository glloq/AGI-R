import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from '@playwright/test';
import { candidates } from './candidats.mjs';
import { v3 } from './candidats-v3.mjs';
import { speech } from '../../src/apps/sound-editor/catalogue/speech.ts';
import { zzfxSamples } from '../../src/audio/zzfx.ts';
import { ms, match, mix, wave } from './signal.mjs';

const ids='i u ou o in un p t k b d g'.split(' ').map(k=>'fr-'+k);
const targetIds=speech.filter(s=>candidates[s.id]!==v3[s.id]).map(s=>s.id);
assert.deepEqual(targetIds.sort(),[...ids].sort());
assert.equal(speech.length-targetIds.length,24);
function render(bank,id){
  const seed=speech.find(s=>s.id===id).seed;
  return match(mix(bank[id].layers.map(([t,p])=>[ms(t),zzfxSamples(p,seed)])));
}
function verify(data,x){
  const bytes=Buffer.from(data,'base64');
  assert.deepEqual(bytes,wave(x));
  let sum=0;
  for(let i=44;i<bytes.length;i+=2){
    const v=bytes.readInt16LE(i)/32767;
    assert(Math.abs(v)<.98);
    sum+=v*v;
  }
  assert(Math.abs(Math.sqrt(2*sum/(bytes.length-44))-.09)<.00001);
}
const browser=await chromium.launch({executablePath:process.env.AGI_R_CHROMIUM||undefined});
try {
  const page=await browser.newPage({offline:true,viewport:{width:430,height:820}});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url());});
  await page.goto(pathToFileURL(resolve(process.argv[2],'AGI-R-12-phonemes-V3.html')).href);
  const data=await page.evaluate(()=>rows);
  assert.deepEqual(data.map(r=>r.id),ids);
  data.forEach(({id,label,sounds,contexts},i)=>{
    assert.equal(label,speech.find(s=>s.id===id).label);
    const ipa=label.split('/')[1];
    const stop=i>=6;
    assert.equal(contexts.length,stop?3:1);
    [candidates,v3].forEach((bank,j)=>{
      const x=render(bank,id);
      verify(sounds[j],x);
      contexts.forEach((ctx,k)=>{
        assert.equal(ctx.name,stop?ipa+'aiu'[k]:'p'+ipa);
        const fixed=render(candidates,stop?['fr-a','fr-i','fr-ou'][k]:'fr-p');
        const [first,last]=stop?[x,fixed]:[fixed,x];
        verify(ctx.sounds[j],match(mix([[0,first],[first.length-ms(4),last]])));
      });
    });
  });
  await page.click('article button');
  const result=await page.evaluate(async()=>{
    const check=(ok,msg)=>{if(!ok)throw Error(msg);};
    const select=(id,i)=>{const el=document.getElementById(id);el.selectedIndex=i;el.onchange();};
    const audio=document.querySelector('audio');
    audio.defaultPlaybackRate=4;
    async function listen(b){
      const done=new Promise((resolve,reject)=>{
        const timer=setTimeout(()=>reject(Error('timeout')),3000);
        audio.addEventListener('ended',()=>{clearTimeout(timer);resolve();},{once:true});
      });
      b.click();
      await done;
      return audio.src.split(',')[1];
    }
    let direct=0,blind=0;
    for(let g=0;g<4;g++)for(let k=0;k<(g<2?1:3);k++){
      select('mode',0);
      select('group',g);
      select('end',k);
      const keys=new Map();
      const group=rows.slice([0,4,6,9][g],[4,6,9,12][g]);
      check(document.body.scrollWidth<=430,'overflow');
      for(const r of group){
        const el=[...document.querySelectorAll('article')].find(a=>a.querySelector('small').textContent===r.id);
        const ctx=r.contexts[k];
        const clips=[...ctx.sounds,...r.sounds];
        ctx.sounds.forEach((clip,j)=>keys.set(clip,'/'+ctx.name+'/ · V'+(j+2)));
        for(const b of el.querySelectorAll('button')){
          check(await listen(b)===clips.shift(),'direct');
          direct++;
        }
      }
      select('mode',1);
      document.getElementById('again').click();
      const played=[];
      for(const b of document.querySelectorAll('#board button')){
        check(/^▶ Son \d+$/.test(b.parentNode.textContent),'mask');
        played.push(await listen(b));
        blind++;
      }
      document.getElementById('show').click();
      document.querySelectorAll('#board span').forEach((span,i)=>{
        check(keys.get(played[i])===span.textContent,'key');
        keys.delete(played[i]);
      });
      check(!keys.size,'missing trial');
    }
    return {direct,blind};
  });
  assert.deepEqual(result,{direct:96,blind:48});
  assert.deepEqual(errors,[]);
  console.log('Chromium offline 430px',result);
} finally {await browser.close();}
