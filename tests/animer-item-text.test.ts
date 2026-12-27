import { describe, expect, it } from 'vitest';
import { itemText } from '../src/apps/animation-editor/item-text';
import { fitText } from '../src/apps/animation-editor/timeline';
import { robotActionLabels } from '../src/content/animation/words';
import { animationMoods } from '../src/content/animation/schema';

const names = { entity: (id: string) => `objet ${id}`, clip: (id: string) => `clip ${id}` };

describe('Noms des éléments de la timeline (ANIMER-2b, ANIMER-9)', () => {
  it('aucune action de R-01 n’est écrite avec son id de données', () => {
    for (const kind of Object.keys(robotActionLabels)) {
      const item = { do: kind, heading: -41, direction: 'up', on: true, entity: 'bras', part: 'poignet', mood: animationMoods[0] };
      const text = itemText(item, names);
      expect(text, kind).not.toBe(kind);
      expect(text.length, kind).toBeGreaterThan(0);
    }
  });

  it('dit la camisole et le plateau de la sortie de boîte (SORTIE-3)', () => {
    expect(itemText({ do: 'jacket-take', entity: 'bras', part: 'poignet' } as never, names)).toBe('Camisole prise par « objet bras »');
    expect(itemText({ do: 'carried', heading: -41 } as never, names)).toBe('Porté, cap -41°');
    expect(itemText({ do: 'jacket-tug', hard: false } as never, names)).toBe('Camisole tirée');
  });

  it('coupe un nom trop long avec « … » (repères rapprochés)', () => {
    const context = { measureText: (text: string) => ({ width: text.length * 6 }) } as CanvasRenderingContext2D;
    expect(fitText(context, '1er essai (raté)', 200)).toBe('1er essai (raté)');
    expect(fitText(context, '1er essai (raté)', 40)).toBe('1er e…');
    expect(fitText(context, '1er essai (raté)', 6)).toBe('');
  });
});
