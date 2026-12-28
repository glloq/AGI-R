import { aiCast, aiCastIds, type AiCastId } from '../../content/ai-cast';
import type { LogicOpen } from '../../content/level-logic';
import { createPiece } from '../../content/pieces';
import { walkSteps } from '../../content/reactions';
import type { Entity, Room } from '../../content/room';
import { roomRects } from '../../content/room-rects';
import { SPEAKER_REACH, SPEAKER_REACH_LIMITS, ZIA_NETWORK_DEFAULT, ZIA_NETWORK_WORDS, ZIA_ZONES, type ZiaNetwork } from '../../content/zia';
import { isZiaScreenModel } from '../../content/zia-screens';
import { ZIA_REACH } from '../../runtime/zia-screen';
import { button, check, h } from './dom';
import { placeProbe, speakerMoved, speakerOnWall, type PlaceProbe, type PlanRoom } from './place-probe';

/**
 * « Réseau et haut-parleurs » (lot RESEAU-1, docs/213; « Lieux de ZIA » of lot Z-9 before): where the
 * AIs reach R-01. Centre, the plan of a storey: each room in the colour of its network, the zones
 * drawn in it, the speakers and how far each carries the words of the chosen AI. Right, what is
 * chosen: a room, a zone, a speaker, or the whole level. Everything said of a place is asked to the
 * game's own rule (`place-probe.ts`).
 */

const COLOURS: Readonly<Record<ZiaNetwork, string>> = { 3: '#2f6b3a', 2: '#5b6b25', 1: '#7a4d1c', 0: '#6b2424' };
const LEVELS: readonly ZiaNetwork[] = [3, 2, 1, 0];
const WHAT: Readonly<Record<ZiaNetwork, string>> = {
  3: 'Tout passe : messages, images, réponses du joueur.',
  2: 'Tout passe, mais ses mots arrivent lettre par lettre.',
  1: 'Ses messages arrivent ; le joueur ne peut pas répondre, sans images.',
  0: 'Plus de téléphone : elle ne parle que par un haut-parleur, sinon elle attend.',
};
const SVG = 'http://www.w3.org/2000/svg';
/** Zones are drawn on this step (m), and never smaller. */
const STEP = 0.25;
/** Below this share of a room, a silent corner is not worth a word. */
const SILENT = 0.1;

const svg = <K extends keyof SVGElementTagNameMap>(tag: K, attributes: Record<string, string | number>, text?: string) => {
  const node = document.createElementNS(SVG, tag);
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, String(value));
  if (text) node.textContent = text;
  return node;
};
const metres = (value: number) => value.toLocaleString('fr-FR', { maximumFractionDigits: 2 });
const bars = (network: ZiaNetwork) => (network ? '▮'.repeat(network) + '▯'.repeat(3 - network) : '✕');

export interface PlacesHost {
  room(): Room | undefined;
  /** The entity of the level's terminal, if any. */
  terminal(): string | undefined;
  /** The object chosen in « Construire », if any. */
  selection(): Entity | undefined;
  who(): AiCastId;
  commit(room: Room): boolean;
  report(text: string): void;
  refresh(): void;
  openLogic?(target: LogicOpen): void;
}

type Zone = NonNullable<PlanRoom['ziaZones']>[number];
type Box = { x: number; z: number; width: number; depth: number };
type Chosen = { readonly kind: 'room'; readonly id: string } | { readonly kind: 'zone'; readonly room: string; readonly at: number } | { readonly kind: 'speaker'; readonly id: string };
type Tool = 'choose' | 'zone' | 'speaker';
type SpeakerMechanism = Extract<NonNullable<Entity['mechanism']>, { type: 'speaker' }>;
type Drag = { readonly pointer: number; readonly from: readonly [number, number]; moved: boolean } & (
  | { readonly kind: 'pan'; readonly view: Box; readonly click?: Chosen | undefined }
  | { readonly kind: 'draw'; readonly room: PlanRoom }
  | { readonly kind: 'zone'; readonly room: PlanRoom; readonly at: number; readonly corner: boolean }
  | { readonly kind: 'speaker'; readonly id: string });

/** The speakers an AI may use: the announcements of the level, never an ambience (as `runtime/zia.ts`). */
const speakersOf = (room: Room) => room.entities.filter(entity => entity.mechanism?.type === 'speaker' && !entity.soundDecor);
const aiOf = (entity: Entity) => (entity.mechanism as SpeakerMechanism).ai;
const reachOf = (entity: Entity) => aiOf(entity)?.reach ?? SPEAKER_REACH;
const serves = (entity: Entity, who: AiCastId) => aiOf(entity)?.who?.includes(who) ?? true;

export function mountPlaces(host: PlacesHost) {
  let storey = 0;
  let tool: Tool = 'choose';
  let chosen: Chosen | undefined;
  let view: Box | undefined;
  let drag: Drag | undefined;
  /** The object of « Construire » already taken as the choice (once: the author may choose another here). */
  let taken: string | undefined;

  // ---- Changes of the level ------------------------------------------------------------------
  function patchRooms(change: (item: PlanRoom) => PlanRoom, said: string) {
    const room = host.room();
    if (!room?.floorPlan) return false;
    const done = host.commit({ ...room, floorPlan: { ...room.floorPlan, rooms: room.floorPlan.rooms.map(change) } });
    if (done) host.report(said);
    return done;
  }
  const withNetwork = (item: PlanRoom, network: ZiaNetwork): PlanRoom => {
    const { ziaNetwork: _old, ...rest } = item;
    void _old;
    return network === ZIA_NETWORK_DEFAULT ? rest : { ...rest, ziaNetwork: network };
  };
  const setNetwork = (target: PlanRoom, network: ZiaNetwork) =>
    patchRooms(item => item.id === target.id ? withNetwork(item, network) : item, `Réseau dans « ${target.label} » : ${ZIA_NETWORK_WORDS[network]}.`);
  function setZones(id: string, change: (zones: readonly Zone[]) => readonly Zone[], said: string) {
    return patchRooms(item => {
      if (item.id !== id) return item;
      const { ziaZones: old, ...rest } = item;
      const zones = change(old ?? []);
      return zones.length ? { ...rest, ziaZones: [...zones] } : rest;
    }, said);
  }
  const setZone = (id: string, at: number, change: Partial<Zone>, said: string) => setZones(id, zones => zones.map((zone, index) => index === at ? { ...zone, ...change } : zone), said);
  function removeZone(id: string, at: number) {
    chosen = { kind: 'room', id };
    setZones(id, zones => zones.filter((_, index) => index !== at), 'Zone de réseau supprimée : la pièce reprend son réseau à cet endroit.');
  }
  function patchSpeaker(id: string, change: (entity: Entity) => Entity, said: string) {
    const room = host.room();
    if (room && host.commit({ ...room, entities: room.entities.map(entity => entity.id === id ? change(entity) : entity) })) host.report(said);
  }
  function setAi(entity: Entity, change: { reach?: number | undefined; who?: AiCastId[] | undefined }, said: string) {
    patchSpeaker(entity.id, item => {
      const { ai: old, ...mechanism } = item.mechanism as SpeakerMechanism;
      const { reach, who } = { ...old, ...change };
      const ai = { ...(reach !== undefined && reach !== SPEAKER_REACH ? { reach } : {}), ...(who && who.length < aiCastIds.length ? { who } : {}) };
      return { ...item, mechanism: Object.keys(ai).length ? { ...mechanism, ai } : mechanism };
    }, said);
  }
  function addSpeaker(target: PlanRoom, x: number, z: number) {
    const room = host.room();
    if (!room) return;
    const names = new Set(room.entities.map(entity => entity.label));
    let label = `Haut-parleur · ${target.label}`.slice(0, 60);
    for (let n = 2; names.has(label); n++) label = `Haut-parleur ${n} · ${target.label}`.slice(0, 60);
    const made = speakerOnWall(room, target, { ...createPiece(room, 'speaker', x, z), label }, x, z);
    if (!made) { host.report(`Aucun mur libre à cet endroit de « ${target.label} » : cliquez plus loin le long d’un mur.`); return; }
    tool = 'choose';
    chosen = { kind: 'speaker', id: made.id };
    if (host.commit({ ...room, entities: [...room.entities, made] })) host.report(`« ${label} » posé au mur. Son annonce se règle dans Construire.`);
  }

  // ---- The plan ------------------------------------------------------------------------------
  const drawing = document.createElementNS(SVG, 'svg');
  drawing.classList.add('zia-places-plan');
  drawing.setAttribute('role', 'group');
  drawing.setAttribute('aria-label', 'Plan du réseau et des haut-parleurs');
  drawing.dataset.ziaPlacesPlan = '';
  const readout = h('p', { className: 'zia-places-readout' });
  readout.dataset.ziaPlacesReadout = '';
  const RESTING = 'Survolez le plan : comment l’IA choisie joint R-01 à cet endroit.';
  /** What the pointer is over, told by the last drawing. */
  let probe: PlaceProbe | undefined;

  const showView = () => { if (view) drawing.setAttribute('viewBox', `${view.x} ${view.z} ${view.width} ${view.depth}`); };
  function fit(rooms: readonly PlanRoom[]) {
    const rects = rooms.flatMap(item => roomRects(item));
    const x = Math.min(...rects.map(item => item.x)) - 0.6;
    const z = Math.min(...rects.map(item => item.z)) - 0.6;
    view = { x, z, width: Math.max(...rects.map(item => item.x + item.width)) + 0.6 - x, depth: Math.max(...rects.map(item => item.z + item.depth)) + 0.6 - z };
  }
  function zoom(factor: number, around?: readonly [number, number]) {
    if (!view) return;
    const [x, z] = around ?? [view.x + view.width / 2, view.z + view.depth / 2];
    const width = Math.min(400, Math.max(2, view.width * factor));
    const real = width / view.width;
    view = { x: x - (x - view.x) * real, z: z - (z - view.z) * real, width, depth: view.depth * real };
    showView();
  }
  function pointAt(event: MouseEvent): [number, number] | undefined {
    const matrix = drawing.getScreenCTM()?.inverse();
    if (!matrix) return undefined;
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix);
    return [point.x, point.y];
  }
  const roomsShown = () => host.room()?.floorPlan?.rooms.filter(item => (item.storey ?? 0) === storey) ?? [];
  const roomUnder = ([x, z]: readonly [number, number]) => roomsShown().find(item => roomRects(item).some(rect => x >= rect.x && x <= rect.x + rect.width && z >= rect.z && z <= rect.z + rect.depth));
  const snap = (value: number) => Math.round(value / STEP) * STEP;
  /** The box of a room, that holds its zones. */
  const bounds = (item: PlanRoom) => {
    const rects = roomRects(item);
    return { left: Math.min(...rects.map(rect => rect.x)), top: Math.min(...rects.map(rect => rect.z)), right: Math.max(...rects.map(rect => rect.x + rect.width)), bottom: Math.max(...rects.map(rect => rect.z + rect.depth)) };
  };
  const between = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
  /** The rectangle from one point to another, on the step, inside the room. */
  function drawnBox(item: PlanRoom, [ax, az]: readonly [number, number], [bx, bz]: readonly [number, number]): Box {
    const box = bounds(item);
    const x = between(snap(Math.min(ax, bx)), box.left, box.right - STEP);
    const z = between(snap(Math.min(az, bz)), box.top, box.bottom - STEP);
    return { x, z, width: Math.max(STEP, between(snap(Math.max(ax, bx)), x + STEP, box.right) - x), depth: Math.max(STEP, between(snap(Math.max(az, bz)), z + STEP, box.bottom) - z) };
  }
  /** The zone being moved or resized, as it will be. */
  function draggedZone(held: Extract<Drag, { kind: 'zone' }>, [x, z]: readonly [number, number]): Box {
    const zone = held.room.ziaZones![held.at]!;
    if (held.corner) return drawnBox(held.room, [zone.x, zone.z], [Math.max(zone.x + STEP, x), Math.max(zone.z + STEP, z)]);
    const box = bounds(held.room);
    return {
      x: between(snap(zone.x + x - held.from[0]), box.left, Math.max(box.left, box.right - zone.width)),
      z: between(snap(zone.z + z - held.from[1]), box.top, Math.max(box.top, box.bottom - zone.depth)), width: zone.width, depth: zone.depth,
    };
  }
  const ghost = svg('rect', { class: 'zia-places-ghost' });
  const showGhost = (box: Box) => {
    for (const [name, value] of Object.entries({ x: box.x, y: box.z, width: box.width, height: box.depth })) ghost.setAttribute(name, String(value));
    if (!ghost.isConnected) drawing.append(ghost);
  };

  drawing.addEventListener('wheel', event => {
    event.preventDefault();
    zoom(event.deltaY > 0 ? 1.15 : 1 / 1.15, pointAt(event));
  }, { passive: false });
  drawing.addEventListener('pointerdown', event => {
    const at = pointAt(event);
    if (event.button !== 0 || !at || !view) return;
    const target = event.target as Element;
    const under = roomUnder(at);
    const base = { pointer: event.pointerId, from: at, moved: false };
    if (tool === 'zone' && under) drag = { ...base, kind: 'draw', room: under };
    else if (tool === 'speaker') {
      if (under) addSpeaker(under, ...at);
      else host.report('Cliquez dans une pièce, près du mur qui portera le haut-parleur.');
      return;
    } else {
      const speaker = target.closest<SVGElement>('[data-zia-speaker]')?.dataset.ziaSpeaker;
      const zone = target.closest<SVGElement>('[data-zia-zone]');
      const owner = zone && roomsShown().find(item => item.id === zone.dataset.ziaZoneRoom);
      if (speaker) { chosen = { kind: 'speaker', id: speaker }; drag = { ...base, kind: 'speaker', id: speaker }; }
      else if (owner) {
        const index = Number(zone!.dataset.ziaZone);
        chosen = { kind: 'zone', room: owner.id, at: index };
        drag = { ...base, kind: 'zone', room: owner, at: index, corner: target.classList.contains('zia-places-corner') };
      } else drag = { ...base, kind: 'pan', view, click: under && { kind: 'room', id: under.id } };
    }
    drawing.setPointerCapture(event.pointerId);
  });
  drawing.addEventListener('pointermove', event => {
    const at = pointAt(event);
    if (!at) return;
    if (!drag) { tell(at); return; }
    if (drag.pointer !== event.pointerId) return;
    const px = drawing.getScreenCTM()?.a || 1;
    if (!drag.moved && Math.hypot(at[0] - drag.from[0], at[1] - drag.from[1]) * px < 4) return;
    drag.moved = true;
    if (drag.kind === 'pan') {
      // The point under the pointer stays under it.
      view = { ...view!, x: view!.x - (at[0] - drag.from[0]), z: view!.z - (at[1] - drag.from[1]) };
      showView();
    } else if (drag.kind === 'draw') showGhost(drawnBox(drag.room, drag.from, at));
    else if (drag.kind === 'zone') showGhost(draggedZone(drag, at));
    else showGhost({ x: at[0] - 0.2, z: at[1] - 0.2, width: 0.4, depth: 0.4 });
  });
  const release = (event: PointerEvent, cancelled = false) => {
    if (drag?.pointer !== event.pointerId) return;
    const held = drag;
    drag = undefined;
    ghost.remove();
    const at = pointAt(event);
    if (cancelled || !at) { host.refresh(); return; }
    let done = false;
    if (held.kind === 'draw') {
      if (held.moved) done = addZone(held.room, drawnBox(held.room, held.from, at));
      else host.report('Tirez un rectangle dans la pièce pour dessiner la zone.');
    } else if (held.kind === 'zone' && held.moved) done = setZone(held.room.id, held.at, draggedZone(held, at), 'Zone de réseau déplacée.');
    else if (held.kind === 'speaker' && held.moved) done = moveSpeaker(held.id, at);
    else if (held.kind === 'pan' && !held.moved) chosen = held.click;
    if (!done) host.refresh();
  };
  drawing.addEventListener('pointerup', event => release(event));
  drawing.addEventListener('pointercancel', event => release(event, true));
  drawing.addEventListener('pointerleave', () => { if (!drag) readout.textContent = RESTING; });

  function addZone(item: PlanRoom, box: Box) {
    if ((item.ziaZones?.length ?? 0) >= ZIA_ZONES) { host.report(`${ZIA_ZONES} zones au plus dans une pièce.`); return false; }
    // What a zone is drawn for: a cut in a room that has the network, a relay in a room that has none.
    const network: ZiaNetwork = item.ziaNetwork === 0 ? 3 : 0;
    tool = 'choose';
    chosen = { kind: 'zone', room: item.id, at: item.ziaZones?.length ?? 0 };
    return setZones(item.id, zones => [...zones, { ...box, network }], `Zone de réseau ${ZIA_NETWORK_WORDS[network]} dessinée dans « ${item.label} » : sa qualité se règle à droite.`);
  }
  function moveSpeaker(id: string, at: readonly [number, number]) {
    const room = host.room();
    const entity = room?.entities.find(item => item.id === id);
    const under = roomUnder(at);
    const moved = room && entity && under && speakerMoved(room, under, entity, ...at);
    if (!moved) { host.report('Pas de place pour le haut-parleur à cet endroit : il reste où il était.'); return false; }
    patchSpeaker(id, () => moved, `« ${entity.label} » déplacé.`);
    return true;
  }

  /** What happens where the pointer is: the network, and how the chosen AI is heard. */
  function tell(at: readonly [number, number]) {
    const room = host.room();
    const under = roomUnder(at);
    if (!room || !probe || !under) { readout.textContent = RESTING; return; }
    const who = host.who();
    const place = probe.at([at[0], probe.floorOf(under), at[1]], who);
    const speaker = place.speaker && room.entities.find(entity => entity.id === place.speaker)?.label;
    readout.textContent = `${under.label} · réseau ${ZIA_NETWORK_WORDS[place.network]} · ${place.way === 'speaker' ? `${aiCast[who].name} parle par « ${speaker} »` : place.way === 'notify' ? `${aiCast[who].name} écrit dans la notification` : `${aiCast[who].name} se tait : ses messages attendent le réseau`}`;
    readout.dataset.way = place.way;
  }

  function draw(room: Room, rooms: readonly PlanRoom[]) {
    const who = host.who();
    drawing.replaceChildren();
    const clips = svg('defs', {});
    drawing.append(clips);
    for (const [index, item] of rooms.entries()) {
      const network = (item.ziaNetwork ?? ZIA_NETWORK_DEFAULT) as ZiaNetwork;
      const clip = svg('clipPath', { id: `zia-place-${index}` });
      for (const rect of roomRects(item)) clip.append(svg('rect', { x: rect.x, y: rect.z, width: rect.width, height: rect.depth }));
      clips.append(clip);
      const active = chosen?.kind === 'room' && chosen.id === item.id;
      const group = svg('g', { class: 'zia-places-room', 'data-zia-place-room': item.id, 'data-network': network, tabindex: 0, role: 'button', 'aria-pressed': String(active), 'aria-label': `${item.label} : réseau ${ZIA_NETWORK_WORDS[network]}` });
      for (const rect of roomRects(item)) group.append(svg('rect', { x: rect.x, y: rect.z, width: rect.width, height: rect.depth, fill: COLOURS[network] }));
      const label = item.label.slice(0, 22);
      const size = Math.max(0.22, Math.min(0.5, item.width * 1.5 / Math.max(6, label.length), item.depth / 4));
      const cx = item.x + item.width / 2;
      const cz = item.z + item.depth / 2;
      group.append(svg('text', { x: cx, y: cz, 'text-anchor': 'middle', 'font-size': size }, label),
        svg('text', { x: cx, y: cz + size * 1.2, 'text-anchor': 'middle', 'font-size': size * 0.85, class: 'zia-places-network' }, `${bars(network)} ${ZIA_NETWORK_WORDS[network]}`));
      group.addEventListener('keydown', event => {
        if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); chosen = { kind: 'room', id: item.id }; host.refresh(); }
        else if (/^[0-3]$/.test(event.key)) { event.preventDefault(); setNetwork(item, Number(event.key) as ZiaNetwork); }
      });
      group.dataset.termKey = `zia-place-${item.id}`;
      drawing.append(group);
      for (const [at, zone] of (item.ziaZones ?? []).entries()) {
        const mine = chosen?.kind === 'zone' && chosen.room === item.id && chosen.at === at;
        const mark = svg('g', { class: 'zia-places-zone', 'data-zia-zone': at, 'data-zia-zone-room': item.id, 'data-network': zone.network, 'aria-pressed': String(mine) });
        mark.append(svg('title', {}, `Zone de réseau ${ZIA_NETWORK_WORDS[zone.network as ZiaNetwork]} : tirez pour la déplacer`),
          svg('rect', { x: zone.x, y: zone.z, width: zone.width, height: zone.depth, fill: COLOURS[zone.network as ZiaNetwork], 'clip-path': `url(#zia-place-${index})` }));
        if (zone.width >= 0.8 && zone.depth >= 0.4) mark.append(svg('text', { x: zone.x + zone.width / 2, y: zone.z + 0.32, 'text-anchor': 'middle', 'font-size': 0.24 }, zone.width >= 1.6 ? `${bars(zone.network as ZiaNetwork)} ${ZIA_NETWORK_WORDS[zone.network as ZiaNetwork]}` : bars(zone.network as ZiaNetwork)));
        if (mine) mark.append(svg('rect', { x: zone.x + zone.width - 0.14, y: zone.z + zone.depth - 0.14, width: 0.28, height: 0.28, class: 'zia-places-corner' }));
        drawing.append(mark);
      }
    }
    const shown = new Map(rooms.map((item, index) => [item.id, index]));
    for (const entity of room.entities) {
      const speaker = entity.mechanism?.type === 'speaker' && !entity.soundDecor;
      const screen = entity.zia && isZiaScreenModel(entity.model);
      const terminal = entity.id === host.terminal();
      if (!speaker && !screen && !terminal) continue;
      const home = probe?.roomOf(entity);
      const index = home && shown.get(home.id);
      if (index === undefined) continue;
      const [x, , z] = entity.position;
      const kind = terminal ? 'terminal' : speaker ? 'speaker' : 'screen';
      const reach = speaker ? reachOf(entity) : screen ? ZIA_REACH : 0;
      const mark = svg('g', { class: `zia-places-${kind}`, 'data-zia-place': entity.id });
      mark.append(svg('title', {}, speaker ? `${entity.label} : porte à ${metres(reach)} m dans sa pièce${serves(entity, who) ? '' : ` ; ${aiCast[who].name} ne s’en sert pas`}` : `${entity.label}${reach ? ` : l’IA réagit à ${reach} m` : ' : terminal de ZIA'}`));
      if (speaker) {
        mark.dataset.ziaSpeaker = entity.id;
        mark.dataset.serves = String(serves(entity, who));
        mark.setAttribute('aria-pressed', String(chosen?.kind === 'speaker' && chosen.id === entity.id));
      }
      if (reach) mark.append(svg('circle', { cx: x, cy: z, r: reach, class: 'zia-places-reach', 'clip-path': `url(#zia-place-${index})` }));
      mark.append(terminal ? svg('rect', { x: x - 0.2, y: z - 0.2, width: 0.4, height: 0.4, class: 'zia-places-dot' }) : svg('circle', { cx: x, cy: z, r: 0.2, class: 'zia-places-dot' }));
      drawing.append(mark);
    }
    showView();
  }

  // ---- The settings ---------------------------------------------------------------------------
  /** The four qualities, side by side; `said`: each one's effect written under (a room or a zone alone). */
  function networkPicker(value: ZiaNetwork | undefined, change: (network: ZiaNetwork) => void, label: string, key: string) {
    const group = h('div', { className: 'zia-net-picker', role: 'group', ariaLabel: label });
    for (const level of LEVELS) {
      const choice = button(ZIA_NETWORK_WORDS[level], () => change(level), WHAT[level], { ziaNet: String(level), termKey: `${key}-${level}` });
      choice.setAttribute('aria-pressed', String(level === value));
      choice.style.setProperty('--net', COLOURS[level]);
      group.append(choice);
    }
    return group;
  }
  const speakerButton = (entity: Entity) => {
    const item = button(`🔊 ${entity.label} · ${metres(reachOf(entity))} m`, () => { chosen = { kind: 'speaker', id: entity.id }; host.refresh(); }, 'Régler ce haut-parleur', { ziaSpeakerOpen: entity.id });
    if (!serves(entity, host.who())) item.classList.add('zia-places-off');
    return item;
  };
  const back = () => button('‹ Tout le niveau', () => { chosen = undefined; host.refresh(); }, 'Revenir au réglage de toutes les pièces', { ziaPlacesBack: '' });

  function roomSettings(room: Room, item: PlanRoom, box: HTMLElement) {
    const who = host.who();
    const network = (item.ziaNetwork ?? ZIA_NETWORK_DEFAULT) as ZiaNetwork;
    box.append(back(), h('h3', { textContent: item.label }), h('h4', { textContent: 'Réseau de la pièce' }),
      networkPicker(network, next => setNetwork(item, next), `Réseau dans ${item.label}`, 'zia-room-net'), h('p', { className: 'term-note', textContent: WHAT[network] }));
    const share = probe!.silentShare(item, who);
    if (share > SILENT) {
      const warning = h('p', { className: 'zia-places-warning', textContent: `${aiCast[who].name} se tait ${share > 0.95 ? 'dans toute la pièce' : `sur ${Math.round(share * 100)} % de la pièce`} : ses messages attendent que R-01 retrouve du réseau.` });
      warning.dataset.ziaSilent = item.id;
      box.append(warning);
    }
    const zones = item.ziaZones ?? [];
    box.append(h('h4', { textContent: `Zones de réseau (${zones.length})` }),
      ...zones.map((zone, at) => button(`${bars(zone.network as ZiaNetwork)} ${ZIA_NETWORK_WORDS[zone.network as ZiaNetwork]} · ${metres(zone.width)} × ${metres(zone.depth)} m`, () => { chosen = { kind: 'zone', room: item.id, at }; host.refresh(); }, 'Régler cette zone', { ziaZoneOpen: String(at) })),
      button('＋ Dessiner une zone', () => { tool = 'zone'; host.report('Tirez un rectangle dans la pièce : une coupure, un relais…'); host.refresh(); }, 'Un endroit de la pièce où le réseau est différent', { ziaZoneAdd: '' }));
    const speakers = speakersOf(room).filter(entity => probe!.roomOf(entity)?.id === item.id);
    box.append(h('h4', { textContent: `Haut-parleurs (${speakers.length})` }), ...speakers.map(speakerButton),
      button('＋ Poser un haut-parleur', () => addSpeaker(item, item.x + item.width / 2, item.z + item.depth / 2), 'Au mur le plus proche du milieu de la pièce ; tirez-le ensuite sur le plan', { ziaSpeakerAdd: '' }),
      ...changedInPlay(room, item));
  }
  function zoneSettings(item: PlanRoom, zone: Zone, at: number, box: HTMLElement) {
    const size = (label: string, key: 'x' | 'z' | 'width' | 'depth') => {
      const control = h('input', { type: 'number', step: String(STEP), value: String(zone[key]), ariaLabel: label });
      control.dataset.ziaZoneField = key;
      control.dataset.termKey = `zia-zone-${key}`;
      if (key === 'width' || key === 'depth') control.min = String(STEP);
      control.onchange = () => {
        if (Number.isFinite(control.valueAsNumber)) setZone(item.id, at, { [key]: control.valueAsNumber }, 'Zone de réseau réglée.');
        else control.value = String(zone[key]);
      };
      return h('label', { className: 'term-field' }, h('span', { textContent: label }), control);
    };
    box.append(button(`‹ ${item.label}`, () => { chosen = { kind: 'room', id: item.id }; host.refresh(); }, 'Revenir à la pièce', { ziaPlacesBack: '' }),
      h('h3', { textContent: 'Zone de réseau' }), networkPicker(zone.network as ZiaNetwork, network => setZone(item.id, at, { network }, `Zone de réseau : ${ZIA_NETWORK_WORDS[network]}.`), 'Réseau dans la zone', 'zia-zone-net'),
      h('p', { className: 'term-note', textContent: WHAT[zone.network as ZiaNetwork] }),
      size('Largeur (m)', 'width'), size('Profondeur (m)', 'depth'), size('Position X (m)', 'x'), size('Position Z (m)', 'z'),
      h('p', { className: 'term-note', textContent: 'Elle remplace le réseau de la pièce là où elle passe. Si deux zones se couvrent, la dernière dessinée l’emporte.' }),
      button('Supprimer la zone', () => removeZone(item.id, at), 'La pièce reprend son réseau à cet endroit', { ziaZoneRemove: '' }));
  }
  function speakerSettings(entity: Entity, box: HTMLElement) {
    const reach = reachOf(entity);
    const [low, high] = SPEAKER_REACH_LIMITS;
    const said = (value: number) => `Portée pour les IA : ${metres(value)} m${value >= high ? ' (toute la pièce)' : ''}`;
    const title = h('span', { textContent: said(reach) });
    const slider = h('input', { type: 'range', min: String(low), max: String(high), step: '0.5', value: String(reach), ariaLabel: 'Portée pour les IA (m)' });
    slider.dataset.ziaSpeakerReach = '';
    slider.dataset.termKey = 'zia-speaker-reach';
    slider.oninput = () => { title.textContent = said(Number(slider.value)); };
    slider.onchange = () => setAi(entity, { reach: Number(slider.value) }, `« ${entity.label} » porte à ${metres(Number(slider.value))} m.`);
    const users = h('div', { className: 'zia-places-users', role: 'group', ariaLabel: 'Les IA qui parlent par ce haut-parleur' });
    const allowed = aiOf(entity)?.who ?? aiCastIds;
    for (const id of aiCastIds) {
      const box2 = check(allowed.includes(id), on => setAi(entity, { who: aiCastIds.filter(other => other === id ? on : allowed.includes(other)) }, `${aiCast[id].name} ${on ? 'parle' : 'ne parle plus'} par « ${entity.label} ».`), undefined, `zia-speaker-who-${id}`);
      box2.dataset.ziaSpeakerWho = id;
      const row = h('label', {}, box2, h('span', { textContent: aiCast[id].name }));
      row.style.setProperty('--cast-ink', aiCast[id].ink);
      users.append(row);
    }
    const home = probe?.roomOf(entity);
    box.append(home ? button(`‹ ${home.label}`, () => { chosen = { kind: 'room', id: home.id }; host.refresh(); }, 'Revenir à la pièce', { ziaPlacesBack: '' }) : back(),
      h('h3', { textContent: entity.label }), h('label', { className: 'zia-places-reach-field' }, title, slider),
      button('Toute la pièce', () => setAi(entity, { reach: high }, `« ${entity.label} » porte dans toute sa pièce.`), 'La plus grande portée : elle s’arrête toujours aux murs de la pièce', { ziaSpeakerWhole: '' }));
    if (entity.soundReach !== undefined && entity.soundReach < reach) {
      const warning = h('p', { className: 'zia-places-warning', textContent: `Sa voix s’éteint à ${metres(entity.soundReach)} m : plus loin, le joueur lit la bulle sans l’entendre.` });
      warning.dataset.ziaSpeakerQuiet = '';
      box.append(warning, button(`Porter la voix à ${metres(reach)} m`, () => patchSpeaker(entity.id, item => ({ ...item, soundReach: reach }), `La voix de « ${entity.label} » porte à ${metres(reach)} m.`), 'La portée du son, réglée aussi dans Sons', { ziaSpeakerSound: '' }));
    }
    box.append(h('h4', { textContent: 'Qui parle par lui' }), users,
      h('p', { className: 'term-note', textContent: allowed.length ? 'Une IA prend le plus proche de R-01 parmi ceux qu’elle peut utiliser, dans sa pièce.' : 'Aucune IA : il ne dit que sa propre annonce.' }));
    if (host.openLogic) box.append(button('Voir dans Construire ›', () => host.openLogic!({ at: 'object', entity: entity.id }), 'Son message, son modèle, sa hauteur', { ziaSpeakerBuild: '' }));
  }
  function levelSettings(room: Room, rooms: readonly PlanRoom[], box: HTMLElement) {
    const who = host.who();
    const name = aiCast[who].name;
    if (rooms.length) {
      const table = h('div', { className: 'zia-net-table' });
      const all = new Set(rooms.map(item => item.ziaNetwork ?? ZIA_NETWORK_DEFAULT));
      if (rooms.length > 1) table.append(h('b', { textContent: 'Tout l’étage' }), networkPicker(all.size === 1 ? [...all][0] as ZiaNetwork : undefined, network => {
        const ids = new Set(rooms.map(item => item.id));
        patchRooms(item => ids.has(item.id) ? withNetwork(item, network) : item, `Réseau ${ZIA_NETWORK_WORDS[network]} dans toutes les pièces de l’étage.`);
      }, 'Réseau de tout l’étage', 'zia-all-net'));
      for (const item of rooms) {
        const open = button(`${item.label}${item.ziaZones?.length ? ` · ${item.ziaZones.length} zone${item.ziaZones.length > 1 ? 's' : ''}` : ''}`, () => { chosen = { kind: 'room', id: item.id }; host.refresh(); }, 'Régler cette pièce', { ziaRoomOpen: item.id });
        if (probe!.silentShare(item, who) > SILENT) {
          open.append(' ⚠');
          open.title = `${name} se tait dans une partie de cette pièce : ni réseau, ni haut-parleur`;
          open.dataset.silent = '';
        }
        table.append(open, networkPicker((item.ziaNetwork ?? ZIA_NETWORK_DEFAULT) as ZiaNetwork, network => setNetwork(item, network), `Réseau dans ${item.label}`, `zia-net-${item.id}`));
      }
      box.append(h('h3', { textContent: 'Réseau par pièce' }), table);
    }
    const voices = room.settings?.voices;
    const aloud = check(voices?.[who]?.speaker === true, on => {
      const { speaker: _old, ...own } = voices?.[who] ?? {};
      void _old;
      const { [who]: _mine, ...others } = voices ?? {};
      void _mine;
      const next = on ? { ...own, speaker: true } : own;
      const all = Object.keys(next).length ? { ...others, [who]: next } : others;
      const { voices: _voices, ...settings } = room.settings ?? {};
      void _voices;
      if (host.commit({ ...room, settings: Object.keys(all).length ? { ...settings, voices: all } : settings } as Room)) host.report(on ? `${name} parle d’abord par les haut-parleurs.` : `${name} écrit d’abord dans la notification.`);
    }, undefined, 'zia-aloud');
    aloud.dataset.voiceSpeaker = '';
    const speakers = speakersOf(room);
    box.append(h('h3', { textContent: 'Haut-parleurs' }),
      h('label', { className: 'zia-places-aloud', title: 'Ses messages sortent du haut-parleur le plus proche de R-01, même avec du réseau, et ne vont pas dans le téléphone. Questions, images et réponses restent au téléphone.' }, aloud, h('span', { textContent: `${name} parle d’abord par les haut-parleurs` })),
      ...speakers.map(speakerButton));
    if (!speakers.length) box.append(h('p', { className: 'term-note', textContent: 'Aucun haut-parleur. « ＋ Haut-parleur », puis un clic près d’un mur du plan.' }));
    box.append(...changedInPlay(room));
  }

  /** The reactions that change the network while the level plays (all, or those that reach a room): they win over the plan. */
  function changedInPlay(room: Room, of?: PlanRoom): Node[] {
    const cuts = (room.reactions ?? []).filter(reaction => [...walkSteps(reaction.do)].some(({ step }) => step.do === 'zia-network' && (!of || step.room === undefined || step.room === of.id)));
    if (!cuts.length) return [];
    return [h('h3', { textContent: 'Changé pendant le jeu' }),
      h('p', { className: 'term-note', textContent: 'Ces réactions règlent le réseau d’une pièce ou de tout le niveau, et passent avant le plan. La dernière jouée l’emporte.' }),
      ...cuts.map(reaction => button(`${reaction.label} ›`, () => host.openLogic?.({ at: 'reaction', id: reaction.id }), 'Ouvrir dans Orchestrer', { ziaNetReaction: reaction.id }))];
  }

  // ---- The section ----------------------------------------------------------------------------
  function toolbar(room: Room, rooms: readonly PlanRoom[], storeys: readonly number[]) {
    const bar = h('div', { className: 'zia-places-bar', role: 'toolbar', ariaLabel: 'Outils du plan' });
    for (const [id, label, hint] of [['choose', 'Choisir', 'Choisir, déplacer, régler'], ['zone', '▭ Zone de réseau', 'Tirez un rectangle dans une pièce : le réseau y sera différent'], ['speaker', '＋ Haut-parleur', 'Un clic près d’un mur le pose']] as const) {
      const entry = button(label, () => { tool = id; host.report(id === 'choose' ? '' : `${hint}.`); host.refresh(); }, hint, { ziaPlacesTool: id });
      entry.setAttribute('aria-pressed', String(tool === id));
      bar.append(entry);
    }
    if (storeys.length > 1) {
      const select = h('select', { ariaLabel: 'Étage montré' });
      select.dataset.ziaPlacesStorey = '';
      for (const value of storeys) select.append(h('option', { value: String(value), textContent: room.floorPlan!.storeys?.[value]?.label ?? (value ? `Étage ${value}` : 'Rez-de-chaussée'), selected: value === storey }));
      select.onchange = () => { storey = Number(select.value); view = undefined; chosen = undefined; host.refresh(); };
      bar.append(select);
    }
    bar.append(h('span', { className: 'term-spring' }), button('−', () => zoom(1.25), 'Dézoomer'), button('+', () => zoom(0.8), 'Zoomer'), button('⤢', () => { fit(rooms); showView(); }, 'Tout l’étage'));
    return bar;
  }

  function render(panel: HTMLElement, settings: HTMLElement) {
    const room = host.room();
    if (!room) return;
    const plan = room.floorPlan;
    const box = h('section', { className: 'zia-places-settings' });
    box.dataset.ziaPlacesSettings = '';
    settings.append(box);
    probe = placeProbe(room);
    // The speaker chosen in « Construire » is the one the author comes to set.
    const picked = host.selection();
    if (picked?.id !== taken) {
      taken = picked?.id;
      if (picked && speakersOf(room).some(entity => entity.id === picked.id)) chosen = { kind: 'speaker', id: picked.id };
      const home = chosen?.kind === 'speaker' ? probe.roomOf(picked!) : undefined;
      if (home && (home.storey ?? 0) !== storey) { storey = home.storey ?? 0; view = undefined; }
    }
    const storeys = [...new Set((plan?.rooms ?? []).map(item => item.storey ?? 0))].sort((a, b) => a - b);
    if (!storeys.includes(storey)) { storey = storeys[0] ?? 0; view = undefined; }
    const rooms = roomsShown();
    const owner = chosen?.kind === 'room' ? chosen.id : chosen?.kind === 'zone' ? chosen.room : undefined;
    const item = owner === undefined ? undefined : rooms.find(entry => entry.id === owner);
    const zone = chosen?.kind === 'zone' ? item?.ziaZones?.[chosen.at] : undefined;
    const speakerId = chosen?.kind === 'speaker' ? chosen.id : undefined;
    const speaker = speakerId === undefined ? undefined : speakersOf(room).find(entity => entity.id === speakerId);
    // Undone or removed elsewhere: nothing is chosen any more.
    if (chosen?.kind === 'zone' && item && !zone) chosen = { kind: 'room', id: item.id };
    else if (!item && !speaker) chosen = undefined;
    if (rooms.length) {
      if (!view) fit(rooms);
      draw(room, rooms);
      drawing.dataset.tool = tool;
      readout.textContent = RESTING;
      delete readout.dataset.way;
      const page = h('div', { className: 'zia-places' }, toolbar(room, rooms, storeys), drawing, readout,
        h('p', { className: 'term-note zia-places-legend', textContent: '● bleu : haut-parleur et sa portée · ● vert : écran d’une IA · touches 0 à 3 : réseau de la pièce choisie au clavier.' }));
      page.dataset.ziaPlaces = '';
      panel.append(page);
    } else {
      const page = h('div', { className: 'zia-places' }, h('p', { className: 'term-note', textContent: 'Ce niveau n’a pas de pièces dessinées : le réseau est bon partout. Pour le régler, tracez-les dans Construire (Outils › Architecture › Pièces).' }));
      page.dataset.ziaPlaces = '';
      panel.append(page);
    }
    if (speaker) speakerSettings(speaker, box);
    else if (item && zone && chosen?.kind === 'zone') zoneSettings(item, zone, chosen.at, box);
    else if (item) roomSettings(room, item, box);
    else levelSettings(room, rooms, box);
  }

  return {
    render,
    /** « Suppr » and « Échap » on the page: the chosen zone goes, or the tool is left. Returns whether the key was used. */
    key(name: string) {
      if (name === 'Escape' && (tool !== 'choose' || chosen)) {
        if (tool !== 'choose') tool = 'choose'; else chosen = undefined;
        host.refresh();
        return true;
      }
      if (name !== 'Delete' || chosen?.kind !== 'zone') return false;
      removeZone(chosen.room, chosen.at);
      return true;
    },
  };
}
