/**
 * Whether the finger is this machine's main pointer (docs/142): a phone or a tablet, not a PC with a
 * touch screen. `hover: none` is not asked: some Android phones (several Samsung ones) say they can
 * hover. A small touch screen counts even when its browser claims a mouse (« Version pour ordinateur »).
 */
export function fingerDriven(): boolean {
  if (typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches) return true;
  return typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0 && typeof screen !== 'undefined' && Math.min(screen.width, screen.height) <= 600;
}
