import { beforeAll, describe, expect, it } from 'vitest';
import { loadStudioDecor } from '../src/apps/studio-decor';
import { complexeRoom } from '../src/content/maps/complexe';
import { roomDocumentSchema } from '../src/content/room';
import { addAnswer, addQuestion, insertStep, moveStep, newExchange, removeExchange, removeStep, replaceStep, stepAt, ziaExchanges } from '../src/content/zia-exchanges';

beforeAll(loadStudioDecor);

describe('échanges de ZIA (lot ZA-1)', () => {
  it('lit les réactions où ZIA parle, les suites des réponses sous leur question', () => {
    const room = complexeRoom();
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
    const steps = complexeRoom().reactions!.find(item => item.id === 'zia-bonjour')!.do;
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
    const { COMMON_KEYWORDS, matchKeyword } = await import('../src/content/zia-keywords');
    expect(matchKeyword(COMMON_KEYWORDS, 'Bonjour ZIA !')?.id).toBe('salut');
    expect(matchKeyword(COMMON_KEYWORDS, 'MERCI beaucoup')?.id).toBe('merci');
    expect(matchKeyword(COMMON_KEYWORDS, 'Qui es-tu ?')?.id).toBe('qui');
    expect(matchKeyword(COMMON_KEYWORDS, 'tu es génial')?.id).toBe('merci');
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
    expect(world.zia.state.posts.at(-1)!.text).toContain('pas compris');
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
    expect(world.zia.affection).toBe(60);
    world.apply({ type: 'zia-type', text: 'merci' });
    world.apply({ type: 'zia-type', text: 'merci' });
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
