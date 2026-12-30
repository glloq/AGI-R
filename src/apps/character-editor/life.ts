import { builtMoves } from '../../content/built-moves';
import { lifeAbilities, type Life } from '../../content/character-life';
import { modesOf, withTraits } from '../../content/character-modes';
import { ownClips } from '../../content/characters';
import { EVERY, lifeIn, standIns } from '../../content/own-moves';
import { puppetOf } from '../../content/puppets';
import type { Entity, Room } from '../../content/room';
import { el, hint } from '../dom';

/** « Regard et repos » (docs/238 § 4): whom it follows, how it breathes, the little movements it makes by itself; in every mood or in one. */
export interface LifeHost {
  update(id: string, change: (entity: Entity) => Entity): void;
  figure(label: string, key: string, range: readonly [number, number, number], value: number, show: (value: number) => string, change: (value: number) => void): HTMLElement;
  /** « Laissé tranquille »: seen live. */
  watch(): void;
}
/** What nobody looks at: the shell of the rooms, whose many walls all bear the same name. */
const SHELL: ReadonlySet<Entity['structure']> = new Set(['floor', 'wall', 'ceiling', 'lintel'] as const);
const share = (value: number) => (value === 0 ? 'non' : `${Math.round(value * 100)} %`);

/** The movements it may make by itself now and then: gestures of its model that need nobody, and animations of its own. */
export function playable(entity: Entity, room: Room): (readonly [id: string, label: string])[] {
  const stands = standIns(entity), puppet = puppetOf(entity);
  return [
    ...(puppet ? builtMoves(entity).filter(({ id }) => id in puppet.gestures && id !== 'sleep' && id !== 'type').map(({ id, label }) => [id, label] as const) : []),
    ...ownClips(room, entity.id).filter(({ id, tracks }) => tracks.length && !stands.has(id)).map(({ id, label }) => [id, label] as const),
  ];
}
/** In a few words, for the list. */
export function lifeWord(entity: Entity, mode: string | undefined) {
  const life = lifeIn(entity, mode === undefined ? undefined : entity.modeTraits?.[mode]);
  const words = [...(life?.watch ? ['suit un objet'] : []), ...(life?.breath ? ['respire'] : []), ...(life?.blink ? ['cligne'] : []), ...(life?.plays ? [`${life.plays.length} tic${life.plays.length > 1 ? 's' : ''}`] : [])];
  return words.length ? words.join(', ') : 'd’origine';
}

export function lifeSheet(entity: Entity, room: Room, mode: string | undefined, host: LifeHost): HTMLElement {
  const own = modesOf(room, entity) ? mode : undefined, life = lifeIn(entity, own === undefined ? undefined : entity.modeTraits?.[own]) ?? {};
  const can = lifeAbilities(entity), box = el('section', { className: 'char-life' });
  box.dataset.characterLife = own ?? '';
  const write = (change: { readonly [K in keyof Life]?: Life[K] | undefined }) => host.update(entity.id, item => {
    const before = own === undefined ? item.life : item.modeTraits?.[own]?.life;
    const kept = Object.fromEntries(Object.entries({ ...before, ...change }).filter(([, value]) => value !== undefined)) as Life, next = Object.keys(kept).length ? kept : undefined;
    if (own !== undefined) return withTraits(item, own, { life: next });
    const { life: _old, ...rest } = item;
    void _old;
    return next ? { ...rest, life: next } : rest;
  });
  /** As made is no setting, unless every mood has another one. */
  const given = <T,>(value: T, made: T) => (value === made && own === undefined ? undefined : value);
  if (can.watch) {
    const pick = el('select', {}, new Option('R-01, quand il le voit', ''), ...room.entities.filter(item => item.id !== entity.id && (item.id === life.watch || !SHELL.has(item.structure))).map(({ id, label }) => new Option(label, id)));
    // Taken out of the level since: R-01 again, as in play.
    pick.value = room.entities.some(({ id }) => id === life.watch) ? life.watch! : '';
    pick.dataset.characterLifeWatch = '';
    pick.setAttribute('aria-label', 'Il regarde');
    pick.onchange = () => write({ watch: pick.value || undefined });
    box.append(el('h3', {}, 'Son regard'), el('label', { className: 'char-field' }, 'Il regarde', pick));
    if (can.turn) box.append(host.figure('Vivacité', 'turn', [0.2, 4, 0.1], life.turn ?? 1, value => `× ${String(value).replace('.', ',')}`, value => write({ turn: given(value, 1) })));
    if (can.reach !== undefined) box.append(host.figure('Angle', 'reach', [0, can.reach, 5], life.reach ?? can.reach, value => `${value}°`, value => write({ reach: given(value, can.reach!) })));
  }
  box.append(el('h3', {}, 'Au repos'));
  if (can.already) box.append(hint(can.already));
  if (can.breath) box.append(host.figure('Respire', 'breath', [0, 3, 0.25], life.breath ?? 0, share, value => write({ breath: given(value, 0) })));
  const tick = (label: string, on: boolean, change: (on: boolean) => void) => {
    const input = el('input', { type: 'checkbox', checked: on });
    input.onchange = () => change(input.checked);
    return { input, line: el('label', { className: 'char-check' }, input, label) };
  };
  if (can.blink) {
    const { input, line } = tick('Cligne des yeux', life.blink === true, on => write({ blink: on ? true : undefined }));
    // Given in every mood: it is taken away there.
    input.disabled = own !== undefined && entity.life?.blink === true;
    input.dataset.characterLifeBlink = '';
    box.append(line);
  }
  const plays = life.plays ?? [], choices = playable(entity, room);
  box.append(el('p', { className: 'char-sub' }, 'De temps en temps, au hasard'));
  if (choices.length) {
    const list = el('div', { className: 'char-ticks' });
    for (const [id, label] of choices) {
      const { input, line } = tick(label, plays.includes(id), on => { const next = on ? [...plays, id] : plays.filter(other => other !== id); write({ plays: next.length ? next : undefined }); });
      input.dataset.characterLifePlay = id;
      input.disabled = !input.checked && plays.length >= 8;
      list.append(line);
    }
    box.append(list);
  } else box.append(hint('Ajoutez-lui un geste à gauche : il pourra le faire de lui-même.'));
  if (plays.length) box.append(host.figure('Toutes les', 'every', [2, 60, 1], life.every ?? EVERY, value => `≈ ${value} s`, value => write({ every: given(value, EVERY) })));
  const see = el('button', { type: 'button', className: 'primary' }, '▶ Le laisser vivre');
  see.title = 'Le personnage tel qu’il est au repos, R-01 au loin';
  see.dataset.characterLifeSee = '';
  see.onclick = () => host.watch();
  box.append(see);
  if (own !== undefined && entity.modeTraits?.[own]?.life) {
    const back = el('button', { type: 'button' }, 'Comme dans ses autres humeurs');
    back.dataset.characterLifeReset = '';
    back.onclick = () => host.update(entity.id, item => withTraits(item, own, { life: undefined }));
    box.append(back);
  }
  return box;
}
