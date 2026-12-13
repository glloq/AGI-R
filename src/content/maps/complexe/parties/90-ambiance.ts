// Complexe, « Animer »: the alarm lamp of the red room (ambiances, docs/46 § 6.6).
import { setAmbiance } from '../../../ambiance';
import { animationPresets } from '../../../animation/presets';
import type { ComplexePart } from '../commun';

export default {
  finish: room => setAmbiance(room, 'plan-lamp-rouge-1', animationPresets.find(item => item.id === 'emergency')!, 'always'),
} satisfies ComplexePart;
