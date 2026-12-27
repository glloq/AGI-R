import type { AiCastId } from './ai-cast';
import { freeId } from './dialogue-edit';
import type { Dialogue, DialogueNode } from './dialogues';
import type { Room } from './room';

/**
 * Conversations in one click (lot ZIA-NOEUDS-7, docs/108 § 4): whole dialogues of the chosen AI,
 * laid out as nodes, that the author then reads and changes. They take the place of the « Modèles
 * en un clic » of the exchanges for new work: hello, a yes/no question whose two answers meet again,
 * a hint, a picture, a direction, a sulk that passes, a written answer. REPLIQUES-3 (docs/192): a welcome,
 * hints on demand, right and wrong answers, a riddle, a nudge when the player stays silent, two AIs…
 */

const C = 230;
const R = 110;

/** How the Lab sorts them (REPLIQUES-3, docs/192). */
export const DIALOGUE_MODEL_GROUPS = { talk: 'Saluer et bavarder', ask: 'Poser une question', help: 'Aider et guider', mood: 'Humeur et affection' } as const;
export type DialogueModelGroup = keyof typeof DIALOGUE_MODEL_GROUPS;

export interface DialogueTemplate {
  readonly id: string;
  readonly label: string;
  readonly summary: string;
  readonly group: DialogueModelGroup;
  /** The nodes said by another AI of the cast (Bleu, or ZIA in a dialogue of Bleu). */
  readonly other?: readonly string[];
  readonly nodes: readonly DialogueNode[];
}

const start = (next: string): DialogueNode => ({ kind: 'start', id: 'depart', at: [0, 0], next });

export const DIALOGUE_TEMPLATES: readonly DialogueTemplate[] = [
  {
    id: 'bonjour', group: 'talk', label: 'Bonjour', summary: 'Elle salue le joueur d’une réplique type, dans sa voix.',
    nodes: [start('bonjour'), { kind: 'say', id: 'bonjour', at: [C, 0], channel: 'notify', say: 'hello', mood: 'happy', next: 'fin' }, { kind: 'end', id: 'fin', at: [2 * C, 0] }],
  },
  {
    id: 'oui-non', group: 'ask', label: 'Question oui / non', summary: 'Une question au téléphone ; deux réponses, deux répliques qui rejoignent la même fin. « Oui » envoie un message à Orchestrer.',
    nodes: [
      start('question'),
      { kind: 'choice', id: 'question', at: [C, 0], text: 'Tu veux bien m’aider ?', choices: [{ label: 'Oui', next: 'merci', send: 'dit-oui' }, { label: 'Non', next: 'dommage' }] },
      { kind: 'say', id: 'merci', at: [2 * C, -R / 2], channel: 'phone', say: 'yes', mood: 'happy', next: 'fin' },
      { kind: 'say', id: 'dommage', at: [2 * C, R / 2], channel: 'phone', say: 'no', mood: 'sulky', next: 'fin' },
      { kind: 'end', id: 'fin', at: [3 * C, 0] },
    ],
  },
  {
    id: 'indice', group: 'help', label: 'Indice après une attente', summary: 'Elle laisse chercher, puis donne un indice en notification.',
    nodes: [
      start('patience'),
      { kind: 'wait', id: 'patience', at: [C, 0], seconds: 20, look: 'thinking', next: 'indice' },
      { kind: 'say', id: 'indice', at: [2 * C, 0], channel: 'notify', say: 'hint', mood: 'curious', next: 'fin' },
      { kind: 'end', id: 'fin', at: [3 * C, 0] },
    ],
  },
  {
    id: 'photo', group: 'talk', label: 'Photo au téléphone', summary: 'Elle envoie une image au téléphone avec un mot.',
    nodes: [start('photo'), { kind: 'say', id: 'photo', at: [C, 0], channel: 'phone', text: 'Regarde ce que j’ai trouvé.', image: 'map', mood: 'proud', next: 'fin' }, { kind: 'end', id: 'fin', at: [2 * C, 0] }],
  },
  {
    id: 'direction', group: 'help', label: 'Montrer une direction', summary: 'Une flèche et sa réplique « par là », par le haut-parleur.',
    nodes: [start('direction'), { kind: 'say', id: 'direction', at: [C, 0], channel: 'speaker', say: 'direction', direction: 'left', next: 'fin' }, { kind: 'end', id: 'fin', at: [2 * C, 0] }],
  },
  {
    id: 'bouderie', group: 'mood', label: 'Bouderie qui passe', summary: 'Elle se vexe, boude un moment, puis se radoucit.',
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
    id: 'ecrit', group: 'ask', label: 'Réponse écrite', summary: 'Une question au téléphone ; le joueur écrit, ses mots choisissent la suite. Le bon mot envoie un message ; sinon, elle redemande.',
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
    id: 'examen', group: 'ask', label: 'Examen : deux mots à trouver', summary: 'Deux questions à la suite, chacune redemandée avec un indice tant que le mot écrit n’est pas le bon ; puis « examen-reussi » part vers Orchestrer.',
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
  {
    id: 'accueil', group: 'talk', label: 'Accueil dans une salle', summary: 'Elle souhaite la bienvenue, puis propose d’expliquer le lieu. Écrivez l’explication dans « explication ».',
    nodes: [
      start('bienvenue'),
      { kind: 'say', id: 'bienvenue', at: [C, 0], channel: 'notify', say: 'welcome', mood: 'happy', next: 'souffle' },
      { kind: 'wait', id: 'souffle', at: [2 * C, 0], seconds: 6, look: 'none', next: 'question' },
      { kind: 'choice', id: 'question', at: [3 * C, 0], text: 'Tu veux que je t’explique où on est ?', choices: [{ label: 'Oui, raconte', next: 'explication' }, { label: 'Non, je regarde', next: 'adieu' }], nudge: { after: 30, times: 1 } },
      { kind: 'say', id: 'explication', at: [4 * C, -R / 2], channel: 'phone', text: 'Cette salle servait à trier les caisses. Regarde le tapis, puis la porte du fond.', next: 'fin' },
      { kind: 'say', id: 'adieu', at: [4 * C, R / 2], channel: 'phone', say: 'bye', next: 'fin' },
      { kind: 'end', id: 'fin', at: [5 * C, 0] },
    ],
  },
  {
    id: 'nouvelles', group: 'talk', label: 'Prendre des nouvelles', summary: 'Elle demande comment va le joueur, qui répond avec ses mots : elle se réjouit, le rassure, ou poursuit la conversation.',
    nodes: [
      start('question'),
      { kind: 'typed', id: 'question', at: [C, 0], text: 'Et toi, comment tu te sens ?', nudge: { after: 30, times: 1 }, outs: [
        { label: 'ne va pas bien', words: ['mal', 'bof', 'pas bien', 'moyen'], families: ['tristesse', 'peur', 'colere', 'sommeil'], next: 'rassure' },
        { label: 'va bien', words: ['bien', 'ca va'], families: ['joie', 'oui', 'compliment'], next: 'contente' },
      ], other: { next: 'bavarde' } },
      { kind: 'say', id: 'rassure', at: [2 * C, -R], channel: 'phone', say: 'comfort', mood: 'concerned', next: 'proche' },
      { kind: 'mood', id: 'proche', at: [3 * C, -R], affection: 5, next: 'fin' },
      { kind: 'say', id: 'contente', at: [2 * C, 0], channel: 'phone', text: 'Tant mieux ! Alors on continue.', mood: 'happy', next: 'fin' },
      { kind: 'say', id: 'bavarde', at: [2 * C, R], channel: 'phone', say: 'chat', next: 'fin' },
      { kind: 'end', id: 'fin', at: [4 * C, 0] },
    ],
  },
  {
    id: 'duo', group: 'talk', label: 'Deux IA se répondent', summary: 'Une autre IA lui coupe la parole : la scène se joue en notifications, chacune dans sa voix. Changez « Qui parle » sur chaque message.',
    other: ['surprise', 'reponse'],
    nodes: [
      start('annonce'),
      { kind: 'say', id: 'annonce', at: [C, 0], channel: 'notify', say: 'chat', next: 'pause-1' },
      { kind: 'wait', id: 'pause-1', at: [2 * C, 0], seconds: 6, look: 'none', next: 'surprise' },
      { kind: 'say', id: 'surprise', at: [3 * C, 0], channel: 'notify', say: 'surprise', next: 'pause-2' },
      { kind: 'wait', id: 'pause-2', at: [4 * C, 0], seconds: 5, look: 'none', next: 'replique' },
      { kind: 'say', id: 'replique', at: [5 * C, 0], channel: 'notify', text: 'On ne t’a pas sonné, toi.', mood: 'sulky', next: 'pause-3' },
      { kind: 'wait', id: 'pause-3', at: [6 * C, 0], seconds: 5, look: 'none', next: 'reponse' },
      { kind: 'say', id: 'reponse', at: [7 * C, 0], channel: 'notify', say: 'sorry', next: 'fin' },
      { kind: 'end', id: 'fin', at: [8 * C, 0] },
    ],
  },
  {
    id: 'quiz', group: 'ask', label: 'Bonne et mauvaises réponses', summary: 'Trois réponses à choisir. La bonne envoie « bonne-reponse » à Orchestrer ; une mauvaise ramène à la question. Sans réponse, elle relance.',
    nodes: [
      start('question'),
      { kind: 'choice', id: 'question', at: [C, 0], text: 'Qu’est-ce qui ouvre cette porte ?', choices: [{ label: 'Le levier', next: 'juste', send: 'bonne-reponse' }, { label: 'La plaque au sol', next: 'faux' }, { label: 'Le badge', next: 'faux' }], nudge: { after: 25, times: 2 } },
      { kind: 'say', id: 'juste', at: [2 * C, -R / 2], channel: 'phone', say: 'bravo', mood: 'happy', next: 'fin' },
      { kind: 'say', id: 'faux', at: [2 * C, R / 2], channel: 'phone', say: 'fail', next: 'question' },
      { kind: 'end', id: 'fin', at: [3 * C, 0] },
    ],
  },
  {
    id: 'devinette', group: 'ask', label: 'Devinette à trois essais', summary: 'Le joueur écrit sa réponse. Raté : un premier indice, puis un second, puis la solution. Trouvé : « devinette-trouvee » part vers Orchestrer.',
    nodes: [
      start('question'),
      { kind: 'typed', id: 'question', at: [C, 0], text: 'Je monte et je descends sans jamais bouger. Qui suis-je ?', nudge: { after: 40, times: 2, text: 'Alors, cette devinette ? Même une réponse bête me va.' },
        outs: [{ label: 'trouvé', words: ['escalier', 'escaliers'], next: 'bravo', send: 'devinette-trouvee' }], other: { next: 'indice-1', also: ['indice-2', 'solution'], vary: 'order' } },
      { kind: 'say', id: 'bravo', at: [2 * C, -1.2 * R], channel: 'phone', say: 'bravo', mood: 'proud', next: 'fin' },
      { kind: 'say', id: 'indice-1', at: [2 * C, 0], channel: 'phone', text: 'Non. Un indice : avec des chenilles, tu ne m’aimes pas beaucoup.', next: 'question' },
      { kind: 'say', id: 'indice-2', at: [2 * C, 1.2 * R], channel: 'phone', text: 'Toujours pas. J’ai des marches, mais je ne marche pas.', next: 'question' },
      { kind: 'say', id: 'solution', at: [2 * C, 2.4 * R], channel: 'phone', text: 'C’était l’escalier. Tu l’avais presque.', next: 'fin' },
      { kind: 'end', id: 'fin', at: [3 * C, 0] },
    ],
  },
  {
    id: 'relance', group: 'ask', label: 'Relancer un joueur silencieux', summary: 'Une question ouverte ; sans réponse, elle relance le joueur jusqu’à trois fois. N’importe quelle réponse fait continuer, et « joueur-present » part vers Orchestrer.',
    nodes: [
      start('question'),
      { kind: 'typed', id: 'question', at: [C, 0], text: 'Tu me reçois ? Écris-moi quelque chose.', nudge: { after: 15, times: 3 }, outs: [], other: { next: 'merci', send: 'joueur-present' } },
      { kind: 'say', id: 'merci', at: [2 * C, 0], channel: 'phone', say: 'thanks', mood: 'happy', next: 'fin' },
      { kind: 'end', id: 'fin', at: [3 * C, 0] },
    ],
  },
  {
    id: 'indices', group: 'help', label: 'Indices de plus en plus précis', summary: 'Elle propose un indice, puis un plus précis, puis presque la solution, à la demande du joueur. Écrivez vos trois indices.',
    nodes: [
      start('offre'),
      { kind: 'choice', id: 'offre', at: [C, 0], text: 'Tu cherches depuis un moment. Un indice ?', choices: [{ label: 'Oui', next: 'indice-1' }, { label: 'Non, je cherche', next: 'courage' }] },
      { kind: 'say', id: 'indice-1', at: [2 * C, 0], channel: 'phone', text: 'Regarde du côté des commandes : une seule n’a pas encore servi.', next: 'attente-1' },
      { kind: 'wait', id: 'attente-1', at: [3 * C, 0], seconds: 40, look: 'none', next: 'encore' },
      { kind: 'choice', id: 'encore', at: [4 * C, 0], text: 'Toujours bloqué ? J’en ai un plus précis.', choices: [{ label: 'Je le veux', next: 'indice-2' }, { label: 'J’ai trouvé', next: 'bravo' }] },
      { kind: 'say', id: 'indice-2', at: [5 * C, 0], channel: 'phone', text: 'Elle est en hauteur, près de la porte.', next: 'attente-2' },
      { kind: 'wait', id: 'attente-2', at: [6 * C, 0], seconds: 40, look: 'none', next: 'dernier' },
      { kind: 'choice', id: 'dernier', at: [7 * C, 0], text: 'Je te dis presque tout ?', choices: [{ label: 'Oui, dis-moi', next: 'indice-3', send: 'dernier-indice' }, { label: 'J’ai trouvé', next: 'bravo' }] },
      { kind: 'say', id: 'indice-3', at: [8 * C, 0], channel: 'phone', text: 'Le levier à droite de la porte : abaisse-le, puis passe vite.', next: 'fin' },
      { kind: 'say', id: 'bravo', at: [5 * C, 1.4 * R], channel: 'phone', say: 'bravo', mood: 'happy', next: 'fin' },
      { kind: 'say', id: 'courage', at: [2 * C, 1.4 * R], channel: 'phone', say: 'hint', next: 'fin' },
      { kind: 'end', id: 'fin', at: [9 * C, 0] },
    ],
  },
  {
    id: 'prudence', group: 'help', label: 'Mise en garde', summary: 'Elle prévient d’un danger, laisse passer, puis rassure. À lancer quand R-01 entre dans une zone à risque.',
    nodes: [
      start('attention'),
      { kind: 'say', id: 'attention', at: [C, 0], channel: 'notify', say: 'warn', mood: 'concerned', next: 'passage' },
      { kind: 'wait', id: 'passage', at: [2 * C, 0], seconds: 15, look: 'none', next: 'rassure' },
      { kind: 'say', id: 'rassure', at: [3 * C, 0], channel: 'notify', say: 'comfort', mood: 'neutral', next: 'fin' },
      { kind: 'end', id: 'fin', at: [4 * C, 0] },
    ],
  },
  {
    id: 'remerciement', group: 'mood', label: 'Merci pour le service rendu', summary: 'Elle remercie le joueur et s’attache un peu plus à R-01. À lancer quand une tâche est finie.',
    nodes: [
      start('merci'),
      { kind: 'say', id: 'merci', at: [C, 0], channel: 'notify', say: 'thanks', mood: 'happy', next: 'proche' },
      { kind: 'mood', id: 'proche', at: [2 * C, 0], affection: 10, next: 'fin' },
      { kind: 'end', id: 'fin', at: [3 * C, 0] },
    ],
  },
  {
    id: 'ton', group: 'mood', label: 'Répondre gentiment ou se moquer', summary: 'Trois façons de répondre : l’une la rapproche de R-01, l’autre la vexe. Ses répliques suivantes en gardent le ton.',
    nodes: [
      start('question'),
      { kind: 'choice', id: 'question', at: [C, 0], text: 'Dis-moi franchement : je t’aide, ou pas ?', choices: [{ label: 'Beaucoup, merci', next: 'touchee' }, { label: 'Ça dépend', next: 'hesite' }, { label: 'Pas vraiment', next: 'vexee' }], nudge: { after: 25, times: 1 } },
      { kind: 'mood', id: 'touchee', at: [2 * C, -R], mood: 'happy', affection: 10, next: 'merci' },
      { kind: 'say', id: 'merci', at: [3 * C, -R], channel: 'phone', say: 'thanks', next: 'fin' },
      { kind: 'say', id: 'hesite', at: [2 * C, 0], channel: 'phone', say: 'offer', next: 'fin' },
      { kind: 'mood', id: 'vexee', at: [2 * C, R], mood: 'sulky', affection: -10, next: 'boude' },
      { kind: 'say', id: 'boude', at: [3 * C, R], channel: 'phone', say: 'sulk', next: 'fin' },
      { kind: 'end', id: 'fin', at: [4 * C, 0] },
    ],
  },
];

/** A new dialogue of `who` from a template, with a free id. */
export function dialogueFromTemplate(room: Pick<Room, 'dialogues'>, templateId: string, who?: AiCastId): Dialogue | undefined {
  const template = DIALOGUE_TEMPLATES.find(item => item.id === templateId);
  if (!template) return undefined;
  const partner: AiCastId = who === 'bleu' ? 'zia' : 'bleu';
  const id = freeId(template.label, (room.dialogues ?? []).map(item => item.id));
  return { id, label: template.label, ...(who && who !== 'zia' ? { who } : {}), nodes: template.nodes.map(node => node.kind === 'say' && template.other?.includes(node.id) ? { ...node, who: partner } : { ...node }) };
}
