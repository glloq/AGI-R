/*
 * Lot TABLES-3 (docs/194): the matter of the puzzle tables. Hollows, bevelled pieces, glass, mirrors,
 * lamps and light, all in plain canvas, drawn only when the board changes: no picture to load.
 */
import { mix } from '../mini-games/stage';

type G = CanvasRenderingContext2D;
export type Point = readonly [number, number];

/** The path of a box with round corners (its top left corner, its size). */
export function round(g: G, x: number, y: number, w: number, h: number, r: number) {
  const c = Math.min(r, w / 2, h / 2);
  g.beginPath();
  g.moveTo(x + c, y);
  g.arcTo(x + w, y, x + w, y + h, c);
  g.arcTo(x + w, y + h, x, y + h, c);
  g.arcTo(x, y + h, x, y, c);
  g.arcTo(x, y, x + w, y, c);
  g.closePath();
}
/** From `top` to `bottom`, down the box. */
export function shade(g: G, y: number, h: number, top: string, bottom: string) {
  const down = g.createLinearGradient(0, y, 0, y + h);
  down.addColorStop(0, top);
  down.addColorStop(1, bottom);
  return down;
}
/** A hollow in the board, centred: dark at the top where its edge casts a shadow. */
export function hollow(g: G, x: number, y: number, w: number, h: number, edge = '#ffffff22', r = 7) {
  round(g, x - w / 2, y - h / 2, w, h, r);
  g.fillStyle = shade(g, y - h / 2, h, '#0000008c', '#0000003d');
  g.fill();
  g.strokeStyle = edge;
  g.lineWidth = 1.5;
  g.stroke();
}
/** A box in relief, centred: its shadow on the board, its body, the light on its upper edge. */
export function block(g: G, x: number, y: number, w: number, h: number, color: string, r = 6) {
  const left = x - w / 2, top = y - h / 2;
  round(g, left, top + 3, w, h, r);
  g.fillStyle = '#00000059';
  g.fill();
  round(g, left, top, w, h, r);
  g.fillStyle = shade(g, top, h, mix(color, '#ffffff', 0.16), mix(color, '#000000', 0.34));
  g.fill();
  g.strokeStyle = mix(color, '#000000', 0.62);
  g.lineWidth = 1.5;
  g.stroke();
  g.fillStyle = '#ffffff4d';
  g.fillRect(left + r, top + 1.5, w - 2 * r, 1.5);
}
/** A ray of light: its glow, its colour, its bright heart. */
export function ray(g: G, points: readonly Point[], color: string, width = 4) {
  g.lineCap = g.lineJoin = 'round';
  g.setLineDash([]);
  for (const [wide, tone, alpha] of [[width * 4, color, 0.13], [width * 2.2, color, 0.3], [width, color, 1], [width * 0.35, '#ffffff', 0.85]] as const) {
    g.beginPath();
    points.forEach(([x, y], at) => at ? g.lineTo(x, y) : g.moveTo(x, y));
    g.strokeStyle = tone;
    g.lineWidth = wide;
    const before = g.globalAlpha;
    g.globalAlpha = before * alpha;
    g.stroke();
    g.globalAlpha = before;
  }
}
/** Light spreading round a point. */
export function glow(g: G, x: number, y: number, r: number, color: string, alpha = 0.55) {
  const around = g.createRadialGradient(x, y, 0, x, y, r), before = g.globalAlpha;
  around.addColorStop(0, color);
  around.addColorStop(1, `${color.slice(0, 7)}00`);
  g.globalAlpha = before * alpha;
  g.fillStyle = around;
  g.fillRect(x - r, y - r, 2 * r, 2 * r);
  g.globalAlpha = before;
}
/** A round lens in a metal ring: a lamp, a receiver, a button. */
export function lens(g: G, x: number, y: number, r: number, color: string, ring = '#8d9aa5', width = 4) {
  g.beginPath();
  g.arc(x, y, r + width / 2, 0, Math.PI * 2);
  g.fillStyle = '#0b1016';
  g.fill();
  g.strokeStyle = ring;
  g.lineWidth = width;
  g.stroke();
  const inside = g.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
  inside.addColorStop(0, mix(color, '#ffffff', 0.55));
  inside.addColorStop(0.55, color);
  inside.addColorStop(1, mix(color, '#000000', 0.35));
  g.beginPath();
  g.arc(x, y, r - 0.5, 0, Math.PI * 2);
  g.fillStyle = inside;
  g.fill();
}
/** A mirror on its round foot, seen from above: the silvered glass, its dark back. `slope` 1: « \ », −1: « / ». */
export function mirror(g: G, x: number, y: number, r: number, slope: number, half = false) {
  if (half) {
    // A cube of glass cut across: half the light goes through.
    round(g, x - r, y - r, 2 * r, 2 * r, 4);
    g.fillStyle = shade(g, y - r, 2 * r, '#bfe6ff66', '#5aa6d833');
    g.fill();
    g.strokeStyle = '#a9dcff';
    g.lineWidth = 1.5;
    g.stroke();
  } else {
    g.beginPath();
    g.arc(x, y + 2, r * 0.62, 0, Math.PI * 2);
    g.fillStyle = '#00000059';
    g.fill();
    g.beginPath();
    g.arc(x, y, r * 0.6, 0, Math.PI * 2);
    g.fillStyle = shade(g, y - r * 0.6, r * 1.2, '#7b8b99', '#3b4752');
    g.fill();
    g.strokeStyle = '#1a222a';
    g.lineWidth = 1.5;
    g.stroke();
  }
  const bar = (off: number, color: string, width: number) => {
    g.beginPath();
    g.moveTo(x - r, y - slope * r + off);
    g.lineTo(x + r, y + slope * r + off);
    g.strokeStyle = color;
    g.lineWidth = width;
    g.lineCap = 'round';
    g.setLineDash([]);
    g.stroke();
  };
  if (half) { bar(0, '#a9dcffb3', 5); bar(-1, '#ffffffcc', 1.5); return; }
  bar(1.5, '#0b1016', 10);
  bar(0, '#9db3c4', 6.5);
  bar(-1, '#f4fbff', 3);
}
/** A pane of coloured glass in its frame. */
export function glass(g: G, x: number, y: number, w: number, h: number, color: string) {
  round(g, x - w / 2, y - h / 2 + 3, w, h, 5);
  g.fillStyle = '#00000059';
  g.fill();
  round(g, x - w / 2, y - h / 2, w, h, 5);
  g.fillStyle = shade(g, y - h / 2, h, '#94a2ae', '#4b5762');
  g.fill();
  g.strokeStyle = '#141b22';
  g.lineWidth = 1.5;
  g.stroke();
  const [iw, ih] = [w - 9, h - 9];
  round(g, x - iw / 2, y - ih / 2, iw, ih, 3);
  g.fillStyle = shade(g, y - ih / 2, ih, mix(color, '#ffffff', 0.22), mix(color, '#000000', 0.28));
  g.fill();
  // The light that slides on the pane.
  g.save();
  g.clip();
  g.beginPath();
  g.moveTo(x - iw / 2, y); g.lineTo(x + iw * 0.05, y - ih / 2); g.lineTo(x + iw * 0.35, y - ih / 2); g.lineTo(x - iw / 2, y + ih * 0.32);
  g.closePath();
  g.fillStyle = '#ffffff47';
  g.fill();
  g.restore();
}
/** A black box a wall of the board is made of, with its cross-shaped screw. */
export function wallBlock(g: G, x: number, y: number, w: number, h: number, color = '#56636f') {
  block(g, x, y, w, h, color, 5);
  const r = Math.min(w, h) * 0.13;
  g.beginPath();
  g.arc(x, y, r * 1.5, 0, Math.PI * 2);
  g.fillStyle = '#00000059';
  g.fill();
  g.strokeStyle = '#ffffff40';
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(x - r, y - r); g.lineTo(x + r, y + r);
  g.stroke();
}
