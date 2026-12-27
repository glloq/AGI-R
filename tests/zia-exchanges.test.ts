import { beforeAll, describe, expect, it } from 'vitest';
import { loadStudioDecor } from '../src/apps/studio-decor';
import { complexeRoom } from '../src/content/maps/complexe';
// The exchanges written as reactions: Complexe's welcome became a dialogue (lot DG-4); its ZIA part still writes them so.
import ziaPart from '../src/content/maps/complexe/parties/50-zia';
import { reactionsSchema } from '../src/content/reactions';
const complexeV1 = () => ({ reactions: reactionsSchema.parse(ziaPart.reactions) });
import { roomDocumentSchema } from '../src/content/room';
import { addAnswer, addQuestion, insertStep, moveStep, newExchange, removeExchange, removeStep, replaceStep, stepAt, ziaExchanges } from '../src/content/zia-exchanges';

beforeAll(loadStudioDecor);

describe('échanges de ZIA (lot ZA-1)', () => {
  it('lit les réactions où ZIA parle, les suites des réponses sous leur question', () => {
    const room = complexeV1();
    const all = ziaExchanges(room);
    const ids = all.map(item => item.reaction.id);
    expect(ids).toContain('zia-bonjour');
    expect(ids).not.toContain('intro');
    expect(all.find(item => item.reaction.id === 'zia-oui')?.answerOf).toBe('zia-bonjour');
    expect(all.find(item => item.reaction.id === 'zia-photo')?.answerOf).toBe('zia-rouge');
    expect(all.find(item => item.reaction.id === 'zia-bonjour')?.answerOf).toBeUndefined();
  });

  it('crée un échange, une question oui/non avec ses deux suites, une réponse de plus : la salle reste valide', () => {
    const made = newExchange(complexeRoom(), 'Accueil', { on: 'level-starts' });
    let room = addQuestion(made.room, made.id, [1], 'Prêt ?', [{ label: 'Oui', reply: 'Super.' }, { label: 'Non', reply: 'Dommage.', mood: 'sulky' }]);
    const exchange = room.reactions!.find(item => item.id === made.id)!;
    const ask = stepAt(exchange.do, [1]);
    expect(ask).toMatchObject({ do: 'zia', text: 'Prêt ?' });
    expect(ziaExchanges(room).filter(item => item.answerOf === made.id)).toHaveLength(2);
    room = addAnswer(room, made.id, [1], 'Peut-être', 'Hmm.');
    expect(ziaExchanges(room).filter(item => item.answerOf === made.id)).toHaveLength(3);
    expect(roomDocumentSchema.safeParse(room).success).toBe(true);
    // Removed with the follow-ups only its answers start.
    const before = room.reactions!.length;
    expect(removeExchange(room, made.id).reactions!.length).toBe(before - 4);
  });

  it('modifie les étapes par chemin, même imbriquées', () => {
    const steps = complexeV1().reactions!.find(item => item.id === 'zia-bonjour')!.do;
    expect(stepAt(steps, [1, 'then', 0])).toMatchObject({ do: 'zia', mood: 'concerned' });
    const changed = replaceStep(steps, [1, 'then', 0], { do: 'zia', text: 'Autre.' });
    expect(stepAt(changed, [1, 'then', 0])).toEqual({ do: 'zia', text: 'Autre.' });
    expect(steps).not.toBe(changed);
    expect(insertStep(steps, [0], { do: 'wait', seconds: 1 })).toHaveLength(steps.length + 1);
    expect(removeStep(steps, [0])).toHaveLength(steps.length - 1);
    expect(moveStep(steps, [0], 1)[1]).toEqual(steps[0]);
    expect(moveStep(steps, [0], -1)).toEqual(steps);
  });
});

describe('modèles d’échange en un clic (lot ZA-2)', () => {
  it('chaque modèle se pose dans Complexe et la salle reste valide', async () => {
    const { ZIA_TEMPLATES } = await import('../src/content/zia-templates');
    for (const template of ZIA_TEMPLATES) {
      const made = template.make(complexeRoom(), { object: 'bouton-rouge', stat: 'jumps', threshold: 3, direction: 'left' });
      const parsed = roomDocumentSchema.safeParse(made.room);
      expect(parsed.success, `${template.id}: ${JSON.stringify(parsed.error?.issues?.slice(0, 2))}`).toBe(true);
      expect(ziaExchanges(made.room).some(item => item.reaction.id === made.id)).toBe(true);
    }
  });

  it('un modèle joué : la taquinerie parle quand le compteur atteint le seuil', async () => {
    const { ZIA_TEMPLATES } = await import('../src/content/zia-templates');
    const { World } = await import('../src/runtime/world');
    const made = ZIA_TEMPLATES.find(item => item.id === 'tease')!.make(complexeRoom(), { stat: 'jumps', threshold: 2 });
    const world = new World(roomDocumentSchema.parse(made.room));
    world.stats.add('jumps', 2);
    for (let t = 0; t < 90; t++) world.step(0, 0, 1 / 30);
    expect(world.zia.state.posts.some(post => post.text?.includes('Déjà 2'))).toBe(true);
  });
});

describe('mots-clés de ZIA (lot ZA-3)', () => {
  it('trouve le premier mot-clé du texte, sans accents ni majuscules, mots entiers', async () => {
    const { matchKeyword } = await import('../src/content/zia-answers');
    const { COMMON_KEYWORDS } = await import('./fixtures/copied-keywords');
    expect(matchKeyword(COMMON_KEYWORDS, 'Bonjour ZIA !')?.id).toBe('salut');
    expect(matchKeyword(COMMON_KEYWORDS, 'MERCI beaucoup')?.id).toBe('merci');
    expect(matchKeyword(COMMON_KEYWORDS, 'Qui es-tu ?')?.id).toBe('qui');
    expect(matchKeyword(COMMON_KEYWORDS, 'tu es génial')?.id).toBe('compliment');
    expect(matchKeyword(COMMON_KEYWORDS, 'nonchalant')).toBeUndefined();
    expect(matchKeyword(COMMON_KEYWORDS, '   ')).toBeUndefined();
  });

  it('dans Complexe : écrire à ZIA, sa réponse, le message envoyé ; refusé sans réseau', async () => {
    const { World } = await import('../src/runtime/world');
    const world = new World(complexeRoom());
    world.zia.setNetwork(3);
    expect(world.apply({ type: 'zia-type', text: 'Quel est le code ?' })).toBe(true);
    const post = world.zia.state.posts.at(-1)!;
    expect(post.asked).toBe('Quel est le code ?');
    expect(post.text).toContain('pièce sombre');
    expect(world.apply({ type: 'zia-type', text: 'blablabla' })).toBe(true);
    // Nothing recognised: one of her own answers to « the rest » (docs/192).
    const { talk } = await import('../src/content/talk/zia');
    expect(Object.values(talk.lines.autre).flat()).toContain(world.zia.state.posts.at(-1)!.text);
    world.zia.setNetwork(1);
    expect(world.apply({ type: 'zia-type', text: 'bonjour' })).toBe(false);
    const snapshot = world.snapshot();
    const { worldSnapshotSchema } = await import('../src/runtime/world-snapshot');
    expect(worldSnapshotSchema.safeParse(JSON.parse(JSON.stringify(snapshot))).success).toBe(true);
  });
});

describe('humeurs et affection de ZIA (lot ZA-4)', () => {
  it('les messages et les mots-clés changent son affection (bornée), la logique la lit, elle est sauvée', async () => {
    const { World } = await import('../src/runtime/world');
    const { worldSnapshotSchema } = await import('../src/runtime/world-snapshot');
    const world = new World(complexeRoom());
    expect(world.zia.affection).toBe(50);
    world.zia.setNetwork(3);
    world.apply({ type: 'zia-type', text: 'tu es adorable' });
    expect(world.zia.affection).toBe(55);
    world.apply({ type: 'zia-type', text: 'merci' });
    world.apply({ type: 'zia-type', text: 'merci' });
    world.apply({ type: 'zia-type', text: 'merci beaucoup' });
    expect(world.zia.affection).toBe(70);
    for (let t = 0; t < 90; t++) world.step(0, 0, 1 / 30);
    expect(world.zia.state.posts.some(post => post.text?.includes('Je t’aime bien'))).toBe(true);
    const saved = JSON.parse(JSON.stringify(world.snapshot()));
    expect(worldSnapshotSchema.safeParse(saved).success).toBe(true);
    const again = World.restore(complexeRoom(), saved)!;
    expect(again.zia.affection).toBe(70);
    world.zia.setAffection(500);
    expect(world.zia.affection).toBe(100);
  });

  it('son affection change le ton de ses répliques types, revient de la partie précédente, se lit en mots', async () => {
    const { World } = await import('../src/runtime/world');
    const { freshHistory } = await import('../src/content/player-history');
    const { affectionTone } = await import('../src/content/zia');
    const { termText } = await import('../src/content/reaction-words');
    expect(affectionTone(10, 'neutral')).toBe('sulky');
    expect(affectionTone(90, 'neutral')).toBe('happy');
    expect(affectionTone(50, 'curious')).toBe('curious');
    const world = new World(complexeRoom());
    world.useHistory({ ...freshHistory(), plays: 2, affection: 20 });
    expect(world.zia.affection).toBe(20);
    expect(termText(complexeRoom(), { ziaAffection: 'at-least', value: 70 })).toContain('affection de ZIA');
  });
});

describe('pseudo-IA de ZIA (lot ZA-6)', () => {
  it('familles de mots, pluriels, préfixes, suite de mots, code exact : le plus précis répond', async () => {
    const { keywordFits, chooseKeyword, familiesIn } = await import('../src/content/zia-answers');
    const { ZIA_WORD_FAMILIES } = await import('../src/content/talk/families');
    expect(familiesIn('Espèce d’ABRUTIE !', ZIA_WORD_FAMILIES)).toContain('insulte');
    expect(familiesIn('ta gueule', ZIA_WORD_FAMILIES)).toContain('insulte');
    expect(familiesIn('consigne', ZIA_WORD_FAMILIES)).not.toContain('insulte');
    expect(keywordFits({ id: 'a', words: ['robot'], text: 'x' }, 'les robots')).toBe(true);
    expect(keywordFits({ id: 'a', words: ['batt*'], text: 'x' }, 'ma batterie')).toBe(true);
    const order = { id: 'o', words: ['ouvre', 'porte'], match: 'order' as const, text: 'x' };
    expect(keywordFits(order, 'ouvre vite la porte')).toBe(true);
    expect(keywordFits(order, 'la porte, ouvre')).toBe(false);
    expect(keywordFits({ id: 't', words: ['rouge', 'porte'], match: 'all' as const, text: 'x' }, 'porte ROUGE')).toBe(true);
    const code = { id: 'c', words: ['Zia Root'], match: 'code' as const, text: 'x' };
    expect(keywordFits(code, 'zia root')).toBe(true);
    expect(keywordFits(code, 'zia root stp')).toBe(false);
    const entries = [{ id: 'mot', words: ['porte'], text: 'a' }, order, code];
    expect(chooseKeyword(entries, 'ouvre la porte')?.id).toBe('o');
    expect(chooseKeyword(entries, 'zia root')?.id).toBe('c');
  });

  it('conditions et escalade : les insultes montent puis elle boude, les excuses la radoucissent', async () => {
    const { answerTyped, remember } = await import('../src/content/zia-answers');
    const { COMMON_KEYWORDS } = await import('./fixtures/copied-keywords');
    const keywords = { entries: [...COMMON_KEYWORDS] };
    let memory = { heard: {} as Record<string, number>, seq: 0 };
    let affection = 50;
    const reader = { signal: () => undefined, memory: () => undefined, declared: () => undefined, clip: () => undefined, ziaAffection: () => affection };
    const said: string[] = [];
    for (const text of ['t’es nulle', 'idiote', 'connasse', 'abruti', 'stupide']) {
      const answer = answerTyped(keywords, text, memory, reader);
      memory = remember(memory, answer);
      affection = Math.max(0, affection + (answer.affection ?? 0));
      said.push(`${answer.entry?.id}:${answer.text}`);
    }
    expect(said.slice(0, 3)).toEqual(['insulte:Pardon ?', 'insulte:Tu es sérieux, R-01 ?', 'insulte:Encore une et je boude.']);
    expect(said[3]!.startsWith('boude:')).toBe(true);
    expect(memory.heard['#insulte']).toBe(5);
    expect(affection).toBeLessThanOrEqual(40);
    expect(answerTyped(keywords, 'pardon', memory, reader).entry?.id).toBe('excuse-boude');
    affection = 80;
    expect(answerTyped(keywords, 'pardon', memory, reader).entry?.id).toBe('excuse');
    expect(answerTyped(keywords, 'je t’aime', memory, reader).entry?.id).toBe('gentil-ami');
  });

  it('dans Complexe : la logique lit ce qu’elle a entendu (5 insultes : réseau coupé), code et famille du niveau, sauvé', async () => {
    const { World } = await import('../src/runtime/world');
    const { worldSnapshotSchema } = await import('../src/runtime/world-snapshot');
    const { termText } = await import('../src/content/reaction-words');
    const world = new World(complexeRoom());
    world.zia.setNetwork(3);
    world.apply({ type: 'zia-type', text: 'ZIA root' });
    expect(world.zia.state.posts.at(-1)!.text).toContain('Accès développeur');
    world.apply({ type: 'zia-type', text: 'c’est quoi ce labo ?' });
    expect(world.zia.state.posts.at(-1)!.text).toMatch(/station|Complexe/);
    for (const text of ['nul', 'idiot', 'débile', 'crétin', 'imbécile']) world.apply({ type: 'zia-type', text });
    expect(world.zia.heard('#insulte')).toBe(5);
    for (let t = 0; t < 90; t++) world.step(0, 0, 1 / 30);
    expect(world.zia.state.posts.some(post => post.text?.includes('Je coupe le réseau'))).toBe(true);
    const saved = JSON.parse(JSON.stringify(world.snapshot()));
    expect(worldSnapshotSchema.safeParse(saved).success).toBe(true);
    expect(World.restore(complexeRoom(), saved)!.zia.heard('#insulte')).toBe(5);
    expect(termText(complexeRoom(), { ziaHeard: '#insulte', compare: 'at-least', value: 5 })).toContain('Insultes');
  });
});

describe('suites de conversation (lot ZA-7)', () => {
  it('« oui » répond à sa question juste après, pas avant ; « pas compris » oublie la question ; sauvé', async () => {
    const { answerTyped, remember } = await import('../src/content/zia-answers');
    const { COMMON_KEYWORDS } = await import('./fixtures/copied-keywords');
    const keywords = { entries: [...COMMON_KEYWORDS] };
    let memory = { heard: {} as Record<string, number>, seq: 0 } as { heard: Record<string, number>; seq: number; last?: string };
    expect(answerTyped(keywords, 'oui', memory).entry?.id).toBe('oui');
    const asked = answerTyped(keywords, 'je suis bloqué', memory);
    expect(asked.entry?.id).toBe('aide');
    memory = remember(memory, asked);
    expect(answerTyped(keywords, 'oui', memory).entry?.id).toBe('aide-oui');
    expect(answerTyped(keywords, 'non merci', memory).entry?.id).toBe('aide-non');
    memory = remember(memory, answerTyped(keywords, 'blabla', memory));
    expect(memory.last).toBeUndefined();
    const { World } = await import('../src/runtime/world');
    const world = new World(complexeRoom());
    world.zia.setNetwork(3);
    world.apply({ type: 'zia-type', text: 'aide moi' });
    const saved = JSON.parse(JSON.stringify(world.snapshot()));
    const again = World.restore(complexeRoom(), saved)!;
    again.zia.setNetwork(3);
    again.apply({ type: 'zia-type', text: 'non' });
    expect(again.zia.state.posts.at(-1)!.text).toContain('Comme tu veux');
    again.apply({ type: 'zia-type', text: 'zzz' });
    expect(again.zia.state.lastKeyword).toBeUndefined();
  });
});

describe('réponses vivantes (lot ZA-8)', () => {
  it('{fois}, {joueur}, {affection} dans ses réponses ; « n’importe quoi » quand elle boude, après les autres', async () => {
    const { answerTyped, remember, fillLine } = await import('../src/content/zia-answers');
    const { COMMON_KEYWORDS } = await import('./fixtures/copied-keywords');
    expect(fillLine('{joueur} x{fois} ♥{affection} {autre}', { fois: 2, joueur: 'salut', affection: 40 })).toBe('salut x2 ♥40 {autre}');
    const keywords = { entries: [...COMMON_KEYWORDS] };
    const memory = { heard: {}, seq: 0 };
    expect(answerTyped(keywords, 'répète', memory).text).toBe('« répète » ? Je ne suis pas un perroquet.');
    let mood = 'neutral';
    const reader = { signal: () => undefined, memory: () => undefined, declared: () => undefined, clip: () => undefined, ziaMood: () => mood as 'neutral' };
    expect(answerTyped(keywords, 'zzz', memory, reader).entry).toBeUndefined();
    mood = 'sulky';
    expect(answerTyped(keywords, 'zzz', memory, reader).entry?.id).toBe('boude-silence');
    expect(answerTyped(keywords, 'pardon', memory, reader).entry?.id).toBe('excuse');
    let m = { heard: {} as Record<string, number>, seq: 0 };
    const said: string[] = [];
    for (let i = 0; i < 6; i++) { const a = answerTyped(keywords, 'bravo', m); said.push(a.text ?? ''); m = remember(m, a); }
    expect(said.every(text => !text.includes('{'))).toBe(true);
  });
});
