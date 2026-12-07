import type { Entity, RouteData } from '../content/room';
import { mountFloorLineTool, type FloorLineHost } from './floor-line-tool';
import { mountTubeTool, type TubeProfile } from './tube-tool';

type Guide = Parameters<FloorLineHost['guides']>[0][number];
export type RouteProfile = 'floor-line' | TubeProfile;

/** What « Tracé » needs of the editor: the floor-line tool's needs, and the surfaces tubes are laid on. */
export interface RouteHost extends FloorLineHost {
  surfaces(): readonly Entity[];
}

const PROFILES: readonly (readonly [RouteProfile, string, string])[] = [
  ['floor-line', 'Ligne au sol', 'Ligne peinte au sol'],
  ['cable', 'Câble', 'Câble souple, posé ou suspendu'],
  ['pipe', 'Tuyau', 'Tuyau rigide, à angle droit'],
];

/**
 * « Tracé » (docs/55 § 5, lot T1): the floor-line tool and the cable and pipe tool behind one
 * button, with the profile chosen in their bars. The tool of the profile gets the clicks when the
 * tool is on; otherwise a click may choose a floor line, then a tube. Their previews and guides
 * are put together: the floor lines of one, the tubes of the other.
 */
export function mountRouteTool(stage: HTMLElement, host: RouteHost) {
  let active = false;
  let profile: RouteProfile = 'floor-line';
  let lineRoutes: readonly RouteData[] | undefined;
  let tubeRoutes: readonly RouteData[] | undefined;
  let lineGuides: readonly Guide[] = [];
  let tubeGuides: readonly Guide[] = [];
  const showRoutes = () => {
    const room = host.room()?.routes ?? [];
    host.showRoutes([...(lineRoutes ?? room).filter(route => route.profile === 'floor-line'), ...(tubeRoutes ?? room).filter(route => route.profile !== 'floor-line')]);
  };
  const guides = () => host.guides([...lineGuides, ...tubeGuides]);

  const lines = mountFloorLineTool(stage, {
    ...host,
    showRoutes: routes => { lineRoutes = routes; showRoutes(); },
    guides: segments => { lineGuides = segments; guides(); },
    chose: () => {
      tubes.select(undefined);
      if (active) setProfile('floor-line');
      host.chose();
    },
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
  });

  // The profile switch, in both bars after their titles; shown while the tool is on.
  const switches = [lines.bar, tubes.bar].map(bar => {
    const group = document.createElement('span');
    group.className = 'route-profiles';
    group.setAttribute('role', 'group');
    group.setAttribute('aria-label', 'Profil du tracé');
    group.innerHTML = PROFILES.map(([key, name, help]) => `<button type="button" data-route-profile="${key}" title="${help}">${name}</button>`).join('');
    bar.querySelector('.line-bar-title')!.after(group);
    for (const button of group.querySelectorAll<HTMLButtonElement>('[data-route-profile]')) button.onclick = () => {
      lines.select(undefined);
      tubes.select(undefined);
      setProfile(button.dataset.routeProfile as RouteProfile);
    };
    return group;
  });

  function setProfile(next: RouteProfile) {
    profile = next;
    if (next !== 'floor-line') tubes.setProfile(next);
    lines.setActive(active && next === 'floor-line');
    tubes.setActive(active && next !== 'floor-line');
    for (const group of switches) {
      group.hidden = !active;
      for (const button of group.querySelectorAll<HTMLButtonElement>('[data-route-profile]')) button.setAttribute('aria-pressed', String(button.dataset.routeProfile === next));
    }
    stage.querySelector('canvas')?.setAttribute('data-route-profile', next);
  }
  setProfile(profile);

  /** The tool that gets a click: the profile's when the tool is on. */
  type Part = Pick<typeof tubes, 'pointerDown' | 'pointerMove' | 'pointerUp' | 'keyDown'>;
  const first = (): readonly Part[] => (active && profile !== 'floor-line' ? [tubes, lines] : [lines, tubes]);

  return {
    get profile() { return profile; },
    setProfile,
    setActive(on: boolean) {
      if (active === on) return;
      active = on;
      setProfile(profile);
    },
    get selected() { return lines.selected ?? tubes.selected; },
    select(id: string | undefined) {
      lines.select(id);
      tubes.select(id);
    },
    roomChanged() {
      lines.roomChanged();
      tubes.roomChanged();
    },
    pointerDown(event: PointerEvent, tool: string) {
      return first().some(item => item.pointerDown(event, tool));
    },
    pointerMove(event: PointerEvent) {
      return first().some(item => item.pointerMove(event));
    },
    pointerUp(event: PointerEvent, keep: boolean) {
      return first().some(item => item.pointerUp(event, keep));
    },
    keyDown(event: KeyboardEvent) {
      return first().some(item => item.keyDown(event));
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
      lineRoutes = tubeRoutes = undefined;
      lines.hide();
      tubes.hide();
      setProfile(profile);
    },
  };
}
