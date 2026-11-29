/** Two gratings superimposed on the captured image. Rendered only when the input changes. */
export function paintMoire(canvas: HTMLCanvasElement, image: HTMLCanvasElement, angle: number) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return false;
  canvas.width = image.width;
  canvas.height = image.height;
  ctx.drawImage(image, 0, 0);
  const diagonal = Math.hypot(canvas.width, canvas.height);
  const pitch = Math.max(8, Math.round(canvas.width / 48));
  function grating(rotation: number, spacing: number, ink: string) {
    ctx!.save();
    ctx!.translate(canvas.width / 2, canvas.height / 2);
    ctx!.rotate(rotation);
    ctx!.fillStyle = ink;
    for (let x = -diagonal; x <= diagonal; x += spacing) {
      ctx!.fillRect(x, -diagonal, spacing * 0.46, 2 * diagonal);
    }
    ctx!.restore();
  }
  grating(0, pitch, 'rgba(255,255,240,0.65)');
  grating(angle, pitch * 1.07, 'rgba(0,0,0,0.65)');
  return true;
}
