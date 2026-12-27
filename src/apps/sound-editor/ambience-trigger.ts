import { announcementSeconds } from '../../runtime/announcements';
import { roomAt, roomHeight, roomRaise, roomRects } from '../../content/floor-plan';
import { roomFloorY } from '../../content/room-rects';
import { storeyElevation, storeyPlan } from '../../content/floor-plan-storeys';
import type { LogicOpen } from '../../content/level-logic';
import { commandedInputs } from '../../content/reactions';
import { objectTriggers, reactionObjects, reactionShortcuts } from '../../content/reaction-words';
import type { Entity, Room } from '../../content/room';
import { button, el, field } from '../dom';
import { ambienceReaction, ambienceRoute } from './source-kind';

export function ambienceZone(room: Room, sourceId: string) {
  const trigger = ambienceRoute(room, sourceId)?.when[0];
  return trigger?.on === 'turns-on' ? room.entities.find(entity => entity.id === trigger.entity && entity.mechanism?.type === 'zone') : undefined;
}

/** LIENS-10 (docs/140): the buttons, levers and sensors an ambience can start on, besides the zones. */
export const ambienceStarters = (room: Room) => reactionObjects(room).filter(entity =>
  entity.mechanism?.type !== 'zone' && reactionShortcuts(room, entity).starts && objectTriggers(entity).some(trigger => trigger.value === 'turns-on'));

/** What already drives the speaker, to open it in « Orchestrer ». */
function driverOf(room: Room, id: string): LogicOpen | undefined {
  if (room.links.some(link => link.to === id && link.input === 'in')) return { at: 'rule', to: id, input: 'in' };
  const reaction = room.reactions?.find(item => commandedInputs([item]).has(`${id}/in`));
  return reaction && { at: 'reaction', id: reaction.id };
}

export function ambienceTrigger(room: Room, source: Entity, storey: number, commit: (candidate: Room) => boolean, openLogic?: (target: LogicOpen) => void) {
  const reactions = room.reactions ?? [];
  const existing = ambienceRoute(room, source.id);
  const trigger = existing?.when[0];
  const info = el('p', { className: 'sound-source-type', role: 'status' });
  const section = el('details', { open: true }, el('summary', {}, 'Déclenchement de l’ambiance'));
  if (room.links.some(link => link.to === source.id && link.input === 'in') ||
    commandedInputs(reactions.filter(reaction => reaction !== existing)).has(`${source.id}/in`)) {
    info.textContent = 'Ce haut-parleur est déjà piloté. Le déclencheur se règle dans Orchestrer.';
    section.append(info);
    const driver = driverOf(room, source.id);
    if (driver && openLogic) {
      const go = button('Ouvrir dans Orchestrer', () => openLogic(driver));
      go.dataset.soundDriver = '';
      section.append(go);
    }
    return section;
  }

  const plan = room.floorPlan;
  const local = plan && roomAt(storeyPlan(plan, storey), source.position[0], source.position[2]);
  const footprint = local ? roomRects(local) : [];
  const zones = room.entities.filter(entity => entity.mechanism?.type === 'zone' && !entity.mechanism.duct);
  const starters = ambienceStarters(room);
  const choice = el('select', {},
    el('option', { value: '' }, 'Sur commande'),
    el('option', { value: 'level' }, 'Au démarrage du niveau'),
    ...zones.map(zone => el('option', { value: `zone:${zone.id}` }, `À l’entrée · ${zone.label ?? zone.id}`)),
    ...starters.map(item => el('option', { value: `on:${item.id}` }, `Quand il s’active · ${item.label ?? item.id}`)));
  choice.value = trigger?.on === 'level-starts' ? 'level' : trigger?.on === 'turns-on' ? `${starters.some(item => item.id === trigger.entity) ? 'on' : 'zone'}:${trigger.entity}` : '';

  const repeat = existing?.when[1];
  const minInterval = source.mechanism?.type === 'speaker' ? Math.ceil(announcementSeconds(source.mechanism) + 0.1) : 5;
  const cadence = el('input', { type: 'number', min: String(minInterval), max: '600', step: '1',
    value: repeat?.on === 'every' ? String(repeat.seconds) : '', placeholder: 'Une fois', title: `De ${minInterval} à 600 secondes`, disabled: !choice.value });
  const start = () => {
    const starter = zones.find(item => choice.value === `zone:${item.id}`) ?? starters.find(item => choice.value === `on:${item.id}`);
    return choice.value === 'level' ? { on: 'level-starts' } as const
      : starter ? { on: 'turns-on', entity: starter.id } as const : undefined;
  };

  function save(when: ReturnType<typeof start>, added?: Entity) {
    if (!cadence.reportValidity()) return;
    const seconds = cadence.valueAsNumber;
    const route = when && ambienceReaction(existing?.id ?? `ambiance-${crypto.randomUUID()}`, source, when,
      Number.isFinite(seconds) ? seconds : undefined);
    const next = existing
      ? reactions.flatMap(reaction => reaction === existing ? route ? [route] : [] : [reaction])
      : route ? [...reactions, route] : reactions;
    if (!commit({ ...room, entities: added ? [...room.entities, added] : room.entities, reactions: next })) {
      info.textContent = 'Modification refusée. Consultez le message du niveau.';
    }
  }

  choice.onchange = cadence.onchange = () => save(start());
  const makeZone = button('Utiliser la pièce du haut-parleur', () => {
    const rect = footprint[0];
    if (!plan || !local || !rect || footprint.length !== 1) return;
    const floor = roomFloorY(local);
    const height = roomHeight(plan, local) - roomRaise(local);
    const zone: Entity = {
      id: `zone-son-${crypto.randomUUID()}`,
      label: `Ambiance · ${local.label}`.slice(0, 80),
      position: [rect.x + rect.width / 2, storeyElevation(plan, storey) + floor + height / 2, rect.z + rect.depth / 2],
      size: [rect.width, height, rect.depth],
      color: '#4cd9ff',
      solid: false,
      mechanism: { type: 'zone' },
    };
    const shared = zones.find(item => item.id.startsWith('zone-son-') &&
      item.position.every((value, axis) => value === zone.position[axis]) &&
      item.size.every((value, axis) => value === zone.size[axis]));
    save({ on: 'turns-on', entity: shared?.id ?? zone.id }, shared ? undefined : zone);
  });
  makeZone.hidden = footprint.length !== 1 || trigger?.on === 'turns-on';
  if (!makeZone.hidden && local) info.textContent = `Pièce détectée : ${local.label}. Le déclencheur peut être ajusté dans Construire.`;
  section.append(field('Lancer l’ambiance', choice), field('Répéter toutes les… (s)', cadence), makeZone, info);
  return section;
}
