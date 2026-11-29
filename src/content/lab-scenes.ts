import memory from './memory-lab.json';
import angle from './angle-lab.json';
import optics from './optics-lab.json';
import plate from './plate-lab.json';
import reference from './reference.json';
import sequence from './sequence-lab.json';
import socket from './socket-lab.json';
import timed from './timed-lab.json';

export const labScenes = [
  { key: 'switch', label: 'Interrupteur et porte', room: reference },
  { key: 'socket', label: socket.title, room: socket },
  { key: 'optics', label: optics.title, room: optics },
  { key: 'angle', label: angle.title, room: angle },
  { key: 'timed', label: timed.title, room: timed },
  { key: 'plate', label: plate.title, room: plate },
  { key: 'memory', label: memory.title, room: memory },
  { key: 'sequence', label: sequence.title, room: sequence },
];
