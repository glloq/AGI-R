import { beforeAll, describe, expect, it } from 'vitest';
import { loadStudioDecor } from '../src/apps/studio-decor';
import { complexePlan, complexeRoom as complexeMap } from '../src/content/maps/complexe';
import { withRobotStart } from '../src/apps/robot-settings';
import { roomSchema as parsedRoom } from '../src/content/room-migrations';
import { floorPlanSchema, roomDocumentSchema as roomSchema } from '../src/content/room';
import { storeyElevation } from '../src/content/floor-plan-storeys';
import { reactionsSchema } from '../src/content/reactions';
import { stepText } from '../src/content/reaction-words';
import { worldSnapshotSchema } from '../src/runtime/world-snapshot';
import { World } from '../src/runtime/world';
import { Zia } from '../src/runtime/zia';
import { levelUsesZia } from '../src/runtime/zia-memory';
import { ziaLine, ziaSays } from '../src/content/zia-lines';
import { ziaIntents, ziaMoods } from '../src/content/zia';
import { terminalsSchema, validateTerminals } from '../src/content/terminals';
import { TerminalSimulator } from '../src/runtime/terminal-sim';
import { use } from './hands-kit';

beforeAll(loadStudioDecor);

const settle = (world: World, seconds = 0.5) => { for (let t = 0; t < seconds * 30; t++) world.step(0, 0, 1 / 30); };
function at(world: World, x: number, z: number, y = 0) {
  world.player[0] = x;
  world.player[1] = y;
  world.player[2] = z;
}
/** Complexe with R-01 straight on the floor (its capsule start is tested in maps.test.ts). */
const complexeRoom = () => parsedRoom.parse(withRobotStart(complexeMap(), 'direct'));
const up = storeyElevation(floorPlanSchema.parse(complexePlan()), 1);

describe('ZIA dans le jeu (lots Z-3 à Z-7, docs/72 § 7)', () => {
  it('« ZIA écrit » et « Réseau de ZIA » sont des actions valides, lues en clair', () => {
    const parsed = reactionsSchema.parse([{ id: 'a', label: 'A', when: [{ on: 'level-starts' }], do: [
      { do: 'zia', text: 'Salut', mood: 'happy', choices: [{ label: 'Oui', send: 'oui' }], image: 'landscape' },
      { do: 'zia', say: 'bravo' },
      { do: 'zia-network', value: 0 },
      { do: 'zia-network', value: 'rooms' },
    ] }]);
    const room = { entities: [], reactions: parsed } as never;
    expect(stepText(room, parsed[0]!.do[0]!)).toBe('ZIA écrit « Salut » (joyeuse, 1 réponse, une image)');
    expect(stepText(room, parsed[0]!.do[1]!)).toBe('ZIA dit de quoi féliciter');
    expect(stepText(room, parsed[0]!.do[2]!)).toBe('Mettre le réseau de ZIA coupé partout');
    expect(() => reactionsSchema.parse([{ id: 'a', label: 'A', when: [{ on: 'level-starts' }], do: [{ do: 'zia', text: 'x', choices: [1, 2, 3, 4, 5].map(n => ({ label: `${n}`, send: 'x' })) }] }])).toThrow();
  });

  it('Complexe : le réseau suit la pièce, étage compris, et la logique peut le couper partout', () => {
    const world = new World(complexeRoom());
    expect(levelUsesZia(world.room)).toBe(true);
    const network = (x: number, z: number, y = 0) => { at(world, x, z, y); return world.zia.network(world.player); };
    expect(network(4, 3)).toBe(2); // accueil
    expect(network(11, 1.5)).toBe(1); // salle rouge
    expect(network(11, 5.3)).toBe(0); // pièce sombre
    expect(network(4, 3, up)).toBe(3); // étage de ZIA, au-dessus de l'accueil
    world.zia.setNetwork(1);
    expect(network(4, 3, up)).toBe(1);
    world.zia.setNetwork('rooms');
    expect(network(4, 3, up)).toBe(3);
  });

  it('avec réseau : notification ; sans réseau : par le haut-parleur, ou en attente', () => {
    const room = complexeRoom();
    const zia = new Zia(room.floorPlan, room.entities);
    expect(zia.post({ do: 'zia', text: 'Bonjour' }, 1, [4, up, 3])).toBe(true);
    expect(zia.state.posts.at(-1)).toMatchObject({ seq: 1, via: 'network', text: 'Bonjour' });
    // Coupé dans sa salle : par son haut-parleur (la ventilation, décor sonore, ne sert pas).
    zia.setNetwork(0);
    expect(zia.post({ do: 'zia', text: 'Coupure', mood: 'concerned' }, 2, [4.6, up, 0.9])).toBe(true);
    expect(zia.state.posts.at(-1)).toMatchObject({ via: 'speaker', speaker: 'zia-haut-parleur' });
    expect(zia.state.mood).toBe('concerned');
    // Une question attend le réseau, même près d'un haut-parleur.
    expect(zia.post({ do: 'zia', text: 'Peur ?', choices: [{ label: 'Oui', send: 'oui' }] }, 3, [4.6, up, 0.9])).toBe(false);
    // Dans la réserve noire, sans haut-parleur : en attente.
    expect(zia.post({ do: 'zia', say: 'hint' }, 4, [11, 0, 5.3])).toBe(false);
    expect(zia.state.pending).toHaveLength(2);
    expect(zia.deliver(5, [11, 0, 5.3])).toBe(false);
    zia.setNetwork('rooms');
    expect(zia.deliver(6, [4, up, 3])).toBe(true);
    expect(zia.state.posts.slice(-2).map(post => [post.seq, post.via, post.at])).toEqual([[3, 'network', 6], [4, 'network', 6]]);
    // Une humeur seule ne fait pas de message.
    expect(zia.post({ do: 'zia', mood: 'sleepy' }, 7, [4, up, 3])).toBe(false);
    expect(zia.state.mood).toBe('sleepy');
  });

  it('répondre : refusé avec un réseau faible, accepté avec un réseau moyen, une seule fois ; la réponse envoie son message aux réactions', () => {
    const world = new World(complexeRoom());
    settle(world, 0.2);
    // La salle rouge : réseau faible.
    at(world, 11, 1.5);
    expect(world.interact).toBeDefined();
    (world.zia as Zia).post({ do: 'zia', text: 'Photo ?', choices: [{ label: 'Oui', send: 'zia-photo' }, { label: 'Non merci', send: 'zia-pas-de-photo' }] }, world.seconds, world.player);
    const seq = world.zia.state.seq;
    expect(world.apply({ type: 'zia-answer', seq, choice: 0 })).toBe(false);
    // L’accueil : réseau moyen.
    at(world, 4, 3);
    expect(world.apply({ type: 'zia-answer', seq, choice: 0 })).toBe(true);
    expect(world.apply({ type: 'zia-answer', seq, choice: 1 })).toBe(false);
    settle(world, 0.3);
    const last = world.zia.state.posts.at(-1)!;
    expect(last).toMatchObject({ text: 'Voilà la salle rouge, avant qu’elle ne rouille.', image: 'machine-photo', mood: 'happy' });
    // Sauvegarde et reprise : ses messages, son humeur.
    const snapshot = worldSnapshotSchema.parse(JSON.parse(JSON.stringify(world.snapshot())));
    expect(snapshot.zia?.posts.find(post => post.seq === seq)?.answered).toBe(0);
    const again = World.restore(complexeRoom(), snapshot)!;
    expect(again).toBeDefined();
    expect(again.zia.state.mood).toBe('happy');
    expect(again.zia.state.posts.map(post => post.seq)).toEqual(world.zia.state.posts.map(post => post.seq));
  });

  it('Complexe joué : elle salue au départ, et E sur son haut-parleur coupe le réseau, parle par lui, puis la question attend le retour du réseau', () => {
    // Out of its straitjacket: a hand presses at this height, not the head.
    const { trainee: _trainee, ...settings } = complexeRoom().settings!;
    void _trainee;
    const world = new World({ ...complexeRoom(), settings });
    settle(world, 3.5);
    expect(world.zia.state.posts[0]).toMatchObject({ mood: 'happy', via: 'speaker', speaker: 'zia-haut-parleur-accueil' });
    expect(world.zia.state.posts[0]!.text?.length).toBeGreaterThan(3);
    at(world, 4.6, 0.75, up);
    world.heading = 0;
    settle(world, 7);
    world.body.mode = 'humanoid';
    expect(use(world, 'zia-haut-parleur')).toBe(true);
    settle(world, 5);
    expect(world.zia.network(world.player)).toBe(0);
    expect(world.zia.state.posts.at(-1)).toMatchObject({ via: 'speaker', speaker: 'zia-haut-parleur', mood: 'concerned' });
    settle(world, 6);
    expect(world.zia.state.pending.map(item => item.text)).toEqual(['Tu as eu peur ?']);
    settle(world, 12);
    expect(world.zia.network(world.player)).toBe(3);
    expect(world.zia.state.pending).toEqual([]);
    expect(world.zia.state.posts.some(post => post.text === 'Tu as eu peur ?' && post.via === 'network')).toBe(true);
  });

  it('ses répliques : une par sens et par humeur, toujours la même pour un même message', () => {
    for (const intent of ziaIntents) for (const mood of ziaMoods) {
      expect(ziaLine(intent, mood, 3)).toBe(ziaLine(intent, mood, 3));
      expect(ziaLine(intent, mood, 3).length).toBeGreaterThan(0);
    }
    expect(new Set([1, 2, 3, 4, 5, 6].map(seq => ziaLine('hello', 'happy', seq))).size).toBeGreaterThan(1);
  });

  it('Z-10 : répliques types (direction, humeur, répliques de l’auteur), vérifiées par la logique', () => {
    const left = ziaSays('direction', 'happy', 2, undefined, 'left')!;
    expect(left.symbol).toBe('←');
    expect(left.text).toMatch(/gauche/i);
    expect(left.text).not.toContain('{dir}');
    expect(ziaSays('angry', 'happy', 1)!.mood).toBe('angry');
    expect(ziaSays('sulk', 'happy', 1)!.mood).toBe('sulky');
    expect(ziaSays('big-z', 'neutral', 1)!.text).toContain('BIG Z');
    const replies = [{ id: 'yes', label: 'Oui', lines: ['Carrément.'] }, { id: 'bien-vu', label: 'Bien vu', lines: ['Bien vu !', 'Joli coup.'], mood: 'proud' as const }];
    expect(ziaSays('yes', 'neutral', 5, replies)!.text).toBe('Carrément.');
    expect(ziaSays('bien-vu', 'neutral', 1, replies)).toMatchObject({ mood: 'proud' });
    expect(ziaSays('absente', 'neutral', 1, replies)).toBeUndefined();
    const zia = new Zia(undefined, [], replies);
    zia.post({ do: 'zia', say: 'bien-vu' }, 1, [0, 0, 0]);
    expect(zia.state.mood).toBe('proud');
    zia.post({ do: 'zia', say: 'direction', direction: 'right' }, 2, [0, 0, 0]);
    expect(zia.state.posts.at(-1)).toMatchObject({ symbol: '→' });
    const room = { ...complexeRoom(), ziaReplies: replies };
    room.reactions = [...(room.reactions ?? []), { id: 'zia-test', label: 'Test', on: { on: 'level-starts' }, do: [{ do: 'zia', say: 'absente' }] } as never];
    expect(roomSchema.safeParse(room).success).toBe(false);
    room.reactions = room.reactions.slice(0, -1);
    expect(roomSchema.safeParse(room).success).toBe(true);
  });

  it('Z-10 dans Complexe : vexée par « Non merci », elle boude, puis la logique lit son humeur', () => {
    const world = new World(complexeRoom());
    settle(world, 10);
    const post = (message: string) => (world as unknown as { reactions: { post(message: string): void } }).reactions.post(message);
    // Lot DG-4: her photo of the red room is a dialogue; « Non merci » is answered in it.
    at(world, 4, 3);
    expect(world.dialogues.start('zia-rouge')).toBe(true);
    settle(world, 3.5);
    const asked = world.zia.state.posts.at(-1)!;
    expect(asked.text).toContain('Tu veux une photo ?');
    expect(world.apply({ type: 'zia-answer', seq: asked.seq, choice: 1 })).toBe(true);
    settle(world, 3);
    expect(world.zia.state.mood).toBe('sulky');
    post('zia-photo');
    settle(world, 1);
    expect(world.zia.state.posts.some(item => item.text === 'Je ne boude plus. Voilà la salle rouge.')).toBe(true);
    expect(world.zia.state.mood).toBe('happy');
  });

  it('Z-10 : le bloc « ZIA répond » du graphe dit une réplique, montre la direction et change son humeur', () => {
    const program = terminalsSchema.parse([{
      id: 't', entity: 'screen', label: 'ZIA', mode: 'dialogue', start: 'd',
      dialogues: [{ id: 'd', label: 'Guide', nodes: [
        { id: 'a', type: 'zia', say: 'direction', direction: 'left' },
        { id: 'b', type: 'zia', say: 'sulk' },
        { id: 'c', type: 'zia', say: 'bien-vu', mood: 'happy' },
        { id: 'e', type: 'end' },
      ] }],
    }])[0]!;
    const replies = [{ id: 'bien-vu', label: 'Bien vu', lines: ['Bien vu !'] }];
    const sim = new TerminalSimulator({ entities: [{ id: 'screen', label: 'Écran', mechanism: { type: 'terminal' } }], terminals: [program], ziaReplies: replies }, program, { reactions: false });
    sim.act({ do: 'connect' });
    sim.act({ do: 'wait', seconds: 1 });
    const said = sim.engine.view().lines.map(line => line.text);
    expect(said[0]).toMatch(/^←  .*gauche/i);
    expect(said).toContain('Bien vu !');
    expect(sim.engine.view().lines.at(-1)!.face).toBe('happy');
    const issues: string[] = [];
    validateTerminals({ entities: [{ id: 'screen', label: 'Écran', mechanism: { type: 'terminal' } }], terminals: [program] }, (_path, message) => issues.push(message));
    expect(issues.join(' ')).toContain('réplique type');
  });
});
