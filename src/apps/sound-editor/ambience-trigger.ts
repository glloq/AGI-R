import { announcementSeconds } from '../../runtime/announcements';
import { roomAt, roomHeight, roomRaise, roomRects } from '../../content/floor-plan';
import { storeyElevation, storeyPlan } from '../../content/floor-plan-storeys';
import { commandedInputs, type Reaction } from '../../content/reactions';
import type { Entity, Room } from '../../content/room';
import { button, el, field } from '../dom';

const group = 'Ambiances du Plan sonore';

function ambienceRoute(room: Room, sourceId: string) {
  return (room.reactions ?? []).find(reaction => {
    const trigger = reaction.when[0];
    const step = reaction.do[0];
    if (reaction.group !== group || reaction.once || reaction.lock || reaction.enabled === false ||
      reaction.rerun !== 'ignore' || reaction.do.length !== 1 || step?.do !== 'pulse' ||
      step.entity !== sourceId || step.input !== 'in') return false;
    if (trigger?.on !== 'level-starts' && trigger?.on !== 'turns-on') return false;
    if (reaction.when.length === 1) return !reaction.if;
    if (reaction.when.length !== 2 || reaction.when[1]?.on !== 'every') return false;
    if (trigger.on === 'level-starts') return !reaction.if;
    const term = reaction.if?.terms[0];
    return reaction.if?.terms.length === 1 && term && 'entity' in term && 'is' in term && term.entity === trigger.entity && term.is === true;
  });
}

export function ambienceZone(room: Room, sourceId: string) {
  const trigger = ambienceRoute(room, sourceId)?.when[0];
  return trigger?.on === 'turns-on' ? room.entities.find(entity => entity.id === trigger.entity && entity.mechanism?.type === 'zone') : undefined;
}

export function ambienceTrigger(room: Room, source: Entity, storey: number, commit: (candidate: Room) => boolean) {
  const reactions = room.reactions ?? [];
  const existing = ambienceRoute(room, source.id);
  const trigger = existing?.when[0];
  const info = el('p', { className: 'sound-source-type', role: 'status' });
  const section = el('details', { open: true }, el('summary', {}, 'Déclenchement de l’ambiance'));
  if (room.links.some(link => link.to === source.id && link.input === 'in') ||
    commandedInputs(reactions.filter(reaction => reaction !== existing)).has(`${source.id}/in`)) {
    info.textContent = 'Ce haut-parleur est déjà piloté. Le déclencheur se règle dans Automatiser.';
    section.append(info);
    return section;
  }

  const plan = room.floorPlan;
  const local = plan && roomAt(storeyPlan(plan, storey), source.position[0], source.position[2]);
  const footprint = local ? roomRects(local) : [];
  const zones = room.entities.filter(entity => entity.mechanism?.type === 'zone' && !entity.mechanism.duct);
  const choice = el('select', {},
    el('option', { value: '' }, 'Sur commande'),
    el('option', { value: 'level' }, 'Au démarrage du niveau'),
    ...zones.map(zone => el('option', { value: `zone:${zone.id}` }, `À l’entrée · ${zone.label ?? zone.id}`)));
  choice.value = trigger?.on === 'level-starts' ? 'level' : trigger?.on === 'turns-on' ? `zone:${trigger.entity}` : '';

  const repeat = existing?.when[1];
  const minInterval = source.mechanism?.type === 'speaker' ? Math.ceil(announcementSeconds(source.mechanism) + 0.1) : 5;
  const cadence = el('input', { type: 'number', min: String(minInterval), max: '600', step: '1',
    value: repeat?.on === 'every' ? String(repeat.seconds) : '', placeholder: 'Une fois', title: `De ${minInterval} à 600 secondes`, disabled: !choice.value });
  const start = () => {
    const zone = zones.find(item => choice.value === `zone:${item.id}`);
    return choice.value === 'level' ? { on: 'level-starts' } as const
      : zone ? { on: 'turns-on', entity: zone.id } as const : undefined;
  };

  function save(when: ReturnType<typeof start>, added?: Entity) {
    if (!cadence.reportValidity()) return;
    const seconds = cadence.valueAsNumber;
    const cycle = when && Number.isFinite(seconds);
    const route: Reaction | undefined = when && {
      id: existing?.id ?? `ambiance-${crypto.randomUUID()}`,
      label: `Ambiance · ${source.label ?? source.id}`.slice(0, 80),
      group,
      when: cycle ? [when, { on: 'every', seconds }] : [when],
      ...(cycle && when.on === 'turns-on' ? { if: { mode: 'all', terms: [{ entity: when.entity, is: true }] } } : {}),
      do: [{ do: 'pulse', entity: source.id, input: 'in' }],
      rerun: 'ignore',
    };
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
    const floor = roomRaise(local);
    const height = roomHeight(plan, local) - floor;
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
