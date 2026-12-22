import { random } from './grid-games';

export type Op = 'F' | 'L' | 'R' | 'B';
interface Board { size: number; walls: boolean[]; burst: boolean }
export interface Pose { cell: number; direction: number }
export interface MicroRound extends Board {
  start: Pose;
  goal: number;
  limit: number;
}
export const symbols = { F: '↑', L: '↶', R: '↷', B: '⇈' };

function move(board: Board, pose: Pose, op: Op, trail?: number[]): Pose | undefined {
  const { size, walls } = board;
  const { direction } = pose;
  if (op === 'L' || op === 'R') return { ...pose, direction: (direction + (op === 'L' ? 3 : 1)) % 4 };
  if (op === 'B' && !board.burst) return;
  let cell = pose.cell;
  // B advances while the next square is clear, at most one board width.
  for (let n = 0; n < (op === 'B' ? size - 1 : 1); n++) {
    const x = cell % size + [1, 0, -1, 0][direction]!;
    const y = Math.floor(cell / size) + [0, 1, 0, -1][direction]!;
    if (x < 0 || y < 0 || x >= size || y >= size || walls[y * size + x]) break;
    cell = y * size + x;
    trail?.push(cell);
  }
  if (cell !== pose.cell) return { cell, direction };
}

// Breadth first, one visit per (cell, heading). The first visit to any cell
// yields its shortest program. Never put a witness in the room or player state.
function routes(board: Board, start: Pose) {
  const queue = [{ pose: start, program: [] as Op[] }];
  const seen = new Set([start.cell * 4 + start.direction]);
  const shortest = new Map<number, Op[]>([[start.cell, []]]);
  const ops: Op[] = board.burst ? ['F', 'L', 'R', 'B'] : ['F', 'L', 'R'];
  for (let i = 0; i < queue.length; i++) {
    const { pose, program } = queue[i]!;
    for (const op of ops) {
      const next = move(board, pose, op);
      if (!next) continue;
      const key = next.cell * 4 + next.direction;
      if (seen.has(key)) continue;
      seen.add(key);
      const path = [...program, op];
      queue.push({ pose: next, program: path });
      if (!shortest.has(next.cell)) shortest.set(next.cell, path);
    }
  }
  return shortest;
}

export function microRound(level: number, seed: number, useFallback = false) {
  const next = random(seed);
  const size = [4, 5, 6, 6, 7, 7][level + 1]!;
  const target = [3, 5, 7, 6, 8, 10][level + 1]!;
  const burst = level >= 2;
  for (let attempt = useFallback ? 12 : 0; attempt <= 12; attempt++) {
    const fallback = attempt === 12;
    const walls = Array.from({ length: size * size }, (_, i) => {
      const row = Math.floor(i / size);
      return fallback ? row % 2 === 1 && i % size !== (row % 4 === 1 ? size - 1 : 0) : next() < 0.27;
    });
    const start = fallback ? { cell: level === 0 ? 1 : 0, direction: 0 } : { cell: Math.floor(next() * walls.length), direction: Math.floor(next() * 4) };
    walls[start.cell] = false;
    if (!walls.some(Boolean)) continue;
    const board = { size, walls, burst };
    const candidates = [...routes(board, start)].filter(([, path]) => path.length === target && (!burst || path.includes('B')));
    if (!candidates.length) continue;
    const [goal, witness] = candidates[Math.floor(next() * candidates.length)]!;
    return { round: { ...board, start, goal, limit: target }, witness };
  }
  throw new Error('Aucun parcours Microcode');
}

export function execute(round: MicroRound, program: readonly Op[]) {
  let pose = round.start;
  const trail = [pose.cell];
  for (let i = 0; i < program.length; i++) {
    if (i >= round.limit) return { pose, trail, error: 'Mémoire pleine', won: false };
    const next = move(round, pose, program[i]!, trail);
    if (!next) return { pose, trail, error: 'Obstacle au pas ' + (i + 1), won: false };
    pose = next;
  }
  return { pose, trail, error: '', won: pose.cell === round.goal };
}
