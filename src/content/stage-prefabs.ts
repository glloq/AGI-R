import { kitColors, type KitAssetId } from './asset-kit';
import { createFormPiece, withFormChange } from './forms';
import { kitAssets } from './kit-catalog';
import { kitCollidersFor } from './kit-colliders';
import type { Prefab } from './prefabs';
import type { Entity } from './room';

/*
 * Lot OBJETS-1 (docs/206): the objects of lot 43 with what makes them work, as levels 1 and 2 use
 * them. All face +z. What needs reactions has its model in « Orchestrer » (`reaction-models.ts`):
 * the Simon, the timed run, the stand that turns and goes up.
 */

type Vec3 = [number, number, number];
const NAVY = '#1f3b57', INK = '#1d2730', PAPER = '#f4f1e6';

const kit = (id: string, label: string, model: KitAssetId, position: Vec3, extra: Partial<Entity> = {}): Entity => {
  const size = (extra.size ?? [...kitAssets[model].size]) as Vec3, colliders = extra.solid === false ? undefined : kitCollidersFor(model, size);
  return { id, label, position, color: kitColors[model] ?? '#8a949c', solid: true, model, ...(colliders ? { colliders } : {}), ...extra, size } as Entity;
};
const flat = (id: string, label: string, position: Vec3, [width, height]: readonly [number, number], mechanism: object, color = '#ffffff'): Entity => ({
  id, label, position, size: [width, height, 0.01], color, solid: false,
  mechanism: { type: 'decal', facing: '+z', frame: 'none', clue: false, reveal: 'always', ...mechanism },
} as Entity);
const text = (id: string, label: string, words: string, position: Vec3, size: readonly [number, number], { background, color = '#ffffff', taper }: { background?: string; color?: string; taper?: true } = {}) =>
  flat(id, label, position, size, { content: 'text', text: words, textStyle: { font: 'condensed', bold: true, align: 'center', ...(background ? { background } : {}), ...(taper ? { taper } : {}) } }, color);
const button = (id: string, label: string, position: Vec3, size: Vec3, color: string): Entity =>
  kit(id, label, 'wall-button', position, { size, color, solid: false, mechanism: { type: 'timed-button', seconds: 0.4 } });
const lamp = (id: string, label: string, position: Vec3, size: Vec3, color: string, model: KitAssetId = 'signal-lamp'): Entity => kit(id, label, model, position, { size, color, solid: false, mechanism: { type: 'lamp' } });
const form = (id: string, label: string, shape: string, params: Record<string, number>, [x, y, z]: Vec3, color: string, extra: Partial<Entity> = {}): Entity => {
  let made = createFormPiece({ entities: [] }, shape, x, z);
  for (const [key, value] of Object.entries(params)) made = withFormChange(made, { param: [key, value] });
  return { ...made, id, label, position: [x, y + made.position[1], z], color, ...extra } as Entity;
};

const SIGNS = [['circle', 'rond', '#d8452e'], ['triangle', 'triangle', '#3f9a4a'], ['star', 'étoile', '#c9992e'], ['square', 'carré', '#2f7fd0'], ['bolt', 'éclair', '#7d5ba6'], ['cross', 'croix', '#1d2730']] as const;
const SHOWN = [['sphere', { r: 0.13 }, '#d8452e'], ['cylinder', { r: 0.11, h: 0.26 }, '#2f7fd0'], ['prism', { r: 0.15, h: 0.24, n: 3 }, '#3f9a4a'],
  ['cone', { r: 0.13, h: 0.26 }, '#e98a3c'], ['cylinder', { r: 0.13, h: 0.18, n: 6 }, '#7d5ba6'], ['box', { w: 0.22, h: 0.22, d: 0.22 }, '#c9992e']] as const;
/** The four pads of the Simon: colour, x of its button on the back of the bay, its quarter of the dial. */
const PADS = [['rouge', '#c22c26', -0.54, [-0.2, 0.2]], ['verte', '#1f8a44', -0.18, [0.2, 0.2]], ['jaune', '#d9a514', 0.18, [-0.2, -0.2]], ['bleue', '#2458b8', 0.54, [0.2, -0.2]]] as const;

export const stagePrefabs = {
  'letter-cube': { label: 'Cube géant à lettre', entities: [
    kit('cube', 'Cube géant', 'letter-block', [0, 0.3, 0]), { ...text('letter', 'Lettre du cube', 'A', [0, 0.3, 0.305], [0.44, 0.44]), parent: 'cube' } as Entity,
  ] },
  'plinth-plate': { label: 'Socle avec sa plaque', entities: [
    form('plinth', 'Socle', 'plinth', { w: 0.6, d: 0.6, h: 0.5 }, [0, 0, 0], '#5a3d66'), { ...text('plate', 'Plaque du socle', 'À NE PAS NOURRIR', [0, 0.25, 0.283], [0.46, 0.13], { background: PAPER, color: INK }), parent: 'plinth' } as Entity,
  ] },
  'eye-test': { label: 'Planche de vue au texte réglable', entities: [
    kit('board', 'Planche de vue', 'eye-board', [0, 0.95, 0.02], { solid: false }), text('title', 'Titre de la planche', 'PLANCHE 1', [0, 1.84, 0.04], [1.1, 0.2], { background: NAVY }),
    text('lines', 'Lettres de la planche', 'E\nF P\nT O Z\nL P E D', [0, 1.12, 0.045], [0.96, 1.02], { color: '#15191c', taper: true }),
    text('word', 'Mot à lire au zoom', 'BRAVO', [0, 0.42, 0.045], [0.3, 0.062], { background: '#ffe95e', color: '#000000' }),
  ] },
  'symbol-desk': { label: 'Pupitre à symboles', entities: [
    kit('desk', 'Pupitre à symboles', 'symbol-desk', [0, 0.36, 0]),
    ...SIGNS.flatMap(([name, said, tint], k) => {
      const x = (k - 2.5) * 0.4;
      return [flat(`sign-${name}`, `Symbole « ${said} »`, [x, 0.56, 0.256], [0.24, 0.24], { content: 'symbol', symbol: name }, tint),
        button(`key-${name}`, `Bouton « ${said} »`, [x, 0.32, 0.275], [0.13, 0.13, 0.05], tint), lamp(`lamp-${name}`, `Voyant « ${said} »`, [x, 0.8, 0], [0.14, 0.16, 0.14], tint)];
    }),
  ], links: SIGNS.map(([name]) => ({ from: `key-${name}`, to: `lamp-${name}` })) },
  'showcase-curtain': { label: 'Présentoir à six pièces et son rideau', entities: [
    kit('showcase', 'Présentoir', 'showcase', [0, 0.15, 0]),
    ...SHOWN.map(([shape, params, tint], k) => form(`piece-${k + 1}`, `Pièce ${k + 1}`, shape, { ...params }, [(k - 2.5) * 0.42, 0.3, 0], tint, { solid: false })),
    // Shut, it hides the six places; open, it waits above them.
    { id: 'shutter', label: 'Rideau du présentoir', position: [0, 1.62, 0.25], size: [3.1, 0.62, 0.04], color: '#6e6483', solid: true, surface: { material: 'corrugated', tint: '#6e6483' }, mechanism: { type: 'door', travel: [0, -1.01, 0], seconds: 0.7 } } as unknown as Entity,
    { id: 'housing', label: 'Coffre du rideau', position: [0, 1.98, 0.25], size: [3.2, 0.14, 0.2], color: '#4f4860', solid: false, surface: { material: 'plaster', tint: '#4f4860' } } as Entity,
    kit('button', 'Bouton du rideau', 'wall-button', [1.42, 0.15, 0.3], { size: [0.12, 0.12, 0.05], solid: false, mechanism: { type: 'switch', initial: false } }),
  ], links: [{ from: 'button', to: 'shutter' }] },
  'simon-game': { label: 'Borne Simon à quatre touches', entities: [
    kit('cabinet', 'Borne Simon', 'simon-cabinet', [0, 0.96, 0]),
    ...PADS.flatMap(([said, tint, x, [dx, dy]]) => [button(`key-${said}`, `Touche ${said}`, [x, 0.3, -0.18], [0.3, 0.36, 0.08], tint), lamp(`lamp-${said}`, `Voyant ${said}`, [dx, 1.37 + dy, -0.55], [0.32, 0.32, 0.04], tint, 'panel-lamp')]),
  ] },
  'start-gantry': { label: 'Portique de départ à feux', entities: [
    kit('gantry', 'Portique de départ', 'start-gantry', [0, 0.85, 0]),
    ...[['red', 'Feu rouge', -0.4, '#e0483e'], ['green', 'Feu vert', 0.4, '#3fae5a']].map(([id, label, x, tint]) => lamp(id as string, label as string, [x as number, 1.38, 0.02], [0.24, 0.28, 0.24], tint as string, 'rotating-beacon')),
    text('sign', 'Panneau du départ', 'ATTENDEZ LE FEU VERT', [0, 1.86, 0.02], [2, 0.28], { background: '#e2b13c', color: INK }),
    { id: 'zone', label: 'Zone · départ', position: [0, 0.5, 0.9], size: [1.7, 1, 1.2], color: '#4fc3f7', solid: false, mechanism: { type: 'zone' } } as Entity,
  ] },
  'turning-stage': { label: 'Estrade qui tourne et monte', entities: [
    { ...form('stage', 'Estrade', 'platform', { w: 1.9, d: 1.9, h: 0.1, kind: 1, style: 0, edge: 2 }, [0, 0, 0], '#8fa3ad'), route: { points: [[0, 0.5, 0]], mode: 'signal', on: 'light', speed: 0.35 } } as Entity,
    { id: 'mark', label: 'Marque de l’estrade', position: [0, 0.106, 0], size: [1.1, 0.01, 1.1], color: '#ff6a5a', solid: false, parent: 'stage', mechanism: { type: 'decal', facing: '+y', content: 'symbol', symbol: 'circle', frame: 'none', clue: false, reveal: 'always' } } as Entity,
    { id: 'zone', label: 'Zone · sur l’estrade', position: [0, 0.6, 0], size: [0.8, 1.1, 0.8], color: '#4fc3f7', solid: false, mechanism: { type: 'zone' } } as Entity,
    { id: 'light', label: 'Projecteur de l’estrade', position: [0, 2.5, 0], size: [0.2, 0.3, 0.2], color: '#ffd9a0', solid: false, model: 'lamp-spot',
      mechanism: { type: 'light', kind: 'spot', style: 'spot', intensity: 8, range: 4, angle: 0.5, yaw: 0, pitch: -1.5, on: false, shadows: false } } as unknown as Entity,
  ] },
} satisfies Record<string, Prefab>;
