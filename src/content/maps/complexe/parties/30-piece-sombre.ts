// Complexe, the dark room: the code on the floor, read with the robot's lamp, and objects for its shadows.
import { COMPLEXE_CODE, type ComplexePart } from '../commun';
import type { Entity } from '../../../room';

export default {
  entities: ({ add, put }) => {
    // Dark room: the code on the floor, objects for the robot's lamp and their shadows.
    put('kit:dry-store-shelf', 'sombre-etagere', 'Étagère', [12.6, 5.3], {}, 3);
    put('kit:barrel', 'sombre-fut-1', 'Fût', [12.6, 3.9]);
    put('kit:barrel', 'sombre-fut-2', 'Fût', [12, 3.9]);
    put('kit:pallet', 'sombre-palette', 'Palette', [9.8, 4]);
    // Audio v2 (A9): a metal crate on the pallet; pushed off it, it lands with a metal knock.
    put('push-block', 'sombre-caisse-metal', 'Caisse en métal sur la palette', [9.8, 4], { size: [0.4, 0.4, 0.4], position: [9.8, 0.35, 4], physics: { gravity: true }, surface: { material: 'tread-plate' } });
    put('push-block', 'sombre-cartons', 'Cartons à pousser', [11, 4], { model: 'stacked-boxes', size: [0.8, 0.9, 0.6], position: [11, 0.45, 4] });
    add({ id: 'code-sol', label: 'Code peint au sol', position: [11.4, 0.002, 4.9], size: [0.6, 0.01, 0.3], color: '#f4f1e8', solid: false,
      mechanism: { type: 'decal', facing: '+y', content: 'text', text: COMPLEXE_CODE, clue: true, reveal: 'robot-lamp', frame: 'none' } } as Entity);
  },
} satisfies ComplexePart;
