import type { AiCastId } from './ai-cast';
import { freeId } from './dialogue-edit';
import type { Dialogue, DialogueNode } from './dialogues';
import type { Room } from './room';

/**
 * Conversations in one click (lot ZIA-NOEUDS-7, docs/108 § 4): whole dialogues of the chosen AI,
 * laid out as nodes, that the author then reads and changes. They take the place of the « Modèles
 * en un clic » of the exchanges for new work: hello, a yes/no question whose two answers meet again,
 * a hint, a picture, a direction, a sulk that passes, a written answer.
 */

const C = 230;
const R = 110;

export interface DialogueTemplate {
  readonly id: string;
  readonly label: string;
  readonly summary: string;
  readonly nodes: readonly DialogueNode[];
}

const start = (next: string): DialogueNode => ({ kind: 'start', id: 'depart', at: [0, 0], next });

export const DIALOGUE_TEMPLATES: readonly DialogueTemplate[] = [
  {
    id: 'bonjour', label: 'Bonjour', summary: 'Elle salue le joueur d’une réplique type, dans sa voix.',
    nodes: [start('bonjour'), { kind: 'say', id: 'bonjour', at: [C, 0], channel: 'notify', say: 'hello', mood: 'happy', next: 'fin' }, { kind: 'end', id: 'fin', at: [2 * C, 0] }],
  },
  {
    id: 'oui-non', label: 'Question oui / non', summary: 'Une question au téléphone ; deux réponses, deux répliques qui rejoignent la même fin. « Oui » envoie un message à Orchestrer.',
    nodes: [
      start('question'),
      { kind: 'choice', id: 'question', at: [C, 0], text: 'Tu veux bien m’aider ?', choices: [{ label: 'Oui', next: 'merci', send: 'dit-oui' }, { label: 'Non', next: 'dommage' }] },
      { kind: 'say', id: 'merci', at: [2 * C, -R / 2], channel: 'phone', say: 'yes', mood: 'happy', next: 'fin' },
      { kind: 'say', id: 'dommage', at: [2 * C, R / 2], channel: 'phone', say: 'no', mood: 'sulky', next: 'fin' },
      { kind: 'end', id: 'fin', at: [3 * C, 0] },
    ],
  },
  {
    id: 'indice', label: 'Indice après une attente', summary: 'Elle laisse chercher, puis donne un indice en notification.',
    nodes: [
      start('patience'),
      { kind: 'wait', id: 'patience', at: [C, 0], seconds: 20, look: 'thinking', next: 'indice' },
      { kind: 'say', id: 'indice', at: [2 * C, 0], channel: 'notify', say: 'hint', mood: 'curious', next: 'fin' },
      { kind: 'end', id: 'fin', at: [3 * C, 0] },
    ],
  },
  {
    id: 'photo', label: 'Photo au téléphone', summary: 'Elle envoie une image au téléphone avec un mot.',
    nodes: [start('photo'), { kind: 'say', id: 'photo', at: [C, 0], channel: 'phone', text: 'Regarde ce que j’ai trouvé.', image: 'map', mood: 'proud', next: 'fin' }, { kind: 'end', id: 'fin', at: [2 * C, 0] }],
  },
  {
    id: 'direction', label: 'Montrer une direction', summary: 'Une flèche et sa réplique « par là », par le haut-parleur.',
    nodes: [start('direction'), { kind: 'say', id: 'direction', at: [C, 0], channel: 'speaker', say: 'direction', direction: 'left', next: 'fin' }, { kind: 'end', id: 'fin', at: [2 * C, 0] }],
  },
  {
    id: 'bouderie', label: 'Bouderie qui passe', summary: 'Elle se vexe, boude un moment, puis se radoucit.',
    nodes: [
      start('vexee'),
      { kind: 'mood', id: 'vexee', at: [C, 0], mood: 'sulky', next: 'boude' },
      { kind: 'say', id: 'boude', at: [2 * C, 0], channel: 'notify', say: 'sulk', next: 'silence' },
      { kind: 'wait', id: 'silence', at: [3 * C, 0], seconds: 15, look: 'none', next: 'calme' },
      { kind: 'say', id: 'calme', at: [4 * C, 0], channel: 'notify', text: 'Bon… ça va pour cette fois.', mood: 'neutral', next: 'fin' },
      { kind: 'end', id: 'fin', at: [5 * C, 0] },
    ],
  },
  {
    id: 'ecrit', label: 'Réponse écrite', summary: 'Une question au téléphone ; le joueur écrit, ses mots choisissent la suite. Le bon mot envoie un message ; sinon, elle redemande.',
    nodes: [
      start('question'),
      { kind: 'typed', id: 'question', at: [C, 0], text: 'Quel est le mot de passe ?', outs: [{ label: 'bon mot', words: ['robot'], next: 'bravo', send: 'mot-de-passe' }], other: { next: 'rate' } },
      { kind: 'say', id: 'bravo', at: [2 * C, -R / 2], channel: 'phone', say: 'bravo', mood: 'happy', next: 'fin' },
      // It says « encore un essai »: the question comes back.
      { kind: 'say', id: 'rate', at: [2 * C, R / 2], channel: 'phone', say: 'fail', mood: 'concerned', next: 'question' },
      { kind: 'end', id: 'fin', at: [3 * C, 0] },
    ],
  },
  {
    id: 'examen', label: 'Examen : deux mots à trouver', summary: 'Deux questions à la suite, chacune redemandée avec un indice tant que le mot écrit n’est pas le bon ; puis « examen-reussi » part vers Orchestrer.',
    nodes: [
      start('consigne'),
      { kind: 'say', id: 'consigne', at: [C, 0], channel: 'phone', text: 'Examen. Trouvez les mots, écrivez-les ici. Vous pouvez vous déplacer : je reste en ligne.', next: 'mot-1' },
      { kind: 'typed', id: 'mot-1', at: [2 * C, 0], text: 'Quel est le premier mot ?', outs: [{ label: 'bon mot', words: ['robot'], next: 'mot-2', send: 'mot-1-trouve' }], other: { next: 'indice-1' } },
      { kind: 'say', id: 'indice-1', at: [2 * C, 1.6 * R], channel: 'phone', text: 'Non. Un indice : regardez de plus près.', next: 'mot-1' },
      { kind: 'typed', id: 'mot-2', at: [3 * C, 0], text: 'Exact. Quel est le deuxième mot ?', outs: [{ label: 'bon mot', words: ['usine'], next: 'bravo', send: 'mot-2-trouve' }], other: { next: 'indice-2' } },
      { kind: 'say', id: 'indice-2', at: [3 * C, 1.6 * R], channel: 'phone', text: 'Non. Un indice : changez de hauteur.', next: 'mot-2' },
      { kind: 'say', id: 'bravo', at: [4 * C, 0], channel: 'phone', say: 'bravo', mood: 'happy', next: 'fin' },
      { kind: 'end', id: 'fin', at: [5 * C, 0], send: 'examen-reussi' },
    ],
  },
];

/** A new dialogue of `who` from a template, with a free id. */
export function dialogueFromTemplate(room: Pick<Room, 'dialogues'>, templateId: string, who?: AiCastId): Dialogue | undefined {
  const template = DIALOGUE_TEMPLATES.find(item => item.id === templateId);
  if (!template) return undefined;
  const id = freeId(template.label, (room.dialogues ?? []).map(item => item.id));
  return { id, label: template.label, ...(who && who !== 'zia' ? { who } : {}), nodes: template.nodes.map(node => ({ ...node })) };
}
