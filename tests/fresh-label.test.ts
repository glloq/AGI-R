import { describe, expect, it } from 'vitest';
import { freshLabel, withFreshLabels } from '../src/content/fresh-label';
import { createPiece } from '../src/content/pieces';
import { applyModel, missingForModel, reactionModels } from '../src/content/reaction-models';
import type { Room } from '../src/content/room';

describe('LIENS-6: names of the objects just placed', () => {
  it('numbers a name already taken, from 2', () => {
    expect(freshLabel(new Set(['Porte']), 'Bouton')).toBe('Bouton');
    expect(freshLabel(new Set(['Bouton']), 'Bouton')).toBe('Bouton 2');
    expect(freshLabel(new Set(['Bouton', 'Bouton 2']), 'Bouton 2')).toBe('Bouton 3');
  });
  it('leaves the decor alone and separates objects added together', () => {
    const button = createPiece({ entities: [] }, 'kit:wall-button');
    const plain = { ...button, mechanism: undefined };
    expect(withFreshLabels({ entities: [button] }, [button, button]).map(item => item.label)).toEqual([`${button.label} 2`, `${button.label} 3`]);
    expect(withFreshLabels({ entities: [button] }, [plain])[0]!.label).toBe(button.label);
  });
});

describe('LIENS-6: what a ready-made puzzle still misses', () => {
  it('names the slots no object can fill', () => {
    const empty = { entities: [], links: [] } as unknown as Room;
    const model = reactionModels.find(item => item.id === 'button-door')!;
    expect(missingForModel(empty, model)).toEqual(['Bouton', 'Porte']);
    const button = createPiece(empty, 'kit:wall-button');
    expect(missingForModel({ ...empty, entities: [button] }, model)).toEqual(['Porte']);
    expect(missingForModel(empty, reactionModels.find(item => item.id === 'intro')!)).toEqual([]);
  });
  it('keeps the exit chosen in the room for the door, not for the button', () => {
    const empty = { entities: [], links: [] } as unknown as Room;
    const button = createPiece(empty, 'kit:wall-button');
    const exit = createPiece(empty, 'exit');
    const room = { ...empty, entities: [button, exit] };
    const model = reactionModels.find(item => item.id === 'button-door')!;
    expect(missingForModel(room, model)).toEqual([]);
    const made = applyModel(room, model, [exit.id]);
    expect('refusal' in made ? made.refusal : made.reactions[0]).toMatchObject({ when: [{ entity: button.id }], do: [{ entity: exit.id }] });
  });
});
