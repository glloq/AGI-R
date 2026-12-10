import { isGesture, type ExpressionId } from '../../content/gesture-ids';
import type { ScreenView } from '../../runtime/console-screen';
import { h } from './dom';

type Motion = typeof import('../../rendering/console/motion');
let motionModule: Promise<Motion> | undefined;

/**
 * Animated preview of the console face in the « Terminaux » page (lot TF-2, docs/71): the same
 * motion and painter as the game screen, on a small canvas, so the author sees an expression or a
 * gesture as the player will. It draws only while something moves (at the face's own cadence),
 * then stops; nothing runs while the preview rests.
 */
export function facePreview(idle: ExpressionId | undefined) {
  const canvas = h('canvas', { className: 'term-face-preview', width: 256, height: 176 });
  canvas.dataset.termFacePreview = '';
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', 'Aperçu du visage');
  const start = performance.now();
  const seconds = () => (performance.now() - start) / 1000;
  let api: Motion | undefined;
  let motion: InstanceType<Motion['FaceMotion']> | undefined;
  let view: ScreenView = { mode: 'face', face: 'neutral' };
  let timer = 0;
  let until = 0;

  const draw = () => {
    timer = 0;
    if (!api || !motion || !paint || !marks) return;
    const t = seconds();
    api.track(motion, view, t);
    const frame = motion.frame(t);
    const painter = api.paintFaceFrame;
    paint.paintConsoleScreen(canvas, view, true, (g, cx, cy, size, color) => painter(g, frame, cx, cy, size, color, marks!));
    canvas.dataset.termFacePreview = view.gesture?.id ?? view.face ?? '';
    if (canvas.isConnected && (motion.moving(t) || t < until)) timer = window.setTimeout(draw, 1000 / api.FACE_RATE);
  };
  let paint: typeof import('../../rendering/console/paint') | undefined;
  let marks: typeof import('../../rendering/console/face-painter')['drawMark'] | undefined;

  /** Shows an expression, or plays a gesture from now. */
  const play = (face: ExpressionId | undefined) => {
    const t = seconds();
    const rest = idle && !isGesture(idle) ? idle : 'neutral';
    view = face && isGesture(face)
      ? { mode: 'face', face: rest, gesture: { id: face, at: t } }
      : { mode: 'face', face: face && !isGesture(face) ? face : rest };
    until = t + (face && isGesture(face) && api ? api.gestureLength(face) + 0.5 : 1);
    if (timer) window.clearTimeout(timer);
    draw();
  };

  motionModule ??= import('../../rendering/console/motion');
  void Promise.all([motionModule, import('../../rendering/console/paint'), import('../../rendering/console/face-painter')]).then(([loaded, painter, faces]) => {
    api = loaded;
    paint = painter;
    marks = faces.drawMark;
    motion = new loaded.FaceMotion();
    play(idle);
  });
  return { canvas, play };
}
