import { CanvasTexture, SRGBColorSpace } from 'three';

export function makeWallFinish() {
  const panel = document.createElement('canvas');
  panel.width = 128;
  panel.height = 128;
  const ctx = panel.getContext('2d')!;
  ctx.fillStyle = '#b9c5c9';
  ctx.fillRect(0, 0, 128, 128);
  for (let row = 0; row < 4; row++) {
    ctx.fillStyle = row % 2 ? '#b5c1c6' : '#c6ced0';
    ctx.fillRect(0, row * 32 + 1, 128, 29);
    ctx.fillStyle = '#758188';
    ctx.fillRect(0, row * 32 + 30, 128, 2);
    for (let column = 0; column < 4; column++) {
      const x = column * 32 + (row % 2) * 16;
      ctx.fillRect(x, row * 32, 1, 31);
      ctx.fillStyle = '#9aa9ad';
      ctx.fillRect(x + 3, row * 32 + 5, 2, 2);
      ctx.fillStyle = '#758188';
    }
  }
  let noise = 17;
  ctx.fillStyle = '#ffffff28';
  for (let i = 0; i < 1600; i++) {
    noise = (Math.imul(noise, 1664525) + 1013904223) >>> 0;
    ctx.fillRect(noise >>> 25, (noise >>> 9) & 127, 1, 1);
  }
  const texture = new CanvasTexture(panel);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}
