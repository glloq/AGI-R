/*
 * « Liens » of the inspector in words (docs/246): what an object does when it is commanded, and what
 * a control does to its target. Each link is said once, with the words of the object it touches.
 */
import { isProjector } from './projectors';
import type { Entity } from './room';
import { comparisonText, type Comparison } from './signal-compare';

/** The words around the source of an object's own input: « S’allume quand [Bouton] est actif ». */
export interface CommandWords {
  readonly before: string;
  readonly after: string;
  /** What happens while nothing commands it, when that is not simply « nothing ». */
  readonly none?: string;
}

const STEP_CONTROLS = ['lever', 'crank', 'selector', 'step-button'];

/** How the main input (« in ») of `entity` reads, whatever feeds it. */
export function commandWords(entity: Entity, source?: Entity): CommandWords {
  const mechanism = entity.mechanism;
  const active = (before: string, none?: string): CommandWords => ({ before, after: ' est actif', ...(none ? { none } : {}) });
  switch (mechanism?.type) {
    case 'door': return active('S’ouvre quand', 'Rien ne l’ouvre encore.');
    case 'exit': return active('Se déverrouille quand', mechanism.locked ? 'Rien ne la déverrouille encore.' : undefined);
    case 'light': return active('S’allume quand', 'Aucune commande : elle suit « Allumée au départ ».');
    case 'lamp': return active('S’allume quand', isProjector(entity.model) ? undefined : 'Rien ne l’allume encore.');
    case 'projector': return active('S’allume quand', mechanism.controlled ? 'Rien ne l’allume encore.' : undefined);
    case 'optical-filter': return active('Se met en place quand', mechanism.controlled ? 'Rien ne le commande encore.' : undefined);
    case 'clerk': return active('Dossier en règle quand', 'Dossier toujours en règle : reliez une commande pour poser une condition.');
    case 'z-pet': return active('Peut être réveillé quand', 'Toujours éveillable : avec une commande, il dort sans un bruit tant qu’elle est inactive.');
    case 'elevator': return active(mechanism.mode === 'signal' ? 'Monte quand' : 'Commandé par');
    case 'speaker': return active('Parle quand');
    case 'conveyor': return active('Tourne quand');
    case 'part-station': case 'part-source': case 'part-arm': return active('Travaille quand');
    case 'compare': return {
      before: 'Actif quand', after: ` ${comparisonText(mechanism as Comparison, STEP_CONTROLS.includes(source?.mechanism?.type ?? ''))}`,
      none: 'Rien à comparer encore : reliez un levier, une manivelle ou une somme.',
    };
    case 'slider': return { before: 'Coulisse selon le cran de', after: '' };
    case 'aperture': return { before: 'S’ouvre selon le cran de', after: '' };
    case 'mirror': case 'lens': case 'splitter': case 'prism': case 'gear': return { before: 'Tourne selon le cran de', after: '' };
    default: return { before: 'Commandé par', after: '' };
  }
}

/** What a control does to `target`, before its name: « Ouvre », « Allume »… */
export function targetVerb(target: Entity): string {
  switch (target.mechanism?.type) {
    case 'door': case 'exit': return 'Ouvre';
    case 'lamp': case 'light': case 'projector': return 'Allume';
    case 'speaker': return 'Fait parler';
    case 'elevator': case 'conveyor': case 'part-station': case 'part-source': case 'part-arm': return 'Met en marche';
    case 'mirror': case 'lens': case 'splitter': case 'prism': case 'gear': return 'Fait tourner';
    case undefined: return target.trap?.kind === 'appear' ? 'Fait apparaître' : target.trap?.kind === 'signal' ? 'Fait tomber' : target.route ? 'Met en marche' : 'Commande';
    default: return 'Commande';
  }
}

/** The families of the list « Commander… », in its order: doors first, what nobody looks for last. */
export const TARGET_GROUPS = ['Ouvrir', 'Allumer', 'Mettre en marche', 'Faire apparaître ou tomber', 'Autres'] as const;
export function targetGroup(target: Entity): typeof TARGET_GROUPS[number] {
  const verb = targetVerb(target);
  return verb === 'Ouvre' ? 'Ouvrir' : verb === 'Allume' ? 'Allumer' : verb === 'Met en marche' ? 'Mettre en marche'
    : verb === 'Fait apparaître' || verb === 'Fait tomber' ? 'Faire apparaître ou tomber' : 'Autres';
}
