/** Dev-only integration harness for the actual Three renderer. No import by the game. */
import {
  AmbientLight, Color, DirectionalLight, Mesh, MeshStandardMaterial, PerspectiveCamera,
  PlaneGeometry, Scene, Vector3, WebGLRenderer,
} from 'three';
import { SlimeBatch, type SlimeRenderState } from '../../src/rendering/slime/batch';
import { advanceSlimeTread, chooseSlimeLod, projectedSlimeDiameter, sampleSlimeJump, type SlimeJumpKind } from '../../src/rendering/slime/motion';
import { SLIME_RADIUS } from '../../src/rendering/slime/model';

function element<T extends HTMLElement>(id: string): T {
  return document.getElementById(id) as T;
}
const count = element<HTMLSelectElement>('count');
const quality = element<HTMLSelectElement>('lod');
const fps = element<HTMLSelectElement>('fps');
const ink = element<HTMLInputElement>('ink');
const canvas = element<HTMLCanvasElement>('canvas');
const info = element<HTMLSpanElement>('info');
const renderer = new WebGLRenderer({canvas,antialias:false,powerPreference:'low-power'});
renderer.setPixelRatio(Math.min(1,devicePixelRatio));
const scene = new Scene();
scene.background = new Color(0xd6d2c8);
scene.add(new AmbientLight(0xffffff,1.8));
const sun = new DirectionalLight(0xffffff,2.1);
sun.position.set(-3,6,5);
scene.add(sun);
const floor = new Mesh(new PlaneGeometry(100,100),new MeshStandardMaterial({color:0xb8b5a9,roughness:1}));
floor.rotation.x = -Math.PI/2;
scene.add(floor);
const camera = new PerspectiveCamera(45,1,.05,80);
const batch = new SlimeBatch();
scene.add(batch.root);
const entries: SlimeRenderState[] = Array.from({length:128},(_,i)=>({
  id:String(i),lod:0,x:0,y:SLIME_RADIUS,z:0,yaw:0,lean:0,sx:1,sy:1,phase:0,gazeX:0,gazeY:0,blink:1,
}));
const active: SlimeRenderState[] = [];
const viewPoint = new Vector3();
let jumpStart = -100, jump: SlimeJumpKind = 'small', time = 0, last = 0, next = 0;
const startJump = (kind: SlimeJumpKind) => {
  jump=kind; jumpStart=time;
};
element('small').onclick=()=>startJump('small');
element('big').onclick=()=>startJump('big');
let rendered = 0, since = performance.now(), measured = 0;
function frame(now: number): void {
  requestAnimationFrame(frame);
  const interval = 1000/Number(fps.value);
  if (!last) {last=now-interval;next=now;}
  if (now+1<next) return;
  const dt = Math.min(.09,(now-last)/1000);
  time+=dt;last=now;next=Math.max(next+interval,now);
  const width=canvas.clientWidth,height=canvas.clientHeight;
  const dpr=renderer.getPixelRatio();
  if (canvas.width!==Math.floor(width*dpr)||canvas.height!==Math.floor(height*dpr)) {
    renderer.setSize(width,height,false);
    camera.aspect=width/Math.max(1,height);
    camera.updateProjectionMatrix();
  }
  const n=Number(count.value),columns=Math.ceil(Math.sqrt(n)),extent=columns*1.35;
  camera.position.set(n===1?1.15:extent*.73,n===1?1.0:extent*.96,n===1?2.45:extent*1.05);
  camera.lookAt(0,n===1?.4:0,0);
  camera.updateMatrixWorld();
  active.length=0;
  let tris=0;
  for (let i=0;i<n;i++) {
    const e=entries[i]!;
    const p=sampleSlimeJump(jump,time-jumpStart);
    const previousX=e.x,previousZ=e.z;
    e.x=(i%columns-(columns-1)/2)*1.35+Math.sin(time*1.2+i)*.16;
    e.z=(Math.floor(i/columns)-(Math.ceil(n/columns)-1)/2)*1.35+Math.cos(time*1.2+i)*.16;
    e.yaw=-time*.4+i*.2;
    e.phase=advanceSlimeTread(e.phase,(e.x-previousX)*Math.sin(e.yaw)+(e.z-previousZ)*Math.cos(e.yaw));
    e.sx=i===0?p.sx:1;e.sy=i===0?p.sy:1;
    e.y=(i===0?p.height:0)+SLIME_RADIUS*1.038*e.sy;
    e.gazeX=i===0?Math.sin(time*1.2)*.22:0;
    viewPoint.set(e.x,e.y,e.z).applyMatrix4(camera.matrixWorldInverse);
    e.lod=quality.value==='auto'?chooseSlimeLod(projectedSlimeDiameter(SLIME_RADIUS,-viewPoint.z,canvas.height,Math.PI/4),e.lod):quality.value==='0'?0:1;
    tris+=e.lod===0?168:80;
    active.push(e);
  }
  batch.setOutline(ink.checked);
  batch.update(active);
  renderer.render(scene,camera);
  rendered++;
  if (now-since>=1000) {measured=Math.round(rendered*1000/(now-since));rendered=0;since=now;}
  info.textContent=`${n} balles · ${tris} tris · ${renderer.info.render.calls} appels (sol inclus) · ${measured} FPS`;
}
requestAnimationFrame(frame);
