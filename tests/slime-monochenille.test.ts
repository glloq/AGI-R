import { describe, expect, it } from 'vitest';
import { buildSlimeGeometry, buildSlimeTread, SLIME_TRIANGLES, type SlimeLod } from '../src/rendering/slime/model';
import { advanceSlimeTread, chooseSlimeLod, projectedSlimeDiameter, sampleSlimeJump, SLIME_JUMPS } from '../src/rendering/slime/motion';
import { SlimeBatch, type SlimeRenderState } from '../src/rendering/slime/batch';
import { InstancedMesh } from 'three';
import { makeSlimeJumpClip } from '../src/content/slime-jump';
import { clipSchema } from '../src/content/animation/schema';
import { createSlimePose, updateSlimePose } from '../src/rendering/slime/pose';

describe('slime monochenille', () => {
  for (const lod of [0,1] as const) {
    it(`keeps the approved triangle budget, outward faces and live vertices (LOD ${lod})`, () => {
      const {vertices,indices} = buildSlimeGeometry(lod);
      expect(indices.length/3).toBe(SLIME_TRIANGLES[lod]);
      expect(new Set(indices).size).toBe(vertices.length/8);
      expect([...vertices].every(Number.isFinite)).toBe(true);
      for (let i=0;i<indices.length;i+=3) {
        const a=indices[i]!*8,b=indices[i+1]!*8,c=indices[i+2]!*8;
        const ux=vertices[b]!-vertices[a]!,uy=vertices[b+1]!-vertices[a+1]!,uz=vertices[b+2]!-vertices[a+2]!;
        const vx=vertices[c]!-vertices[a]!,vy=vertices[c+1]!-vertices[a+1]!,vz=vertices[c+2]!-vertices[a+2]!;
        const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;
        expect(Math.hypot(nx,ny,nz)).toBeGreaterThan(0.00001);
        expect(nx*vertices[a+3]!+ny*vertices[a+4]!+nz*vertices[a+5]!).toBeGreaterThan(0);
      }
    });
  }
  it('uses a deterministic whole-width tread with both black edges', () => {
    const p = buildSlimeTread();
    expect(p.length).toBe(64*64*4);
    expect(p).toEqual(buildSlimeTread());
    for (let y=0;y<64;y++) {
      for (const x of [0,1,62,63]) {
        const i=(y*64+x)*4;
        expect([...p.subarray(i,i+4)]).toEqual([17,17,20,255]);
      }
    }
    expect(new Set(p).size).toBeGreaterThan(8);
  });
  for (const kind of ['small','big'] as const) {
    it(`has the requested continuous ${kind} jump and volume-preserving visual squash`, () => {
      const profile = SLIME_JUMPS[kind];
      const peak = sampleSlimeJump(kind,profile.charge+Math.sqrt(2*profile.height/9.81));
      expect(peak.height).toBeCloseTo(profile.height,9);
      expect(sampleSlimeJump(kind,0).height).toBe(0);
      expect(sampleSlimeJump(kind,peak.total+1)).toMatchObject({height:0,sx:1,sy:1,airborne:false});
      for (let i=0;i<100;i++) {
        const s=sampleSlimeJump(kind,i*peak.total/99);
        expect(s.sx*s.sx*s.sy).toBeCloseTo(1,9);
        expect(s.height).toBeGreaterThanOrEqual(0);
      }
    });
  }
  it('emits schema-valid additive clips with zero start/end and exclusive jump groups', () => {
    for (const kind of ['small','big'] as const) {
      const clip=makeSlimeJumpClip('slime-'+kind,'slime-one',kind,'slime-one-jumps');
      expect(clipSchema.safeParse(clip).success).toBe(true);
      expect(clip.exclusive).toEqual({group:'slime-one-jumps',policy:'refuse'});
      const track=clip.tracks[0];
      if (!track||track.type!=='keys') throw new Error('missing altitude');
      expect(track.blend).toBe('add');
      expect(track.keys[0]!.v).toEqual([0,0,0]);
      expect(track.keys.at(-1)!.v).toEqual([0,0,0]);
      expect(Math.max(...track.keys.map(k=>(k.v as number[])[1]!))).toBeCloseTo(SLIME_JUMPS[kind].height,9);
    }
  });
  it('scrolls by signed displacement, not on teleport or blocked movement', () => {
    const f=advanceSlimeTread(.3,.02),b=advanceSlimeTread(f,-.02);
    expect(b).toBeCloseTo(.3);
    expect(advanceSlimeTread(.3,500,.35,true)).toBeCloseTo(.3);
    expect(advanceSlimeTread(.3,0)).toBeCloseTo(.3);
  });
  it('uses projected size hysteresis and allows critical clues to lock detail', () => {
    expect(chooseSlimeLod(42,0)).toBe(0);
    expect(chooseSlimeLod(42,1)).toBe(1);
    expect(chooseSlimeLod(35,0)).toBe(1);
    expect(chooseSlimeLod(48,1)).toBe(0);
    expect(chooseSlimeLod(2,1,true)).toBe(0);
    expect(projectedSlimeDiameter(.35,2,550,Math.PI/4)).toBeCloseTo(232.37,1);
  });
  it('adapts an authoritative world pose without adding a second jump', () => {
    const pose=createSlimePose('slime');
    updateSlimePose(pose,{x:2,y:4,z:6,yaw:0,diameter:80,travel:0,jump:'big',jumpElapsed:0});
    expect(pose.y).toBe(4);
    updateSlimePose(pose,{x:2,y:4,z:6,yaw:0,diameter:20,travel:0,jump:'big',jumpElapsed:.12,gazeX:.3});
    expect(pose.y).toBeLessThan(4);
    expect(pose.lod).toBe(1);
    expect(pose.gazeX).toBe(0);
    updateSlimePose(pose,{x:2,y:4,z:6,yaw:0,diameter:20,travel:0,forceDetail:true,gazeX:.3});
    expect(pose.lod).toBe(0);
    expect(pose.gazeX).toBe(.3);
    expect(pose.y).toBe(4);
  });
  it('shares actual Three buffers, changes only dirty buffers and maps IDs across LODs', () => {
    const batch = new SlimeBatch(3);
    const make = (id: string,lod: SlimeLod): SlimeRenderState =>
      ({id,lod,x:0,y:.35,z:0,yaw:0,lean:0,sx:1,sy:1,phase:.2,gazeX:0,gazeY:0,blink:1});
    const a=make('a',0),b=make('b',1),c=make('c',1);
    const meshes=batch.root.children as InstancedMesh[];
    expect(meshes).toHaveLength(4);
    for (const i of [0,2]) {
      expect(meshes[i]!.geometry).toBe(meshes[i+1]!.geometry);
      expect(meshes[i]!.instanceMatrix).toBe(meshes[i+1]!.instanceMatrix);
    }
    expect(meshes[0]!.material).toBe(meshes[2]!.material);
    batch.update([a,b,{...c,visible:false}]);
    expect(meshes.map(m=>m.count)).toEqual([1,1,1,1]);
    expect(batch.entityId(1,0)).toBe('b');
    const versions=meshes.map(m=>m.instanceMatrix.version);
    batch.update([a,b,{...c,visible:false}]);
    expect(meshes.map(m=>m.instanceMatrix.version)).toEqual(versions);
    batch.update([{...a,lod:1},b,c]);
    expect(meshes.map(m=>m.count)).toEqual([0,0,3,3]);
    expect(batch.entityId(1,0)).toBe('a');
    expect(batch.entityId(0,0)).toBeUndefined();
    batch.setOutline(false);
    expect(meshes[3]!.visible).toBe(false);
    expect(() => batch.update([a,b,c,a])).toThrow(RangeError);
    batch.dispose();
    batch.dispose();
    expect(batch.root.children).toHaveLength(0);
  });
});
