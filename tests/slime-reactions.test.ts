import { describe,expect,it } from 'vitest';
import { createSlimeReactions,sampleSlimeCommand,updateSlimeStatus,SLIME_COMMAND,SLIME_STATUS } from '../src/runtime/slime-reactions';

describe('slime reaction edges',()=>{
  it('accepts a held jump only on the rising edge, even if the world refuses it',()=>{
    const s=createSlimeReactions();
    expect(sampleSlimeCommand(s,SLIME_COMMAND.smallJump,true)).toBe(SLIME_COMMAND.smallJump);
    for(let i=0;i<60;i++) expect(sampleSlimeCommand(s,SLIME_COMMAND.smallJump,true)).toBe(0);
    expect(sampleSlimeCommand(s,0,true)).toBe(0);
    expect(sampleSlimeCommand(s,SLIME_COMMAND.smallJump,true)).toBe(SLIME_COMMAND.smallJump);
  });
  it('does not queue commands during disable, or on restoring high signals',()=>{
    const s=createSlimeReactions();
    expect(sampleSlimeCommand(s,SLIME_COMMAND.bigJump,false)).toBe(0);
    expect(sampleSlimeCommand(s,SLIME_COMMAND.bigJump,true)).toBe(0);
    const restored=createSlimeReactions(s.levels,s.status);
    expect(sampleSlimeCommand(restored,SLIME_COMMAND.bigJump,true)).toBe(0);
  });
  it('prioritizes mutually exclusive edges without replaying the losing ones',()=>{
    const s=createSlimeReactions();
    expect(sampleSlimeCommand(s,7,true)).toBe(SLIME_COMMAND.returnHome);
    expect(sampleSlimeCommand(s,7,true)).toBe(0);
    sampleSlimeCommand(s,0,true);
    expect(sampleSlimeCommand(s,3,true)).toBe(SLIME_COMMAND.bigJump);
  });
  it('only emits status transitions, including falling edges',()=>{
    const s=createSlimeReactions();
    const flags=SLIME_STATUS.detected|SLIME_STATUS.contact;
    expect(updateSlimeStatus(s,flags)).toBe(flags);
    for(let i=0;i<100;i++) expect(updateSlimeStatus(s,flags)).toBe(0);
    expect(updateSlimeStatus(s,SLIME_STATUS.contact)).toBe(SLIME_STATUS.detected);
    expect(updateSlimeStatus(s,0)).toBe(SLIME_STATUS.contact);
  });
});
