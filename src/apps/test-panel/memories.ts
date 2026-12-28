import type { Memory } from '../../content/reactions';
import type { World } from '../../runtime/world';
import { el } from '../dom';

/** The memories of the level being tested, read as it plays and written by hand (docs/203 § 3). */
export function mountMemories(act: (change: (world: World) => void) => void) {
  const list = el('div', { className: 'test-memories' });
  list.dataset.testMemories = '';
  let rows: { readonly memory: Memory; readonly input: HTMLInputElement | HTMLSelectElement }[] = [];

  const row = (memory: Memory) => {
    const write = (value: boolean | number | string) => act(world => { world.reactions?.writeMemory(memory.id, value, 'set'); });
    let input: HTMLInputElement | HTMLSelectElement;
    if (memory.kind === 'flag') {
      const box = input = el('input', { type: 'checkbox' });
      box.onchange = () => write(box.checked);
    } else if (memory.kind === 'steps') {
      const choice = input = el('select', {}, ...memory.values.map((name, index) => new Option(name, String(index + 1))));
      choice.onchange = () => write(memory.values[Number(choice.value) - 1]!);
    } else {
      const number = input = el('input', { type: 'number', min: String(memory.min), max: String(memory.max), step: '1' });
      // A value out of the counter's range, or none, is put back by the next reading.
      number.onchange = () => { if (number.value && number.checkValidity()) write(Number(number.value)); else act(() => undefined); };
    }
    input.dataset.testMemory = memory.id;
    list.append(el('label', { className: memory.kind === 'flag' ? 'test-check' : '', title: memory.id }, ...(memory.kind === 'flag' ? [input, ` ${memory.label}`] : [memory.label, input])));
    return { memory, input };
  };

  return {
    list,
    /** The memories of another level. */
    fill(memories: readonly Memory[]) {
      list.replaceChildren();
      rows = memories.map(row);
    },
    /** Their values now; the one being typed is left alone. */
    read(world: World) {
      for (const { memory, input } of rows) {
        const value = world.signalValue(memory.id);
        if (input instanceof HTMLInputElement && input.type === 'checkbox') input.checked = value === true;
        else if (document.activeElement !== input) input.value = String(value);
      }
    },
  };
}
