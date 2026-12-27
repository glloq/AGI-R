import { mechanismNames } from '../content/inspector-profile';
import { ports, type Entity, type Room } from '../content/room';
import { causes, explain } from '../runtime/explain';
import type { World } from '../runtime/world';
import { reactionCauses } from './why-reactions';
import { objectiveLines, objectiveSummary, whyList, whySummary } from './why';

/** What « Pourquoi ? » expects of an object: a yes for yes/no objects, nothing for numbers. */
function goal(entity: Entity) {
  const port = entity.mechanism && ports[entity.mechanism.type];
  return port && (port.output === 'boolean' || (!port.output && port.inputs?.in === 'boolean')) ? true : null;
}

/** Objects with at least one linked input: exits first, then doors, then the rest. */
export function whyTargets(room: Pick<Room, 'entities' | 'links'>) {
  const fed = new Set(room.links.map(link => link.to));
  const rank = (entity: Entity) => entity.mechanism?.type === 'exit' ? 0 : entity.mechanism?.type === 'door' ? 1 : 2;
  return room.entities.filter(entity => entity.mechanism && fed.has(entity.id)).sort((a, b) => rank(a) - rank(b));
}

/** The diagnostic of one object in `world` (read, never changed): a sentence and the tree. */
export function whyBlock(world: World, id: string, select?: (id: string) => void, expected?: boolean | number) {
  const room = world.room;
  const block = document.createElement('div');
  block.className = 'why';
  const entity = room.entities.find(item => item.id === id);
  // An objective says what it expects of the object: that value, or for a number any other one.
  const wanted = expected === undefined ? entity && goal(entity)
    : typeof expected === 'boolean' ? expected : world.signalValue(id) === expected ? null : 'change';
  // Commanded by reactions (docs/62, PM-4): the action that did it, before the circuit's own reasons.
  world.reactions?.trace(true);
  const commanded = reactionCauses(world, id);
  if (commanded.length) {
    const list = document.createElement('ul');
    list.dataset.whyReactions = '';
    list.className = 'why-reactions';
    for (const line of commanded) { const item = document.createElement('li'); item.textContent = line; list.append(item); }
    block.append(list);
  }
  const tree = entity && explain(room, item => world.signalValue(item), id, wanted, world.opticalResult.ends);
  if (!tree) return block;
  const summary = document.createElement('p');
  summary.dataset.whySummary = tree.blocking ? 'blocking' : 'ok';
  summary.textContent = wanted === null ? 'Valeurs reçues par cet objet.' : whySummary(tree, causes(tree).length);
  block.append(summary, whyList(room, tree, select, { lights: node => world.lightReasons(node.id), detector: node => world.detectorReason(node.id) }));
  return block;
}

/**
 * The Lab's « Pourquoi ? » dialog while testing a level: one object at a time, read from the
 * world as it is when the dialog opens or the choice changes. Nothing runs between two openings.
 */
export function openWhy(dialog: HTMLDialogElement, world: World) {
  const choose = dialog.querySelector<HTMLSelectElement>('[data-why-target]')!;
  const body = dialog.querySelector<HTMLElement>('[data-why-live]')!;
  const targets = whyTargets(world.room);
  // Several objects may share a name (one door per cell): those show their identifier too.
  const names = new Map<string, number>();
  for (const entity of targets) names.set(entity.label, (names.get(entity.label) ?? 0) + 1);
  choose.replaceChildren(...targets.map(entity =>
    new Option(`${entity.label} · ${mechanismNames[entity.mechanism!.type]}${names.get(entity.label)! > 1 ? ` (${entity.id})` : ''}`, entity.id)));
  // First what the level waits for: an exit, then a door, that does not give its yes.
  const waiting = targets.find(entity => goal(entity) === true && world.signalValue(entity.id) !== true);
  if (waiting) choose.value = waiting.id;
  // A level run by its reactions alone: its objectives say what it waits for, there is no wired object to pick.
  choose.closest('label')!.hidden = !targets.length;
  const show = (expected?: boolean | number) => {
    if (!choose.value) {
      body.textContent = 'Aucun objet n’est relié par un lien : ce niveau se joue avec ses réactions. « Passer cette étape » ou « Lancer une réaction » les essaient.';
      return;
    }
    body.replaceChildren(whyBlock(world, choose.value, id => {
      if (targets.some(entity => entity.id === id)) {
        choose.value = id;
        show();
      }
    }, expected));
  };
  choose.onchange = () => show();
  // The objectives of the level, when it declares some: what is proven, and why the next is not.
  const goals = dialog.querySelector<HTMLElement>('[data-why-objectives]')!;
  const progress = world.objectiveProgress;
  goals.hidden = !progress;
  goals.replaceChildren();
  let first: (() => void) | undefined;
  if (progress) {
    const head = document.createElement('p');
    head.dataset.objectiveSummary = progress.complete ? 'complete' : 'pending';
    head.textContent = objectiveSummary(world.room, progress.proven);
    const list = document.createElement('ol');
    list.className = 'why-objectives';
    for (const [index, line] of objectiveLines(world.room, progress.proven).entries()) {
      const item = document.createElement('li');
      item.dataset.objective = line.id;
      item.dataset.objectiveState = line.state;
      const mark = line.state === 'done' ? 'obtenu' : line.state === 'next' ? 'à obtenir' : 'ensuite';
      if (line.state === 'done') item.textContent = `${line.text} — ${mark}`;
      else {
        // A step not proven yet: its object is explained with the value the step expects.
        const explainStep = () => {
          if (![...choose.options].some(option => option.value === line.signal)) {
            const entity = world.room.entities.find(item => item.id === line.signal);
            if (entity) choose.add(new Option(`${entity.label} · ${mechanismNames[entity.mechanism!.type]} (${entity.id})`, entity.id));
          }
          choose.value = line.signal;
          show(world.room.objectives!.steps[index]!.expected);
        };
        const go = document.createElement('button');
        go.type = 'button';
        go.className = 'connection-target';
        go.textContent = `${line.text} — ${mark}`;
        go.onclick = explainStep;
        item.append(go);
        if (line.state === 'next') first ??= explainStep;
      }
      list.append(item);
    }
    goals.append(head, list);
    const note = world.room.objectives?.note;
    if (note) {
      const eye = document.createElement('p');
      eye.className = 'hint';
      eye.textContent = `À vérifier à l’œil : ${note}`;
      goals.append(eye);
    }
  }
  // With objectives, the diagnostic opens on the step the level waits for.
  if (first) first();
  else show();
  if (!dialog.open) dialog.showModal();
}
