// Boutons et leviers, ombres des ventilateurs et des grilles (GRAPHISME-26 et 27, docs/257).
import { BoxGeometry, Group, Mesh, MeshBasicMaterial, PerspectiveCamera } from 'three';
import { describe, expect, it } from 'vitest';
import type { Entity } from '../src/content/room';
import { FanShades, SHADING } from '../src/rendering/fan-shades';
import { Presses, pressedAt } from '../src/rendering/presses';
import { visuals } from '../src/rendering/visuals';

const thing = (model: string, position: [number, number, number], size: [number, number, number], more: object = {}) => ({ id: model, label: model, model, color: '#7d95a3', position, size, solid: false, ...more }) as unknown as Entity;
const floor = { ...thing('', [0, -0.1, 0], [6, 0.2, 6]), id: 'sol', solid: true, surface: { material: 'tile' }, structure: 'floor' } as unknown as Entity;
const camera = () => {
  const eye = new PerspectiveCamera(60, 1, 0.1, 50);
  eye.position.set(0, 1, 3);
  eye.updateMatrixWorld();
  return eye;
};

describe('boutons (GRAPHISME-26)', () => {
  const button = () => {
    const object = new Group(), body = new Mesh(new BoxGeometry(0.2, 0.2, 0.04), new MeshBasicMaterial()), cap = new Mesh(new BoxGeometry(0.1, 0.1, 0.04).translate(0, 0, 0.04), new MeshBasicMaterial());
    cap.userData.agirIndicator = true;
    object.add(body, cap);
    return { object, cap };
  };

  it('s’enfonce vers son socle, répond de sa lampe, puis revient exactement', () => {
    const { object, cap } = button(), lamp: boolean[] = [], presses = new Presses();
    const find = () => ({ object, indicator: (lit: boolean) => { lamp.push(lit); }, lit: false });
    expect(presses.update(0, 4, find, true)).toBe(false); // déjà compté en arrivant
    expect(presses.update(1, 5, find, true)).toBe(true);
    presses.update(1.1, 5, find, true);
    expect(cap.position.z).toBeCloseTo(-0.014, 5);
    expect(lamp.at(-1)).toBe(true);
    presses.update(1.5, 5, find, true);
    expect(cap.position.z).toBe(0);
    expect(lamp.at(-1)).toBe(false);
    expect(presses.update(1.6, 5, find, true)).toBe(false);
    expect([pressedAt(-1), pressedAt(0.1), pressedAt(0.4)]).toEqual([0, 1, 0]);
  });

  it('ne fait rien en Éco', () => {
    const { object, cap } = button(), presses = new Presses();
    presses.update(0, 0, () => undefined, false);
    expect(presses.update(1, 1, () => ({ object }), false)).toBe(false);
    expect(cap.position.z).toBe(0);
  });
});

describe('ombre des ventilateurs et des grilles (GRAPHISME-27)', () => {
  const fan = (more: object = {}) => thing('fan', [0, 0.9, 0], [0.7, 0.7, 0.2], more);

  it('est chargée seulement si le niveau en a', () => {
    for (const model of SHADING) expect(visuals.usedBy({ entities: [thing(model, [0, 1, 0], [1, 1, 0.1])] }), model).toContain('fanshades');
  });

  it('reste sur le sol, et se perd en hauteur', () => {
    const shades = new FanShades([floor, fan()]), at = shades.mesh.geometry.getAttribute('position');
    expect(shades.count).toBe(1);
    expect(at.count).toBe(8);
    for (let k = 4; k < 8; k++) expect(at.getY(k)).toBeCloseTo(0.0035, 4);
    expect(new FanShades([floor, { ...fan(), position: [0, 3.5, 0] } as Entity]).count).toBe(0);
    expect(new FanShades([fan()]).count).toBe(0);
  });

  it('tourne à petits pas, et pas quand l’air est coupé', () => {
    const shades = new FanShades([floor, fan()]), eye = camera();
    expect(shades.update(1, eye, true)).toBe(true);
    expect(shades.update(1.01, eye, true)).toBe(false);
    expect(shades.update(1.2, eye, true)).toBe(true);
    expect(shades.update(2, eye, false)).toBe(false);
    expect(new FanShades([floor, fan({ breeze: 'off' })]).update(1, eye, true)).toBe(false);
  });
});
