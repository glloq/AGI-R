/** G2 stamped plates and inspection probe, drawn directly in logical pixels. */
export function plate(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color = '#425b6c') {
  g.fillStyle = color; g.fillRect(x, y, w, h);
  g.fillStyle = '#ffffff52'; g.fillRect(x, y, w, 2); g.fillRect(x, y + 2, 2, h - 4);
  g.fillStyle = '#08141f88'; g.fillRect(x, y + h - 3, w, 3); g.fillRect(x + w - 3, y, 3, h - 3);
  if (w > 24 && h > 20) {
    g.fillRect(x + 4, y + 4, 3, 3); g.fillRect(x + w - 8, y + h - 8, 3, 3);
  }
}

export function probe(g: CanvasRenderingContext2D, x: number, y: number, r: number, shield = false) {
  g.beginPath(); g.arc(x, y, r, 0, 2 * Math.PI);
  g.fillStyle = '#62ebff'; g.fill();
  g.strokeStyle = shield ? '#ffffff' : '#08141f'; g.lineWidth = shield ? 4 : 2; g.stroke();
  g.fillStyle = '#08141f'; g.fillRect(x - r * 0.65, y - r * 0.35, r * 1.3, r * 0.7);
  g.fillStyle = '#ffffff'; g.fillRect(x, y - 2, 4, 4);
}
