import type { Room } from '../../content/room';
import type { Step, Trigger } from '../../content/reactions';
import { objectActions, objectTriggers } from '../../content/reaction-words';
import { builtinBehaviours } from '../../content/builtin-logic';
import { button, el } from './reaction-dom';

export interface AbilitiesHost {
  room(): Room | undefined;
  selected(): string | undefined;
  /** A new reaction started by the trigger, or doing the action, the author picked. */
  create(mode: 'when' | 'do', chosen: { readonly when?: Trigger; readonly step?: Step }): void;
  /** Its own behaviour is set in « Construire »: opens the object there. */
  build(id: string): void;
}

/** Ready-made starts that need no object (« Toujours disponibles »). */
const general: readonly [string, Trigger][] = [
  ['Quand le niveau commence', { on: 'level-starts' }],
  ['Toutes les 30 s', { on: 'every', seconds: 30 }],
  ['Quand tous les objectifs sont atteints', { on: 'objectives-done' }],
];

/**
 * « Capacités » (AUTO-3, docs/97): what the selected object can signal (« Quand il… »), what it can
 * be made to do (« Le commander »), and what it does by itself (read only, set in « Construire »).
 * One click starts the reaction with that part already chosen; its card opens in the centre.
 */
export function mountAbilities(root: HTMLElement, host: AbilitiesHost, signal: AbortSignal) {
  root.classList.add('auto-abilities');
  let lastRoom: Room | undefined;
  let lastId: string | undefined;
  const chips = (title: string, kind: string, items: readonly HTMLElement[]) => items.length
    ? el('div', { class: 'ability-group', 'data-ability-group': kind }, el('p', { class: 'logic-summary-head', text: title }), el('div', { class: 'logic-new' }, ...items))
    : undefined;
  function render() {
    const room = host.room();
    const id = host.selected();
    lastRoom = room;
    lastId = id;
    const parts: (HTMLElement | undefined)[] = [];
    const entity = id === undefined ? undefined : room?.entities.find(item => item.id === id);
    if (!room) { root.replaceChildren(); return; }
    if (!entity) {
      parts.push(el('p', { class: 'logic-help', text: 'Choisissez un objet (vue 3D, Arborescence ou Logique) : ce qu’il signale, ce qu’il sait faire et ce qu’il fait seul s’affichent ici. Un clic crée la réaction déjà remplie.' }));
    } else {
      parts.push(el('p', { class: 'logic-summary-title', text: `« ${entity.label} »` }));
      const starts = objectTriggers(entity, room).map(choice => draggable(button('Quand il ' + choice.label, { 'data-ability-when': choice.value, title: 'Nouvelle réaction qui part de cet objet (clic, ou glisser dans le graphe)' }, () => host.create('when', { when: choice.make() })), 'when', { when: choice.make() }));
      const does = objectActions(room, entity).map(choice => draggable(button(choice.label, { 'data-ability-do': choice.value, title: 'Nouvelle réaction qui commande cet objet (clic, ou glisser dans le graphe)' }, () => host.create('do', { step: choice.make() })), 'do', { step: choice.make() }));
      const name = (other: string) => room.entities.find(item => item.id === other)?.label ?? other;
      const own = builtinBehaviours([entity], name)[0];
      parts.push(chips('Il signale (Quand…)', 'when', starts), chips('Il sait faire (Faire…)', 'do', does));
      if (own) {
        parts.push(el('div', { class: 'ability-group', 'data-ability-group': 'builtin' },
          el('p', { class: 'logic-summary-head', text: 'Il fait seul (intégré)' }),
          ...own.sentences.map(sentence => el('p', { class: 'ability-builtin', text: sentence })),
          button('Régler dans Construire', { 'data-ability-build': '' }, () => host.build(entity.id))));
      }
      if (!starts.length && !does.length && !own) parts.push(el('p', { class: 'logic-help', text: 'Cet objet n’a rien à programmer : c’est du décor.' }));
    }
    parts.push(chips('Toujours disponibles', 'general', general.map(([label, when]) => draggable(button(label, { 'data-ability-general': when.on }, () => host.create('when', { when })), 'when', { when }))));
    root.replaceChildren(...parts.filter((part): part is HTMLElement => !!part));
  }
  signal.addEventListener('abort', () => root.replaceChildren(), { once: true });
  return {
    /** Drawn again when the room or the selection changed (or `force`, when its tab is chosen). */
    fill(force = false) {
      if (root.hidden && !force) return;
      if (!force && host.room() === lastRoom && host.selected() === lastId) return;
      render();
    },
  };
}

/** AUTO-4d (docs/97): a capacity dragged into the graph creates the same reaction as its click. */
export const ABILITY_DRAG = 'application/x-agi-r-ability';
function draggable(chip: HTMLButtonElement, mode: 'when' | 'do', chosen: { readonly when?: Trigger; readonly step?: Step }) {
  chip.draggable = true;
  chip.addEventListener('dragstart', event => {
    event.dataTransfer?.setData(ABILITY_DRAG, JSON.stringify({ mode, chosen }));
    if (event.dataTransfer) event.dataTransfer.effectAllowed = 'copy';
  });
  return chip;
}
