import type { Entity, RouteData } from '../content/room';
import { routesOf, type Route } from '../content/route-schema';
import { ASSET_NAMES, presetOf, ROUTE_PRESETS, type ConnectRule, type MarkingPreset, type RouteAsset, type RoutePreset } from '../content/route-presets';
import { connectMarking, connectTube, type ConnectBox, type ConnectRoom } from '../content/route-connect';
import { surfaceHit } from '../content/tube-route';
import { avoidLeg, fieldOf, type Field } from '../content/floor-line-avoid';
import { worldBox } from '../content/collision-bodies';
import { ROUTE_HEX } from '../rendering/floor-line-mesh';
import { TUBE_HEX } from '../rendering/tube-mesh';
import { createFloatingWindow } from './floating-window';
import { FLOOR_LINE_ICON, mountFloorLineTool, type FloorLineHost } from './floor-line-tool';
import { icon } from './icons';
import { mountTubeTool, type TubeProfile } from './tube-tool';
import './route-window.css';

type Guide = Parameters<FloorLineHost['guides']>[0][number];
type Vec3 = readonly [number, number, number];
export type RouteProfile = 'floor-line' | TubeProfile;
type Method = 'draw' | 'connect';

/** What « Tracé » needs of the editor: the floor-line tool's needs, and the surfaces tubes are laid on. */
export interface RouteHost extends FloorLineHost {
  surfaces(): readonly Entity[];
}

const ASSETS: readonly (readonly [RouteAsset, RouteProfile])[] = [['marking', 'floor-line'], ['cable', 'cable'], ['pipe', 'pipe'], ['barrier', 'barrier'], ['glow', 'glow']];
const assetOf = (profile: RouteProfile): RouteAsset => (profile === 'floor-line' ? 'marking' : profile);
const profileOf = (asset: RouteAsset): RouteProfile => (asset === 'marking' ? 'floor-line' : asset);
const ASSET_ICONS: Record<RouteAsset, string> = {
  marking: FLOOR_LINE_ICON,
  cable: '<svg class="icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M3 6c5 0 4 12 9 12s4-12 9-12"/></svg>',
  pipe: '<svg class="icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M3 9h10v12M3 15h4v6"/><path d="M2 8v8M12 21h8"/></svg>',
  glow: '<svg class="icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="5" cy="17" r="1.6"/><circle cx="12" cy="17" r="1.6"/><circle cx="19" cy="17" r="1.6"/><path d="M5 11v2M12 11v2M19 11v2M3 9l1.4 1.4M10 9l1.4 1.4M17 9l1.4 1.4"/></svg>',
  barrier: '<svg class="icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M3 7h18M3 13h18M5 7v13M12 7v13M19 7v13"/></svg>',
};
/** A sentence for each rule, in the steps of « Relier deux objets ». */
const RULE_TEXT = (rule: ConnectRule) => rule.kind === 'floor' ? 'au sol, à angle droit, depuis le flanc qui fait face'
  : rule.kind === 'top' ? 'du dessus de l’un au dessus de l’autre'
    : rule.kind === 'ceiling' ? 'par le plafond : il y monte, le longe et redescend sur l’autre'
      : rule.kind === 'walls' ? `le long des murs, à ${String(rule.height).replace('.', ',')} m de haut (un coin au plus)`
      : `à ${String(rule.height).replace('.', ',')} m de haut, de flanc à flanc, à angle droit`;
const BOX_COLOR = [0.84, 0.64, 0.39] as const;
const FIRST_COLOR = [0.45, 0.86, 0.81] as const;

const swatchOf = (route: Pick<Route, 'profile' | 'color'>): string => route.profile === 'floor-line'
  ? (ROUTE_HEX as Record<string, string>)[route.color] ?? '#888'
  : ((TUBE_HEX as Record<string, Record<string, string>>)[route.profile]?.[route.color]) ?? '#888';
export const presetSwatch = (preset: RoutePreset) => swatchOf({ profile: profileOf(preset.asset), color: preset.settings.color } as Route);

/** The name of a route in the list: its kind, then its id. */
function routeName(route: Route): string {
  if (route.profile === 'floor-line') return `Marquage « ${route.id} »`;
  if (route.profile === 'pipe') return `Tuyau${route.solid ? ' solide' : ''} « ${route.id} »`;
  if (route.profile === 'glow') return `${route.kind === 'dots' ? 'Veilleuses' : 'Bandeau LED'} « ${route.id} »`;
  if (route.profile === 'barrier') return `${({ plinth: 'Plinthe', railing: 'Rambarde', cord: 'Cordon', handrail: 'Main courante' })[route.kind]} « ${route.id} »`;
  const kind = route.look === 'busbar' ? 'Canalisation' : route.look === 'conduit' ? 'Câble sous gaine' : route.signal ? 'Câble de signal' : 'Câble';
  return `${kind} « ${route.id} »`;
}

/** The twelve edges of a box, a guide in the view. */
function boxEdges(entity: Pick<Entity, 'position' | 'size'>, color: readonly [number, number, number]): Guide {
  const [cx, cy, cz] = entity.position;
  const [hx, hy, hz] = entity.size.map(value => value / 2 + 0.01) as [number, number, number];
  const corner = (i: number): Vec3 => [cx + (i & 1 ? hx : -hx), cy + (i & 2 ? hy : -hy), cz + (i & 4 ? hz : -hz)];
  const pairs = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]] as const;
  return { points: pairs.flatMap(([a, b]) => [...corner(a), ...corner(b)]), color: [...color] as [number, number, number] };
}

/**
 * « Tracé » (docs/55 § 5 and § 5.6): the floor-line tool and the cable and pipe tool in one
 * window over the view, moved by its title bar. The author picks an asset (marking, cable,
 * pipe), a preset, and a method: point by point (a click per point on any surface), or « Relier
 * deux objets » (two clicks on objects; the route is laid by the preset's rule). The window
 * shows the step to do next, buttons for what keys do (finish, remove the last point, cancel),
 * the settings of the next or chosen route, and the routes of the room.
 */
export function mountRouteTool(stage: HTMLElement, host: RouteHost) {
  let active = false;
  let profile: RouteProfile = 'floor-line';
  let method: Method = 'draw';
  const presets: Record<RouteAsset, string | undefined> = { marking: undefined, cable: undefined, pipe: undefined, barrier: undefined, glow: undefined };
  let lineRoutes: readonly RouteData[] | undefined;
  let tubeRoutes: readonly RouteData[] | undefined;
  let lineGuides: readonly Guide[] = [];
  let tubeGuides: readonly Guide[] = [];
  /** « Relier deux objets »: the first object clicked, and the one under the pointer. */
  let first: Entity | undefined;
  let hovered: Entity | undefined;
  let message: string | undefined;
  /** What `message` is: a refusal (amber) or what to do next (green). */
  let messageKind: 'error' | 'info' = 'error';
  const showRoutes = () => {
    const room = host.room()?.routes ?? [];
    host.showRoutes([...(lineRoutes ?? room).filter(route => route.profile === 'floor-line'), ...(tubeRoutes ?? room).filter(route => route.profile !== 'floor-line')]);
  };
  const connectGuides = (): Guide[] => method !== 'connect' || !active ? [] : [
    ...(first ? [boxEdges(first, FIRST_COLOR)] : []),
    ...(hovered && hovered !== first ? [boxEdges(hovered, BOX_COLOR)] : []),
  ];
  const guides = () => host.guides([...lineGuides, ...tubeGuides, ...connectGuides()]);

  const win = createFloatingWindow(stage, { key: 'routes', title: 'Tracés', label: 'Tracés : marquages, câbles et tuyaux', x: 12, y: 46, onClose: () => host.leave() });
  win.body.innerHTML = `
    <div class="route-assets" role="group" aria-label="Que tracer">${ASSETS.map(([asset, key]) =>
      `<button type="button" class="has-icon" data-route-profile="${key}" title="${ASSET_NAMES[asset]}">${ASSET_ICONS[asset]}<span>${asset === 'marking' ? 'Marquage' : ASSET_NAMES[asset]}</span></button>`).join('')}</div>
    <div class="route-presets" role="group" aria-label="Modèle" data-route-presets></div>
    <div class="route-methods" role="group" aria-label="Méthode">
      <button type="button" data-route-method="draw" title="Un clic par point, sur le sol, un mur ou un objet">Point par point</button>
      <button type="button" data-route-method="connect" title="Deux clics sur deux objets : le tracé se pose selon la règle du modèle">Relier deux objets</button>
    </div>
    <ol class="route-steps" data-route-steps></ol>
    <div class="route-actions">
      <button type="button" data-route-finish title="Terminer le tracé (Entrée ou double-clic)">✓ Terminer</button>
      <button type="button" data-route-back title="Retirer le dernier point (Retour arrière)">↶ Dernier point</button>
      <button type="button" data-route-cancel title="Abandonner le tracé en cours (Échap)">× Annuler</button>
    </div>
    <p class="route-message" role="status" data-route-message></p>
    <details class="route-settings" open><summary>Réglages</summary><div data-route-settings></div></details>
    <details class="route-list" open><summary data-route-list-title>Dans la salle</summary><ul data-route-list></ul></details>`;
  const q = <T extends Element>(selector: string) => win.body.querySelector<T>(selector)!;
  const presetBox = q<HTMLElement>('[data-route-presets]');
  const steps = q<HTMLOListElement>('[data-route-steps]');
  const finishButton = q<HTMLButtonElement>('[data-route-finish]');
  const backButton = q<HTMLButtonElement>('[data-route-back]');
  const cancelButton = q<HTMLButtonElement>('[data-route-cancel]');
  const messageBox = q<HTMLElement>('[data-route-message]');
  const listTitle = q<HTMLElement>('[data-route-list-title]');
  const list = q<HTMLUListElement>('[data-route-list]');

  // The window shows itself again whenever a tool's state changes; at most once per frame.
  let queued = false;
  const changed = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      render();
    });
  };

  const lines = mountFloorLineTool(stage, {
    ...host,
    showRoutes: routes => { lineRoutes = routes; showRoutes(); },
    guides: segments => { lineGuides = segments; guides(); },
    chose: () => {
      tubes.select(undefined);
      if (active) setProfile('floor-line');
      host.chose();
    },
    changed,
  });
  const tubes = mountTubeTool(stage, {
    room: host.room,
    commit: host.commit,
    ray: host.ray,
    project: host.project,
    surfaces: host.surfaces,
    leave: host.leave,
    showRoutes: routes => { tubeRoutes = routes; showRoutes(); },
    guides: segments => { tubeGuides = segments; guides(); },
    chose: chosen => {
      lines.select(undefined);
      if (active) setProfile(chosen);
      host.chose();
    },
    changed,
  });
  // The tools' bars are the window's settings.
  q<HTMLElement>('[data-route-settings]').append(lines.bar, tubes.bar);

  const tool = () => (profile === 'floor-line' ? lines : tubes);
  const asset = () => assetOf(profile);
  const preset = () => presetOf(asset(), presets[asset()]);

  function usePreset(chosen: RoutePreset) {
    presets[chosen.asset] = chosen.id;
    message = undefined;
    if (chosen.asset === 'marking') lines.usePreset((chosen as MarkingPreset).settings);
    else tubes.usePreset(chosen.asset, chosen.settings);
    render();
  }

  function setProfile(next: RouteProfile) {
    const changedAsset = next !== profile;
    profile = next;
    if (next !== 'floor-line') tubes.setProfile(next);
    lines.setActive(active && next === 'floor-line');
    tubes.setActive(active && next !== 'floor-line');
    stage.querySelector('canvas')?.setAttribute('data-route-profile', next);
    if (changedAsset) {
      first = undefined;
      message = undefined;
    }
    render();
  }

  for (const button of win.body.querySelectorAll<HTMLButtonElement>('.route-assets [data-route-profile]')) button.onclick = () => {
    lines.select(undefined);
    tubes.select(undefined);
    const next = button.dataset.routeProfile as RouteProfile;
    setProfile(next);
    // The asset's preset last picked, if any, is what the next route looks like.
    const last = presets[assetOf(next)];
    if (last) usePreset(presetOf(assetOf(next), last));
  };
  for (const button of win.body.querySelectorAll<HTMLButtonElement>('[data-route-method]')) button.onclick = () => {
    method = button.dataset.routeMethod as Method;
    tool().cancel();
    first = undefined;
    message = undefined;
    render();
    guides();
  };
  finishButton.onclick = () => {
    message = tool().finish();
    render();
  };
  backButton.onclick = () => tool().back();
  cancelButton.onclick = () => {
    if (method === 'connect') first = undefined;
    tool().cancel();
    message = undefined;
    render();
    guides();
  };

  /** The steps of the method, the one to do now marked. */
  function stepsOf(): { items: string[]; now: number } {
    const chosenPreset = preset();
    if (method === 'connect') {
      return {
        items: [
          first ? `Départ : « ${first.label} ».` : 'Cliquez le premier objet (ou un mur).',
          `Cliquez le second : le ${asset() === 'marking' ? 'marquage' : asset() === 'cable' ? 'câble' : asset() === 'pipe' ? 'tuyau' : asset() === 'barrier' ? 'bordure' : 'balisage'} se pose ${RULE_TEXT(chosenPreset.rule)}.`,
          'Ajustez-le s’il le faut : glissez ses croix, ou changez ses réglages.',
        ],
        now: first ? 1 : 0,
      };
    }
    const drawing = tool().drawing;
    const where = profile === 'floor-line' ? 'au sol' : 'sur une surface (sol, mur, objet)';
    return {
      items: [
        `Cliquez ${where} : c’est le départ.`,
        profile === 'pipe' ? 'Cliquez les points suivants : le tuyau tourne à angle droit (Maj : tronçon libre).' : 'Cliquez les points suivants (Maj : tronçon droit).',
        'Terminez : bouton « Terminer », Entrée ou double-clic.',
      ],
      now: drawing === 0 ? 0 : drawing === 1 ? 1 : 2,
    };
  }

  function render() {
    const room = host.room();
    const chosenId = lines.selected ?? tubes.selected;
    win.show(active || chosenId !== undefined);
    if (win.root.hidden) return;
    for (const button of win.body.querySelectorAll<HTMLButtonElement>('.route-assets [data-route-profile]')) button.setAttribute('aria-pressed', String(button.dataset.routeProfile === profile));
    for (const button of win.body.querySelectorAll<HTMLButtonElement>('[data-route-method]')) button.setAttribute('aria-pressed', String(button.dataset.routeMethod === method));
    // The preset whose look is that of the chosen route, or of the next one.
    const shownSettings = (asset() === 'marking' ? lines.settings : tubes.settings) as Record<string, unknown>;
    const matches = (item: RoutePreset) => Object.entries(item.settings).every(([key, value]) => key === 'avoid' || shownSettings[key] === value)
      && (item.asset !== 'pipe' && item.asset !== 'barrier' || Boolean(shownSettings.solid) === Boolean((item.settings as { solid?: boolean }).solid));
    presetBox.innerHTML = ROUTE_PRESETS[asset()].map(item => `<button type="button" data-route-preset="${item.id}" aria-pressed="${matches(item)}" title="${item.help}">
      <span class="route-swatch" style="--swatch:${presetSwatch(item)}"${item.asset === 'marking' && (item as MarkingPreset).settings.style === 'hazard' ? ' data-hazard' : ''}></span>${item.label}</button>`).join('');
    for (const button of presetBox.querySelectorAll<HTMLButtonElement>('[data-route-preset]')) button.onclick = () => usePreset(presetOf(asset(), button.dataset.routePreset));
    const { items, now } = stepsOf();
    steps.innerHTML = items.map((text, index) => `<li${index === now && active ? ' aria-current="step"' : index < now ? ' data-done' : ''}>${text}</li>`).join('');
    steps.hidden = !active;
    const drawing = method === 'draw' ? tool().drawing : 0;
    finishButton.disabled = drawing < 2;
    backButton.disabled = drawing < 1;
    cancelButton.disabled = drawing < 1 && !(method === 'connect' && first);
    finishButton.parentElement!.hidden = !active;
    const notice = message ?? tool().notice;
    messageBox.textContent = notice ?? '';
    messageBox.hidden = !notice;
    messageBox.dataset.kind = message && messageKind === 'info' ? 'info' : 'error';
    // The routes of the room: choose one, or remove it.
    const routes = routesOf(room?.routes);
    listTitle.textContent = `Dans la salle (${routes.length})`;
    list.innerHTML = routes.length ? routes.map(route => `<li${route.id === chosenId ? ' aria-current="true"' : ''}>
      <button type="button" class="route-item" data-route-item="${route.id}" title="Choisir ce tracé"><span class="route-swatch" style="--swatch:${swatchOf(route)}"></span>${routeName(route)}</button>
      <button type="button" class="has-icon" data-route-remove="${route.id}" aria-label="Supprimer ${route.id}" title="Supprimer ce tracé">${icon('trash')}</button></li>`).join('')
      : '<li class="route-empty">Aucun tracé : choisissez un modèle, puis cliquez dans la vue.</li>';
    for (const button of list.querySelectorAll<HTMLButtonElement>('[data-route-item]')) button.onclick = () => {
      const route = routes.find(item => item.id === button.dataset.routeItem);
      if (!route) return;
      if (route.profile === 'floor-line') {
        tubes.select(undefined);
        lines.select(route.id);
      } else {
        lines.select(undefined);
        tubes.select(route.id);
      }
    };
    for (const button of list.querySelectorAll<HTMLButtonElement>('[data-route-remove]')) button.onclick = () => {
      const latest = host.room();
      if (!latest) return;
      host.commit({ ...latest, routes: (latest.routes ?? []).filter(route => route.id !== button.dataset.routeRemove) });
    };
    const view = stage.querySelector('canvas');
    if (view) {
      view.dataset.routeMethod = method;
      if (first) view.dataset.routeFirst = first.id;
      else delete view.dataset.routeFirst;
    }
  }

  /** The object under a client point that a route may start or end at (not the floor or ceiling). */
  function objectAt(x: number, y: number): Entity | undefined {
    const { origin, direction } = host.ray(x, y) as { origin: Vec3; direction: Vec3 };
    const hit = surfaceHit(host.surfaces(), origin, direction);
    if (!hit || hit.entity.structure === 'floor' || hit.entity.structure === 'ceiling') return undefined;
    return hit.entity;
  }

  /**
   * The room as the rules see it: rays down to the ground and up to the ceiling, past the two
   * objects. Every solid box of the room counts, the ceiling the editor cuts away included.
   */
  function connectRoom(a: Entity, b: Entity): ConnectRoom {
    const others = (host.room()?.entities ?? []).filter(entity => entity.id !== a.id && entity.id !== b.id && entity.solid && entity.structure !== 'trigger' && entity.mechanism?.type !== 'zone');
    const base = Math.min(a.position[1] - a.size[1] / 2, b.position[1] - b.size[1] / 2);
    const bands = new Map<string, Field>();
    let ground: Field | undefined;
    return {
      ground: (x, z) => {
        const hit = surfaceHit(others, [x, base + 0.05, z], [0, -1, 0]);
        return hit ? hit.at[1] : base;
      },
      ceiling: (x, y, z) => surfaceHit(others, [x, y, z], [0, 1, 0])?.at[1],
      walls: (host.room()?.entities ?? []).filter(entity => entity.structure === 'wall'),
      // On the ground, round the large furniture (the floor lines' router), the two objects aside;
      // at a height, round whatever is in the band of heights the route takes.
      // Each field is made once per link: the rule « en hauteur » asks for up to 16 ways round.
      avoid: (from, to, width, band) => avoidLeg(band ? (bands.get(band.join()) ?? bands.set(band.join(), bandField([...others, a, b], band)).get(band.join())!) : (ground ??= fieldOf(others)), from, to, width),
      boxes: others.filter(entity => entity.structure !== 'floor' && entity.structure !== 'ceiling').map(worldBox),
    };
  }

  /** What is in the way at a height: the solid things in the band (walls included), on the room's floors. */
  function bandField(others: readonly Entity[], [bottom, top]: readonly [number, number]): Field {
    const obstacles = others.filter(entity => entity.structure !== 'floor' && entity.structure !== 'ceiling').flatMap(entity => {
      const { position, size } = worldBox(entity);
      if (position[1] + size[1] / 2 <= bottom || position[1] - size[1] / 2 >= top) return [];
      return [{ id: entity.id, label: entity.label, minX: position[0] - size[0] / 2, maxX: position[0] + size[0] / 2, minZ: position[2] - size[2] / 2, maxZ: position[2] + size[2] / 2 }];
    });
    return { obstacles, floors: fieldOf(others).floors };
  }

  /** « Relier deux objets »: the second click lays the route by the preset's rule. */
  function connect(a: Entity, b: Entity): string | undefined {
    const chosenPreset = preset();
    const boxA: ConnectBox = { position: a.position, size: a.size };
    const boxB: ConnectBox = { position: b.position, size: b.size };
    if (chosenPreset.asset === 'marking') {
      const anchors = connectMarking(boxA, boxB, (chosenPreset as MarkingPreset).settings.width / 2 + 0.1);
      if (typeof anchors === 'string') return anchors;
      lines.usePreset((chosenPreset as MarkingPreset).settings);
      return lines.place(anchors);
    }
    tubes.usePreset(chosenPreset.asset, chosenPreset.settings);
    const { radius, rigid } = tubes.shape;
    const points = connectTube(boxA, boxB, radius, chosenPreset.rule, rigid, connectRoom(a, b));
    if (typeof points === 'string') return points;
    return tubes.place(points);
  }

  return {
    get profile() { return profile; },
    setProfile,
    /**
     * From the catalogue (lot C3): this asset and model, drawn point by point. The tool must be
     * active (the editor's « line » tool) for clicks in the view to lay it.
     */
    start(chosen: RouteAsset, presetId: string) {
      method = 'draw';
      first = hovered = undefined;
      setProfile(profileOf(chosen));
      usePreset(presetOf(chosen, presetId));
      guides();
    },
    setActive(on: boolean) {
      if (active === on) return;
      active = on;
      first = hovered = undefined;
      setProfile(profile);
      guides();
    },
    get selected() { return lines.selected ?? tubes.selected; },
    select(id: string | undefined) {
      lines.select(id);
      tubes.select(id);
    },
    roomChanged() {
      lines.roomChanged();
      tubes.roomChanged();
      render();
    },
    pointerDown(event: PointerEvent, toolName: string) {
      if (active && method === 'connect' && event.button === 0 && event.target instanceof HTMLCanvasElement && !event.altKey) {
        // A chosen route's crosses still move its points.
        const owner = profile === 'floor-line' ? lines : tubes;
        if (owner.grabs(event.clientX, event.clientY)) return owner.pointerDown(event, toolName);
        const target = objectAt(event.clientX, event.clientY);
        messageKind = 'error';
        if (!target) {
          message = 'Cliquez un objet ou un mur : le sol et le plafond ne comptent pas.';
        } else if (!first) {
          first = target;
          message = undefined;
          lines.select(undefined);
          tubes.select(undefined);
        } else if (target.id === first.id) {
          message = 'C’est le même objet : cliquez-en un autre.';
        } else {
          const problem = connect(first, target);
          // Linked: the next click goes on from this object (Échap or « Annuler » stops).
          message = problem ?? `Relié à « ${target.label} ». Cliquez un autre objet pour continuer depuis lui, ou Échap pour arrêter.`;
          messageKind = problem ? 'error' : 'info';
          if (!problem) first = target;
        }
        render();
        guides();
        return true;
      }
      const parts = active && profile !== 'floor-line' ? [tubes, lines] : [lines, tubes];
      const taken = parts.some(item => item.pointerDown(event, toolName));
      if (taken) message = undefined;
      return taken;
    },
    pointerMove(event: PointerEvent) {
      if (active && method === 'connect' && !event.buttons) {
        const next = objectAt(event.clientX, event.clientY);
        if (next !== hovered) {
          hovered = next;
          guides();
        }
      }
      const parts = active && profile !== 'floor-line' ? [tubes, lines] : [lines, tubes];
      return parts.some(item => item.pointerMove(event));
    },
    pointerUp(event: PointerEvent, keep: boolean) {
      const parts = active && profile !== 'floor-line' ? [tubes, lines] : [lines, tubes];
      return parts.some(item => item.pointerUp(event, keep));
    },
    keyDown(event: KeyboardEvent) {
      if (active && method === 'connect' && first && event.key === 'Escape') {
        first = undefined;
        render();
        guides();
        return true;
      }
      const parts = active && profile !== 'floor-line' ? [tubes, lines] : [lines, tubes];
      return parts.some(item => item.keyDown(event));
    },
    keyUp(event: KeyboardEvent) {
      lines.keyUp(event);
      tubes.keyUp(event);
    },
    probe() {
      lines.probe();
      tubes.probe();
    },
    hide() {
      active = false;
      first = hovered = undefined;
      lineRoutes = tubeRoutes = undefined;
      lines.hide();
      tubes.hide();
      setProfile(profile);
      win.show(false);
    },
  };
}
