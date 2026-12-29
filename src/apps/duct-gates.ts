/**
 * The hatches inside the ducts (lot CONDUITS-23, docs/117 § 24, greg 2026-12-29 « l'ajout de trappes avec
 * des niveaux d'accès dans les conduits à des emplacements voulus »), a part of the tool « Conduits »:
 * laid where the duct is clicked, slid along it by its ball, opened by a signal, as R-01 comes, or by
 * R-01's access level. The level asked for lives in a reaction (`duct-access.ts`), which « Orchestrer » shows.
 */
import { ACCESS_LEVELS, accessAtStart, accessGiver, accessGivers, gateAccess, withAccessAtStart, withAccessGiver, withGateAccess } from '../content/duct-access';
import { setDuctGates } from '../content/floor-plan-ops';
import { DUCT, ductHeight, ductSpan, gateId, gatePlaces, type PlanDuct, type PlanGate } from '../content/floor-plan-ducts';
import { storeyElevation } from '../content/floor-plan-storeys';
import { onLevel } from '../content/tube-points';
import { gateSpot } from '../content/duct-walls';
import type { GuideShape } from '../content/duct-glow';
import type { Entity, FloorPlan, Room } from '../content/room';
import type { PointHandle } from './duct-tool';

type Vec3 = readonly [number, number, number];
type Point = readonly [number, number];
type Colour = readonly [number, number, number];
export type GateLook = Pick<PlanGate, 'look' | 'slide' | 'tint'>;

export interface GateHost {
  room(): Room | undefined;
  plan(): FloorPlan | undefined;
  duct(): PlanDuct | undefined;
  /** The duct and the hatch chosen. */
  choose(duct: string, n: number | undefined): void;
  edit(make: (whole: FloorPlan) => { plan: FloorPlan } | { reason: string }, unwire?: string, after?: (room: Room) => Room): FloorPlan | undefined;
  say(text: string | undefined, kind?: 'error' | 'info'): void;
  refresh(): void;
  ray(x: number, y: number): { origin: Vec3; direction: Vec3 };
  project(point: Vec3): readonly [number, number];
  /** The object of the view under the pointer. */
  hit(x: number, y: number): Entity | undefined;
  grid(): number;
  automate?: ((id: string, next: 'do' | 'when') => void) | undefined;
  /** The rows of a hatch's look, the same as an end's. */
  lookRows(style: GateLook, target: string): string;
}

const GRAB = 14;
const escape = (text: string) => text.replace(/[&<>"]/g, char => `&#${char.charCodeAt(0)};`);
const metres = (value: number) => `${String(Math.round(value * 100) / 100).replace('.', ',')} m`;
const KINDS = [['', '▮', 'Commandée', 'Un signal l’ouvre : bouton, levier, réaction (Orchestrer)'], ['auto', '⇆', 'Automatique', 'S’ouvre quand R-01 approche, se referme derrière lui'], ['level', '🔒', 'Niveau d’accès', 'S’ouvre quand R-01 approche avec le niveau demandé']] as const;

export function ductGates(host: GateHost) {
  /** The hatch chosen in the chosen duct. */
  let chosen: number | undefined;
  /** What the next hatch laid is like: the last one set. */
  let next: Omit<PlanGate, 'n' | 'side' | 'at'> & { level: number } = { opens: 'level', level: 1 };
  let held: { pointer: number; x: number; y: number; id: string; n: number; moved: boolean; to?: { side: number; at: number; onto?: string } | undefined } | undefined;
  /** The hatch under the pointer, lit. */
  let hover: string | undefined;

  const gateOf = (duct: PlanDuct | undefined, n: number | undefined) => duct?.hatches?.find(item => item.n === n);
  const entity = (duct: PlanDuct, n: number) => {
    const id = gateId(duct.id, n);
    return host.room()?.entities.find(item => item.id === id || item.id === `${id}-e${duct.storey ?? 0}`);
  };

  /** A hatch laid where the duct was clicked. */
  function add(at: Point) {
    const duct = host.duct();
    const whole = host.plan();
    if (!duct || !whole) return;
    if ((duct.hatches?.length ?? 0) >= 8) return host.say('Un conduit a au plus 8 trappes intérieures.');
    const spot = gateSpot(whole, duct, at, { grid: host.grid() });
    if (!spot) return host.say('Pas la place d’une trappe sur ce côté : il lui faut une partie droite et à plat.');
    const n = Math.max(0, ...(duct.hatches ?? []).map(item => item.n)) + 1;
    const { level, ...look } = next;
    // On the floor it slides down into it: nothing sticks out over the duct.
    const slide = look.slide ?? (gatePlaces({ ...duct, hatches: [{ n, ...spot }] })[0]?.level ? undefined : 'down');
    const gate: PlanGate = { n, side: spot.side, at: spot.at, ...look, ...(slide ? { slide } : {}) };
    if (host.edit(all => setDuctGates(all, duct.id, [...(duct.hatches ?? []), gate]), undefined, room => (gate.opens === 'level' ? withGateAccess(room, duct.id, n, level) : room))) {
      host.choose(duct.id, n);
      chosen = n;
      host.say(`Trappe posée${spot.onto ? `, ${spot.onto}` : ''} : glissez sa boule le long du conduit pour la déplacer.`, 'info');
    }
  }
  /** The chosen hatch changed. */
  function patch(make: (gate: PlanGate) => PlanGate, unwire?: string, after?: (room: Room) => Room) {
    const duct = host.duct();
    const n = chosen;
    if (!duct || n === undefined) return;
    host.edit(all => setDuctGates(all, duct.id, (duct.hatches ?? []).map(item => (item.n === n ? make(item) : item))), unwire, after);
    host.refresh();
  }
  function setKind(kind: string) {
    const duct = host.duct();
    const n = chosen;
    if (!duct || n === undefined) return;
    const level = gateAccess(host.room()!, duct.id, n) ?? next.level;
    next = { ...next, opens: 'auto', level };
    if (kind === '') delete next.opens;
    else next.opens = kind as 'auto' | 'level';
    patch(({ opens: _old, ...gate }) => (void _old, kind ? { ...gate, opens: kind as 'auto' | 'level' } : gate), kind ? gateId(duct.id, n) : undefined, room => withGateAccess(room, duct.id, n, kind === 'level' ? level : undefined));
  }
  /** Only the logic of the level changes, the plan stays: one step of undo all the same. */
  const logic = (make: (room: Room) => Room) => {
    host.edit(all => ({ plan: all }), undefined, make);
    host.refresh();
  };
  function setLook(key: 'look' | 'slide' | 'tint', value: string) {
    const set = <T extends GateLook>(style: T): T => {
      const made = { ...style, [key]: value } as T;
      if (!value) delete made[key];
      return made;
    };
    next = set(next);
    patch(set);
  }
  function remove(n: number) {
    const duct = host.duct();
    if (!duct) return;
    if (host.edit(all => setDuctGates(all, duct.id, (duct.hatches ?? []).filter(item => item.n !== n)), undefined, room => withGateAccess(room, duct.id, n, undefined))) {
      if (chosen === n) chosen = undefined;
      host.say('Trappe retirée (Ctrl+Z pour revenir).', 'info');
    }
    host.refresh();
  }

  const words = (duct: PlanDuct, gate: PlanGate) => {
    const level = gate.opens === 'level' ? gateAccess(host.room()!, duct.id, gate.n) : undefined;
    return gate.opens === 'auto' ? 'automatique' : gate.opens === 'level' ? (level === undefined ? 'sans réaction' : `niveau ${level}`) : 'commandée';
  };

  /** The card of the chosen hatch, or nothing. */
  function card(duct: PlanDuct): string | undefined {
    const gate = gateOf(duct, chosen);
    const room = host.room();
    if (!gate || !room) return undefined;
    const level = gateAccess(room, duct.id, gate.n);
    const giver = level === undefined ? undefined : accessGiver(room, level);
    const start = accessAtStart(room);
    return `<section class="duct-part" data-duct-part="gate-${gate.n}"><h5>Trappe ${gate.n} · côté ${gate.side + 1}, à ${metres(gate.at)}</h5>
      <div class="duct-ends duct-three" role="group" aria-label="Ouverture de la trappe">${KINDS.map(([value, icon, name, help]) => `<button type="button" data-duct-gate-kind="${value}" aria-pressed="${(gate.opens ?? '') === value}" title="${help}"><b aria-hidden="true">${icon}</b>${name}</button>`).join('')}</div>
      ${gate.opens === 'level' ? `<div class="duct-levels" role="group" aria-label="Niveau demandé"><span>Niveau demandé</span>${ACCESS_LEVELS.map(value => `<button type="button" data-duct-gate-level="${value}" aria-pressed="${level === value}">${value}</button>`).join('')}</div>
        ${level === undefined ? '<small class="duct-fit" data-duct-gate-lost>Plus aucune réaction ne l’ouvre : choisissez un niveau pour l’écrire à nouveau.</small>' : `<label class="duct-row" title="Quand le joueur s’en sert (badge ramassé, bouton, lecteur…), R-01 a ce niveau pour la suite">Niveau ${level} donné par <select data-duct-gate-giver="${level}"><option value="">${giver === '' ? 'un évènement (Orchestrer)' : 'rien encore'}</option>${accessGivers(room).map(item => `<option value="${escape(item.id)}"${item.id === giver ? ' selected' : ''}>${escape(item.label)}</option>`).join('')}</select></label>
        <label class="duct-row">R-01 commence au niveau <select data-duct-gate-start>${[0, ...ACCESS_LEVELS].map(value => `<option value="${value}"${value === start ? ' selected' : ''}>${value}</option>`).join('')}</select></label>
        ${start < level && giver === undefined ? `<small class="duct-fit" data-duct-gate-locked>Pour l’instant, rien ne donne le niveau ${level} : R-01 ne passera pas.</small>` : ''}
        <small class="duct-fit">Tout est visible dans Orchestrer, groupe « Niveaux d’accès ».</small>`}` : ''}
      ${!gate.opens && host.automate ? '<button type="button" class="duct-automate" data-duct-gate-automate title="Ouvre « Orchestrer » sur une réaction qui commande cette trappe">⚡ Commander la trappe</button>' : ''}
      ${host.lookRows(gate, 'gate')}
      <small class="duct-fit">Glissez sa boule dans la vue pour la déplacer.</small>
      <div class="duct-actions"><button type="button" data-duct-gate-remove="${gate.n}" title="Retire cette trappe (Suppr)">− Retirer la trappe</button></div>
    </section>`;
  }
  /** Its hatches in the list of what the duct carries. */
  const rows = (duct: PlanDuct) => (duct.hatches ?? []).map(gate => `<div class="duct-row" data-duct-gate-row="${gate.n}"><button type="button" class="duct-gate-pick" data-duct-gate-pick="${gate.n}" aria-pressed="${gate.n === chosen}" title="Régler cette trappe">Trappe ${gate.n}, côté ${gate.side + 1} · ${words(duct, gate)}</button><button type="button" data-duct-gate-remove="${gate.n}" title="Retirer cette trappe">×</button></div>`);

  function wire(all: <T extends Element>(selector: string) => T[]) {
    const duct = host.duct();
    const click = (selector: string, does: (button: HTMLButtonElement) => void) => {
      for (const button of all<HTMLButtonElement>(selector)) button.onclick = () => does(button);
    };
    click('[data-duct-gate-kind]', button => setKind(button.dataset.ductGateKind!));
    click('[data-duct-gate-level]', button => {
      const n = chosen;
      if (!duct || n === undefined) return;
      next = { ...next, level: Number(button.dataset.ductGateLevel) };
      logic(room => withGateAccess(room, duct.id, n, next.level));
    });
    click('[data-duct-gate-remove]', button => remove(Number(button.dataset.ductGateRemove)));
    click('[data-duct-gate-pick]', button => {
      if (!duct) return;
      host.choose(duct.id, chosen = Number(button.dataset.ductGatePick));
      host.refresh();
    });
    click('[data-duct-gate-automate]', () => {
      const leaf = duct && chosen !== undefined ? entity(duct, chosen) : undefined;
      if (leaf) host.automate?.(leaf.id, 'do');
    });
    for (const select of all<HTMLSelectElement>('[data-duct-gate-giver]')) select.onchange = () => logic(room => withAccessGiver(room, Number(select.dataset.ductGateGiver), select.value || undefined));
    for (const select of all<HTMLSelectElement>('[data-duct-gate-start]')) select.onchange = () => logic(room => withAccessAtStart(room, Number(select.value)));
  }

  /** The hatch under a client point: its ball, its leaf or its casing. */
  function under(x: number, y: number): { id: string; n: number } | undefined {
    const duct = host.duct();
    const whole = host.plan();
    if (!whole) return undefined;
    if (duct) for (const place of gatePlaces(duct)) {
      const [px, py] = host.project(ballAt(whole, duct, place));
      if (Math.hypot(px - x, py - y) <= GRAB) return { id: duct.id, n: place.gate.n };
    }
    const id = host.hit(x, y)?.id;
    if (!id) return undefined;
    for (const item of whole.ducts) for (const gate of item.hatches ?? []) if ([gateId(item.id, gate.n), gateId(item.id, gate.n, 'gatebox')].some(part => id === part || id === `${part}-e${item.storey ?? 0}`)) return { id: item.id, n: gate.n };
    return undefined;
  }
  type Place = ReturnType<typeof gatePlaces>[number];
  const ballAt = (whole: FloorPlan, duct: PlanDuct, place: Place): Vec3 => [place.at[0], storeyElevation(whole, duct.storey ?? 0) + place.level + ductHeight(duct) + DUCT.shell + 0.14, place.at[1]];

  function spotUnder(id: string, n: number, x: number, y: number) {
    const whole = host.plan();
    const duct = whole?.ducts.find(item => item.id === id);
    const gate = gateOf(duct, n);
    if (!whole || !duct || !gate) return undefined;
    const { origin, direction } = host.ray(x, y);
    const place = gatePlaces({ ...duct, hatches: [gate] })[0];
    const at = place && onLevel(origin, direction, storeyElevation(whole, duct.storey ?? 0) + place.level + ductHeight(duct), 0.001);
    return at && gateSpot(whole, duct, at, { grid: host.grid(), skip: n });
  }

  return {
    add, card, rows, wire, under, setLook,
    get chosen() { return chosen; },
    choose(n: number | undefined) { chosen = n; },
    /** Suppr on the chosen hatch. */
    removeChosen(): boolean {
      if (!gateOf(host.duct(), chosen)) return false;
      remove(chosen!);
      return true;
    },
    get dragging() { return held !== undefined; },
    down(event: PointerEvent): boolean {
      const found = under(event.clientX, event.clientY);
      if (!found) return false;
      host.choose(found.id, chosen = found.n);
      held = { pointer: event.pointerId, x: event.clientX, y: event.clientY, ...found, moved: false };
      (event.target as HTMLElement).setPointerCapture(event.pointerId);
      host.say(undefined);
      host.refresh();
      return true;
    },
    /** True when the drag takes the move. */
    move(event: PointerEvent): boolean {
      if (!held || event.pointerId !== held.pointer) return false;
      if (Math.hypot(event.clientX - held.x, event.clientY - held.y) > 6) held.moved = true;
      if (held.moved) {
        held.to = spotUnder(held.id, held.n, event.clientX, event.clientY) ?? held.to;
        host.say(held.to ? `Trappe à ${metres(held.to.at)} du début du côté ${held.to.side + 1}${held.to.onto ? `, ${held.to.onto}` : ''}. Lâchez pour la poser.` : 'Restez sur le conduit : la trappe y glisse.', 'info');
      }
      return true;
    },
    up(event: PointerEvent, keep: boolean): boolean {
      if (!held || event.pointerId !== held.pointer) return false;
      const done = held;
      held = undefined;
      if (keep && done.moved && done.to) {
        const { side, at } = done.to;
        const duct = host.duct();
        if (duct && host.edit(all => setDuctGates(all, duct.id, (duct.hatches ?? []).map(item => (item.n === done.n ? { ...item, side, at } : item))))) host.say(`Trappe déplacée${done.to.onto ? `, ${done.to.onto}` : ''} (Ctrl+Z pour revenir).`, 'info');
      }
      host.refresh();
      return true;
    },
    /** Lights the hatch under the pointer; whether that changed. */
    hover(found: { id: string; n: number } | undefined): boolean {
      const key = found && `${found.id}:${found.n}`;
      if (key === hover) return false;
      hover = key;
      return true;
    },
    /** The balls of the chosen duct's hatches, and the frame of the one chosen, held or pointed at. */
    guides(hot: Colour, calm: Colour): { shapes: GuideShape[]; balls: PointHandle[] } {
      const whole = host.plan();
      const shapes: GuideShape[] = [];
      const balls: PointHandle[] = [];
      if (!whole) return { shapes, balls };
      const own = host.duct()?.id;
      for (const duct of whole.ducts) {
        const shown = held?.id === duct.id && held.to ? { ...duct, hatches: duct.hatches!.map(item => (item.n === held!.n ? { ...item, ...held!.to } : item)) } : duct;
        for (const place of gatePlaces(shown)) {
          const lit = hover === `${duct.id}:${place.gate.n}` || (own === duct.id && chosen === place.gate.n);
          if (own === duct.id) balls.push({ at: ballAt(whole, shown, place), color: lit ? hot : calm, size: lit ? 0.12 : 0.09 });
          if (!lit) continue;
          const half = ductSpan(duct).HALF;
          const low = storeyElevation(whole, duct.storey ?? 0) + place.level;
          const corner = (across: number, up: number): Vec3 => (place.axis === 'x' ? [place.at[0], low + up, place.at[1] + across] : [place.at[0] + across, low + up, place.at[1]]);
          const [a, b, c, d] = [corner(-half, 0), corner(half, 0), corner(half, ductHeight(duct)), corner(-half, ductHeight(duct))];
          shapes.push({ points: [a, b, b, c, c, d, d, a].flat(), color: hot }, { points: [a, b, c, a, c, d].flat(), color: hot, fill: true });
        }
      }
      return { shapes, balls };
    },
    /** Diagnostic: the stored hatches of a duct. */
    text: (duct: PlanDuct) => (duct.hatches ?? []).map(gate => `${gate.n}:${gate.side}:${gate.at}:${words(duct, gate)}`).join(','),
  };
}
