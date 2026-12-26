// Complexe, CLERK (lot CLERK-1, docs/197): the clerk of transit at its counter, against the south
// wall of the hall, a few steps from the capsule. It holds the hatch of the duct to the dark room.
// Its file is the form of the west wall: refused at first, stamped once the button is pressed.
import type { ComplexePart } from '../commun';

export const CLERK_TEST = { clerk: 'clerk-guichet', form: 'clerk-formulaire', hatch: 'plan-duct-conduit-sombre-hatch-1' } as const;
export const CLERK_AT: [number, number] = [1.43, 6.0];

export default {
  entities: ({ put }) => {
    put('clerk', CLERK_TEST.clerk, 'CLERK, guichet des conduits', CLERK_AT, { mechanism: { range: 0.9, code: '0306' } }, 2);
    put('kit:wall-switch', CLERK_TEST.form, 'Formulaire de transit', [0.095, 4.72], { position: [0.095, 0.35, 4.72], mechanism: { type: 'switch', initial: false } }, 3);
  },
  links: [{ from: CLERK_TEST.form, to: CLERK_TEST.clerk, input: 'in' }, { from: CLERK_TEST.clerk, to: CLERK_TEST.hatch, input: 'in' }],
} satisfies ComplexePart;
