import { cipherShare, CIPHER_HEIGHT, CIPHER_WIDTH } from '../runtime/visual-cipher';

export function paintCipher(
  canvas: HTMLCanvasElement, image: HTMLCanvasElement, photoCode: string | undefined,
  reader: { code: string; glyph: '4' | '7' }, angle: number,
) {
  const context = canvas.getContext('2d');
  if (!context) return false;
  canvas.width = image.width;
  canvas.height = image.height;
  context.drawImage(image, 0, 0);
  const size = Math.min(canvas.height * 0.75 / CIPHER_HEIGHT, canvas.width * 0.75 / CIPHER_WIDTH);
  const width = CIPHER_WIDTH * size;
  const height = CIPHER_HEIGHT * size;

  context.save();
  context.translate(canvas.width / 2, canvas.height / 2);
  context.fillStyle = '#fff';
  context.fillRect(-width / 2, -height / 2, width, height);
  context.beginPath();
  context.rect(-width / 2, -height / 2, width, height);
  context.clip();
  function drawShare(ctx: CanvasRenderingContext2D, share: number[]) {
    ctx.fillStyle = '#000';
    for (const [index, mask] of share.entries()) {
      const x = (index % CIPHER_WIDTH) * size - width / 2;
      const y = Math.floor(index / CIPHER_WIDTH) * size - height / 2;
      for (let bit = 0; bit < 4; bit++) {
        if (mask & (1 << bit)) ctx.fillRect(x + (bit % 2) * size / 2, y + (bit >> 1) * size / 2, size / 2, size / 2);
      }
    }
  }
  drawShare(context, cipherShare(photoCode ?? 'photo-sans-indice'));
  context.rotate(angle);
  drawShare(context, cipherShare(reader.code, reader.glyph));
  context.restore();
  return true;
}
