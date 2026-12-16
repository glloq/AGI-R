import fs from 'node:fs/promises';import assert from 'node:assert/strict';
const html=await fs.readFile(new URL('./AGI-R-Compositeur-ZzFX.html',import.meta.url),'utf8');const js=html.split('<script type="module">')[1].split('</script>')[0];
class Element{
 constructor(){this.children=[];this.style={setProperty(){}};this.dataset={};this.hidden=false;this.value='';this.clientWidth=840;this.attributes={};this.defs={};this.isConnected=true}
 append(...x){this.children.push(...x)} replaceChildren(...x){this.children=x}setAttribute(k,v){this.attributes[k]=v}querySelector(k){return this.defs[k]??=new Element()}
 getContext(){return {beginPath(){},moveTo(){},lineTo(){},stroke(){}}}
 click(){if(this.onclick)this.onclick({currentTarget:this})}
}
const ids={};const get=id=>ids[id]??=new Element();
for(const [id,value] of [['name','Démarrage du convoyeur'],['listen','.65'],['zoom','1'],['grid','.05']])get(id).value=value;
get('timeline').parentNode=new Element();get('controls').hidden=true;
const starts=[], gains=[];
const gain=()=>({gain:{value:0,setValueAtTime(...v){gains.push(['set',...v])},linearRampToValueAtTime(...v){gains.push(['ramp',...v])},setTargetAtTime(){}},connect(){},disconnect(){}});
class AudioFake{constructor(){this.currentTime=20;this.destination={}}resume(){} createGain(){return gain()}createBuffer(){return {copyToChannel(){}}}createBufferSource(){return {playbackRate:{value:1},connect(){},disconnect(){},stop(){},start(...args){starts.push(args)}}}}
const env={assert,starts,gains,get};
globalThis.__env=env;globalThis.document={getElementById:get,createElement:()=>new Element(),createElementNS:()=>new Element(),querySelector:()=>null,querySelectorAll:()=>[],addEventListener(){},documentElement:new Element()};
globalThis.AudioContext=AudioFake;globalThis.requestAnimationFrame=()=>1;globalThis.cancelAnimationFrame=()=>{};globalThis.confirm=()=>true;
const test=`
const {assert, starts, gains}=globalThis.__env;
const ok=(name,fn)=>{fn();console.log('OK '+name)};
ok('catalogue réel, cinq déclenchements et rendu initial',()=>{assert.equal(catalogue.length,11);assert.equal(count(),5);assert.equal(document.documentElement.dataset.ready,'true');assert(duration()>1)});
ok('recettes ZzFX : tableaux, appels, valeurs absentes et entrées invalides',()=>{assert.deepEqual(readRecipe('[0.3,null,400]'),[0.3,null,400]);assert.deepEqual(readRecipe('zzfx(0.3,,400);'),[0.3,null,400]);assert.equal(readRecipe('zzfx(alert(1))'),undefined)});
ok('génération déterministe et mémoire bornée',()=>{assert.deepEqual(zzfxSamples(catalogue[1].params,17),zzfxSamples(catalogue[1].params,17));for(let j=0;j<20;j++)sample(catalogue[1].params,j);assert.equal(cache.size,12)});
ok('édition non destructive et annulation',()=>{let t=track();const seed=item(t).seed;const p=[...params(t)];edit(()=>{t.params=[...p];t.params[2]+=100});assert.equal(item(t).params[2],p[2]);assert.equal(item(t).seed,seed);$('undo').click();assert.equal(track().params,undefined)});
ok('ajout, suppression et bornes du rognage et des fondus',()=>{const t=track();const n=tracks.length;insert(catalogue[0]);assert.equal(tracks.length,n+1);drop(track());assert.equal(tracks.length,n);const v=model('impact');v.cutEnd=100;v.fadeIn=100;v.fadeOut=100;fixed(v);assert(len(v)>.004);assert(v.fadeIn+v.fadeOut<=len(v))});
cursor=.45;await play();
ok('reprise au milieu : offset positif puis autres lectures normales',()=>{assert(playing);assert(starts.length>=2);assert(starts[0][1]>.10);assert.equal(starts.at(-1)[1],0);assert(gains.some(g=>g[0]==='ramp'&&g[1]===0))});
pause();
ok('export compact avec recettes et paramètres de montage',()=>{const data=documentData();assert.equal(data.tracks.length,3);assert.equal(data.tracks[0].repeat,3);assert(data.tracks[1].cutEnd>0);assert(data.tracks[1].fadeOut>0)});
`;
try{await import('data:text/javascript;base64,'+Buffer.from(js+'\n'+test).toString('base64'))}catch(error){console.error(error.name+': '+error.message);process.exitCode=1}
