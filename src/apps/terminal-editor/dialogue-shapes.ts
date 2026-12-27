import type { Dialogue, DialogueChannel, DialogueNode, DialogueNodeKind } from '../../content/dialogues';

/**
 * ZN-2 (docs/166, greg 2026-12-23): one shape, one colour and one sign per kind of node, so that a
 * graph reads without opening the inspector. The three channels of a message are three tools, each
 * with its own look; the outline says the family: a bubble speaks, a tabbed card answers, a hexagon
 * decides, a stack repeats, an hourglass waits, a pill feels, a half pill starts or ends.
 */
export type NodeLook = Exclude<DialogueNodeKind, 'say'> | DialogueChannel;

export const lookOf = (node: DialogueNode): NodeLook => (node.kind === 'say' ? node.channel : node.kind);

export const LOOKS: Readonly<Record<NodeLook, { readonly icon: string; readonly short: string; readonly name: string; readonly colour: string; readonly hint: string }>> = {
  start: { icon: '▶', short: 'Départ', name: 'Départ', colour: '#a6d84f', hint: 'Où le dialogue commence, et ce qui le lance' },
  phone: { icon: '📱', short: 'Téléphone', name: 'Téléphone', colour: '#62c98a', hint: 'L’IA écrit sur le téléphone ; sans réseau, le message attend' },
  notify: { icon: '🔔', short: 'Notification', name: 'Notification', colour: '#5fb3e8', hint: 'Une notification en haut de l’écran, sans réponse' },
  speaker: { icon: '🔊', short: 'Haut-parleur', name: 'Haut-parleur', colour: '#f08a5d', hint: 'L’IA parle par le haut-parleur de la pièce, même hors réseau' },
  net: { icon: '📶', short: 'Réseau', name: 'Selon le réseau', colour: '#c9d3da', hint: 'Bon réseau, réseau faible ou hors réseau : une sortie chacun, avec ses trois messages tout prêts' },
  choice: { icon: '☰', short: 'Choix', name: 'Question à choix', colour: '#e3a63b', hint: 'Une question au téléphone, 1 à 4 réponses : une sortie par réponse' },
  typed: { icon: '⌨', short: 'Mots', name: 'Mots reconnus', colour: '#a77ee0', hint: 'Le joueur écrit : une sortie par groupe de mots, plus « autre chose » ; chaque sortie peut mener à plusieurs réponses, au hasard ou chacune son tour' },
  if: { icon: '⑂', short: 'Si', name: 'Si / sinon', colour: '#c9d3da', hint: 'Lit la logique du niveau (humeur, affection, mémoires, parties du joueur) : sortie « oui » ou « non »' },
  cases: { icon: '⋔', short: 'Cas', name: 'Cas : si, sinon si, sinon', colour: '#c9d3da', hint: 'Plusieurs conditions lues dans l’ordre : la première vraie donne la sortie, sinon « sinon »' },
  loop: { icon: '↻', short: 'Boucle', name: 'Boucle', colour: '#c9d3da', hint: 'Répète ce qui suit « à chaque tour » : un nombre de fois ou tant qu’une condition est vraie, puis continue' },
  wait: { icon: '⏱', short: 'Attente', name: 'Attente', colour: '#8f9db5', hint: 'Un temps : l’IA réfléchit, cherche ou ne fait rien' },
  mood: { icon: '☺', short: 'Humeur', name: 'Humeur', colour: '#e07ab3', hint: 'Change l’humeur de l’IA et son affection pour R-01' },
  face: { icon: '◉', short: 'Effet', name: 'Effet du visage', colour: '#e07ab3', hint: 'Une expression sur ses écrans, quelques secondes' },
  end: { icon: '■', short: 'Fin', name: 'Fin', colour: '#d0706a', hint: 'Le dialogue s’arrête ; peut envoyer un message à la logique' },
};

/** The tools, by what they are for. The notification keeps the key of a message (`say`). */
export const TOOLS: readonly { readonly label: string; readonly looks: readonly NodeLook[] }[] = [
  { label: 'Messages', looks: ['phone', 'notify', 'speaker', 'net'] },
  { label: 'Réponses du joueur', looks: ['choice', 'typed'] },
  { label: 'Logique', looks: ['if', 'cases', 'loop'] },
  { label: 'Temps et émotion', looks: ['wait', 'mood', 'face'] },
  { label: 'Fin', looks: ['end'] },
];
const isChannel = (look: NodeLook): look is DialogueChannel => look === 'phone' || look === 'notify' || look === 'speaker';
/** What a tool adds: the kind of node, and the channel of a message. */
export const toolOf = (look: NodeLook): { kind: DialogueNodeKind; channel?: DialogueChannel; key: string } => isChannel(look)
  ? { kind: 'say', channel: look, key: look === 'notify' ? 'say' : `say-${look}` } : { kind: look, key: look };

/** The outline of a node of `w` × `h`; its ports stay at x = 0 (`port` high) and x = `w`. */
export function outline(look: NodeLook, w: number, h: number, port = 20): string {
  const box = (left: number, right: number, l = 0, r = w) =>
    `M${l + left} 0 H${r - right} Q${r} 0 ${r} ${right} V${h - right} Q${r} ${h} ${r - right} ${h} H${l + left} Q${l} ${h} ${l} ${h - left} V${left} Q${l} 0 ${l + left} 0 Z`;
  const half = Math.min(h / 2, 28);
  switch (look) {
    case 'start': return box(half, 4);
    case 'end': return box(4, half);
    // A speech bubble, its tail under the left corner.
    case 'phone': case 'notify': case 'speaker':
      return `M11 0 H${w - 11} Q${w} 0 ${w} 11 V${h - 11} Q${w} ${h} ${w - 11} ${h} H38 L22 ${h + 11} V${h} H11 Q0 ${h} 0 ${h - 11} V11 Q0 0 11 0 Z`;
    // A decision: pointed towards what comes in, its corners cut.
    case 'if': case 'cases': case 'net':
      return `M10 0 H${w - 10} L${w} 10 V${h - 10} L${w - 10} ${h} H10 L0 ${h - 10} V${port + 10} L-9 ${port} L0 ${port - 10} V10 Z`;
    // A sheet with a turned corner: something is written.
    case 'typed': return `M0 0 H${w - 16} L${w} 16 V${h} H0 Z`;
    // A card with a notch on top.
    case 'choice': return `M4 0 H${w / 2 - 14} L${w / 2 - 8} 6 H${w / 2 + 8} L${w / 2 + 14} 0 H${w - 4} L${w} 4 V${h - 4} L${w - 4} ${h} H4 L0 ${h - 4} V4 Z`;
    // An hourglass, narrower in the middle.
    case 'wait': return `M0 0 H${w} Q${w - 14} ${h / 2} ${w} ${h} H0 Q14 ${h / 2} 0 0 Z`;
    case 'mood': case 'face': return box(half, half);
    // One card on another: it comes round again.
    case 'loop': return `${box(10, 10)} M${w - 8} ${h} V${h + 6} H8 V${h} M${w - 16} ${h + 6} V${h + 11} H16 V${h + 6}`;
  }
}

const SVG = 'http://www.w3.org/2000/svg';
/** The shape of a node, small, for its tool. */
export function badge(look: NodeLook) {
  const icon = document.createElementNS(SVG, 'svg');
  icon.setAttribute('viewBox', '-12 -4 124 86');
  icon.setAttribute('class', 'dlg-badge');
  icon.setAttribute('aria-hidden', 'true');
  const shape = document.createElementNS(SVG, 'path');
  shape.setAttribute('d', outline(look, 100, 66, 33));
  shape.style.fill = LOOKS[look].colour;
  const sign = document.createElementNS(SVG, 'text');
  sign.setAttribute('x', '50');
  sign.setAttribute('y', '49');
  sign.setAttribute('text-anchor', 'middle');
  sign.textContent = LOOKS[look].icon;
  icon.append(shape, sign);
  return icon;
}

/** The ids the editor gives by itself (dialogue-edit.ts): they say no more than the kind. */
const GIVEN = new Set(['depart', 'message', 'question', 'question-texte', 'attente', 'humeur', 'animation', 'condition', 'fin']);

/** The band of a node: « Départ », « Téléphone 2 », or its own name when the author gave one (docs/190). */
export function nodeTitle(look: NodeLook, id: string, room = 14): string {
  const { short } = LOOKS[look];
  const plain = (text: string) => text.normalize('NFD').replace(/[^a-zA-Z]/g, '').toLowerCase();
  const number = /-(\d+)$/.exec(id)?.[1];
  if (plain(id) === plain(short) || GIVEN.has(id.replace(/-\d+$/, ''))) return number ? `${short} ${number}` : short;
  return `${short} · ${id.length > room ? `${id.slice(0, room - 1)}…` : id}`;
}

/** What the messages and the lists call a node: the same words as its band, whole. */
export function calledNode(dialogue: Dialogue, id: string): string {
  const node = dialogue.nodes.find(item => item.id === id);
  return node ? nodeTitle(lookOf(node), id, 80) : id;
}
