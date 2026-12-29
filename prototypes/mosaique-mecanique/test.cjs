'use strict';
// Run with Node: node prototypes/mosaique-mecanique/test.cjs
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const html = fs.readFileSync(path.join(__dirname, 'AGI-R-Puzzle-Rotatif.html'), 'utf8');
const scripts = [...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)].map(m => m[1]);
scripts.forEach(s => new vm.Script(s));
const sandbox = vm.createContext({});
function test() {
  const assert = (yes, label) => { if (!yes) throw Error(label); };
  let total = 0, singles = 0;
  for (let level = 0; level < 4; level++) for (let seed = 0; seed < 256; seed++) {
    const s = createPuzzle(level, seed), seen = new Set(); total++;
    assert(JSON.stringify(s) === JSON.stringify(createPuzzle(level, seed)), 'seed must repeat');
    for (const p of s.pieces) {
      if (p.cells.length === 1) singles++;
      const remaining = new Set(p.cells.map(c=>key(...c)));
      const stack = [p.cells[0]]; remaining.delete(key(...stack[0]));
      while (stack.length) {
        const [x,y] = stack.pop();
        for (const [dx,dy] of dirs) {
          const k=key(x+dx,y+dy);
          if (remaining.delete(k)) stack.push([x+dx,y+dy]);
        }
      }
      assert(!remaining.size, 'disconnected shape');
      assert(!canPlace(s,p,[-20,0]), 'out of bounds');
      assert(!canPlace(s,p,[20,0]), 'out of bounds');
      assert(JSON.stringify(rotate(p.cells,4)) === JSON.stringify(p.cells), 'rotation cycle');
      p.rotation = p.solutionTurn;
      assert(canPlace(s,p,p.home), 'invalid generated solution');
      p.at = p.home;
      for (const [x,y] of rotate(p.cells,p.rotation)) {
        const k=key(x+p.at[0],y+p.at[1]);
        assert(!seen.has(k),'overlap'); seen.add(k);
      }
    }
    assert(solved(s) && seen.size===s.board.length, 'not solved');
    const p=s.pieces[0], before=p.at; p.at=null;
    assert(!solved(s),'incomplete accepted');
    assert(canPlace(s,p,before),'could not return piece');
  }
  return {puzzles:total,singleCellPieces:singles};
}
console.log(vm.runInContext(scripts[0]+';('+test.toString()+')()',sandbox));
