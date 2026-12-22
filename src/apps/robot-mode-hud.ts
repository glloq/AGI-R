import { ROBOT_MODE_KEYS, robotModeCatalog } from '../content/capability-catalog';
import type { RobotModeId } from '../content/robot-modes';
import { capabilityGlyph, ensureCapabilitySprite } from './capability-sprite';

/**
 * Robot mode selector (ADR 0092): one icon per mode the level allows (compact tank, tall tank,
 * humanoid), the current one lit; next to the capability bar, in the same style and sprite.
 * Hidden when the level allows a single mode (nothing to choose). A click asks for the mode (the
 * World decides); M takes the next one. Written only when the allowed modes or the mode change.
 */
export function mountRobotModeHud(host: HTMLElement, pick: (mode: RobotModeId) => void, toggleArms: () => void) {
  ensureCapabilitySprite(host.ownerDocument);
  const group = document.createElement('div');
  group.className = 'robot-modes';
  group.dataset.modeSelector = '';
  group.setAttribute('role', 'radiogroup');
  group.setAttribute('aria-label', 'Mode du robot');
  group.hidden = true;
  const buttons = new Map<RobotModeId, { button: HTMLButtonElement; state: HTMLElement }>();
  for (const descriptor of robotModeCatalog) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'robot-mode';
    button.dataset.robotMode = descriptor.id;
    button.setAttribute('role', 'radio');
    button.setAttribute('aria-label', descriptor.label);
    // The canvas keeps the keyboard: a click must not take the focus from it.
    button.tabIndex = -1;
    button.addEventListener('pointerdown', event => event.preventDefault());
    button.addEventListener('click', () => pick(descriptor.id));
    const tip = document.createElement('span');
    tip.className = 'capability-tip';
    tip.setAttribute('role', 'tooltip');
    const state = Object.assign(document.createElement('span'), { className: 'capability-tip-state' });
    tip.append(
      Object.assign(document.createElement('b'), { textContent: descriptor.label }), state,
      Object.assign(document.createElement('span'), { className: 'capability-tip-keys', textContent: `Touche : ${robotModeCatalog.indexOf(descriptor) + 1} (${ROBOT_MODE_KEYS})` }),
    );
    button.append(capabilityGlyph(descriptor.glyph, 'capability-glyph'), tip);
    group.append(button);
    buttons.set(descriptor.id, { button, state });
  }
  // RIG-12 (greg 2026-12-22): under the modes, the arms out or stowed, as R does.
  const armsGroup = Object.assign(document.createElement('div'), { className: 'robot-modes robot-arms', hidden: true });
  const arms = Object.assign(document.createElement('button'), { type: 'button', className: 'robot-mode', tabIndex: -1 });
  arms.dataset.armsToggle = '';
  arms.setAttribute('aria-label', 'Bras');
  arms.addEventListener('pointerdown', event => event.preventDefault());
  arms.addEventListener('click', toggleArms);
  const armsTip = Object.assign(document.createElement('span'), { className: 'capability-tip' });
  armsTip.setAttribute('role', 'tooltip');
  const armsState = Object.assign(document.createElement('span'), { className: 'capability-tip-state' });
  armsTip.append(
    Object.assign(document.createElement('b'), { textContent: 'Bras' }), armsState,
    Object.assign(document.createElement('span'), { className: 'capability-tip-keys', textContent: 'Touche : R' }),
  );
  arms.append(capabilityGlyph('arms', 'capability-glyph'), armsTip);
  armsGroup.append(arms);
  host.append(group, armsGroup);
  let shown = '';
  let armsShown: 'in' | 'out' | undefined;

  return {
    /** The level's modes and the current one; returns whether the page was written. */
    set(allowed: readonly RobotModeId[], current: RobotModeId) {
      const key = `${allowed.join(',')}|${current}`;
      if (key === shown) return false;
      shown = key;
      group.hidden = allowed.length < 2;
      for (const [id, { button, state }] of buttons) {
        const on = id === current;
        button.hidden = !allowed.includes(id);
        button.dataset.state = on ? 'active' : 'available';
        button.setAttribute('aria-checked', String(on));
        state.textContent = on ? 'Mode actuel' : 'Disponible';
      }
      return true;
    },
    /** The arms out, stowed (`in`), or no button (no gripper here); returns whether the page was written. */
    setArms(state: 'in' | 'out' | undefined) {
      if (state === armsShown) return false;
      armsShown = state;
      armsGroup.hidden = !state;
      arms.dataset.state = state === 'out' ? 'active' : 'available';
      arms.setAttribute('aria-pressed', String(state === 'out'));
      armsState.textContent = state === 'out' ? 'Sortis (G : saisir)' : 'Rangés';
      return true;
    },
    /** Shown modes, as `id` or `id:active` (browser tests, diagnostics). */
    describe() {
      if (group.hidden) return '';
      return [...buttons].filter(([, entry]) => !entry.button.hidden)
        .map(([id, entry]) => (entry.button.dataset.state === 'active' ? `${id}:active` : id)).join(' ');
    },
    dispose() {
      group.remove();
      armsGroup.remove();
    },
  };
}
