import { animationCues } from '../../content/animation/schema';
import { cueLabels, robotActionLabels } from '../../content/animation/words';
import { capabilityCatalog } from '../../content/capability-catalog';
import { capabilityOpLabels, capabilityOps } from '../../content/level-settings';
import type { Step } from '../../content/reactions';
import type { Room } from '../../content/room';
import { button, el } from './reaction-dom';
import { robotDefault, robotVerbs } from './reaction-step-fields';

const normalize = (words: string) => words.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');

/** The picker still owns insertion, timing, validation and undo. Generate concrete choices
 * only during search. The action names and defaults come from the same fields as the card. */
export function actionSearch(menu: HTMLElement, room: Room, add: (step: Step, label: string) => void) {
  const search = el('input', { type: 'search', placeholder: 'Action, capacité, son…', 'aria-label': 'Chercher une action' });
  const result = el('div', { class: 'rx-picker-grid', hidden: '' });
  const message = el('output');
  const groups = [...menu.querySelectorAll<HTMLElement>('.rx-picker-group')];
  const items = [...menu.querySelectorAll<HTMLElement>('[data-rx-pick]')].map(item => ({
    item, words: normalize((item.closest('.rx-picker-group')?.querySelector('h6')?.textContent ?? '') + ' ' + item.textContent),
  }));
  menu.querySelector('.rx-picker-head')!.append(search);
  menu.append(result, message);
  search.oninput = () => {
    const terms = normalize(search.value.trim()).split(/\s+/).filter(Boolean);
    const match = (words: string) => terms.every(term => words.includes(term));
    for (const { item, words } of items) item.hidden = !match(words);
    for (const group of groups) group.hidden = !group.querySelector('[data-rx-pick]:not([hidden])');
    result.replaceChildren();
    function offer(label: string, step: Step) {
      if (!match(normalize(label))) return;
      result.append(button(label, { role: 'menuitem', class: 'rx-pick', 'data-rx-pick': 'specific' }, () => add(step, label)));
    }
    if (terms.length) {
      for (const capability of capabilityCatalog) for (const op of capabilityOps) {
        offer('Capacité · ' + capabilityOpLabels[op] + ' · ' + capability.label, { do: 'capability', capability: capability.id, op });
      }
      for (const verb of robotVerbs) {
        if (verb === 'gesture' && !room.animations?.gestures?.length) continue;
        if (verb === 'interact' && !room.entities.length) continue;
        offer('Robot R-01 · ' + robotActionLabels[verb], { do: 'robot', action: robotDefault(verb, room) });
      }
      for (const cue of animationCues) offer('Son · ' + cueLabels[cue], { do: 'sound', cue });
      for (const clip of room.animations?.clips ?? []) offer('Animation · ' + clip.label + ' · ' + clip.id, { do: 'play', clip: clip.id });
      for (const camera of room.animations?.cameras ?? []) offer('Caméra · ' + camera.label + ' · ' + camera.id,
        { do: 'shot', camera: camera.id, framing: 'medium', seconds: 2 });
    }
    result.hidden = !result.childElementCount;
    message.textContent = result.hidden && !items.some(({ item }) => !item.hidden) ? 'Aucune action trouvée.' : '';
  };
}
