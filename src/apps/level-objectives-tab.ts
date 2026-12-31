import { mechanismNames } from '../content/inspector-profile';
import { levelRoute, markAt, planMarks } from '../content/plan-wiring';
import { goalWords } from '../content/reaction-words';
import { signalKind, type Entity, type Mechanism, type Room } from '../content/room';
import { button, el, field, hint } from './dom';
import { mountPlanPanel } from './plan/plan-panel';

type Objectives = NonNullable<Room['objectives']>;
type Step = Objectives['steps'][number];

/** `object` without its optional field `key` (an absent field, not an undefined one). */
export function without<T extends object, K extends keyof T>(object: T, key: K): Omit<T, K> {
  const copy: Partial<T> = { ...object };
  delete copy[key];
  return copy as Omit<T, K>;
}

/** How a number of an object reads (as « Pourquoi ? » shows it): its verb, its unit, and what the author's number is worth. */
function numberWords(type: Mechanism['type'] | undefined): { readonly verb: string; readonly unit: string; readonly scale: number } {
  if (type === 'lever' || type === 'crank' || type === 'selector' || type === 'step-button') return { verb: 'est au cran', unit: '', scale: 1 };
  if (type === 'mirror' || type === 'lens' || type === 'splitter' || type === 'prism') return { verb: 'est tourné à', unit: '°', scale: Math.PI / 180 };
  if (type === 'slider' || type === 'aperture') return { verb: 'est à', unit: '%', scale: 0.01 };
  return { verb: 'vaut', unit: '', scale: 1 };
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
  // An end of the level that nothing locks never gives a yes: a step on it would wait for ever.
  const silent = (entity: Entity) => entity.mechanism?.type === 'exit' && !entity.mechanism.locked && !room.links.some(link => link.to === entity.id);
  const sources = room.entities.filter(entity => entity.mechanism && signalKind(entity.mechanism) && (!silent(entity) || current.steps.some(step => step.signal === entity.id)))
    .sort((a, b) => rank(a.mechanism!.type) - rank(b.mechanism!.type));
  const memories = room.memories ?? [];
  const kindOf = (id: string) => {
    const mechanism = sources.find(entity => entity.id === id)?.mechanism;
    const memory = memories.find(item => item.id === id);
    return mechanism ? signalKind(mechanism) : memory && (memory.kind === 'flag' ? 'boolean' : 'number');
  };
  // An object goes by its name; what it is, then its identifier, only tell namesakes apart.
  const namesakes = (entity: Entity) => sources.filter(item => item.label === entity.label);
  const nameOf = (entity: Entity) => {
    const same = namesakes(entity);
    if (same.length === 1) return entity.label;
    const kind = mechanismNames[entity.mechanism!.type];
    return same.filter(item => item.mechanism!.type === entity.mechanism!.type).length === 1 ? `${entity.label} · ${kind}` : `${entity.label} (${entity.id})`;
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
    const signal = el('select', {}, ...sources.map(entity => new Option(nameOf(entity), entity.id)),
      ...(memories.length ? [el('optgroup', { label: 'Mémoires' }, ...memories.map(memory => new Option(memory.label, memory.id)))] : []));
    signal.setAttribute('aria-label', 'Objet observé');
    signal.value = step.signal;
    signal.dataset.objectiveSignal = '';
    signal.onchange = () => {
      // The expected value takes the type of the new signal: yes for a yes/no, 0 for a number.
      const number = kindOf(signal.value) === 'number';
      const rest = without(step, 'tolerance');
      replace(index, { ...rest, signal: signal.value, expected: number ? (typeof step.expected === 'number' ? step.expected : 0) : (typeof step.expected === 'boolean' ? step.expected : true) });
    };
    // CHOIX-30: the step reads as one sentence, « Réussie quand [Porte] [est ouverte] ».
    const source = sources.find(entity => entity.id === step.signal);
    const sentence = el('div', { className: 'level-goal' }, el('span', {}, 'Réussie quand'), signal);
    const fields: Node[] = [sentence];
    if (typeof step.expected === 'number') {
      const { verb, unit, scale } = numberWords(source?.mechanism?.type);
      const shown = (value: number) => String(Number((value / scale).toFixed(3)));
      const expected = el('input', { type: 'number', step: 'any', value: shown(step.expected) });
      expected.setAttribute('aria-label', 'Valeur attendue');
      expected.dataset.objectiveExpected = '';
      expected.onchange = () => { if (Number.isFinite(expected.valueAsNumber)) replace(index, { ...step, expected: expected.valueAsNumber * scale }); };
      sentence.append(el('span', {}, verb), expected, ...(unit ? [el('span', {}, unit)] : []));
      const tolerance = el('input', { type: 'number', step: 'any', min: '0', value: step.tolerance === undefined ? '' : shown(step.tolerance), placeholder: scale === 1 ? '0,001' : 'Aucun' });
      tolerance.onchange = () => {
        const rest = without(step, 'tolerance');
        replace(index, Number.isFinite(tolerance.valueAsNumber) && tolerance.valueAsNumber >= 0 ? { ...rest, tolerance: tolerance.valueAsNumber * scale } : rest);
      };
      fields.push(field(unit ? `Écart accepté (${unit})` : 'Écart accepté', tolerance));
    } else {
      const expected = el('select', {}, ...goalWords(source).map((words, at) => new Option(words, String(at === 0))));
      expected.setAttribute('aria-label', 'Valeur attendue');
      expected.value = String(step.expected);
      expected.dataset.objectiveExpected = '';
      expected.onchange = () => replace(index, { ...step, expected: expected.value === 'true' });
      sentence.append(expected);
    }
    if (source && silent(source)) fields.push(hint('Rien ne verrouille cette fin de niveau : cette étape ne sera jamais obtenue. Observez plutôt ce que R-01 doit faire avant.'));
    fields.push(field('Libellé', label));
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

  const ends = (id: string | undefined) => sources.some(entity => entity.id === id && entity.mechanism?.type === 'exit');
  /** One more step: last, but before the end of the level when it closes the list (NOUVEL-AUTEUR). */
  const watch = (signal: string) => {
    let number = current.steps.length + 1;
    while (current.steps.some(step => step.id === `etape-${number}`)) number++;
    const steps = [...current.steps];
    steps.splice(ends(steps.at(-1)?.signal) && !ends(signal) ? steps.length - 1 : steps.length, 0,
      { id: `etape-${number}`, signal, expected: kindOf(signal) === 'number' ? 0 : true });
    save({ ...current, steps });
  };
  const add = button('Ajouter une étape', () => {
    // Not one that a step already watches, as long as there is another.
    const next = sources.find(entity => !current.steps.some(step => step.signal === entity.id)) ?? sources[0];
    if (next) watch(next.id);
  }, 'Une étape de plus, avant la fin du niveau si elle est la dernière');
  add.dataset.objectiveAdd = '';
  add.disabled = !sources.length || current.steps.length >= 24;

  // The route on the plan (lot PV-4, docs/91): the start, then each step's object, numbered; a click
  // on an object that gives a signal adds a step with it, or shows the step that watches it.
  const route = room.floorPlan ? routePlan() : undefined;
  function routePlan() {
    const ids = new Set(sources.map(entity => entity.id));
    const marks = planMarks(room, { nodes: [], edges: [] }).filter(mark => ids.has(mark.id));
    const stepOf = (id: string) => current.steps.findIndex(step => step.signal === id);
    const panel = mountPlanPanel({
      plan: () => room.floorPlan,
      draw(ctx, storey, at, view) {
        const shown = levelRoute(room).filter(mark => mark.storey === storey);
        ctx.save();
        for (const mark of marks) {
          if (mark.storey !== storey) continue;
          const [x, z] = at(mark.x, mark.z);
          const w = Math.max(6, mark.width * view.scale);
          const d = Math.max(6, mark.depth * view.scale);
          ctx.globalAlpha = stepOf(mark.id) >= 0 ? 0.9 : 0.45;
          ctx.fillStyle = stepOf(mark.id) >= 0 ? '#f2a541' : '#8a959c';
          ctx.fillRect(x - w / 2, z - d / 2, w, d);
        }
        ctx.globalAlpha = 1;
        // In order: a line from the start to step 1, then to step 2…
        if (current.order === 'sequence' && shown.length > 1) {
          ctx.strokeStyle = '#e7ca78';
          ctx.lineWidth = 2;
          ctx.setLineDash([6, 4]);
          ctx.beginPath();
          shown.forEach((mark, index) => {
            const [x, z] = at(mark.x, mark.z);
            if (index) ctx.lineTo(x, z); else ctx.moveTo(x, z);
          });
          ctx.stroke();
          ctx.setLineDash([]);
        }
        ctx.font = 'bold 12px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        for (const mark of shown) {
          const [x, z] = at(mark.x, mark.z);
          ctx.fillStyle = mark.id === 'start' ? '#6fd08c' : '#f2a541';
          ctx.beginPath();
          ctx.arc(x, z, 10, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#10181e';
          ctx.fillText(mark.text, x, z + 0.5);
        }
        ctx.restore();
        const canvas = ctx.canvas as HTMLCanvasElement;
        canvas.dataset.planRoute = shown.map(mark => mark.entity ?? mark.id).join(' ');
        canvas.dataset.planSpots = JSON.stringify(Object.fromEntries(marks.filter(mark => mark.storey === storey).map(mark => [mark.id, at(mark.x, mark.z).map(Math.round)])));
      },
      pick(x, z, storey) {
        const mark = markAt(marks, storey, x, z);
        if (!mark) return;
        const index = stepOf(mark.id);
        if (index >= 0) {
          const row = document.querySelector<HTMLElement>(`[data-objective-step="${current.steps[index]!.id}"]`);
          row?.scrollIntoView({ block: 'nearest' });
          row?.querySelector<HTMLElement>('input, select')?.focus();
          return;
        }
        if (current.steps.length >= 24) return;
        watch(mark.id);
      },
      tip(x, z, storey) {
        const mark = markAt(marks, storey, x, z);
        if (!mark) return undefined;
        const index = stepOf(mark.id);
        return index >= 0 ? `${mark.label} — étape ${index + 1}` : `${mark.label} — clic : ajouter une étape`;
      },
    }, 'level-route-plan');
    panel.canvas.dataset.levelRoutePlan = '';
    panel.canvas.setAttribute('aria-label', 'Parcours du niveau sur le plan : D le départ, puis l’objet de chaque étape. Un clic sur un objet qui donne un signal ajoute une étape.');
    queueMicrotask(() => panel.render());
    return panel.element;
  }

  const note = el('textarea', { rows: 3, maxLength: 400, value: current.note ?? '', placeholder: 'Ce qu’il reste à vérifier à l’œil (facultatif)' });
  note.onchange = () => {
    const rest = without(current, 'note');
    save(note.value.trim() ? { ...rest, note: note.value.trim() } : rest);
  };

  return [
    hint('Ce que le niveau résolu doit avoir montré : pour chaque étape, un objet du niveau et ce qu’il doit être devenu. En essai, « Pourquoi ? » montre les étapes obtenues et ce qui bloque la suivante. Un objectif n’ouvre rien : ce qui ouvre une porte reste dans le câblage.'),
    ...(sources.length ? [] : [hint('Aucun objet de ce niveau ne donne de signal : posez d’abord une commande, un capteur ou une porte.')]),
    ...(route ? [hint('Sur le plan : D le départ, puis l’objet de chaque étape. Un clic sur un objet gris (il donne un signal) l’ajoute comme étape.'), route] : []),
    ...(current.steps.length ? [field('Ordre des étapes', order)] : []),
    ...rows,
    add,
    ...(current.steps.length ? [field('À vérifier à l’œil', note)] : []),
  ];
}
