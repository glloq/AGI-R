import type { Entity } from './room';

export const filterAssembly = {
  label: 'Banc optique avec filtre rouge amovible',
  entities: [
    { id: 'projector', label: 'Projecteur blanc', position: [0, 0.44, 0.3], size: [0.16, 0.18, 0.16], color: '#e9e5bf', solid: false, mechanism: { type: 'projector', radians: 0, range: 3, controlled: false } },
    { id: 'module', label: 'Filtre rouge', position: [-0.45, 0.35, 0.55], size: [0.18, 0.18, 0.08], color: '#ff533d', solid: false, mechanism: { type: 'item' } },
    { id: 'socket', label: 'Support du filtre', position: [0, 0.34, -0.13], size: [0.3, 0.16, 0.12], color: '#be6346', solid: false, mechanism: { type: 'socket', item: 'module' } },
    { id: 'filter', label: 'Surface filtrante', position: [0, 0.44, -0.13], size: [0.19, 0.16, 0.04], color: '#8d3a34', solid: false, mechanism: { type: 'optical-filter', spectrum: 'red', controlled: true } },
    { id: 'receiver', label: 'Détecteur de rouge', position: [0, 0.44, -0.8], size: [0.22, 0.2, 0.14], color: '#e45e4a', solid: false, mechanism: { type: 'receiver', spectrum: 'red' } },
    { id: 'indicator', label: 'Voyant de couleur correcte', position: [0, 0.67, -0.8], size: [0.14, 0.14, 0.12], color: '#78cdb1', solid: false, mechanism: { type: 'lamp' } },
  ] satisfies Entity[],
  links: [{ from: 'socket', to: 'filter' }, { from: 'receiver', to: 'indicator' }],
};
