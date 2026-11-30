import verticalLight from './vertical-light-lab.json';
import { createClosedRoom } from './room-builder';
import { insertPrefab } from './prefabs';
import { kitGalleryRoom } from './kit-gallery';
import weight from './weight-lab.json';
import facing from './facing-lab.json';
import inventory from './inventory-lab.json';
import relay from './relay-lab.json';
import shutter from './shutter-lab.json';
import terminal from './terminal-lab.json';
import slider from './slider-lab.json';
import alignment from './alignment-lab.json';
import memory from './memory-lab.json';
import angle from './angle-lab.json';
import optics from './optics-lab.json';
import plate from './plate-lab.json';
import reference from './reference.json';
import sequence from './sequence-lab.json';
import socket from './socket-lab.json';
import timed from './timed-lab.json';

const filter = insertPrefab(
  { ...createClosedRoom('filter-lab', 'Filtre rouge et détecteur', { width: 4, depth: 4, height: 2.4 }), spawn: [-0.4, 0, 1] },
  'filter', [0, 0, 0],
);

const photo = insertPrefab(
  { ...createClosedRoom('photo-lab', 'Indice photographique', { width: 4, depth: 4, height: 2.4 }), spawn: [0, 0, 0.8] },
  'photo-lock', [0, 0, 0],
);

const moire = insertPrefab(
  { ...createClosedRoom('moire-lab', 'Photo et moiré', { width: 4, depth: 4, height: 2.4 }), spawn: [0, 0, 0.8] },
  'moire', [0, 0, 0],
);

const cipher = insertPrefab(
  { ...createClosedRoom('cipher-lab', 'Chiffre masqué', { width: 4, depth: 4, height: 2.4 }), spawn: [0, 0, 0.8] },
  'cipher', [0, 0, 0],
);

const transmission = insertPrefab(
  { ...createClosedRoom('transmission-lab', 'Levier et transmission', { width: 4, depth: 4, height: 2.4 }), spawn: [0, 0, 0.75] },
  'transmission', [0, 0, 0],
);

const gripLab = createClosedRoom('grip-lab', 'Pince et miroir mobile', { width: 4, depth: 4, height: 2.4 });
export const gripRoom = {
  ...gripLab,
  spawn: [0, 0, 0.5],
  entities: [...gripLab.entities,
    { id: 'mobile-mirror', label: 'Miroir mobile', position: [0.16, 0.11, 0.1], size: [0.18, 0.22, 0.035],
      color: '#75aea9', solid: false, grippable: true, mechanism: { type: 'mirror', axis: 'y' } },
    { id: 'sample', label: 'Échantillon à déplacer', position: [-0.7, 0.04, 0.1], size: [0.08, 0.08, 0.08],
      color: '#d8a45f', solid: false, grippable: true },
    { id: 'beam-source', label: 'Projecteur', position: [0, 0.11, 1.2], size: [0.15, 0.18, 0.15],
      color: '#b87944', solid: false, mechanism: { type: 'projector', radians: 0, range: 4 } },
    { id: 'grip-receiver', label: 'Détecteur', position: [0.8, 0.11, 0.1], size: [0.15, 0.18, 0.16],
      color: '#76da9b', solid: false, mechanism: { type: 'receiver' } },
    { id: 'grip-indicator', label: 'Voyant', position: [0.8, 0.29, 0.1], size: [0.16, 0.16, 0.16],
      color: '#a6f0c4', solid: false, mechanism: { type: 'lamp' } },
  ],
  links: [{ from: 'grip-receiver', to: 'grip-indicator', input: 'in' }],
};

export const labScenes = [
  { key: 'switch', label: 'Interrupteur et porte', room: reference, guide: 'Actionnez l’interrupteur, puis traversez la porte. Le voyant suit le même signal.' },
  { key: 'socket', label: socket.title, room: socket, guide: 'Ramassez le module, déposez-le dans le socle et vérifiez que la porte s’ouvre. Retirez-le pour refermer la porte.' },
  { key: 'optics', label: optics.title, room: optics, guide: 'Tournez la manivelle d’un cran. Le rayon réfléchi doit atteindre le détecteur. Tournez encore pour couper le signal.' },
  { key: 'grip', label: gripRoom.title, room: gripRoom, guide: 'Sans bouger, saisissez le miroir avec G, tournez-le trois fois avec T, puis posez-le avec G. Le rayon doit atteindre le détecteur. Essayez ensuite de déplacer l’échantillon orange.' },
  { key: 'angle', label: angle.title, room: angle, guide: 'Tournez la manivelle. Vérifiez que le miroir tourne deux fois plus et que la manivelle revient à zéro après un tour.' },
  { key: 'timed', label: timed.title, room: timed, guide: 'Activez l’armement puis le bouton temporisé. La porte doit s’ouvrir pendant quatre secondes de simulation.' },
  { key: 'plate', label: plate.title, room: plate, guide: 'Appuyez trois fois sur le compteur, puis marchez sur la plaque et traversez la porte.' },
  { key: 'memory', label: memory.title, room: memory, guide: 'Donnez une impulsion de mémorisation et attendez qu’elle se termine. La porte reste ouverte jusqu’à l’impulsion de réinitialisation.' },
  { key: 'sequence', label: sequence.title, room: sequence, guide: 'Activez les commandes A, C puis B. La porte reste ouverte une fois la suite reconnue.' },
  { key: 'alignment', label: alignment.title, room: alignment, guide: 'Tournez chaque manivelle d’un cran. Leur somme doit atteindre 1,57 rad et allumer le voyant.' },
  { key: 'terminal', label: terminal.title, room: terminal, guide: 'Approchez le terminal, puis ouvrez-le avec E. Utilisez l’indice et vérifiez que la réponse ouvre la porte.' },
  { key: 'slider', label: slider.title, room: slider, guide: 'Tournez la manivelle deux fois pour lever la coulisse. Actionnez la commande de retour pour sélectionner l’angle zéro.' },
  { key: 'shutter', label: shutter.title, room: shutter, guide: 'Allumez le projecteur, puis levez l’obturateur d’un cran. Le rayon doit atteindre le détecteur.' },
  { key: 'relay', label: relay.title, room: relay, guide: 'Activez la minuterie et attendez deux secondes. Coupez la commande : la porte reste ouverte. Réinitialisez la bascule pour la refermer.' },
  { key: 'inventory', label: inventory.title, room: inventory, guide: 'Ramassez les deux modules avant de les poser sur les socles de même couleur. La porte exige les deux modules.' },
  { key: 'facing', label: facing.title, room: facing, guide: 'Avancez droit vers la balise orange, puis arrêtez-vous face à elle. Après une seconde d’alignement, la porte reste ouverte.' },
  { key: 'weight', label: weight.title, room: weight, guide: 'Poussez le bloc avec E, en vous rapprochant entre les deux poussées. Une fois le bloc sur la plaque, contournez-le et franchissez la porte.' },
  { key: 'filter', label: filter.title, room: filter, guide: 'Ramassez le filtre rouge, puis posez-le dans le support. Le rayon rouge doit activer le détecteur. Retirez le filtre pour revenir au faisceau blanc.' },
  { key: 'vertical-light', label: verticalLight.title, room: verticalLight, guide: 'Inclinez le miroir d’un cran. Le faisceau doit monter vers le détecteur. Un cran de plus détourne le rayon.' },
  { key: 'photo-lock', label: photo.title, room: photo, guide: 'En vue robot (A), visez la plaque cyan et prenez-la en photo (E). Orientez-vous vers le lecteur orange sur la droite, puis projetez la photo (P).' },
  { key: 'moire', label: moire.title, room: moire, guide: 'Photographiez la plaque cyan. Alignez les deux grilles du lecteur avec la molette à gauche, puis visez le lecteur et projetez la photo.' },
  { key: 'cipher', label: cipher.title, room: cipher, guide: 'Photographiez la plaque, puis projetez-la sur le lecteur à droite. Réglez la molette à gauche pour aligner les trames. Saisissez le chiffre obtenu au terminal.' },
  { key: 'kit', label: 'Galerie du kit low poly', room: kitGalleryRoom(), guide: 'Parcourez la galerie : décor fusionné au fond, mécanismes au centre. Actionnez l’interrupteur orange : le dôme du voyant doit s’allumer. Le terminal accepte « kit ».' },
  { key: 'transmission', label: transmission.title, room: transmission, guide: 'Actionnez le levier avec E. Le cran central aligne la transmission et ouvre la porte. Passez au cran suivant puis revenez vers le cran central.' },
];
