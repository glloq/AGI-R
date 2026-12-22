import { batch, mirrors, trace } from './circuits';

const canvas = document.querySelector('canvas')!;
const g = canvas.getContext('2d')!;
const controls = document.querySelectorAll('select');
const buttons = document.querySelectorAll('button');
const output = document.querySelector('output')!;
let seed = 19, cursor = 12, moves = 0, errors = 0, won = false, cms = false;
let board = mirrors(3, seed), lot = batch(3, seed);
const green = '#92ffba', amber = '#ffcf79';
function box(x: number, y: number, w: number, h: number, color: string) {
  g.fillStyle = color;
  g.fillRect(x, y, w, h);
}
function chip(i: number, x: number, y: number) {
  const fault = lot.faults.get(i);
  const right = lot.right[i];
  box(x - 26, y - 28, 52, 56, '#245454');
  box(x + (right ? 10 : -18), y - 25, 8, 5, '#fff');
  for (const side of [-1, 1]) for (const dy of [-12, 0, 12]) {
    box(x + side * 18 - 5, y + dy - 3, 10, 6, fault === 2 && dy === 0 && side === 1 ? '#245454' : '#f5d29c');
  }
  box(x - 15, y - 18, 30, 36, '#101926');
  box(x + (right !== (fault === 1) ? 5 : -12), y - 14, 7, 7, '#fff');
  if (fault === 3) box(x - 22, y - 12, 6, 12, '#f5d29c');
}
function render(feedback = '') {
  const ink = cms ? amber : green;
  box(0, 0, 480, 360, '#091818');
  for (let i = 0; i < 30; i++) {
    const x = 80 + i % 6 * 64, y = 52 + Math.floor(i / 6) * 64;
    if (cursor === i) box(x - 31, y - 31, 62, 62, ink);
    box(x - 28, y - 28, 56, 56, cms ? '#203944' : '#14342c');
    if (cms) chip(i, x, y);
    else if (board.tiles.has(i)) {
      const sign = board.tiles.get(i) ? 1 : -1;
      for (let k = -5; k <= 5; k++) box(x + 4*k - 3, y + sign*4*k - 3, 6, 6, ink);
    } else box(x - 2, y - 2, 4, 4, '#487568');
  }
  if (!cms) {
    const ray = trace(board.tiles, board.exit);
    won = ray.won;
    box(18, 172, 20, 16, ink);
    box(442, 38 + board.exit * 64, 24, 28, ink);
    if (!won) box(442, 44 + board.exit * 64, 18, 16, '#091818');
    g.beginPath();
    for (const p of ray.points) g.lineTo(80 + p[0]! * 64, 52 + p[1]! * 64);
    g.strokeStyle = ink;
    g.lineWidth = 3;
    g.stroke();
  } else won = !lot.faults.size;
  output.value = 'Lot ' + seed + ' · ' + (won ? 'Validé' : cms ? lot.faults.size + ' défaut(s)' : 'Signal absent')
    + (cms ? ' · Erreurs ' + errors : ' · Rotations ' + moves) + (feedback ? ' — ' + feedback : '');
}
function reset() {
  const level = controls[1]!.selectedIndex + 1;
  cms = controls[0]!.selectedIndex === 1;
  board = mirrors(level, seed);
  lot = batch(level, seed);
  cursor = cms ? 0 : 12;
  moves = errors = 0;
  document.querySelector('#guide')!.textContent = cms
    ? 'Répare les puces défectueuses. Les deux repères blancs doivent être alignés. Chaque côté doit avoir trois pattes séparées.'
    : 'Oriente les miroirs pour relier la source de gauche au capteur creux de droite. Chaque activation retourne un miroir.';
  render();
  canvas.focus();
}
function act() {
  if (won) return;
  if (cms) {
    const fault = lot.faults.get(cursor);
    if (!fault) errors++;
    lot.faults.delete(cursor);
    render(['Puce conforme', 'Polarité corrigée', 'Patte restaurée', 'Pont retiré'][fault ?? 0]);
  } else if (board.tiles.has(cursor)) {
    board.tiles.set(cursor, !board.tiles.get(cursor));
    moves++;
    render();
  } else render('Case vide');
}
canvas.onkeydown = e => {
  const delta = new Map([['ArrowLeft', -1], ['ArrowRight', 1], ['ArrowUp', -6], ['ArrowDown', 6]]).get(e.key);
  if (delta) { cursor = (cursor + delta + 30) % 30; render(); }
  else if (e.key === 'Enter' || e.key === ' ') { if (!e.repeat) act(); }
  else return;
  e.preventDefault();
};
canvas.onclick = e => {
  const col = Math.floor((e.offsetX * 480 / canvas.clientWidth - 48) / 64);
  const row = Math.floor((e.offsetY * 360 / canvas.clientHeight - 20) / 64);
  if (col < 0 || col >= 6 || row < 0 || row >= 5) return;
  cursor = row * 6 + col;
  act();
};
controls.forEach(control => { control.onchange = reset; });
buttons[0]!.onclick = reset;
buttons[1]!.onclick = () => { seed++; reset(); };
reset();
