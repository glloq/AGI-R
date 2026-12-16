import { isOptionalInput, ports, type Mechanism } from '../../content/room';
import { inputRange, mechanismSummary } from '../../content/mechanism-summary';
import { inputName } from '../../content/wiring-graph';
import { mechanismNames } from '../../content/inspector-profile';

/** The signal a mechanism can read is not necessarily a wired output. */
export function portDescription(mechanism: Mechanism) {
  const descriptor = ports[mechanism.type];
  return {
    name: mechanismNames[mechanism.type],
    summary: mechanismSummary(mechanism),
    output: descriptor.output,
    delayed: !!descriptor.delayed,
    inputs: Object.entries(descriptor.inputs ?? {}).map(([id, type]) => ({
      id, type, label: inputName(id), optional: isOptionalInput(mechanism.type, id),
      range: type === 'number' ? inputRange({ mechanism }, id) : undefined,
    })),
  };
}
