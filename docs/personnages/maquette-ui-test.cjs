/* eslint-disable @typescript-eslint/no-require-imports */
/* Test de la logique de la maquette uniquement, DOM minimal ; ni navigateur, ni moteur AGI-R. */
const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');const source=fs.readFileSync(path.join(__dirname,'maquette-ui-v1.html'),'utf8').match(/<script>([\s\S]*?)<\/script>/)[1];
const els={main:{innerHTML:''},status:{textContent:''},right:{innerHTML:''},left:{innerHTML:''}};
const c=vm.createContext({document:{getElementById:id=>els[id],addEventListener:()=>{}},console});vm.runInContext(source,c);
const run=a=>vm.runInContext(a,c),d=a=>run('dispatch('+JSON.stringify(a)+')');
function check(test,msg){if(!run(test))throw Error(msg)}
function contains(el,t){if(!els[el].innerHTML.includes(t))throw Error('missing '+el+': '+t)}
function absent(el,t){if(els[el].innerHTML.includes(t))throw Error('unexpected '+el+': '+t)}
contains('main','Aspirateur 01');contains('main','Plan · coordonnées relatives');absent('main','R-01 dessus');contains('right','120°/s');
d('point:0');contains('right','Point 1');run("writeLocal('leg:0:speed',.5);render()");check("route().legs[0].speed===.5",'leg');d('inherit:leg:0:speed');check("route().legs[0].speed===undefined",'inherit');
let n=run('route().points.length');d('add-point');check('route().points.length==='+ (n+1),'add');d('remove-point:'+n);check('route().points.length==='+n,'remove');
run("route().legs[2]={speed:.9}");d('remove-point:1');check('route().legs[1].speed===.9','leg remap');
d('place');check('placing','trace mode');run('addPoint([1,0,1]);render()');check("!placing && route().points.at(-1)[0]===1",'trace point');
run('while(route().points.length<12) addPoint([route().points.length/10,0,-1])');check('route().points.length===12','max prev');d('add-point');check('route().points.length===12','max');
d('sub:Suivre et porter');absent('main','data-action="task:carry"');d('task:follow');contains('right','S’arrête à');absent('right','id="task-load"');d('task:carry');check("route().task==='follow'",'illegal carry');
d('mode:Réactions');d('fsm');check('route().fsm','vacuum optional FSM');d('mode:Mouvements');d('sub:Suivre et porter');d('task:none');check("route().task==='follow'",'fsm dependency');
d('actor:agv');contains('main','R-01 dessus');contains('right','100°/s');d('sub:Suivre et porter');d('task:carry');contains('right','80 kg');contains('right','id="task-load"');
d('actor:pallet');contains('main','R-01 dessus');d('sub:Suivre et porter');d('task:carry');contains('right','300 kg');
d('actor:truck');absent('main','R-01 dessus');d('sub:Suivre et porter');d('task:carry');contains('right','300 kg');d('actor:drone');contains('right','160°/s');contains('main','1,2');
d('actor:dog');d('sub:Gestes et regard');contains('main','Canaux de mouvement');d('channel:Pattes');contains('right','Pattes');d('mode:Réactions');d('transition:0');contains('right','Accompagne');d('view:Schéma');contains('main','Patrouille');
d('actor:r01');d('mode:Mouvements');d('sub:Conduite');d('form:Compact');contains('right','Profil : Compact');run("draft['r01:Compact:Vitesse avant']=1.6;right()");contains('right','surcharge locale');
d('actor:clerk');absent('main','data-action="sub:Déplacement"');d('mode:Diagnostic');contains('main','Non observé');d('actor:vacuum');d('mode:Mouvements');d('sub:Mouvements du modèle');contains('main','Tourelle');contains('main','Brosse');
console.log('OK: 14 groupes de vérification logique (sélection, droits par modèle, édition route, héritage, limite et remappage points, tâche, FSM prérequis, variantes, articulations, R-01 et diagnostic).');
