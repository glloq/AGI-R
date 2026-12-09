import test from 'node:test';
import assert from 'node:assert/strict';
import {buildCapsule,samplePose} from './capsule-v4.mjs';
import {createStart,stepStart,transferEnergy} from './start-flow.mjs';
test('reference geometry / facade and full poses',()=>{
 const closed=buildCapsule();const decor=buildCapsule({variant:'decor'});
 assert.equal(decor.triangles,30);
 assert.equal(closed.triangles,114);
 for(const face of closed.faces)assert.ok(face.p.every(([x,y,z])=>Math.abs(x)<=.571&&y>=-1e-8&&y<=.901&&Math.abs(z)<=.601));
 for(const mode of ['facade','full']){
   const p=samplePose(mode,1,80);const m=buildCapsule({pose:p});
   assert.ok(m.faces.some(f=>f.part==='lamp'));assert.ok(m.faces.some(f=>f.part==='gauge'));
   assert.ok(m.vertices.every(Number.isFinite));assert.ok(m.triangles<250);
 }
 assert.equal(samplePose('facade',1).lift,0);assert.equal(samplePose('facade',1).angle,0);
 assert.equal(samplePose('full',1).lift,48);assert.equal(samplePose('full',1).angle,68);
});
test('start gate, charge conservation, camera and capability fallback',()=>{
 for(const opening of ['facade','full']){
   let s=createStart({opening,capacity:500,reserve:500,energy:0});
   assert.equal(stepStart(s,1).state.phase,'await-start');
   s=stepStart(s,1.6,{start:true}).state;assert.equal(s.phase,'charging');
   assert.equal(stepStart(s,1,{bothContacts:false}).state.energy,0);
   for(let i=0;i<80;i++)s=stepStart(s,.1,{bothContacts:true}).state;
   assert.equal(s.phase,'exit');assert.ok(Math.abs(s.energy-500)<1e-6);assert.ok(Math.abs(s.reserve)<1e-6);
   assert.equal(s.camera,opening==='facade'?'first-person':'third-person');
   const result=stepStart(s,.1,{exitClear:true,permittedModes:['compact','tall','humanoid'],availableModes:['compact','tall'],fits:m=>m!=='compact'});
   assert.ok(result.events.includes('robot.request-mode:tall'));assert.equal(result.state.phase,'playing');
 }
});
test('depleted reserve and interrupted docking',()=>{
 let s=createStart({capacity:100,reserve:20});
 s=stepStart(s,2,{forward:true}).state;
 s=stepStart(s,8,{bothContacts:true}).state;
 assert.equal(s.phase,'blocked-energy');assert.equal(s.energy,20);
 assert.equal(transferEnergy({capacity:100,energy:20,reserve:80},2,false).amount,0);
 assert.equal(transferEnergy({capacity:100,energy:20,reserve:80},8,true).energy,100);
});
