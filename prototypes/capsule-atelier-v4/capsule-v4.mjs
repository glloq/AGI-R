// Reference geometry derived from the validated V4 HTML, in metres, Y up, exit +Z.
// Not the native AGI-R renderer: use the tagged faces and transforms to build persistent kit meshes.
export const dimensions=Object.freeze({width:1.14,depth:1.20,height:0.90,hingeY:0.78});
export const anchors=Object.freeze({dock:[0,0.15,-0.14],exit:[0,0,0.75],frontCamera:[0,0.85,2.4],contacts:[[-0.26,0.151,-0.14],[0.26,0.151,-0.14]]});
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const ease=t=>t*t*(3-2*t);
export function samplePose(mode,progress,charge=80){
  if(!['closed','facade','full'].includes(mode))throw new Error('Unknown capsule pose');
  const t=clamp(progress,0,1);
  if(mode==='closed')return {lift:0,angle:0,flap:0,charge:clamp(charge,0,100)};
  if(mode==='facade')return {lift:0,angle:0,flap:100*ease(t),charge:clamp(charge,0,100)};
  return {lift:48*ease(clamp(t/.65,0,1)),angle:68*ease(clamp((t-.12)/.88,0,1)),flap:55*ease(clamp((t-.08)/.76,0,1)),charge:clamp(charge,0,100)};
}
export function buildCapsule({variant='tech',pose=samplePose('closed',0)}={}){
  if(!['tech','decor','stack'].includes(variant))throw new Error('Unknown capsule variant');
  const state=pose;let part='base';
const add=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i]),mul=(a,n)=>a.map(v=>v*n),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>mul(a,1/(Math.hypot(...a)||1));
const hex=h=>[0,2,4].map(i=>parseInt(h.slice(i,i+2),16)/255);const C={cream:hex('d8d2bf'),orange:hex('de792d'),dark:hex('343c42'),black:hex('20272b'),steel:hex('8c999d'),rubber:hex('22292d'),gold:hex('d9a83b'),green:hex('89e45d'),off:hex('34463d'),amber:hex('f6b34c')};let verts=[],tris=0,polys=[];const id=p=>p;const light=unit([-.45,.85,.58]);
function face(points,color,T=id,em=false){let p=points.map(T),n=unit(cross(sub(p[1],p[0]),sub(p[2],p[0]))),s=em?1: .54+.43*Math.max(0,dot(n,light));let co=mul(color,s);polys.push({p,co,n,part});for(let i=1;i<p.length-1;i++){for(let q of [p[0],p[i],p[i+1]])verts.push(...q,...co);tris++}}
function prismY(x,y,z,w,h,d,b,col,T=id,em=false){b=Math.max(0,Math.min(b,w/2-.001,d/2-.001));let q=b?[[ -w/2+b,-d/2],[w/2-b,-d/2],[w/2,-d/2+b],[w/2,d/2-b],[w/2-b,d/2],[-w/2+b,d/2],[-w/2,d/2-b],[-w/2,-d/2+b]]:[[-w/2,-d/2],[w/2,-d/2],[w/2,d/2],[-w/2,d/2]];let lo=q.map(([a,c])=>[x+a,y-h/2,z+c]),hi=q.map(([a,c])=>[x+a,y+h/2,z+c]);face(lo,col,T,em);face([...hi].reverse(),col,T,em);for(let i=0;i<q.length;i++){let j=(i+1)%q.length;face([lo[i],hi[i],hi[j],lo[j]],col,T,em)}}
const box=(x,y,z,w,h,d,c,T=id,e=false)=>prismY(x,y,z,w,h,d,0,c,T,e);
function beam(a,b,w,d,c){let y=unit(sub(b,a)),x=unit(cross(y,[0,0,1]));if(Math.hypot(...x)<.1)x=[1,0,0];let z=cross(x,y),mid=mul(add(a,b),.5);box(0,0,0,w,Math.hypot(...sub(b,a)),d,c,p=>add(mid,add(mul(x,p[0]),add(mul(y,p[1]),mul(z,p[2])))))}
const W=1.14,D=1.20,H0=.90,Y=.78;
function stripeFront(x0,x1,y0,y1,z,T=id,col=C.orange){let q=[[x0,y0,z],[x1,y0,z],[x1,y1,z],[x0,y1,z]];face(z<-.5?q.reverse():q,col,T)}
function exteriorMarks(T=id){ // Aplats, pas de pièces en surépaisseur physique.
  stripeFront(-.57,.57,.035,.15,.6006,T,C.dark);
  stripeFront(-.38,.38,.20,.245,.6006,T);
  for(let sign of [-1,1]){let x=sign*.5706;let p=[[x,.035,-.60],[x,.035,.60],[x,.15,.60],[x,.15,-.60]];face(sign>0?p.reverse():p,C.dark,T);}
  stripeFront(-.57,.57,.035,.15,-.6006,T,C.dark);
}
function seam(y,zShift=0,T=id){let color=C.steel;stripeFront(-.57,.57,y,y+.009,.6006+zShift,T,color);let q=[[-.57,y,-.6006+zShift],[-.57,y+.009,-.6006+zShift],[.57,y+.009,-.6006+zShift],[.57,y,-.6006+zShift]];face(q,color,T);for(let sign of [-1,1]){let x=sign*.5706,p=[[x,y,-.60+zShift],[x,y,.60+zShift],[x,y+.009,.60+zShift],[x,y+.009,-.60+zShift]];face(sign>0?p.reverse():p,color,T);}}
function decorBox(T=id){box(0,.45,0,W,H0,D,C.cream,T);exteriorMarks(T);seam(.781,0,T);}

function model(){verts=[];tris=0;polys=[];
const groundTris=0;
if(variant==='decor'){part='decor';decorBox();return tris-groundTris;}
if(variant==='stack'){for(let i=0;i<2;i++)for(let j=0;j<2;j++)for(let k=0;k<2;k++)decorBox(p=>add(p,[(i-.5)*W,k*H0,(j-.5)*D]));return tris-groundTris;}
let a=-state.angle*Math.PI/180,H=state.lift/100,py=Y+H,pz=-.60;
let T=([x,y,z])=>[x,py+y*Math.cos(a)-z*Math.sin(a),pz+y*Math.sin(a)+z*Math.cos(a)];
let f=-state.flap*Math.PI/180;
let F=([x,y,z])=>T([x,y*Math.cos(f)-z*Math.sin(f),1.20+y*Math.sin(f)+z*Math.cos(f)]);
// Socle : deux flancs pleins, fond plein et plancher avec pente intégrée.
for(let sign of [-1,1]){box(sign*.525,Y/2,0,.09,Y,D,C.cream);let x=sign*.5706;let p=[[x,.035,-.60],[x,.035,.60],[x,.15,.60],[x,.15,-.60]];face(sign>0?p.reverse():p,C.dark);stripeFront(sign<0?-.57:.48,sign<0?-.48:.57,.035,.15,.6006,id,C.dark);}
box(0,Y/2,-.55,.96,Y,.10,C.cream);
stripeFront(-.57,.57,.035,.15,-.6006,id,C.dark);
box(0,.075,-.17,.96,.15,.66,C.dark);
// Rampe fixe contenue dans le volume : aucun débord en plan.
{let x=.48,z0=.16,z1=.60,y0=.15,y1=.012;let p=[[-x,0,z0],[x,0,z0],[x,y0,z0],[-x,y0,z0],[-x,0,z1],[x,0,z1],[x,y1,z1],[-x,y1,z1]];
face([p[7],p[6],p[2],p[3]],C.dark);face([p[0],p[4],p[5],p[1]],C.dark);face([p[0],p[1],p[2],p[3]],C.dark);face([p[4],p[7],p[6],p[5]],C.dark);face([p[0],p[3],p[7],p[4]],C.dark);face([p[1],p[5],p[6],p[2]],C.dark);
for(let t of [.32,.66]){let z=z0+(z1-z0)*t;let y=z=>y0+(y1-y0)*(z-z0)/(z1-z0)+.001;face([[-.40,y(z+.025),z+.025],[.40,y(z+.025),z+.025],[.40,y(z),z],[-.40,y(z),z]],C.steel);}}
// Contacts affleurants : 2 triangles chacun.
for(let x of [-.26,.26])face([[x-.11,.151,-.30],[x-.11,.151,.02],[x+.11,.151,.02],[x+.11,.151,-.30]],C.gold);
part='lid';
// Capot et façade indépendants. Les bords externes restent exactement dans l'enveloppe fermée.
box(0,.06,.60,W,.12,D,C.cream,T);seam(.001,.60,T);
part='facade';
box(0,-.39,-.025,.96,.78,.05,C.cream,F);
stripeFront(-.48,.48,-.745,-.63,.0006,F,C.dark);stripeFront(-.38,.38,-.58,-.535,.0006,F,C.orange);
if(state.flap>1 || state.angle>1){part='lamp';face([[-.30,-.52,-.0506],[.30,-.52,-.0506],[.30,-.56,-.0506],[-.30,-.56,-.0506]],hex('ffe4b2'),F,true);}
part='gauge';
// Jauge intérieure : aplats sans volume. Disparait lorsque la caisse est fermée.
if(state.angle>0.1||H>.001||state.flap>1){const G=(state.angle<.1&&H<.001)?([x,y,z])=>F([x,-.18-(z-.54),-.05+y]):T;face([[-.24,-.001,.54],[.24,-.001,.54],[.24,-.001,.78],[-.24,-.001,.78]],C.dark,G);for(let i=0;i<5;i++){let x=-.205+i*.083,k=clamp((state.charge-i*20)/20,0,1);face([[x,-.002,.59],[x+.071,-.002,.59],[x+.071,-.002,.73],[x,-.002,.73]],C.off,G,true);if(k>0)face([[x,-.003,.59],[x+.071*k,-.003,.59],[x+.071*k,-.003,.73],[x,-.003,.73]],state.charge<=20?hex('f06a52'):C.green,G,true);}}
part='actuators';
// Aucun creux, aucun cylindre caché. Seule la longueur émergente est générée.
for(let x of [-.525,.525]){if(H>.002)box(x,Y+H/2,-.55,.045,H,.045,C.steel);let A=[x,.29,-.40],B=T([x,0,.34]);if(B[1]>Y+.012){let M=add(A,mul(sub(B,A),(Y-A[1])/(B[1]-A[1])));beam(M,B,.034,.034,C.steel);}}
return tris-groundTris;}

  const triangles=model();
  return {triangles,vertices:Float32Array.from(verts),faces:polys};
}
