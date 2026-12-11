/**
 * Controls are documented for AZERTY. Letter and digit keys are read by physical position so the
 * same hand placement works on QWERTY (WASD drives, Q switches view, 1–3 choose the robot's
 * mode, HJ-3) and on layouts without Latin letters. The digits are read as digits on AZERTY too
 * (no Maj): 1, 2, 3 above the driving keys.
 */
const physical: Readonly<Record<string, string>> = {
  KeyW: 'z', KeyA: 'q', KeyS: 's', KeyD: 'd', KeyQ: 'a', Digit1: '1', Digit2: '2', Digit3: '3',
};
export function controlKey(event: Pick<KeyboardEvent, 'code' | 'key'>) {
  return physical[event.code] ?? event.key.toLowerCase();
}
