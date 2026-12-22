import { describe,expect,it } from 'vitest';
import { runSlimeDecisionBudget,SLIME_DECISION_BUDGET } from '../src/runtime/slime-scheduler';

describe('slime decision scheduler',()=>{
  it('admits at most eight full decisions per tick with no starvation',()=>{
    const queue={cursor:0};
    const done=new Uint8Array(128);
    for(let i=0;i<16;i++){
      const count=runSlimeDecisionBudget(queue,128,()=>true,index=>{done[index]!++;});
      expect(count).toBe(SLIME_DECISION_BUDGET);
    }
    expect([...done].every(n=>n===1)).toBe(true);
    expect(queue.cursor).toBe(0);
  });
  it('scans at most one full list and does not waste budget on sleepers',()=>{
    const queue={cursor:127};
    let checked=0;
    const visited:number[]=[];
    const count=runSlimeDecisionBudget(queue,128,i=>{checked++;return i===2||i===3;},i=>visited.push(i));
    expect(count).toBe(2);
    expect(checked).toBe(128);
    expect(visited).toEqual([2,3]);
  });
  it('handles count changes, empty room and disabled budget',()=>{
    const queue={cursor:99};
    expect(runSlimeDecisionBudget(queue,0,()=>true,()=>{throw Error('empty');})).toBe(0);
    expect(queue.cursor).toBe(0);
    expect(runSlimeDecisionBudget(queue,10,()=>true,()=>{throw Error('disabled');},0)).toBe(0);
    expect(queue.cursor).toBe(0);
    const visited:number[]=[];
    runSlimeDecisionBudget({cursor:99},3,()=>true,i=>visited.push(i),2);
    expect(visited).toEqual([0,1]);
  });
});
