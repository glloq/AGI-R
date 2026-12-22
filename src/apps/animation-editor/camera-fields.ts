import { aimCamera, aimOf, placed, putView, rideCamera } from '../../content/animation/camera-edit';
import type { Locate } from '../../content/animation/camera-view';
import type { CameraView } from '../../content/animation/schema';
import { button, el } from '../dom';
import { numberField, selectField, vectorInput } from './fields';
import type { CameraChange } from './camera-tool';
import type { Workbench } from './workbench';

/** « Place exacte » stays as the author left it: the fields are built again at every change. */
let placeOpen = false;

/**
 * Settings of the cinematic camera at one key (docs/144): what it looks at, what it moves with,
 * its lens, then its exact place. `write` applies a change to the view as it is at that key.
 */
export function cameraViewFields(bench: Workbench, view: CameraView, locate: Locate, write: (change: CameraChange, text: string) => void, pick: () => void, locked = false): HTMLElement[] {
  const things = (bench.room()?.entities ?? []).filter(entity => !entity.structure).map(entity => [entity.id, entity.label] as const).sort((a, b) => a[1].localeCompare(b[1], 'fr'));
  const aim = aimOf(view);
  const now = placed(view, locate);
  const named = (id: string) => (id === 'robot' ? 'R-01' : `« ${bench.entityLabel(id)} »`);
  const aiming = selectField('camera.aim', 'Vise', aim.kind === 'thing' ? `thing:${aim.id}` : aim.kind, [
    ['free', 'Rien : orientation libre'], ['point', 'Un point fixe'], ['thing:robot', 'R-01'], ...things.map(([id, label]) => [`thing:${id}`, label] as const),
  ] as readonly (readonly [string, string])[], value => {
    if (value.startsWith('thing:')) return write((from, at) => aimCamera(from, { kind: 'thing', id: value.slice(6) }, at), `La caméra suit ${named(value.slice(6))} du regard`);
    write((from, at) => aimCamera(from, { kind: value === 'point' ? 'point' : 'free' }, at), value === 'point' ? 'La caméra garde ce point au centre' : 'Orientation libre');
  }, 'Ce que la caméra garde au centre de l’image, même s’il bouge. D’une clé à la suivante, elle passe de l’un à l’autre en douceur.', locked);
  const choose = button('Choisir dans la vue', pick, 'Cliquez dans la vue l’objet ou le point à viser');
  choose.dataset.cameraPick = '';
  choose.disabled = locked;
  const riding = selectField('camera.ride', 'Se déplace avec', view.ride ?? '', [['', 'Rien : elle reste où elle est'], ['robot', 'R-01'], ...things] as readonly (readonly [string, string])[],
    value => write((from, at) => rideCamera(from, value || undefined, at), value ? `La caméra se déplace avec ${named(value)}` : 'La caméra ne suit plus de mouvement'),
    'La caméra garde sa distance à cet objet et bouge avec lui (travelling).', locked);
  const place = el('details', { className: 'anim-camera-place' }, el('summary', {}, 'Place exacte'),
    el('label', { className: 'anim-field' }, el('span', {}, 'Position (m)'), vectorInput('camera.position', now.position, { min: -100, max: 100, step: 0.1, disabled: locked },
      position => write((from, at) => putView(from, { position: [position[0]!, position[1]!, position[2]!] }, at), 'Caméra placée'))),
    ...(aim.kind === 'thing' ? [] : [el('label', { className: 'anim-field' }, el('span', {}, 'Point regardé (m)'), vectorInput('camera.target', now.target, { min: -100, max: 100, step: 0.1, disabled: locked },
      target => write((from, at) => putView(from, { target: [target[0]!, target[1]!, target[2]!] }, at), 'Point regardé placé')))]),
  );
  place.open = placeOpen;
  place.ontoggle = () => { placeOpen = place.open; };
  return [
    aiming, choose, riding,
    numberField('camera.fov', 'Champ (petit : zoom)', view.fov, { min: 15, max: 100, step: 1, unit: '°', disabled: locked }, fov => write(from => ({ ...from, fov }), 'Champ réglé')),
    numberField('camera.roll', 'Roulis', view.roll, { min: -180, max: 180, step: 1, unit: '°', disabled: locked }, roll => write(from => ({ ...from, roll }), 'Roulis réglé')),
    numberField('camera.orbit', 'Tourne autour de sa cible', view.orbit, { min: -360, max: 360, step: 1, unit: '°/s', disabled: locked }, orbit => write(from => ({ ...from, orbit }), 'Rotation réglée')),
    place,
  ];
}
