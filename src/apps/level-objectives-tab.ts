import { mechanismNames } from '../content/inspector-profile';
import { signalKind, type Room } from '../content/room';
import { button, el, field, hint } from './dom';

type Objectives = NonNullable<Room['objectives']>;
type Step = Objectives['steps'][number];

/** `object` without its optional field `key` (an absent field, not an undefined one). */
export function without<T extends object, K extends keyof T>(object: T, key: K): Omit<T, K> {
  const copy: Partial<T> = { ...object };
  delete copy[key];
  return copy as Omit<T, K>;
}

/**
 * « Objectifs » of the level settings (docs/engine/19-objectifs-de-niveau.md): the signals a
 * solved room must have shown. Each step names an object of the room and the value expected of
 * its signal; the Lab follows them while the level is tested (« Pourquoi ? »). An objective
 * opens nothing by itself: what opens a door stays a node of the wiring.
 */
export function objectivesTab(room: Room, commit: (objectives: Room['objectives']) => unknown): Node[] {
  const current: Objectives = room.objectives ?? { order: 'sequence', steps: [] };
  // Every object that gives a signal: what the room waits for first (exits, doors), then the rest.
  const rank = (type: string) => type === 'exit' ? 0 : type === 'door' ? 1 : 2;
  const sources = room.entities.filter(entity => entity.mechanism && signalKind(entity.mechanism))
    .sort((a, b) => rank(a.mechanism!.type) - rank(b.mechanism!.type));
  const kindOf = (id: string) => {
    const mechanism = sources.find(entity => entity.id === id)?.mechanism;
    return mechanism && signalKind(mechanism);
  };
  const save = (next: Objectives) => commit(next.steps.length ? next : undefined);
  const replace = (index: number, step: Step) => save({ ...current, steps: current.steps.map((item, at) => at === index ? step : item) });

  const order = el('select', {},
    new Option('Dans cet ordre', 'sequence'),
    new Option('Dans n’importe quel ordre', 'any'));
  order.value = current.order;
  order.dataset.objectiveOrder = '';
  order.onchange = () => save({ ...current, order: order.value as Objectives['order'] });

  const rows = current.steps.map((step, index) => {
    const row = el('fieldset', { className: 'level-row' }, el('legend', {}, `Étape ${index + 1}`));
    row.dataset.objectiveStep = step.id;
    const label = el('input', { maxLength: 120, value: step.label ?? '', placeholder: 'Ce que le joueur doit obtenir (facultatif)' });
    label.onchange = () => {
      const rest = without(step, 'label');
      replace(index, label.value.trim() ? { ...rest, label: label.value.trim() } : rest);
    };
    const signal = el('select', {}, ...sources.map(entity => new Option(`${entity.label} · ${mechanismNames[entity.mechanism!.type]} (${entity.id})`, entity.id)));
    signal.value = step.signal;
    signal.dataset.objectiveSignal = '';
    signal.onchange = () => {
      // The expected value takes the type of the new signal: yes for a yes/no, 0 for a number.
      const number = kindOf(signal.value) === 'number';
      const rest = without(step, 'tolerance');
      replace(index, { ...rest, signal: signal.value, expected: number ? (typeof step.expected === 'number' ? step.expected : 0) : (typeof step.expected === 'boolean' ? step.expected : true) });
    };
    const fields: Node[] = [field('Libellé', label), field('Objet observé', signal)];
    if (typeof step.expected === 'number') {
      const expected = el('input', { type: 'number', step: 'any', value: String(step.expected) });
      expected.dataset.objectiveExpected = '';
      expected.onchange = () => { if (Number.isFinite(expected.valueAsNumber)) replace(index, { ...step, expected: expected.valueAsNumber }); };
      const tolerance = el('input', { type: 'number', step: 'any', min: '0', value: step.tolerance === undefined ? '' : String(step.tolerance), placeholder: '0,001' });
      tolerance.onchange = () => {
        const rest = without(step, 'tolerance');
        replace(index, Number.isFinite(tolerance.valueAsNumber) && tolerance.valueAsNumber >= 0 ? { ...rest, tolerance: tolerance.valueAsNumber } : rest);
      };
      fields.push(field('Valeur attendue', expected), field('Tolérance', tolerance));
    } else {
      const expected = el('select', {}, new Option('Oui (actif, ouvert, allumé)', 'true'), new Option('Non (inactif, fermé, éteint)', 'false'));
      expected.value = String(step.expected);
      expected.dataset.objectiveExpected = '';
      expected.onchange = () => replace(index, { ...step, expected: expected.value === 'true' });
      fields.push(field('Valeur attendue', expected));
    }
    const up = button('Monter', () => {
      const steps = [...current.steps];
      [steps[index - 1], steps[index]] = [steps[index]!, steps[index - 1]!];
      save({ ...current, steps });
    }, 'Placer cette étape avant la précédente');
    up.disabled = index === 0;
    const remove = button('Retirer', () => save({ ...current, steps: current.steps.filter((_, at) => at !== index) }), 'Retirer cette étape');
    row.append(...fields, el('span', { className: 'level-foot-actions' }, up, remove));
    return row;
  });

  const add = button('Ajouter une étape', () => {
    const first = sources[0];
    if (!first) return;
    let number = current.steps.length + 1;
    while (current.steps.some(step => step.id === `etape-${number}`)) number++;
    save({ ...current, steps: [...current.steps, { id: `etape-${number}`, signal: first.id, expected: kindOf(first.id) === 'number' ? 0 : true }] });
  }, 'Une étape de plus à la fin');
  add.dataset.objectiveAdd = '';
  add.disabled = !sources.length || current.steps.length >= 24;

  const note = el('textarea', { rows: 3, maxLength: 400, value: current.note ?? '', placeholder: 'Ce qu’il reste à vérifier à l’œil (facultatif)' });
  note.onchange = () => {
    const rest = without(current, 'note');
    save(note.value.trim() ? { ...rest, note: note.value.trim() } : rest);
  };

  return [
    hint('Ce que le niveau résolu doit avoir montré : pour chaque étape, un objet de la salle et la valeur attendue de son signal. En essai, « Pourquoi ? » montre les étapes obtenues et ce qui bloque la suivante. Un objectif n’ouvre rien : ce qui ouvre une porte reste dans le câblage.'),
    ...(sources.length ? [] : [hint('Aucun objet de ce niveau ne donne de signal : posez d’abord une commande, un capteur ou une porte.')]),
    ...(current.steps.length ? [field('Ordre des étapes', order)] : []),
    ...rows,
    add,
    ...(current.steps.length ? [field('À vérifier à l’œil', note)] : []),
  ];
}
