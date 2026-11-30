/**
 * Controls are documented for AZERTY. Letter and digit keys are read by physical position so the
 * same hand placement works on QWERTY (WASD drives, Q switches view, 1–4 move the head) and on
 * layouts without Latin letters.
 */
const physical: Readonly<Record<string, string>> = {
  KeyW: 'z', KeyA: 'q', KeyS: 's', KeyD: 'd', KeyQ: 'a', Digit1: '&', Digit2: 'é', Digit3: '"', Digit4: "'",
};
export function controlKey(event: Pick<KeyboardEvent, 'code' | 'key'>) {
  return physical[event.code] ?? event.key.toLowerCase();
}
