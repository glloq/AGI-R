import type { EventDescription } from '../core/bus';
import type { TerminalEvent } from '../content/reactions';

type Signal = boolean | number;

/**
 * What travels on the world's bus (docs/46 § 3). Signals are states that changed (a door's output
 * is now true): the event is the transition, the state stays readable in the world. Messages are
 * custom signals sent by a reaction or a terminal. Terminal events are instants at a terminal.
 * `source` says who emitted it (`reaction:<id>`, `terminal:<id>`); `correlation` ties a request to
 * what followed it in the diagnostics.
 */
export type WorldEvent =
  | { readonly kind: 'signal'; readonly entity: string; readonly value: Signal }
  | { readonly kind: 'message'; readonly message: string; readonly source: string; readonly correlation?: number }
  | { readonly kind: 'terminal'; readonly terminal: string; readonly event: TerminalEvent; readonly detail?: string };

/** Key of the loop guard: messages and terminal events (a signal changes at most a few times a tick). */
export const worldEventKey = (event: WorldEvent) =>
  event.kind === 'message' ? `m:${event.source}>${event.message}` : event.kind === 'terminal' ? `t:${event.terminal}:${event.event}:${event.detail ?? ''}` : undefined;

/** The registry of the events the Lab lists (and the diagnostics name). */
export const worldEventTypes: readonly EventDescription[] = [
  { type: 'signal', label: 'Un signal change (porte, capteur, mémoire…)', kind: 'transition', scope: 'object', payload: 'objet, valeur' },
  { type: 'message', label: 'Message envoyé (signal personnalisé)', kind: 'request', scope: 'room', payload: 'nom, source' },
  { type: 'terminal.connected', label: 'Connexion à un terminal', kind: 'transition', scope: 'object' },
  { type: 'terminal.disconnected', label: 'Fin de session d’un terminal', kind: 'transition', scope: 'object', payload: 'raison' },
  { type: 'terminal.command', label: 'Commande reçue', kind: 'transition', scope: 'object', payload: 'commande' },
  { type: 'terminal.choice', label: 'Choix sélectionné', kind: 'transition', scope: 'object', payload: 'choix' },
  { type: 'terminal.accepted', label: 'Réponse acceptée', kind: 'transition', scope: 'object', payload: 'commande ou nœud' },
  { type: 'terminal.rejected', label: 'Réponse rejetée', kind: 'transition', scope: 'object', payload: 'commande ou nœud' },
  { type: 'terminal.shown', label: 'Message affiché', kind: 'transition', scope: 'object' },
  { type: 'terminal.hint', label: 'Indice consulté', kind: 'transition', scope: 'object', payload: 'indice' },
  { type: 'terminal.dialogue-start', label: 'Début d’un dialogue', kind: 'transition', scope: 'object', payload: 'dialogue' },
  { type: 'terminal.dialogue-end', label: 'Fin d’un dialogue', kind: 'transition', scope: 'object', payload: 'dialogue' },
  { type: 'terminal.variable', label: 'Variable modifiée', kind: 'transition', scope: 'object', payload: 'variable' },
  { type: 'terminal.mode', label: 'Changement de mode', kind: 'transition', scope: 'object', payload: 'mode' },
  { type: 'terminal.received', label: 'Signal reçu par un terminal', kind: 'confirmation', scope: 'object', payload: 'message' },
];
