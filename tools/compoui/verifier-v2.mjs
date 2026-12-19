import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from '@playwright/test';
import { speech } from '../../src/apps/sound-editor/catalogue/speech.ts';
import { zzfxSamples } from '../../src/audio/zzfx.ts';

const browser = await chromium.launch({executablePath:process.env.AGI_R_CHROMIUM || undefined});
try {
  const page = await browser.newPage({offline:true,viewport:{width:430,height:820}});
  const errors = [];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('request',r=>{ if (/^https?:/.test(r.url())) errors.push(r.url()); });
  await page.goto(pathToFileURL(resolve(process.argv[2],'AGI-R-36-phonemes-V2.html')).href);
  const items = await page.evaluate(()=>rows);
  assert.equal(items.length,36);
  const keys = [];
  items.forEach(({id,label,context,sounds},i)=>{
    const s=speech[i];
    assert.equal(id,'v2-'+s.id);
    assert.equal(label,s.label);
    const ipa=label.split('/')[1];
    assert.equal(context,i<16?'p'+ipa:ipa+'a');
    const x=zzfxSamples(s.zzfx,s.seed);
    const gain=.09/Math.sqrt(x.reduce((a,b)=>a+b*b,0)/x.length);
    const pcm=Buffer.from(sounds[0],'base64');
    x.forEach((v,j)=>assert.equal(pcm.readInt16LE(44+2*j),Math.round(Math.fround(v*gain)*32767)+0));
    for(const data of sounds){
      const bytes=Buffer.from(data,'base64');
      let sum=0;
      for(let j=44;j<bytes.length;j+=2){
        const v=bytes.readInt16LE(j)/32767;
        assert(Math.abs(v)<.98);
        sum+=v*v;
      }
      assert(Math.abs(Math.sqrt(2*sum/(bytes.length-44))-.09)<.00001);
    }
    keys.push(...['Lab','V2'].map(v=>'/'+context+'/ · '+v+' · '+id));
  });
  await page.click('article button');
  const counts=await page.evaluate(async()=>{
    const check=(ok,msg)=>{if(!ok)throw Error(msg);};
    const select=(id,i)=>{const s=document.getElementById(id);s.selectedIndex=i;s.onchange();};
    const audio=document.querySelector('audio');
    audio.defaultPlaybackRate=4;
    async function listen(b){
      const done=new Promise((resolve,reject)=>{
        const timer=setTimeout(()=>reject(Error('audio timeout')),3000);
        audio.addEventListener('ended',()=>{clearTimeout(timer);resolve();},{once:true});
      });
      b.click();
      await done;
      return audio.src.split(',')[1];
    }
    let n=0;
    for(let f=1;f<=4;f++){
      select('family',f);
      check(document.body.scrollWidth<=430,'overflow');
      for(const el of document.querySelectorAll('article')){
        const row=rows.find(r=>r.id===el.querySelector('small').textContent);
        check(row.family===document.getElementById('family').value,'family');
        let i=0;
        for(const b of el.querySelectorAll('button')){
          check(await listen(b)===row.sounds[i++],row.id);
          n++;
        }
      }
    }
    select('mode',1);
    const labels=[];
    for(let g=0;g<document.getElementById('group').length;g++){
      select('group',g);
      document.getElementById('again').click();
      const clips=[];
      for(const b of document.querySelectorAll('#board button')){
        check(b.parentNode.textContent===b.textContent && /^▶ Son \d+$/.test(b.textContent),'blind');
        clips.push(await listen(b));
      }
      document.getElementById('show').click();
      document.querySelectorAll('#board span').forEach((span,i)=>{
        const [ctx,version,id]=span.textContent.split(' · ');
        const row=rows.find(r=>r.id===id);
        check(ctx==='/'+row.context+'/' && clips[i]===row.sounds[version==='Lab'?2:3],'key');
        labels.push(span.textContent);
      });
    }
    return {n,labels};
  });
  assert.equal(counts.n,144);
  assert.deepEqual(counts.labels.sort(),keys.sort());
  assert.deepEqual(errors,[]);
  console.log('Chromium offline 430px: 144 direct + 72 blind OK');
} finally { await browser.close(); }
