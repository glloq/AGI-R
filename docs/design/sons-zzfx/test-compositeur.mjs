import fs from 'node:fs/promises';import assert from 'node:assert/strict';
const html=await fs.readFile(new URL('./AGI-R-Compositeur-ZzFX.html',import.meta.url),'utf8');const js=html.split('<script type="module">')[1].split('</script>')[0];
class Element{
 constructor(){this.classList={add(){},toggle(){},remove(){}};this.style={};this.children=[];this.style={setProperty(){}};this.dataset={};this.hidden=false;this.value='';this.clientWidth=840;this.attributes={};this.defs={};this.events={};this.className="";this.isConnected=true}
 append(...x){this.children.push(...x)} replaceChildren(...x){this.children=x}setAttribute(k,v){this.attributes[k]=v}querySelector(k){return this.defs[k]??=new Element()}
 querySelectorAll(k){return this.defs[k]??[]}
 getBoundingClientRect(){return {left:0,width:500,height:116}}
 addEventListener(k,f){(this.events[k]??=new Set()).add(f)}
 removeEventListener(k,f){this.events[k]?.delete(f)}
 event(k,e){for(const f of [...(this.events[k]??[])])f(e)}
 setPointerCapture(){} focus(){}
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
const {assert, starts, gains, get}=globalThis.__env;
const ok=(name,fn)=>{fn();console.log('OK '+name)};
ok('catalogue réel, cinq déclenchements et rendu initial',()=>{assert.equal(catalogue.length,11);assert.equal(count(),5);assert.equal(document.documentElement.dataset.ready,'true');assert(duration()>1)});
ok('recettes ZzFX : tableaux, appels, valeurs absentes et entrées invalides',()=>{assert.deepEqual(readRecipe('[0.3,null,400]'),[0.3,null,400]);assert.deepEqual(readRecipe('zzfx(0.3,,400);'),[0.3,null,400]);assert.equal(readRecipe('zzfx(alert(1))'),undefined)});
ok('génération déterministe et mémoire bornée',()=>{assert.deepEqual(zzfxSamples(catalogue[1].params,17),zzfxSamples(catalogue[1].params,17));for(let j=0;j<20;j++)sample(catalogue[1].params,j);assert.equal(cache.size,12)});
ok('édition non destructive et annulation',()=>{let t=track();const seed=item(t).seed;const p=[...params(t)];edit(()=>{t.params=[...p];t.params[2]+=100});assert.equal(item(t).params[2],p[2]);assert.equal(item(t).seed,seed);$('undo').click();assert.equal(track().params,undefined)});
ok('ajout, suppression et bornes du rognage et des fondus',()=>{const t=track();const n=tracks.length;insert(catalogue[0]);assert.equal(tracks.length,n+1);drop(track());assert.equal(tracks.length,n);const v=model('impact');v.cutEnd=100;v.fadeIn=100;v.fadeOut=100;fixed(v);assert(len(v)>.004);assert(v.fadeIn+v.fadeOut<=len(v))});

const near=(a,b)=>assert(Math.abs(a-b)<.001, a+' != '+b);
const node=(tagged,cls)=>tagged.children.find(x=>x&&typeof x==='object'&&x.className.split(' ').includes(cls));
const timelineChildren=()=>get('timeline').children;
function testPointer(which,start,end,type='pointerup'){
 const row=timelineChildren()[2],lane=row.children[1],b=node(lane,'clip'),face=node(b,'clip-face');
 const target=which==='body'?face:b.children.find(x=>x?.dataset?.focus===which);
 const x=v=>({button:0,clientX:v,pointerId:1,currentTarget:target,altKey:true,stopPropagation(){}});
 if(which==='body')target.onpointerdown(x(start));else target.onpointerdown(x(start));
 if(start!==end)target.event('pointermove',x(end));target.event(type,x(end));
}
ok('déplacement du corps : grille, gain et rognage indépendants',()=>{
 select(tracks[1]);const t=track(),n=editGesture(t,'move',.178,.05);
 near(n.at,.45);near(n.cutEnd,t.cutEnd);near(n.gain,t.gain);
 const before=t.at;testPointer('body',100,125);assert(track().at>before);$('undo').click();near(track().at,before);
});
ok('rognage : conserve le bord opposé et peut être restauré',()=>{
 const t=track(),left=cutAt(t,.2,0),right=cutAt(t,.8,0);
 near(left.at+len(left),t.at+len(t));near(left.cutEnd,t.cutEnd);
 near(right.at,t.at);near(right.cutStart,t.cutStart);
 assert(len(left)<len(t));assert(len(right)<len(t));
 const restored=editGesture(right,'trim-out',.5,0);near(restored.cutEnd,0);
});
ok('clic de rognage : gauche et droite sans supposer un glisser',()=>{
 const old=structuredClone(track());mode='trim';
 testPointer('body',80,80);assert(track().cutStart>old.cutStart);near(track().cutEnd,old.cutEnd);assert.equal(mode,'move');$('undo').click();mode='trim';
 testPointer('body',400,400);assert(track().cutEnd>old.cutEnd);near(track().cutStart,old.cutStart);assert.equal(mode,'move');$('undo').click();
});
ok('les deux fondus ne peuvent ni se chevaucher ni raccourcir le clip',()=>{
 const t=track(),first=editGesture(t,'fade-in',50,0),second=editGesture(first,'fade-out',-50,0);
 near(len(second),len(t));assert(second.fadeIn+second.fadeOut<=len(second));near(second.cutStart,t.cutStart);near(second.cutEnd,t.cutEnd);
});
ok('fondu direct : entrée à gauche, sortie à droite, aucun changement de durée',()=>{
 const before=structuredClone(track());
 testPointer('fade-in',20,45);assert(track().fadeIn>before.fadeIn);near(track().fadeOut,before.fadeOut);near(len(track()),len(before));
 testPointer('fade-out',100,75);assert(track().fadeOut>before.fadeOut);near(track().at,before.at);near(len(track()),len(before));
 $('undo').click();$('undo').click();
});
ok('annulation d’un geste tactile : ne change ni les valeurs ni l’historique',()=>{
 const t=track(),amount=undo.length;testPointer('trim-in',20,60,'pointercancel');near(track().cutStart,t.cutStart);assert.equal(undo.length,amount);
});
ok('inspecteur : modules réels, formes d’onde et paramètres dépendants',()=>{
 assert.equal(expertGroups.flatMap(g=>g[1]).length+basicKeys.length,ZZFX_PARAMS.length);
 const root=get('inspector');const find=(n,fn)=>fn(n)?n:n?.children?.filter(x=>typeof x==='object').map(x=>find(x,fn)).find(Boolean);
 const shape=find(root,n=>n?.dataset?.param==='shape');assert.equal(shape.children.length,6);
 const tremolo=find(root,n=>n?.dataset?.param==='tremolo');assert.equal(tremolo.disabled,true);
 const cycle=find(root,n=>n?.dataset?.param==='repeatTime'&&n.dataset.field==='value');cycle.value='80';cycle.checkValidity=()=>true;cycle.onchange();
 assert.notEqual(find(root,n=>n?.dataset?.param==='tremolo').disabled,true);
 $('undo').click();
});

ok('zoom de 2 à 30 s sans changer la lecture ni les pistes',()=>{
 const old=zoomIndex,savedCursor=cursor,before=duration(),t=track(),n=t.at;
 for(let i=0;i<20;i++)zoomBy(1);near(visible(),30);near(span,30);near(cursor,savedCursor);near(t.at,n);near(duration(),before);
 assert.equal(get('zoom-out').disabled,true);
 near(zoomAnchor(2,8,4,6),4);
 zoomIndex=old;render();
});
ok('placement au-delà de 10 s et interpolation avec la même grille',()=>{
 const before={...track(),at:12.11};const next=editGesture(before,'move',3.31,.05);
 near(next.at,15.4);near(next.cutEnd,before.cutEnd);near(next.fadeIn,before.fadeIn);
});
ok('remplissage : garde le rythme quand possible, sinon espace sans dépasser le budget',()=>{
 const t={...tracks[0],at:0,every:.18};
 const raw=fillPlan(t,2,16),plan=fillPlan(t,30,16);
 assert.equal(raw.adjusted,false);near(raw.every,.18);assert.equal(plan.repeat,16);assert.equal(plan.adjusted,true);
 near((plan.repeat-1)*plan.every+len(t),30);
 assert.equal(fillPlan(t,30,1),null);
});
ok('bouton Remplir fenêtre sur une composition longue et annulation',()=>{
 const old=zoomIndex,t=track(),before=t.repeat;zoomIndex=zoomLevels.length-1;scroller().scrollLeft=0;render();
 get('fill-window').click();assert.equal(track().repeat,16);assert(count()<=32);near(duration(),30);
 get('undo').click();assert.equal(track().repeat,before);zoomIndex=old;render();
});
ok('catalogue par familles : toutes les recettes classées une seule fois',()=>{
 const ids=familyGroups.flatMap(([,list])=>list);assert.equal(ids.length,catalogue.length);assert.equal(new Set(ids).size,catalogue.length);
 assert(catalogue.every(r=>ids.includes(r.id)));
});
ok('dépôt de deux sons sur la même piste : espace libre accepté, collision refusée',()=>{
 const before=lanes().length,first=tracks[1],lane=timelineChildren()[2].children[1],ref=catalogue.find(x=>x.id==='bip');
 draggingSound=ref.id;
 const event={clientX:480,altKey:true,preventDefault(){},dataTransfer:{getData(t){return t===dragType?ref.id:''}}};
 lane.ondrop(event);assert.equal(lanes().length,before);assert.equal(clips(),4);
 const group=lanes().find(x=>laneOf(x[0])===laneOf(first));assert.equal(group.length,2);
 const second=group[1];assert.equal(second.ref,ref.id);assert.equal(second.gain,first.gain);
 assert.equal(acceptClip({...second,at:first.at+.01}),false);
 insertOnLane(ref,group,first.at);assert.equal(clips(),4);
 setMix(first,'gain',-11);assert.equal(second.gain,-11);assert.equal(first.gain,-11);
 assert.equal(documentData().tracks.find(v=>v.source===ref.name).lane,laneOf(first));$('undo').click();
 assert.equal(clips(),3);
});
ok('séquence sans chevauchement : les répétitions comptent aussi',()=>{
 const a={...tracks[0],at:0,repeat:3,every:.18};
 const b={...model('bip',.18),lane:laneOf(a)};
 assert.equal(acceptClip(b,[a]),false);assert.equal(acceptClip({...b,at:.65},[a]),true);
 assert.equal(acceptClip({...a,every:.001},[]),false);
});
ok('un clip exactement bord à bord reste autorisé et peut être supprimé seul',()=>{
 const first=tracks[1],group=lanes().find(x=>laneOf(x[0])===laneOf(first));
 const at=first.at+len(first);insertOnLane(catalogue[0],group,at);
 assert.equal(clips(),4);const t=track();dropClip(t);assert.equal(clips(),3);assert.equal(lanes().length,3);
 $('undo').click();$('undo').click();
});
ok('pic de voix : des clips successifs ne se cumulent pas',()=>{
 const a=model('bip',0),b=model('bip',len(a)),c=model('bip',.001);
 assert.equal(peakVoices([a,b]),1);assert.equal(peakVoices([a,c]),2);
});
ok('enveloppe : attaque, déclin/niveau et fin de tenue agissent sur les bons paramètres',()=>{
 const v=[...ZZFX_DEFAULTS];v[3]=.1;v[18]=.05;v[4]=.2;v[17]=.65;
 const a=adjustEnvelope(v,'attack',.04,.2),d=adjustEnvelope(v,'decay',.03,-.15),t=adjustEnvelope(v,'sustain',.07,.2);
 near(a[3],.14);near(a[18],.05);near(a[17],.65);
 near(d[18],.08);near(d[17],.5);near(d[4],.2);
 near(t[4],.27);near(t[5],v[5]);near(t[17],.65);near(v[3],.1);
 const cap=adjustEnvelope(v,'decay',100,-100);near(cap[18],PARAM_INFO.decay.max);near(cap[17],0);
 assert(envelopeSummary(v).includes('Tenue 200 ms à 65 %'));
});
ok('les trois poignées sont visibles et le geste manuel ne valide qu’au relâchement',()=>{
 const v=[...ZZFX_DEFAULTS];v[3]=.08;v[4]=.4;let applied=[];
 const g=envelope(v,(p,id)=>applied.push([p,id]));const svg=g.chart.children[0],nodes=svg.children.filter(x=>x.attributes['data-envelope']);
 assert.deepEqual(nodes.map(x=>x.attributes['data-envelope']),['attack','decay','sustain']);
 const attack=nodes[0],evt=(x,y)=>({button:0,pointerId:6,clientX:x,clientY:y,preventDefault(){},stopPropagation(){}});
 attack.onpointerdown(evt(100,50));attack.onpointermove(evt(145,50));attack.onpointermove(evt(165,50));
 assert.equal(applied.length,0);assert(g.chart.children[1].textContent.includes('Attaque'));
 attack.onpointerup(evt(165,50));assert.equal(applied.length,1);assert.equal(applied[0][1],'attack');assert(applied[0][0][3]>v[3]);
});
ok('l’annulation du pointeur restaure les valeurs et le clavier règle le niveau',()=>{
 let called=[];const v=[...ZZFX_DEFAULTS],g=envelope(v,(p,id)=>called.push([p,id])),d=g.chart.children[0].children.find(x=>x.attributes['data-envelope']==='decay');
 const evt=(x,y)=>({button:0,pointerId:9,clientX:x,clientY:y,preventDefault(){},stopPropagation(){}});
 d.onpointerdown(evt(100,20));d.onpointermove(evt(120,50));d.onpointercancel();d.onpointerup(evt(120,50));
 assert.equal(called.length,0);assert.equal(g.chart.children[1].textContent,envelopeSummary(v));
 d.onkeydown({key:'ArrowDown',shiftKey:true,preventDefault(){},stopPropagation(){}});assert.equal(called.length,1);near(called[0][0][17],.9);
});
ok('l’enveloppe chiffrée est dans Expert ; les quatre réglages de caractère sont visibles sans doublon',()=>{
 const root=get('inspector'),details=root.children.find(x=>x.children?.some(n=>n?.textContent==='Réglages experts'));
 assert(details);const params=node=>[...new Set(node.children.flatMap(n=>n?.dataset?.param?[n.dataset.param]:n?.children?params(n):[]))];
 const main=params({children:root.children.filter(n=>n!==details)}), advanced=params(details);
 assert.deepEqual(main,['shape','frequency','noise','slide','modulation','filter','bitCrush']);
 for(const knob of ['attack','decay','sustain','release'])assert(advanced.includes(knob));
 assert(advanced.every(knob=>!main.includes(knob)));
 assert.equal(new Set([...advanced,...main]).size,ZZFX_PARAMS.length);
});
cursor=.45;await play();
ok('reprise au milieu : offset positif puis autres lectures normales',()=>{assert(playing);assert(starts.length>=2);assert(starts[0][1]>.10);assert.equal(starts.at(-1)[1],0);assert(gains.some(g=>g[0]==='ramp'&&g[1]===0))});
pause();
ok('export compact avec recettes et paramètres de montage',()=>{const data=documentData();assert.equal(data.tracks.length,3);assert.equal(data.tracks[0].repeat,3);assert(data.tracks[1].cutEnd>0);assert(data.tracks[1].fadeOut>0)});
`;
try{await import('data:text/javascript;base64,'+Buffer.from(js+'\n'+test).toString('base64'))}catch(error){console.error(error.name+': '+error.message);process.exitCode=1}





