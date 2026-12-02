import { mechanismNames } from '../content/inspector-profile';
import { ports, type Entity, type Room } from '../content/room';
import { causes, explain } from '../runtime/explain';
import type { World } from '../runtime/world';
import { whyList, whySummary } from './why';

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
export function whyBlock(world: World, id: string, select?: (id: string) => void) {
  const room = world.room;
  const block = document.createElement('div');
  block.className = 'why';
  const entity = room.entities.find(item => item.id === id);
  const tree = entity && explain(room, item => world.signalValue(item), id, goal(entity), world.opticalResult.ends);
  if (!tree) return block;
  const summary = document.createElement('p');
  summary.dataset.whySummary = tree.blocking ? 'blocking' : 'ok';
  summary.textContent = goal(entity) === null ? 'Valeurs reçues par cet objet.' : whySummary(tree, causes(tree).length);
  block.append(summary, whyList(room, tree, select, node => world.lightReasons(node.id)));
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
  const show = () => {
    if (!choose.value) {
      body.textContent = 'Aucun objet de ce niveau ne reçoit de signal.';
      return;
    }
    body.replaceChildren(whyBlock(world, choose.value, id => {
      if (targets.some(entity => entity.id === id)) {
        choose.value = id;
        show();
      }
    }));
  };
  choose.onchange = show;
  show();
  if (!dialog.open) dialog.showModal();
}
